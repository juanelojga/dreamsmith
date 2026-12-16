import { Loom } from './loom.svelte';
import {
  deliverEvent,
  endDayEvent,
  phaseEvent,
  type Phase,
  draftEvent,
  weaveEvent,
  type Weave,
  askEvent,
  HandlerError,
  decisionEvent,
  type Decision,
  repairEvent,
  type Api,
  type BookReply,
  type CommissionReply,
  type Draft,
  type Preferences,
  type Summary,
  type SuppliesReply,
  type Settings,
  type EventResult,
  type ReceiptReply,
  type WorkshopReply,
} from './api';
import type { Result } from './sdk';

interface ReviewedFields {
  request_id: string;
  revision: number;
  slots?: string;
}

interface Intent extends ReviewedFields {
  event: string;
  retried: boolean;
  send: () => Promise<EventResult>;
}

function validSuccessEnvelope(result: EventResult) {
  return result?.ok === true && Number.isInteger(result.revision) && !!result.request_id;
}

function validReceipt(reply: ReceiptReply) {
  if (reply?.ok !== true || !Number.isInteger(reply.revision)) return false;
  if (reply.found === true) return !!reply.event && validSuccessEnvelope(reply.result);
  return reply.found === false && reply.event === null && reply.result === null;
}

const STALE = 'The Workshop changed. Review it and try again.';

type Recovery =
  | { phase: 'uncertain' | 'failed'; slots?: string; message: string }
  | { phase: 'sending' | 'checking'; slots?: string }
  | { phase: 'confirmed'; event: string; recovered: boolean; result: EventResult };

export type BookSelection = number | 'morning' | null;
export type LedgerSelection = { run: number; night: number; day: number };

function readError(error: unknown) {
  return error instanceof HandlerError ? error.message : 'Check your connection and try again.';
}

interface View {
  workshop: WorkshopReply;
  count: number;
}

function sameDraft(a: Draft | null, b: Draft | null) {
  return (
    a?.scene === b?.scene &&
    a?.selection === b?.selection &&
    a?.slots === b?.slots &&
    a?.order === b?.order &&
    a?.tree === b?.tree
  );
}

export class Workshop {
  view = $state.raw<View | null>(null);
  edits = $state.raw<Draft | null>(null);
  private draftTimer?: number;
  private saving: Promise<boolean> | null = null;
  private sent = $state.raw<Draft | null>(null);
  draftConflict = $state(false);
  reviewingDraft = $state(false);

  get draft() {
    return this.edits ?? this.sent ?? this.view?.workshop.draft ?? null;
  }
  get savingDraft() {
    return !!this.sent;
  }
  get checkpointPending() {
    return !!this.edits || !!this.sent;
  }

  loadSaved() {
    window.clearTimeout(this.draftTimer);
    this.edits = null;
    this.reviewingDraft = false;
    this.draftConflict = false;
    this.recovery = null;
    const open = this.loomOpen;
    this.closeLoom(true);
    if (open) void this.openLoom();
  }

  reviewDraft() {
    const saved = this.view?.workshop;
    if (!saved || !this.edits) return;
    const local = this.edits;
    const tree = local.scene === '26';
    const order = saved.letters.some((l) => l.id === local.order) ? local.order : null;
    this.edits = tree
      ? { ...local, slots: saved.draft?.slots ?? '', order: saved.draft?.order ?? null }
      : { ...local, order, tree: saved.draft?.tree ?? '' };
    if (tree) this.closeLoom(true);
    this.draftConflict = false;
    this.reviewingDraft = true;
    this.recovery = null;
  }

  private reconcileDraft(previous: WorkshopReply, current: WorkshopReply) {
    if (
      this.sent &&
      this.intent &&
      current.revision === this.intent.revision + 1 &&
      sameDraft(current.draft, this.sent)
    )
      return;
    if (this.edits) {
      window.clearTimeout(this.draftTimer);
      this.draftConflict = true;
    } else if (!sameDraft(previous.draft, current.draft)) {
      this.loom?.close();
      this.loom = null;
    }
  }

  private snapshot(parent: Pick<Draft, 'scene' | 'selection'>): Draft {
    const loom = parent.scene === '17' ? this.loom : null;
    return {
      ...parent,
      order: loom ? loom.order || null : (this.draft?.order ?? null),
      slots: loom ? loom.slots : (this.draft?.slots ?? ''),
      tree: this.draft?.tree ?? '',
    };
  }

