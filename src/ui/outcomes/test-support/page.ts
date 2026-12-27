import { render, type ComponentChildren } from 'preact';
import { vi } from 'vitest';

/** A node with just what Preact needs, so that these tests need neither a browser nor a package. */
class FakeNode {
  readonly ownerDocument = { createElementNS, createTextNode };
  readonly namespaceURI = 'http://www.w3.org/1999/xhtml';
  readonly style = { setProperty() {} };
  readonly attributes: Record<string, unknown> = {};
  readonly listeners: Record<string, (event: object) => void> = {};
  readonly childNodes: FakeNode[] = [];
  parentNode: FakeNode | null = null;
  animations: Pick<Animation, 'finish'>[] = [];
  focus = vi.fn();

  constructor(
    readonly localName: string | null,
    public data = '',
  ) {}

  get nodeType() {
    return this.localName === null ? 3 : 1;
  }

  get firstChild() {
    return this.childNodes[0] ?? null;
  }

  get nextSibling(): FakeNode | null {
    const siblings = this.parentNode?.childNodes ?? [];
    return siblings[siblings.indexOf(this) + 1] ?? null;
  }

  get textContent(): string {
    return this.data + this.childNodes.map((child) => child.textContent).join('');
  }

  insertBefore(node: FakeNode, before: FakeNode | null) {
    node.remove();
    const index = before ? this.childNodes.indexOf(before) : this.childNodes.length;
    this.childNodes.splice(index, 0, node);
    node.parentNode = this;
    return node;
  }

  removeChild(node: FakeNode) {
    this.childNodes.splice(this.childNodes.indexOf(node), 1);
    node.parentNode = null;
  }

  remove() {
    this.parentNode?.removeChild(this);
  }

  setAttribute(name: string, value: unknown) {
    this.attributes[name] = value;
  }

  removeAttribute(name: string) {
    delete this.attributes[name];
  }

  addEventListener(type: string, listener: (event: object) => void) {
    this.listeners[type] = listener;
  }

  /** The real one leaves out the elements inside, unless it is asked for them. */
  getAnimations({ subtree = false } = {}): Pick<Animation, 'finish'>[] {
    const inside = this.childNodes.flatMap((child) => child.getAnimations({ subtree }));
    return subtree ? [...this.animations, ...inside] : this.animations;
  }

  /** Every element with this name, in the order of the page. */
  all(name: string): FakeNode[] {
    return this.childNodes.flatMap((child) => [
      ...(child.localName === name ? [child] : []),
      ...child.all(name),
    ]);
  }

  /** What a list of terms says under `name`, or `undefined` without that term. */
  under(name: string) {
    return this.all('dt').find((term) => term.textContent === name)?.nextSibling?.textContent;
  }
}

function createElementNS(_: string, name: string) {
  return new FakeNode(name);
}

function createTextNode(data: string) {
  return new FakeNode(null, data);
}

/** Shows `children` and returns the page. It stays up to date. */
export function show(children: ComponentChildren) {
  const page = new FakeNode('body');
  render(children, page as unknown as Element);
  return page;
}
