'use client';

import { useSyncExternalStore } from 'react';
import { useTheme } from 'fumadocs-ui/provider/base';
import { MoonIcon, SunIcon } from './icons';

// Switches the docs between light and dark. Which one is showing is known
// only in the browser, so the server draws both icons and CSS shows the one
// that fits; whether the button is pressed is said once the page is live.

const subscribe = () => () => {};

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const live = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const dark = resolvedTheme === 'dark';

  return (
    <button
      type="button"
      aria-label="Dark mode"
      aria-pressed={live ? dark : undefined}
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      className="docs-icon-button"
    >
      <MoonIcon className="size-[18px] dark:hidden" />
      <SunIcon className="hidden size-[18px] dark:block" />
    </button>
  );
}
