import { javascript } from '@codemirror/lang-javascript';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { unifiedMergeView } from '@codemirror/merge';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { tags } from '@lezer/highlight';

const ink = HighlightStyle.define([
  { tag: tags.keyword, color: '#14407f', fontWeight: '600' },
  { tag: [tags.string, tags.regexp, tags.number, tags.bool, tags.null], color: '#7d3208' },
  { tag: tags.comment, color: '#3a4a44', fontStyle: 'italic' },
]);

/** Shows a read-only unified diff and returns a function that removes it. */
export function mountDiff(parent: HTMLElement, before: string, after: string): () => void {
  const view = new EditorView({
    parent,
    state: EditorState.create({
      doc: after.trim(),
      extensions: [
        EditorState.readOnly.of(true),
        EditorView.editable.of(false),
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({ 'aria-label': 'Code changes', 'aria-readonly': 'true' }),
        javascript(),
        syntaxHighlighting(ink),
        unifiedMergeView({ original: before.trim(), mergeControls: false, gutter: false }),
      ],
    }),
  });
  return () => view.destroy();
}
