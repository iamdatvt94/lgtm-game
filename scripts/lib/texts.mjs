import { SyntaxKind } from 'typescript/ast';

/**
 * @typedef {import('typescript/ast').Node} Node
 * @typedef {{ line: number, text: string }} Found
 */

/** Attributes whose value a player reads or hears. */
const SPOKEN = new Set([
  'alt',
  'aria-description',
  'aria-label',
  'aria-placeholder',
  'aria-roledescription',
  'aria-valuetext',
  'label',
  'placeholder',
  'title',
]);

/** The same in every language. */
const NAMES = new Set(['LGTM', 'UTC']);

const hasWord = (/** @type {string} */ text) =>
  (text.replace(/&\w+;/g, ' ').match(/\p{L}{2,}/gu) ?? []).some((word) => !NAMES.has(word));

/** `Copied.` or `went well`, but not `useState`, `M0 4h8`, `.bar select` or `(pointer: coarse)`. */
const looksWritten = (/** @type {string} */ text) =>
  !/^[.#([]/.test(text) &&
  (/^\s*[A-Z][a-z]+([ .,:!?…]|$)/.test(text) || /[a-z]{2,}[,:]? [a-z]{2,}/.test(text));

/**
 * Finds text for players that is written in a component and not in src/ui/languages.
 * @param {import('typescript/sync').API} api
 * @param {string} file
 * @param {string} source
 * @returns {Found[]}
 */
export function findTexts(api, file, source) {
  // The parser decides between TypeScript and TSX by the file name.
  const lease = api.createSourceFile(`/${file}`, source);
  try {
    /** @type {Found[]} */
    const found = [];
    /**
     * @param {any} node
     * @param {'code' | 'shown' | 'hidden'} place `shown` is text that surely reaches the player, and
     *   `hidden` is text that surely does not.
     */
    const visit = (node, place) => {
      const isText =
        node.kind === SyntaxKind.JsxText ||
        node.kind === SyntaxKind.StringLiteral ||
        node.kind === SyntaxKind.NoSubstitutionTemplateLiteral ||
        node.kind === SyntaxKind.TemplateHead ||
        node.kind === SyntaxKind.TemplateMiddle ||
        node.kind === SyntaxKind.TemplateTail;
      if (isText) {
        const sure = place === 'shown' || node.kind === SyntaxKind.JsxText;
        if (place !== 'hidden' && (sure ? hasWord(node.text) : looksWritten(node.text)))
          found.push({
            line: source.slice(0, node.end).split('\n').length,
            text: node.text.trim().replace(/\s+/g, ' '),
          });
        return;
      }
      node.forEachChild((/** @type {any} */ child) => visit(child, placeOf(node, child, place)));
    };
    visit(lease.sourceFile, 'code');
    return found;
  } finally {
    lease.dispose();
  }
}

/**
 * @param {any} parent
 * @param {any} child
 * @param {'code' | 'shown' | 'hidden'} place
 * @returns {'code' | 'shown' | 'hidden'}
 */
function placeOf(parent, child, place) {
  switch (parent.kind) {
    case SyntaxKind.JsxAttribute: {
      const name = parent.name.text;
      if (SPOKEN.has(name)) return 'shown';
      if (name === 'className' || name === 'style') return 'hidden';
      // An element gets its text between its tags, but a component can get it in any attribute.
      const tag = parent.parent.parent.tagName;
      const isElement = tag.kind === SyntaxKind.Identifier && /^[a-z]/.test(tag.text);
      return isElement && !/^on[A-Z]/.test(name) ? 'hidden' : 'code';
    }
    case SyntaxKind.JsxElement:
    case SyntaxKind.JsxFragment:
      return child.kind === SyntaxKind.JsxExpression ? 'shown' : 'code';
    // Both sides of `{isOpen ? 'Close' : 'Open'}` are shown, and so is the text of `{has && 'Yes'}`.
    case SyntaxKind.ConditionalExpression:
      return child === parent.condition ? 'code' : place;
    case SyntaxKind.BinaryExpression:
      if (JOINS.has(parent.operatorToken.kind)) return place;
      // `box.className = …` and `box.style.font = …` set no text. Other operators compare.
      return ASSIGNS.has(parent.operatorToken.kind) && !/\.(className|style)\b/.test(left(parent))
        ? 'code'
        : 'hidden';
    case SyntaxKind.JsxExpression:
    case SyntaxKind.ParenthesizedExpression:
    case SyntaxKind.TemplateExpression:
    case SyntaxKind.TemplateSpan:
      return place;
    case SyntaxKind.ImportDeclaration:
    case SyntaxKind.ExportDeclaration:
    case SyntaxKind.LiteralType:
    case SyntaxKind.ThrowStatement:
      return 'hidden';
    // Errors are for developers.
    case SyntaxKind.NewExpression:
      return parent.expression.text === 'Error' ? 'hidden' : 'code';
    default:
      return place === 'hidden' ? 'hidden' : 'code';
  }
}

const left = (/** @type {any} */ assignment) => assignment.left.getText();

const ASSIGNS = new Set([
  SyntaxKind.EqualsToken,
  SyntaxKind.PlusEqualsToken,
  SyntaxKind.BarBarEqualsToken,
  SyntaxKind.AmpersandAmpersandEqualsToken,
  SyntaxKind.QuestionQuestionEqualsToken,
]);

const JOINS = new Set([
  SyntaxKind.AmpersandAmpersandToken,
  SyntaxKind.BarBarToken,
  SyntaxKind.QuestionQuestionToken,
  SyntaxKind.PlusToken,
]);
