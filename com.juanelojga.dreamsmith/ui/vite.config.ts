import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { panaTrick } from 'dreamsmith/vite';

// `npm run trick:build -- <trick folder>` compiles ui/ into ../gui/, the folder Pana serves.
export default defineConfig({
  plugins: [
    svelte({ configFile: fileURLToPath(new URL('svelte.config.js', import.meta.url)) }),
    // The design system components this GUI uses. What they require is added for you,
    // and only these are copied into gui/design/. Ids: docs/README.md.
    panaTrick({
      components: [
        'selector',
        'progressbar',
        'numberinput',
        'table',
        'drag',
        'alertdialog',
        'textinput',
        'slider',
        'switch',
        'radiolist',
        'dialog',
        'bottomsheet',
        'card',
        'banner',
        'list',
        'badge',
        'collapsible',
        'button',
        'icon',
        'emptystate',
        'skeleton',
      ],
    }),
  ],
  resolve: process.env.VITEST ? { conditions: ['browser'] } : undefined,
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.ts'],
  },
});
