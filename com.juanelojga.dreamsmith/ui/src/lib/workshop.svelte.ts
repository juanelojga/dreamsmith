import { HandlerError, type Api, type Draft, type WorkshopReply } from './api';
import type { Result } from './sdk';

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
      } catch (error) {
        if (!this.again)
          this.error =
            error instanceof HandlerError ? error.message : 'Check your connection and try again.';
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