  async leaveStation(parent: Pick<Draft, 'scene' | 'selection'>) {
    if (this.weaving) return false;
    if (
      !this.checkpointPending &&
      (parent.scene === '17' || parent.scene === '26') &&
      this.draft?.scene !== parent.scene
    ) {
      this.edits = this.snapshot(parent);
    }
    return (await this.flushDraft()) && !this.edits;
  }

  editDraft(draft: Draft) {
    this.edits = draft;
    window.clearTimeout(this.draftTimer);
    if (!this.draftConflict && !this.reviewingDraft)
      this.draftTimer = window.setTimeout(() => void this.flushDraft(), 500);
  }

  async saveAndReturn(parent: Pick<Draft, 'scene' | 'selection'>) {
    if (this.draftConflict) return false;
    const run = this.view?.workshop.summary?.run;
    if (!run) return false;
    if (!this.checkpointPending) this.edits = this.snapshot(parent);
    if (!(await this.flushDraft()) || this.edits || run !== this.view?.workshop.summary?.run)
      return false;
    this.closeLoom(true);
    return true;
  }

  async flushDraft(): Promise<boolean> {
    window.clearTimeout(this.draftTimer);
    while (this.saving) {
      if (!(await this.saving)) return false;
    }
    if (!this.edits) return true;
    if (this.blocked || this.draftConflict || !this.view) return false;
    this.reviewingDraft = false;
    this.sent = this.edits;
    const fields = {
      ...this.sent,
      order: this.sent.order ?? '',
      request_id: crypto.randomUUID(),
      revision: this.view.workshop.revision,
    };
    this.saving = this.submit(draftEvent, fields, this.api.saveDraft)
      .then(
        () =>
          this.recovery?.phase === 'confirmed' &&
          this.recovery.result.request_id === fields.request_id &&
          !this.draftConflict,
      )
      .finally(() => {
        this.saving = null;
      });
    return this.saving;
  }

  error = $state('');
  loading = $state(false);
  private pending: Promise<void> | null = null;
  private again = false;
  private revision = $state(0);
  private intent = $state.raw<Intent | null>(null);
  recovery = $state.raw<Recovery | null>(null);

  settingsDraft = $state<Settings | null>(null);
  settingsError = $state('');
  savingSettings = $state(false);
  pendingPreferences = $state.raw<Preferences | null>(null);
  private settingsBase = $state.raw<WorkshopReply | null>(null);
  settingsChanged = $derived(this.settingsBase?.revision !== this.view?.workshop.revision);

  constructor(private api: Api) {}

  get spendingFrozen() {
    return this.blocked || !!this.edits;
  }

  private get blocked() {
    return (
      !!this.intent || !!this.error || !this.view || this.view.workshop.revision < this.revision
    );
  }

  // Capture the reviewed scalar Event fields once. Only the typed API method may send them.
  async submit<T extends ReviewedFields>(
    event: string,
    fields: T,
    send: (fields: T) => Promise<EventResult>,
  ) {
    if (this.blocked || (this.edits && event !== draftEvent && event !== 'new_game')) return;
    if (fields.revision !== this.view?.workshop.revision) {
      this.recovery = { phase: 'failed', message: STALE };
      return;
    }
    const payload = Object.freeze({ ...fields });
    const { request_id, revision, slots } = payload;
    const intent = {
      event,
      retried: false,
      request_id,
      revision,
      slots,
      send: () => send(payload),
    };
    this.intent = intent;
    await this.attempt(intent);
  }

  private async attempt(intent: Intent): Promise<void> {
    this.recovery = { phase: 'sending', slots: intent.slots };
    let result: EventResult;
    try {
      result = await intent.send();
    } catch (error) {
      if (error instanceof HandlerError) return this.fail(intent, error.message);
      return this.lostReply(intent);
    }
    if (this.intent !== intent) return;
    if (!validSuccessEnvelope(result) || result.request_id !== intent.request_id)
      return this.lostReply(intent);
    await this.confirm(intent, result, intent.retried);
  }

  private lostReply(intent: Intent) {
    if (this.intent !== intent) return;
    if (!intent.retried) return this.checkReceipt(intent);
    this.uncertain(intent);
  }

  private uncertain(
    intent: Intent,
    message = 'Spending is paused until we can confirm your save.',
  ) {
    this.recovery = { phase: 'uncertain', slots: intent.slots, message };
  }

