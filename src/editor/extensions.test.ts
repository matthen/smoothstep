import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { editorExtensions } from './extensions';

let view: EditorView | null = null;
afterEach(() => view?.destroy());

describe('Shift-Alt-F', () => {
  it("formats on a Mac, where Shift-Option-F's key is Ï, without typing it", () => {
    const onFormat = vi.fn();
    view = new EditorView({
      parent: document.body,
      state: EditorState.create({doc: 'x', extensions: editorExtensions({onBuild: vi.fn(), onSave: vi.fn(), onFormat})}),
    });
    const event = new KeyboardEvent('keydown', {key: 'Ï', code: 'KeyF', shiftKey: true, altKey: true, bubbles: true,
      cancelable: true});
    view.contentDOM.dispatchEvent(event);
    expect(onFormat).toHaveBeenCalledOnce();
    expect(event.defaultPrevented).toBe(true);
  });
});
