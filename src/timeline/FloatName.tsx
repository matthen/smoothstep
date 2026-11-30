// An iFloat's name in the Timeline and Sliders tabs, which a click renames in the code.
import { Popover } from '@mantine/core';
import { useState } from 'react';

// Names the `row`th iFloat in the code, or clears its name for "", or says why it can't.
export type FloatRenamer = (row: number, name: string) => string | null;

interface Props {
  row: number;
  // Its #define name, if it has one.
  name: string | null;
  className?: string;
  onRename?: FloatRenamer;
}

export default function FloatName({row, name, className = "", onRename}: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shown = name ?? `iFloat${row}`;

  const start = () => {
    setDraft(name ?? "");
    setError(null);
  };
  const stop = () => {
    setDraft(null);
    setError(null);
  };
  const commit = (text: string) => {
    const problem = text === (name ?? "") || !onRename ? null : onRename(row, text);
    if (problem) {
      setError(problem);
    } else {
      stop();
    }
  };

  if (draft !== null) {
    return (
      <div className={"floatNameEdit editing " + className}>
        <Popover opened={error !== null} position="bottom-start" withArrow arrowPosition="side" shadow="md">
          <Popover.Target>
            <input
              className="floatNameInput" value={draft} placeholder={`iFloat${row}`} aria-label={`Name for iFloat${row}`}
              aria-invalid={error !== null} spellCheck={false} autoComplete="off"
              // As wide as its text (the font is monospaced), so the column doesn't jump when it opens.
              style={{width: `calc(${(draft || `iFloat${row}`).length}ch + 10px)`}}
              autoFocus onFocus={event => event.currentTarget.select()}
              onChange={event => {
                setDraft(event.currentTarget.value);
                setError(null);
              }}
              onKeyDown={event => {
                // The timeline's shortcuts skip inputs; Escape mustn't also leave the full view.
                if (event.key === "Enter") {
                  event.preventDefault();
                  commit(event.currentTarget.value.trim());
                } else if (event.key === "Escape") {
                  event.preventDefault();
                  event.stopPropagation();
                  stop();
                }
              }}
              // Only Enter renames, as with F2 in the editor.
              onBlur={stop}
            />
          </Popover.Target>
          <Popover.Dropdown className="floatNameError" role="alert">{error}</Popover.Dropdown>
        </Popover>
      </div>
    );
  }
  if (!onRename) {
    return (
      <div className={"floatNameEdit " + className}>
        <span className="floatNameText" title={name ? `iFloat${row}` : undefined}>{shown}</span>
      </div>
    );
  }
  return (
    <div className={"floatNameEdit " + className}>
      <button
        type="button" className="floatNameText" title={name ? `iFloat${row}` : undefined}
        aria-label={`Rename ${shown}`} onClick={start}
      >
        {shown}
      </button>
    </div>
  );
}