  async checkAgain() {
    if (this.intent && this.recovery?.phase === 'uncertain') await this.checkReceipt(this.intent);
  }

  private async fail(intent: Intent, message: string) {
    if (this.intent !== intent) return;
    if (intent.event === draftEvent) this.sent = null;
    this.recovery = { phase: 'failed', slots: intent.slots, message };
    await this.refresh();
    this.intent = null;
  }

  private async checkReceipt(intent: Intent) {
    this.recovery = { phase: 'checking', slots: intent.slots };
    let receipt;
    try {
      receipt = await this.api.receipt({ request_id: intent.request_id });
    } catch (error) {
      if (this.intent !== intent) return;
      if (error instanceof HandlerError) {
        if (error.message === 'Something went wrong. Try again.')
          return this.uncertain(intent, error.message);
        return this.fail(intent, error.message);
      }
      return this.uncertain(intent);
    }
    if (this.intent !== intent) return;
    if (!validReceipt(receipt)) return this.uncertain(intent);
    this.revision = Math.max(this.revision, receipt.revision);
    if (receipt.found) {
      if (receipt.event !== intent.event || receipt.result.request_id !== intent.request_id)
        return this.fail(intent, 'This request was already used for a different action.');
      return this.confirm(intent, receipt.result, true);
    }
    if (receipt.revision !== intent.revision || this.revision !== intent.revision)
      return this.fail(intent, STALE);
    if (intent.retried)
      return this.fail(intent, 'No receipt found. Review your selections and try again.');
    intent.retried = true;
    await this.attempt(intent);
  }

  private async confirm(intent: Intent, result: EventResult, recovered: boolean) {
    this.recovery = { phase: 'confirmed', event: intent.event, result, recovered };
    await this.afterEvent(result);
    if (intent.event === draftEvent && this.intent === intent) {
      // A newer chat save can reach the screen before our original receipt.
      if (this.sent === this.edits && !this.draftConflict) this.edits = null;
      this.sent = null;
      // A failed refresh must not revert an acknowledged draft, including an untouched station.
      if (this.view && result.draft && this.view.workshop.revision < result.revision) {
        this.view = { ...this.view, workshop: { ...this.view.workshop, draft: result.draft } };
      }
    }
    // If the read failed, the previous Workshop is no longer safe to continue.
    if (
      intent.event === 'new_game' &&
      result.run &&
      result.run > (this.view?.workshop.summary?.run ?? 0)
    ) {
      this.closeLoom(true);
      this.edits = null;
      this.view = null;
    }
    this.intent = null;
  }

  private reviewedIntent(reviewed: Pick<WorkshopReply, 'revision'>, replacing = false) {
    if (this.blocked || (this.edits && !replacing)) return;
    if (reviewed.revision !== this.view?.workshop.revision) {
      this.recovery = { phase: 'failed', message: STALE };
      return;
    }
    return { request_id: crypto.randomUUID(), revision: reviewed.revision };
  }

  async newGame(reviewed: WorkshopReply) {
    const intent = this.reviewedIntent(reviewed, true);
    if (intent)
      await this.submit(
        'new_game',
        { ...intent, replace: reviewed.summary !== null },
        this.api.newGame,
      );
  }

  async endDay(reviewed: Pick<WorkshopReply, 'revision'>, accept_late: boolean) {
    const intent = this.reviewedIntent(reviewed);
    if (intent) await this.submit(endDayEvent, { ...intent, accept_late }, this.api.endDay);
  }

  async changePhase(reviewed: WorkshopReply, to: Phase['to']) {
    const intent = this.reviewedIntent(reviewed);
    if (intent) await this.submit(phaseEvent, { ...intent, to }, this.api.phase);
  }

  async repairLoom(reviewed: WorkshopReply) {
    if (!reviewed.summary || reviewed.summary.repaired) return;
    const intent = this.reviewedIntent(reviewed);
    if (intent) await this.submit(repairEvent, intent, this.api.repairLoom);
  }

  beginSettings(keepEdits = false) {
    const current = this.view?.workshop;
    if (!current || this.savingSettings || this.pendingPreferences) return;
    const settings = { ...current.settings };
    if (keepEdits && this.settingsDraft && this.settingsBase) {
      for (const key of Object.keys(settings) as (keyof Settings)[]) {
        if (this.settingsDraft[key] !== this.settingsBase.settings[key])
          Object.assign(settings, { [key]: this.settingsDraft[key] });
      }
    }
    this.settingsBase = current;
    this.settingsDraft = settings;
    this.settingsError = '';
  }

