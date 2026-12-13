import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App.svelte';
import { createApi } from './lib/api';
import type { TrickSdk } from './lib/sdk';

afterEach(cleanup);

function openWorkshop(query: TrickSdk['query']) {
  const api = createApi({ id: 'com.test', query, sendEvent: vi.fn(), notify: vi.fn() });
  render(App, { api });
}

describe('Workshop', () => {
  it('welcomes a new Dreamsmith', async () => {
    openWorkshop(vi.fn().mockResolvedValue({ ok: true, count: 0 }));
    expect(await screen.findByText(/first dream/)).toBeTruthy();
  });

  it('retries a failed overview and shows the dream count', async () => {
    openWorkshop(
      vi.fn().mockRejectedValueOnce(new Error('Offline')).mockResolvedValue({ ok: true, count: 1 }),
    );
    await fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('1 dream woven in Somnara.')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
