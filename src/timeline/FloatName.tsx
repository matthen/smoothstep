// An iFloat's name in the Timeline and Sliders tabs, which a double-click or its pencil renames in the code.
import { ActionIcon, Popover, Tooltip } from '@mantine/core';
import { useRef, useState } from 'react';
import { TbPencil } from 'react-icons/tb';

// Names the `row`th iFloat in the code, or clears its name for "", or says why it can't; with `apply`
// false, it only checks.
export type FloatRenamer = (row: number, name: string, apply: boolean) => string | null;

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
  // So the blur as the box goes doesn't rename again.
  const editing = useRef(false);
  const shown = name ?? `iFloat${row}`;

  const start = () => {
    editing.current = true;
    setDraft(name ?? "");
    setError(null);
  };
  const stop = () => {
    editing.current = false;
    setDraft(null);
    setError(null);
  };
  // Leaving the box drops a name that can't be used; Enter says why.
  const commit = (text: string, leaving: boolean) => {
    if (!editing.current || !onRename) {
      return;
    }
    const problem = text === (name ?? "") ? null : onRename(row, text, true);
    if (problem && !leaving) {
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
              aria-invalid={error !== null} spellCheck={false} autoComplete="off" size={Math.max(6, draft.length + 1)}
              autoFocus onFocus={event => event.currentTarget.select()}
              onChange={event => {
                setDraft(event.currentTarget.value);
                setError(null);
              }}
              onKeyDown={event => {
                // Kept from the timeline's and the app's shortcuts.
                event.stopPropagation();
                if (event.key === "Enter") {
                  event.preventDefault();
                  commit(event.currentTarget.value.trim(), false);
                } else if (event.key === "Escape") {
                  event.preventDefault();
                  stop();
                }
              }}
              onBlur={event => commit(event.currentTarget.value.trim(), true)}
            />
          </Popover.Target>
          <Popover.Dropdown className="floatNameError" role="alert">{error}</Popover.Dropdown>
        </Popover>
      </div>
    );
  }
  return (
    <div className={"floatNameEdit " + className}>
      <span
        className="floatNameText" title={name ? `iFloat${row}` : undefined}
        onDoubleClick={onRename && start}
      >
        {shown}
      </span>
      {onRename &&
        <Tooltip label="Rename (or double-click the name)" openDelay={300}>
          <ActionIcon className="renameFloat" size="xs" variant="subtle" color="gray" aria-label={`Rename ${shown}`} onClick={start}>
            <TbPencil />
          </ActionIcon>
        </Tooltip>}
    </div>
  );
}
