// What the runner does inside the app's pages. It is one function, sent to
// the page as its source each time it is used, so it can't use anything
// from outside itself: every helper it needs is written inside it.

/** Words to look for: a string, matched whole or at the start, or a pattern. */
export type Words = { text: string } | { pattern: string; flags: string };

export type Action =
  | { do: 'press'; words: Words }
  | { do: 'turn'; words: Words; on: boolean }
  | { do: 'focus'; words: Words | null }
  | { do: 'shows'; words: Words }
  | { do: 'reveal'; words: Words }
  | { do: 'rect'; selector: string }
  | { do: 'inspect' };

/** What the page looks like now, for deciding whether to take its picture. */
export interface Inspection {
  text: string;
  width: number;
  height: number;
  /** Spinners, progress bars and other things still moving or loading. */
  busy: string[];
  /** Error messages shown. */
  errors: string[];
  /** The text of each dialog shown over the page. */
  dialogs: string[];
  /** The page has nothing to say: no words at all. */
  empty: boolean;
}

export type Answer = boolean | string | Inspection | { x: number; y: number; width: number; height: number } | null;

export function inPage(action: Action): Answer {
  const collapse = (value: string) => value.replace(/\s+/g, ' ').trim();

  const matcher = (words: Words) => {
    if ('pattern' in words) {
      const pattern = new RegExp(words.pattern, words.flags);
      return { exact: (name: string) => pattern.test(name), start: () => false };
    }
    const wanted = collapse(words.text).toLowerCase();
    return {
      exact: (name: string) => name.toLowerCase() === wanted,
      start: (name: string) => name.toLowerCase().startsWith(wanted),
    };
  };

  // Shown: has a size, isn't hidden, and is at least partly in the window.
  const shown = (element: Element) => {
    const rect = element.getBoundingClientRect();
    if (rect.width < 1 || rect.height < 1) return false;
    if (rect.bottom < 0 || rect.right < 0 || rect.top > innerHeight || rect.left > innerWidth) return false;
    const style = getComputedStyle(element);
    return style.visibility !== 'hidden' && style.display !== 'none' && Number(style.opacity) > 0.05;
  };

  const nameOf = (element: Element) =>
    collapse(
      element.getAttribute('aria-label') ||
        (element instanceof HTMLInputElement ? element.value || element.placeholder : '') ||
        (element as HTMLElement).innerText ||
        element.getAttribute('title') ||
        '',
    );

  // Things a person can press, most likely first.
  const pressable =
    'button, [role=button], a[href], [role=tab], [role=menuitem], [role=menuitemradio], [role=option], [role=link], [role=radio], [role=treeitem], summary, [tabindex]:not([tabindex="-1"])';

  // When a dialog is open, only what is in it can be pressed.
  const scope = () => {
    const dialogs = [...document.querySelectorAll('[role=dialog], [role=alertdialog], dialog[open]')].filter(shown);
    return dialogs.at(-1) ?? document;
  };

  const find = (selector: string, words: Words) => {
    const { exact, start } = matcher(words);
    const all = [...scope().querySelectorAll(selector)].filter(shown);
    const disabled = (element: Element) =>
      (element as HTMLButtonElement).disabled || element.getAttribute('aria-disabled') === 'true';
    // The last match is taken, since what is drawn on top comes later.
    const exactly = all.filter((element) => exact(nameOf(element)));
    const found = exactly.length > 0 ? exactly : all.filter((element) => start(nameOf(element)));
    const enabled = found.filter((element) => !disabled(element));
    return enabled.at(-1) ?? found.at(-1) ?? null;
  };

  // A click as a person makes one, since some controls answer to the
  // pointer going down rather than to the click itself.
  const click = (element: Element) => {
    const rect = element.getBoundingClientRect();
    const at = { bubbles: true, cancelable: true, composed: true, clientX: rect.x + rect.width / 2, clientY: rect.y + rect.height / 2, button: 0 };
    element.dispatchEvent(new PointerEvent('pointerdown', { ...at, pointerType: 'mouse', isPrimary: true }));
    element.dispatchEvent(new MouseEvent('mousedown', at));
    element.dispatchEvent(new PointerEvent('pointerup', { ...at, pointerType: 'mouse', isPrimary: true }));
    element.dispatchEvent(new MouseEvent('mouseup', at));
    (element as HTMLElement).click();
  };

  // A switch or tick box is found by the words of the row it is in.
  const findSwitch = (words: Words) => {
    const { exact, start } = matcher(words);
    const switches = [
      ...scope().querySelectorAll('[role=switch], [role=checkbox], input[type=checkbox], [aria-checked]'),
    ].filter(shown);
    for (const element of switches) {
      if (exact(nameOf(element))) return element;
      let row: Element | null = element.parentElement;
      for (let depth = 0; row && depth < 5; depth++, row = row.parentElement) {
        const lines = (row as HTMLElement).innerText.split('\n').map(collapse).filter(Boolean);
        if (lines.some((line) => exact(line) || start(line))) return element;
      }
    }
    return null;
  };

  const isOn = (element: Element) =>
    element.getAttribute('aria-checked') === 'true' || (element instanceof HTMLInputElement && element.checked);

  switch (action.do) {
    case 'press': {
      const element = find(pressable, action.words) ?? find('label, li, [role=row], [role=gridcell]', action.words);
      if (!element) return false;
      element.scrollIntoView({ block: 'nearest' });
      click(element);
      return true;
    }
    case 'turn': {
      const element = findSwitch(action.words);
      if (!element) return false;
      if (isOn(element) !== action.on) click(element);
      return true;
    }
    case 'focus': {
      const fields = [...scope().querySelectorAll('input:not([type=checkbox]):not([type=radio]), textarea, [contenteditable=true]')].filter(shown);
      let field: Element | undefined;
      if (action.words === null) field = fields[0];
      else {
        const { exact, start } = matcher(action.words);
        const labelOf = (element: Element) => {
          const label = element.id ? document.querySelector(`label[for="${CSS.escape(element.id)}"]`) : null;
          const row = element.closest('label');
          return [
            element.getAttribute('aria-label') ?? '',
            element.getAttribute('placeholder') ?? '',
            label ? collapse((label as HTMLElement).innerText) : '',
            row ? collapse((row as HTMLElement).innerText) : '',
          ];
        };
        field = fields.find((element) => labelOf(element).some((name) => exact(name) || start(name)));
      }
      if (!field) return false;
      (field as HTMLElement).focus();
      if (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) field.select();
      else document.execCommand('selectAll');
      return true;
    }
    case 'shows': {
      // A pattern is tried on the text line by line, as shown, so that ^
      // and $ can mean a whole line; plain words on the text run together.
      if ('pattern' in action.words) return new RegExp(action.words.pattern, action.words.flags).test(document.body.innerText);
      return collapse(document.body.innerText).toLowerCase().includes(collapse(action.words.text).toLowerCase());
    }
    case 'reveal': {
      // The heading or line with these words, scrolled to the top of what
      // holds it. The innermost match is taken, so a section's title
      // rather than the whole page around it.
      const { exact, start } = matcher(action.words);
      const all = [...scope().querySelectorAll('h1, h2, h3, h4, h5, h6, legend, [role=heading], p, span, div')];
      const found =
        all.find((element) => {
          if (element.children.length > 0 && !/^H[1-6]$/.test(element.tagName)) return false;
          const name = collapse((element as HTMLElement).innerText ?? '');
          return exact(name) || start(name);
        }) ??
        // Or a group of controls with these words as its label.
        [...scope().querySelectorAll('[aria-label]')].find((element) => exact(element.getAttribute('aria-label') ?? ''));
      if (!found) return false;
      found.scrollIntoView({ block: 'start' });
      return true;
    }
    case 'rect': {
      const element = document.querySelector(action.selector);
      if (!element) return null;
      const { x, y, width, height } = element.getBoundingClientRect();
      return { x, y, width, height };
    }
    case 'inspect': {
      const describe = (element: Element) =>
        `${element.tagName.toLowerCase()}${element.getAttribute('role') ? `[role=${element.getAttribute('role')}]` : ''}.${String(element.getAttribute('class') ?? '').split(' ').slice(0, 2).join('.')}`;
      const busy = new Set<string>();
      for (const element of document.querySelectorAll('[role=progressbar], progress, [aria-busy=true]')) {
        if (shown(element)) busy.add(describe(element));
      }
      // Anything that turns or pulses for ever, such as a spinner.
      for (const animation of document.getAnimations()) {
        const target = (animation.effect as KeyframeEffect | null)?.target;
        const timing = animation.effect?.getTiming();
        if (target && timing?.iterations === Infinity && animation.playState === 'running' && shown(target)) {
          busy.add(describe(target));
        }
      }
      const errors = new Set<string>();
      for (const element of document.querySelectorAll('[role=alert]')) {
        const text = collapse((element as HTMLElement).innerText);
        if (text && shown(element)) errors.add(text);
      }
      // Only the words a person would see in the picture count: not those
      // scrolled out of a list, cut off by what holds them, or under a
      // dialog over the page.
      const lines: string[] = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let lastParent: Element | null = null;
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const words = collapse(node.textContent ?? '');
        const parent = node.parentElement;
        if (!words || !parent || !shown(parent)) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        let { left, top, right, bottom } = range.getBoundingClientRect();
        for (let box = parent.parentElement; box; box = box.parentElement) {
          if (getComputedStyle(box).overflow === 'visible') continue;
          const clip = box.getBoundingClientRect();
          left = Math.max(left, clip.left);
          top = Math.max(top, clip.top);
          right = Math.min(right, clip.right);
          bottom = Math.min(bottom, clip.bottom);
        }
        left = Math.max(left, 0);
        top = Math.max(top, 0);
        right = Math.min(right, innerWidth);
        bottom = Math.min(bottom, innerHeight);
        if (right - left < 2 || bottom - top < 2) continue;
        // Covered by a dialog it isn't part of, such as Settings over Home.
        const cover = document.elementFromPoint((left + right) / 2, (top + bottom) / 2)?.closest('[role=dialog], [aria-modal=true], dialog');
        if (cover && !cover.contains(parent)) continue;
        if (lastParent && (lastParent.contains(parent) || parent.contains(lastParent)) && lines.length > 0) lines[lines.length - 1] += ` ${words}`;
        else lines.push(words);
        lastParent = parent;
      }
      const text = lines.join('\n');
      for (const line of lines) {
        if (/^(error\b|something went wrong|couldn[’']t|could not|can[’']t be|failed\b|.* failed\.?$)/i.test(line)) errors.add(line);
        // Work going on that shows itself only in words, such as the
        // launcher listing files the first time it opens.
        if (/^Preparing\b|\bso far$/i.test(line)) busy.add(line);
      }
      return {
        text,
        width: innerWidth,
        height: innerHeight,
        busy: [...busy],
        errors: [...errors],
        dialogs: [...document.querySelectorAll('[role=dialog], [role=alertdialog], dialog[open]')]
          .filter(shown)
          .map((element) => (element as HTMLElement).innerText),
        empty: collapse(document.body.innerText).length === 0,
      };
    }
  }
}
