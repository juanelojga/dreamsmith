import { HandlerError, type Api, type BookReply, type Draft, type WorkshopReply } from './api';
import type { Result } from './sdk';

export type BookSelection = number | 'morning' | null;

function readError(error: unknown) {
  return error instanceof HandlerError ? error.message : 'Check your connection and try again.';
}

interface View {
  workshop: WorkshopReply;
  count: number;
}

export class Workshop {
  view = $state.raw<View | null>(null);
  edits = $state<Draft | null>(null);
  error = $state('');
  loading = $state(false);
  private pending: Promise<void> | null = null;
  private again = false;
  private revision = 0;

  constructor(private api: Api) {}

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
        if (run !== priorRun) this.edits = null;
        this.revision = workshop.revision;
        this.error = '';
        if (
          workshop.revision !== previous?.revision ||
          workshop.townSequence !== previous.townSequence ||
          count !== this.view?.count
        )
          this.view = { workshop, count };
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
      this.again = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('message', changed);
    };
  }
}
