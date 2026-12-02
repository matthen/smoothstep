import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { editedSinceFormat, isEdited } from '../../editor/format';
import type { ShaderId } from '../../render/Renderer';
import { useFormatting } from './useFormatting';

// Formats by putting a space after each comma, and fails on code with "oops" in it.
vi.mock('../../editor/format', async importOriginal => ({
  ...await importOriginal<typeof import('../../editor/format')>(),
  formatCode: (code: string) => code.includes("oops") ? Promise.reject(new Error("oops")) :
    Promise.resolve(code.replaceAll(",", ", ")),
}));

const views: EditorView[] = [];
afterEach(() => {
  views.splice(0).forEach(view => view.destroy());
  window.localStorage.clear();
});

function editedView(doc: string): EditorView {
  const view = new EditorView({state: EditorState.create({doc: "", extensions: editedSinceFormat})});
  view.dispatch({changes: {from: 0, insert: doc}});
  views.push(view);
  return view;
}

describe("Format on save", () => {
  it("counts a tab as saved only once it's formatted, so a tab that failed is tried again next save", async () => {
    window.localStorage.setItem("smoothstep.formatOnSave", "on");
    const image = editedView("f(a,b);"), shared = editedView("oops(a,b);");
    const unedited = new EditorView({state: EditorState.create({doc: "g(a,b);", extensions: editedSinceFormat})});
    views.push(unedited);
    const tabs = new Map<ShaderId, EditorView>([["image", image], ["shared", shared], [0, unedited]]);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const {result} = renderHook(() => useFormatting({current: tabs}));

    await act(() => result.current.beforeSave());
    expect(image.state.doc.toString()).toBe("f(a, b);");
    expect(unedited.state.doc.toString()).toBe("g(a,b);");
    expect([isEdited(image), isEdited(shared), isEdited(unedited)]).toEqual([false, true, false]);
  });

  it("counts every tab as saved when it's off", async () => {
    const image = editedView("oops(a,b);");
    const {result} = renderHook(() => useFormatting({current: new Map([["image", image]])}));
    await act(() => result.current.beforeSave());
    expect(image.state.doc.toString()).toBe("oops(a,b);");
    expect(isEdited(image)).toBe(false);
  });
});
