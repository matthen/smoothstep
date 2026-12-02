// Formatting a code tab: loads its language's formatter on first use, and puts the result in the editor as the
// small changes that make it, in one undo step. Also tracks whether a tab has been edited since it was formatted.
import { isolateHistory } from '@codemirror/commands';
import { Annotation, StateEffect, StateField, Transaction } from '@codemirror/state';
import type { EditorView } from '@codemirror/view';

import type { EditorLanguage } from './extensions';
import { FormatError } from './glslFormat';
import { textChanges } from './textDiff';

const formatEdit = Annotation.define<boolean>();
const markUnedited = StateEffect.define();

// Whether the code has changed since it was last formatted or counted as saved.
export const editedSinceFormat = StateField.define<boolean>({
  create: () => false,
  update: (edited, tr) =>
    tr.annotation(formatEdit) || tr.effects.some(effect => effect.is(markUnedited)) ? false : edited || tr.docChanged,
});

export function isEdited(view: EditorView): boolean {
  return view.state.field(editedSinceFormat, false) ?? false;
}

export function setUnedited(view: EditorView) {
  view.dispatch({effects: markUnedited.of(null)});
}

export async function formatCode(code: string, language: EditorLanguage): Promise<string> {
  return language === "javascript" ? (await import('./formatJavaScript')).formatJavaScript(code) :
    (await import('./formatGlsl')).formatGlsl(code);
}

// Puts `after`, the formatted `before`, in the view, unless its code changed while formatting. Says whether it did.
export function applyFormatted(view: EditorView, before: string, after: string): boolean {
  if (view.state.doc.toString() !== before) {
    return false;
  }
  view.dispatch({
    changes: textChanges(before, after),
    annotations: [formatEdit.of(true), isolateHistory.of("full"), Transaction.userEvent.of("format")],
  });
  return true;
}

// A short reason formatting failed: Prettier's syntax errors say where, and anything else is the formatter not loading.
export function formatProblem(error: unknown): string {
  if (error instanceof FormatError) {
    return error.message;
  }
  if (error instanceof SyntaxError || (error instanceof Error && "loc" in error)) {
    return "There's a syntax error: " + error.message.split("\n")[0]!;
  }
  return "The formatter couldn't load. Check your connection and try again.";
}
