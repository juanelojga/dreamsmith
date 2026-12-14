import {
  HandlerError,
  type Api,
  type Draft,
  type Preferences,
  type Settings,
  type WorkshopReply,
} from './api';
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

  settingsDraft = $state<Settings | null>(null);
  settingsError = $state('');
  savingSettings = $state(false);
  pendingPreferences = $state.raw<Preferences | null>(null);
  private settingsBase = $state.raw<WorkshopReply | null>(null);
  settingsChanged = $derived(this.settingsBase?.revision !== this.view?.workshop.revision);

  constructor(private api: Api) {}

  beginSettings(keepEdits = false) {
    const current = this.view?.workshop;
    if (!current || this.savingSettings) return;
    const settings = { ...current.settings };
    if (keepEdits && this.settingsDraft && this.settingsBase) {
      for (const key of Object.keys(settings) as (keyof Settings)[]) {
        if (this.settingsDraft[key] !== this.settingsBase.settings[key])
          Object.assign(settings, { [key]: this.settingsDraft[key] });
      }
    }
    this.pendingPreferences = null;
    this.settingsBase = current;
    this.settingsDraft = settings;
    this.settingsError = '';
  }

  async saveSettings() {
    if (this.savingSettings || !this.settingsDraft || !this.settingsBase || this.settingsChanged)
      return false;
    this.savingSettings = true;
    this.settingsError = '';
    try {
      let pending = this.pendingPreferences;
      const draft = this.settingsDraft;
      if (
        !pending ||
        (Object.keys(draft) as (keyof Settings)[]).some((key) => draft[key] !== pending?.[key])
      ) {
        pending = {
          ...draft,
          request_id: crypto.randomUUID(),
          revision: this.settingsBase.revision,
        };
      }
      this.pendingPreferences = pending;
      const result = await this.api.preferences(pending);
      // A16 only changes the profile. Keep the confirmed settings even if refresh fails.
      if (this.view && this.view.workshop.revision < result.revision) {
        this.view = {
          ...this.view,
          workshop: { ...this.view.workshop, revision: result.revision, settings: result.settings },
        };
      }
      this.pendingPreferences = null;
      await this.afterEvent(result);
      return true;
    } catch (error) {
      if (error instanceof HandlerError) this.pendingPreferences = null;
      this.settingsError =
        error instanceof HandlerError
          ? error.message
          : 'Could not confirm the save. Check the saved settings before trying again.';
      await this.refresh();
      return false;
    } finally {
      this.savingSettings = false;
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
