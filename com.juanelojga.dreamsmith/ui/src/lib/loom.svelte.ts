import {
  HandlerError,
  type Api,
  type CommissionReply,
  type PreviewReply,
  type WorkshopReply,
} from './api';

export class Loom {
  slots = $state('');
  order = $state('');
  selection = $state('');
  history = $state<string[]>([]);
  result = $state.raw<PreviewReply | null>(null);
  terms = $state.raw<CommissionReply | null>(null);
  trial = $state.raw<{ slots: string; result: PreviewReply } | null>(null);
  loading = $state(false);
  error = $state('');
  private request = 0;
  private candidate?: string;
  private revision: number;

  constructor(
    private api: Api,
    save: WorkshopReply,
    private refresh: () => void,
    private changed: () => void,
  ) {
    this.revision = save.revision;
    if (save.draft?.scene === '17') this.selection = save.draft.selection;
    this.slots = save.draft?.slots || '-,-,-,-,-';
    this.order =
      save.draft?.order ??
      (save.draft?.slots ? '' : (save.letters.find((l) => l.status === 'accepted')?.id ?? ''));
  }

  edit(slots: string, item?: string) {
    if (this.slots !== slots) this.history.push(this.slots);
    this.slots = slots;
    if (item !== undefined) this.selection = item;
    this.changed();
    return this.compare();
  }

  undo() {
    const previous = this.history.pop();
    if (previous) {
      this.slots = previous;
      this.changed();
      return this.compare();
    }
  }

  close() {
    this.request++;
    this.candidate = undefined;
    this.error = '';
    this.trial = null;
    this.loading = false;
  }

  chooseOrder(save: WorkshopReply, order: string) {
    const preview = this.select(save, order);
    this.changed();
    return preview;
  }

  select(save: WorkshopReply, order = this.order) {
    this.order = save.letters.some((l) => l.id === order) ? order : '';
    this.revision = save.revision;
    if (this.terms?.letter.id !== this.order || this.terms.revision !== this.revision)
      this.terms = null;
    return this.compare();
  }

  retry() {
    return this.compare(this.candidate);
  }

  async compare(candidate?: string) {
    this.candidate = candidate;
    const request = ++this.request;
    const { order, slots, revision } = this;
    this.error = '';
    this.loading = true;
    this.trial = null;
    if (!candidate) this.result = null;
    try {
      const [reply, terms] = await Promise.all([
        this.api.preview({ order, slots: candidate ?? slots }),
        order ? (this.terms ?? this.api.commission({ order })) : null,
      ]);
      if (request !== this.request) return;
      if (
        reply.revision !== revision ||
        (terms && (terms.revision !== revision || terms.letter.id !== order))
      ) {
        if (reply.revision > revision || (terms && terms.revision > revision)) this.refresh();
        throw new HandlerError('The Workshop changed. Review it and try again.');
      }
      this.terms = terms;
      if (candidate) this.trial = { slots: candidate, result: reply };
      else this.result = reply;
    } catch (error) {
      if (request === this.request)
        this.error =
          error instanceof HandlerError ? error.message : 'Check your connection and try again.';
    } finally {
      if (request === this.request) this.loading = false;
    }
  }
}
