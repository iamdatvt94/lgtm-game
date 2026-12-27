import type { Page } from '@playwright/test';

/** One text that is too close in colour to what is behind it. */
export interface Faint {
  text: string;
  ratio: number;
}

/**
 * The contrast of every visible text, as WCAG 2 computes it, from the colours that the page really
 * has. Behind a text are the backgrounds of the elements around it. In a drawing it is also every shape
 * that was drawn there before. Returns what is too faint, and how many texts it looked at.
 */
export const measureContrast = (page: Page): Promise<{ count: number; faint: Faint[] }> =>
  page.evaluate(() => {
    type Colour = [red: number, green: number, blue: number, alpha: number];

    const pen = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!;
    /** The browser knows every way to write a colour. */
    const parse = (css: string): Colour => {
      pen.clearRect(0, 0, 1, 1);
      pen.fillStyle = css;
      pen.fillRect(0, 0, 1, 1);
      const [red, green, blue, alpha] = pen.getImageData(0, 0, 1, 1).data;
      return [red!, green!, blue!, alpha! / 255];
    };
    const over = ([r, g, b, alpha]: Colour, below: Colour): Colour => {
      const mix = (top: number, bottom: number) => top * alpha + bottom * (1 - alpha);
      return [mix(r, below[0]), mix(g, below[1]), mix(b, below[2]), 1];
    };
    const luminance = (colour: Colour) => {
      const [red, green, blue] = colour.map((part) => {
        const share = part / 255;
        return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
    };

    const ancestorsOf = (element: Element) => {
      const all: Element[] = [];
      for (let next: Element | null = element; next; next = next.parentElement) all.push(next);
      return all;
    };

    /** The shapes of the drawing under the middle of `text`, the lowest first. */
    const shapesUnder = (text: Element): Colour[] => {
      const svg = text.closest('svg');
      if (!svg) return [];
      const { x, y, width, height } = text.getBoundingClientRect();
      return [...svg.querySelectorAll<SVGGeometryElement>('rect, path, circle, polygon')]
        .filter((shape) => {
          const isBefore = shape.compareDocumentPosition(text) & Node.DOCUMENT_POSITION_FOLLOWING;
          const matrix = shape.getScreenCTM();
          if (!isBefore || !matrix || getComputedStyle(shape).fill === 'none') return false;
          const middle = new DOMPoint(x + width / 2, y + height / 2);
          return shape.isPointInFill(middle.matrixTransform(matrix.inverse()));
        })
        .map((shape) => {
          const { fill, fillOpacity } = getComputedStyle(shape);
          const [red, green, blue, alpha] = parse(fill);
          return [red, green, blue, alpha * Number(fillOpacity)];
        });
    };

    const faint: { text: string; ratio: number }[] = [];
    let count = 0;
    const texts: [text: string, element: Element, place: Element | Range][] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      texts.push([walker.currentNode.nodeValue!, walker.currentNode.parentElement!, range]);
    }
    // What stands in a field is not a node of the page.
    for (const field of document.querySelectorAll<HTMLInputElement>('input, textarea'))
      texts.push([field.value || field.placeholder, field, field]);
    for (const [written, element, place] of texts) {
      const text = written.trim();
      const { width, height } = place.getBoundingClientRect();
      const isSeen =
        element.checkVisibility({ visibilityProperty: true, opacityProperty: true }) &&
        width > 1 &&
        height > 1 &&
        // Text for screen readers only is cut away by one of these.
        !ancestorsOf(element).some((node) => getComputedStyle(node).clipPath === 'inset(50%)');
      if (!text || !isSeen) continue;
      count++;

      const around = ancestorsOf(element);
      const papers = around.map((node) => parse(getComputedStyle(node).backgroundColor)).reverse();
      const behind = [...papers, ...shapesUnder(element)].reduce(
        (below, top) => over(top, below),
        [255, 255, 255, 1],
      );
      const style = getComputedStyle(element);
      const drawn = element instanceof SVGGraphicsElement ? element : null;
      const [red, green, blue, alpha] = parse(drawn ? style.fill : style.color);
      const opacity = around.reduce((all, node) => all * Number(getComputedStyle(node).opacity), 1);
      const ink = over([red, green, blue, alpha * opacity], behind);
      const [dark, light] = [luminance(ink), luminance(behind)].sort((a, b) => a - b);
      const ratio = (light! + 0.05) / (dark! + 0.05);

      const scale = drawn?.getScreenCTM()?.a ?? 1;
      const size = parseFloat(style.fontSize) * scale;
      const isLarge = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      if (ratio < (isLarge ? 3 : 4.5)) faint.push({ text, ratio: Math.round(ratio * 100) / 100 });
    }
    return { count, faint };
  });
