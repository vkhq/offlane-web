// Small helpers for pages whose words are all in their HTML. A page is a set
// of views (`data-view`), one shown at a time. Text is only ever set as text,
// never as markup, so nothing a server or a person sends can become part of
// the page.

/** Finds an element the page must have. */
export function find<T extends Element = HTMLElement>(
  selector: string,
  root: ParentNode = document,
): T {
  const element = root.querySelector<T>(selector);
  if (element === null) throw new Error(`The page is missing ${selector}.`);
  return element;
}

/** Shows one view and hides the others. */
export function show(view: string): void {
  for (const section of document.querySelectorAll<HTMLElement>('[data-view]')) {
    section.hidden = section.dataset.view !== view;
  }
  // The heading takes the focus, so that a screen reader says what changed.
  document.querySelector<HTMLElement>(`[data-view="${view}"] h1`)?.focus();
}

/** Shows a line of text, or hides the line when there is nothing to say. */
export function say(element: HTMLElement, text: string | null): void {
  element.textContent = text ?? '';
  element.hidden = text === null;
}

/** Shows the error view with one sentence. */
export function fail(text: string): void {
  say(find('[data-error-text]'), text);
  show('error');
}

/**
 * Runs some work with every control in a view switched off, so that a second
 * click can't start it twice. The work is started before anything is awaited:
 * a browser only lets a click open a pop-up while the click is being handled.
 */
export async function whileBusy(view: HTMLElement, work: () => Promise<void>): Promise<void> {
  const controls = [
    ...view.querySelectorAll<HTMLButtonElement | HTMLInputElement>('button, input'),
  ].filter((control) => !control.disabled);
  const running = work();
  for (const control of controls) control.disabled = true;
  try {
    await running;
  } finally {
    for (const control of controls) control.disabled = false;
  }
}

/** True when the page is shown inside another page, which it never should be. */
export function isFramed(): boolean {
  try {
    return window.top !== window.self;
  } catch {
    return true;
  }
}

export const FRAMED = "This page can't be shown inside another page.";
export const NOT_LOADED = "The page couldn't load. Check your connection, then reload it.";