  async saveSettings() {
    if (this.savingSettings || !this.settingsDraft || !this.settingsBase) return false;
    if (!this.pendingPreferences && (this.settingsChanged || this.spendingFrozen)) return false;
    this.savingSettings = true;
    this.settingsError = '';
    try {
      if (this.pendingPreferences) {
        await this.checkAgain();
      } else {
        this.pendingPreferences = {
          ...this.settingsDraft,
          request_id: crypto.randomUUID(),
          revision: this.settingsBase.revision,
        };
        await this.submit('preferences', this.pendingPreferences, this.api.preferences);
      }
      const outcome = this.recovery;
      if (outcome?.phase === 'uncertain') {
        this.settingsError = 'Could not confirm the save. Check again before changing settings.';
        await this.refresh();
        return false;
      }
      // Settings has its own status and error controls inside the dialog.
      this.pendingPreferences = null;
      this.recovery = null;
      if (outcome?.phase !== 'confirmed') {
        this.settingsError = outcome?.phase === 'failed' ? outcome.message : STALE;
        return false;
      }
      const { result } = outcome;
      // A16 only changes the profile. Keep the confirmed settings even if refresh fails.
      if (this.view && this.view.workshop.revision < result.revision && result.settings) {
        this.view = {
          ...this.view,
          workshop: { ...this.view.workshop, revision: result.revision, settings: result.settings },
        };
      }
      return true;
    } finally {
      this.savingSettings = false;
    }
  }

  loom = $state.raw<Loom | null>(null);
  private loomOpen = false;

  get weaving() {
    return this.intent?.event === weaveEvent;
  }

  async reviewWeave() {
    const loom = this.loom;
    if (!loom || this.draftConflict || this.reviewingDraft) return;
    const { order, slots } = loom;
    if (!(await this.flushDraft())) return;
    const { result, terms } = loom;
    const supplies = this.supplies;
    if (
      !this.loomOpen ||
      this.loom !== loom ||
      loom.slots !== slots ||
      loom.order !== order ||
      this.spendingFrozen ||
      this.suppliesError ||
      !result?.canWeave ||
      !terms ||
      !supplies ||
      result.revision !== this.view?.workshop.revision ||
      result.revision !== supplies.revision ||
      terms.revision !== result.revision ||
      terms.letter.id !== order
    )
      return;
    return { order, slots, revision: result.revision, letter: terms.letter, result, supplies };
  }

  async weave(review: Omit<Weave, 'request_id'>) {
    const { order, slots, revision } = review;
    const loom = this.loom;
    if (
      !this.loomOpen ||
      !loom?.result?.canWeave ||
      loom.order !== order ||
      loom.slots !== slots ||
      loom.result.revision !== revision
    )
      return;
    const intent = this.reviewedIntent(review);
    if (intent) await this.submit(weaveEvent, { ...intent, order, slots }, this.api.weave);
  }

  openLoom(order?: string, item?: string) {
    const save = this.view?.workshop;
    if (!save?.summary?.repaired) return;
    this.loomOpen = true;
    this.loom ??= new Loom(
      this.api,
      { ...save, draft: this.draft },
      () => void this.refresh(),
      () => this.editDraft(this.snapshot({ scene: '17', selection: this.loom?.selection ?? '' })),
    );
    if (item) this.loom.selection = item;
    if (order !== undefined && order !== this.loom.order) return this.loom.chooseOrder(save, order);
    return this.loom.select(save, order);
  }

  closeLoom(reset = false) {
    this.loomOpen = false;
    this.loom?.close();
    if (reset) this.loom = null;
  }

  // Keep the balance and prices together until both reads agree on the revision.
  supplies = $state.raw<(SuppliesReply & { summary: Summary }) | null>(null);
  suppliesLoading = $state(false);
  suppliesError = $state('');
  private suppliesOpen = false;
  private supplyRequest = 0;

