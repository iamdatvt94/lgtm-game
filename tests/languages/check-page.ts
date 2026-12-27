import { expect, type Page } from '@playwright/test';

/** Text that is neither in the marks of the made-up language nor said to be English. */
export async function expectTranslated(page: Page) {
  const company = await page.locator('.bar .company').innerText();
  const left = await page.evaluate((name) => {
    const body = document.body.cloneNode(true) as HTMLElement;
    // The lanes and drawings mix words with values. Tests of their own cover the words.
    for (const part of body.querySelectorAll('script, style, noscript, option, svg, [lang="en"]'))
      part.remove();
    const spoken = [
      ...body.querySelectorAll('[aria-label], [title], [alt], [placeholder]'),
    ].flatMap((element) =>
      ['aria-label', 'title', 'alt', 'placeholder'].map((key) => element.getAttribute(key) ?? ''),
    );
    const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    const texts: string[] = [];
    while (walker.nextNode()) texts.push(walker.currentNode.textContent!);
    const outside = (text: string) => {
      let rest = text;
      while (/⟦[^⟦⟧]*⟧/.test(rest)) rest = rest.replace(/⟦[^⟦⟧]*⟧/g, ' ');
      return rest.replaceAll(name, ' ').replace(/\bLGTM\b/g, ' ');
    };
    return [outside(texts.join(' ')), ...spoken.map(outside)]
      .flatMap((text) => text.split(/\s{2,}/))
      .filter((text) => /\p{L}/u.test(text));
  }, company);
  expect(left).toEqual([]);
}

/** Every text is inside the page, and inside the parts that would cut it off. */
export async function expectFits(page: Page) {
  const outside = await page.evaluate(() => {
    const found: string[] = [];
    const page = document.documentElement;
    if (page.scrollWidth > page.clientWidth) found.push(`The page is ${page.scrollWidth} px wide.`);
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (!node.textContent!.trim() || !node.parentElement!.checkVisibility()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const box = range.getBoundingClientRect();
      if (box.width === 0) continue;
      let [left, right] = [0, page.clientWidth];
      for (
        let part = node.parentElement;
        part && part !== document.body;
        part = part.parentElement
      ) {
        const { overflowX } = getComputedStyle(part);
        const frame = part.getBoundingClientRect();
        // Only for screen readers, or the player can scroll to it.
        if (frame.width <= 1 || overflowX === 'auto' || overflowX === 'scroll') {
          [left, right] = [-Infinity, Infinity];
          break;
        }
        if (overflowX === 'hidden' || overflowX === 'clip' || part.matches('button, select, svg')) {
          left = Math.max(left, frame.left);
          right = Math.min(right, frame.right);
        }
      }
      if (box.left < left - 1 || box.right > right + 1)
        found.push(
          `${node.textContent!.trim().slice(0, 60)} (${node.parentElement!.outerHTML.slice(0, 60)}): ${Math.round(box.left)} to ${Math.round(box.right)} in ${Math.round(left)} to ${Math.round(right)}`,
        );
    }
    return found;
  });
  expect(outside).toEqual([]);
}
