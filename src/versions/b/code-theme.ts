import type { Code } from 'astro:components';
import type { ComponentProps } from 'astro/types';

/** Code follows the same rule as the text: keywords are bold, everything else is regular. */
export const codeTheme: ComponentProps<typeof Code>['theme'] = {
  name: 'main-line',
  type: 'light',
  colors: { 'editor.background': 'var(--sunk)', 'editor.foreground': 'var(--ink)' },
  settings: [
    { settings: { background: 'var(--sunk)', foreground: 'var(--ink)' } },
    { scope: ['keyword.control', 'storage.type', 'storage.modifier', 'keyword.operator.new'], settings: { fontStyle: 'bold' } },
    { scope: ['comment', 'punctuation.definition.comment'], settings: { foreground: 'var(--muted)' } },
  ],
};