  async readSupplies(open: boolean) {
    const request = ++this.supplyRequest;
    this.suppliesOpen = open;
    this.suppliesLoading = open;
    if (!open) {
      this.supplies = null;
      this.suppliesError = '';
      return;
    }
    try {
      const result = await this.api.supplies();
      if (request !== this.supplyRequest) return;
      const current = this.view?.workshop;
      if (!current?.summary || result.revision !== current.revision) {
        if (result.revision > this.revision && !this.pending) void this.refresh();
        throw new HandlerError(STALE);
      }
      this.supplies = { ...result, summary: current.summary };
      this.suppliesError = '';
    } catch (error) {
      if (request === this.supplyRequest) this.suppliesError = readError(error);
    } finally {
      if (request === this.supplyRequest) this.suppliesLoading = false;
    }
  }

  order = $state<string | null>(null);
  terms = $state.raw<CommissionReply | null>(null);
  letterLoading = $state(false);
  letterError = $state('');
  private letterRequest = 0;

  get canAsk() {
    return !!this.terms?.canAsk && this.terms.letter.id === this.order && !this.decisionPending;
  }

  async askClue() {
    if (!this.terms || !this.canAsk) return;
    const intent = this.reviewedIntent(this.terms);
    if (intent)
      await this.submit(askEvent, { ...intent, order: this.terms.letter.id }, this.api.askClue);
  }

  get canDecline() {
    const summary = this.view?.workshop.summary;
    return (
      !!summary &&
      summary.phase !== 'night' &&
      this.terms?.letter.status === 'available' &&
      !(summary.day === 1 && this.order === '1ORI')
    );
  }

  get decisionPending() {
    return (
      this.spendingFrozen ||
      this.letterLoading ||
      !!this.letterError ||
      this.terms?.revision !== this.view?.workshop.revision
    );
  }

  async deliver(reviewed: CommissionReply) {
    if (
      this.decisionPending ||
      this.terms !== reviewed ||
      this.order !== reviewed.letter.id ||
      this.view?.workshop.summary?.phase !== 'night' ||
      reviewed.letter.status !== 'crafted' ||
      !reviewed.dream ||
      reviewed.projectedPayout === null ||
      reviewed.trustDelta === null
    )
      return;
    const intent = this.reviewedIntent(reviewed);
    if (intent)
      await this.submit(deliverEvent, { ...intent, order: reviewed.letter.id }, this.api.deliver);
  }

  async decide(reviewed: CommissionReply, choice: Decision['choice']) {
    if (this.decisionPending || this.terms !== reviewed || this.order !== reviewed.letter.id)
      return;
    if (choice === 'accept' ? !reviewed.canAccept : !this.canDecline) return;
    const intent = this.reviewedIntent(reviewed);
    if (intent)
      await this.submit(
        decisionEvent,
        { ...intent, order: reviewed.letter.id, choice },
        this.api.decide,
      );
  }

  async inspect(order: string | null) {
    const request = ++this.letterRequest;
    const current = this.view?.workshop;
    if (order !== this.order || !order) {
      this.terms = null;
      this.letterError = '';
    }
    this.order = order;
    this.letterLoading = !!order;
    if (!order || !current) return;
    try {
      const result = await this.api.commission({ order });
      if (request !== this.letterRequest) return;
      // Even 1ORI can refer to a different Workshop between the two reads.
      if (result.revision !== current.revision || result.letter.id !== order) {
        if (result.revision > current.revision) void this.refresh();
        throw new HandlerError(STALE);
      }
      this.terms = result;
      this.letterError = '';
    } catch (error) {
      if (request === this.letterRequest) {
        if (this.terms?.revision !== current.revision) this.terms = null;
        this.letterError = readError(error);
      }
    } finally {
      if (request === this.letterRequest) this.letterLoading = false;
    }
  }

  ledgerSelection = $state.raw<LedgerSelection | null>(null);
  ledgerReady: Promise<void> | null = null;

  async readLedger(day: number, revision: number) {
    try {
      const ledger = await this.api.ledger({ day: String(day) });
      if (ledger.revision !== revision || this.view?.workshop.revision !== revision) {
        if (ledger.revision > this.revision) await this.refresh();
        throw new HandlerError(STALE);
      }
      return ledger;
    } catch (error) {
      throw new Error(readError(error), { cause: error });
    }
  }

  selection = $state<BookSelection>(null);
  book = $state.raw<BookReply | null>(null);
  bookLoading = $state(false);
  bookError = $state('');
  private bookRequest = 0;

