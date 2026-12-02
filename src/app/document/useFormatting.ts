// Formatting the code: Shift-Alt-F and File → Format code format the open tab, and Format on save, a setting kept
// in this browser, formats the tabs edited since the last save.
import type { EditorView } from '@codemirror/view';
import { notifications } from '@mantine/notifications';
import { useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';

import { applyFormatted, formatCode, formatProblem, isEdited, setUnedited } from '../../editor/format';
import { shaderName } from '../../editor/ShaderTabs';
import type { ShaderId } from '../../render/Renderer';

const KEY = "smoothstep.formatOnSave";

// Off unless it's been turned on here. Storage can be blocked, in which case it stays off.
function storedFormatOnSave(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
}

function storeFormatOnSave(on: boolean) {
  try {
    if (on) {
      window.localStorage.setItem(KEY, "on");
    } else {
      window.localStorage.removeItem(KEY);
    }
  } catch {
    // Not stored, so it's off next time.
  }
}

export function useFormatting(editorViews: RefObject<Map<ShaderId, EditorView>>) {
  const [formatOnSave, setFormatOnSaveState] = useState(storedFormatOnSave);

  const setFormatOnSave = (on: boolean) => {
    storeFormatOnSave(on);
    setFormatOnSaveState(on);
  };

  // Says whether the tab's code was formatted: not if it failed, or was typed in while the formatter loaded.
  const formatTab = async (tab: ShaderId): Promise<boolean> => {
    const view = editorViews.current.get(tab);
    if (!view) {
      return false;
    }
    const before = view.state.doc.toString();
    try {
      const after = await formatCode(before, tab === "canvas" ? "javascript" : "glsl");
      // Synchronously, so a save straight after has the formatted code.
      return flushSync(() => applyFormatted(view, before, after));
    } catch (error) {
      console.warn(error);
      notifications.show({
        id: "format", color: "red", autoClose: 5000, title: `Couldn't format ${shaderName(tab)}`,
        message: formatProblem(error),
      });
      return false;
    }
  };

  // Before a save: formats the tabs edited since the last one, when Format on save is on, and counts them as saved.
  // A tab that didn't format still counts as edited, so the next save tries again.
  const beforeSave = async () => {
    const views = [...editorViews.current];
    const edited = formatOnSave ? views.filter(([, view]) => isEdited(view)) : [];
    const formatted = await Promise.all(edited.map(([tab]) => formatTab(tab)));
    const unformatted = new Set(edited.filter((_, i) => !formatted[i]).map(([tab]) => tab));
    views.filter(([tab]) => !unformatted.has(tab)).forEach(([, view]) => setUnedited(view));
  };

  return {formatOnSave, setFormatOnSave, formatTab, beforeSave};
}