  async readBook(selection: BookSelection) {
    const request = ++this.bookRequest;
    if (this.selection !== selection) {
      this.book = null;
      this.bookError = '';
    }
    this.selection = selection;
    this.bookLoading = selection !== null;
    if (selection === null) return;
    try {
      if (selection === 'morning') {
        const summary = this.view?.workshop.summary;
        const { entries } = await this.api.book({ entry: '0' });
        if (request !== this.bookRequest) return;
        const latest = entries.find(
          (page) => page.run === summary?.run && page.cycle === summary.cycle - 1,
        );
        if (!latest) throw new HandlerError('That celebration is not in the Book of Years.');
        selection = latest.id;
      }
      const result = await this.api.book({ entry: String(selection) });
      if (request !== this.bookRequest) return;
      this.book = result;
      this.bookError = '';
    } catch (error) {
      if (request === this.bookRequest) this.bookError = readError(error);
    } finally {
      if (request === this.bookRequest) this.bookLoading = false;
    }
  }

  afterEvent(result: Result & { revision: number }) {
    if (result.ok) {
      this.revision = Math.max(this.revision, result.revision);
      return this.refresh();
    }
  }

  refresh() {
    if (this.pending) {
      this.again = true;
      return this.pending;
    }
    this.loading = true;
    this.pending = this.load().finally(() => {
      this.pending = null;
      this.loading = false;
    });
    return this.pending;
  }

  private async load() {
    do {
      this.again = false;
      try {
        const workshop = await this.api.workshop();
        const count = await this.api.overview();
        if (this.again) continue;
        const previous = this.view?.workshop;
        const run = workshop.summary?.run ?? 0;
        const priorRun = previous?.summary?.run ?? 0;
        if (workshop.revision < this.revision || run < priorRun) continue;
        if (
          previous &&
          (run !== priorRun
            ? workshop.revision === previous.revision
            : workshop.townSequence < previous.townSequence)
        )
          continue;
        // Chat can advance the day or replace the Workshop. Let the current
        // morning show its own replies when the night receipt is out of date.
        const notice = this.recovery;
        if (
          notice?.phase === 'confirmed' &&
          (notice.event === endDayEvent || notice.event === deliverEvent) &&
          notice.result.revision < workshop.revision
        )
          this.recovery = null;
        if (run !== priorRun) {
          window.clearTimeout(this.draftTimer);
          this.closeLoom(true);
          this.edits = null;
          this.draftConflict = this.reviewingDraft = false;
          if (this.sent) {
            this.sent = null;
            this.intent = null;
            this.recovery = null;
          }
        } else if (previous && workshop.revision !== previous.revision) {
          this.reconcileDraft(previous, workshop);
        }
        this.revision = workshop.revision;
        this.error = '';
        if (
          workshop.revision !== previous?.revision ||
          workshop.townSequence !== previous.townSequence ||
          count !== this.view?.count
        )
          this.view = { workshop, count };
        if ((this.suppliesOpen || this.loomOpen) && workshop.revision !== previous?.revision) {
          await Promise.all([
            this.suppliesOpen && this.readSupplies(run === priorRun),
            this.loomOpen && this.openLoom(),
          ]);
        }
        if (this.order && workshop.revision !== previous?.revision) {
          const keep = run === priorRun && workshop.letters.some((l) => l.id === this.order);
          await this.inspect(keep ? this.order : null);
        }
        if (this.selection === 'morning' && run !== priorRun) void this.readBook(null);
        if (this.selection === 0 && workshop.bookCount !== previous?.bookCount)
          void this.readBook(0);
      } catch (error) {
        if (!this.again) this.error = readError(error);
      }
    } while (this.again);
  }

  watch() {
    let timer: number | undefined;
    const visibility = () => {
      window.clearInterval(timer);
      if (!document.hidden) {
        void this.refresh();
        timer = window.setInterval(() => {
          if (!document.hidden && !this.pending) void this.refresh();
        }, 10000);
      }
    };
    const changed = (event: MessageEvent) => {
      if (
        event.source === window.parent &&
        !document.hidden &&
        event.data?.type === 'mano-trick-data-changed' &&
        event.data.trick_id === this.api.trickId
      )
        void this.refresh();
    };
    window.addEventListener('message', changed);
    document.addEventListener('visibilitychange', visibility);
    visibility();
    return () => {
      this.intent = null;
      this.again = false;
      window.clearTimeout(this.draftTimer);
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('message', changed);
    };
  }
}
