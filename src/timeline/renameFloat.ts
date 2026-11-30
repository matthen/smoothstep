// Naming an iFloat from the timeline: adding, renaming or removing the #define that names it, in the GLSL tabs.
import { isolateHistory } from '@codemirror/commands';
import { nameAt } from '../editor/glslDefinitions';
import { isInputName } from '../editor/glslLanguage';
import { afterDotProblem, findReferences, isGlslWord, isValidName, renameProblem, targetAt, type Source } from '../editor/glslReferences';
import { tabAnalysis, type CodeTab } from '../editor/goToDefinition';
import { floatDefines } from './names';

interface CodeEdit {
  source: Source;
  from: number;
  to: number;
  insert: string;
}

export type FloatRename = { problem: string } | { edits: CodeEdit[] };

// Why `name` can't name an iFloat anywhere, or null.
function nameProblem(name: string): string | null {
  if (!isValidName(name)) return 'A name has letters, digits and _, and starts with a letter or _.';
  if (isInputName(name)) return `${name} is already one of the inputs.`;
  if (isGlslWord(name)) return `${name} is part of GLSL.`;
  return null;
}

// Whether `line` is only comment, given whether a block comment is open at its start, and whether one is open at its end.
function commentLine(line: string, inBlock: boolean): { comment: boolean; inBlock: boolean } {
  let rest = line;
  for (;;) {
    if (inBlock) {
      const end = rest.indexOf('*/');
      if (end < 0) return { comment: true, inBlock: true };
      rest = rest.slice(end + 2);
    }
    rest = rest.trimStart();
    if (rest === '' || rest.startsWith('//')) return { comment: true, inBlock: false };
    if (!rest.startsWith('/*')) return { comment: false, inBlock: false };
    rest = rest.slice(2);
    inBlock = true;
  }
}

// Where a new #define goes: after the code's opening comments and any #defines straight after them.
export function defineInsertion(code: string, define: string): { at: number; insert: string } {
  const lines = code.split('\n');
  const isDefine = (line: string | undefined) => line !== undefined && /^\s*#\s*define\b/.test(line);
  let first = 0;
  let afterComments = 0;
  // The line the open block comment starts on.
  let opened = 0;
  for (let inBlock = false; first < lines.length; first++) {
    const line = lines[first]!;
    if (!inBlock && line.trim() === '') continue;
    const next = commentLine(line, inBlock);
    if (!next.comment) {
      // Code after a block comment ends on its line: the define goes before the comment.
      if (inBlock) afterComments = opened;
      break;
    }
    if (!inBlock && next.inBlock) opened = first;
    inBlock = next.inBlock;
    afterComments = first + 1;
  }
  let line = afterComments;
  const defines = isDefine(lines[first]);
  if (defines) {
    for (line = first; isDefine(lines[line]); line++) {
      while (lines[line]!.endsWith('\\') && line + 1 < lines.length) line++;
    }
  }
  const at = lines.slice(0, line).reduce((sum, l) => sum + l.length + 1, 0);
  if (at > code.length) return { at: code.length, insert: (code === '' ? '' : '\n') + define + '\n' };
  // Code straight after a new first line gets a blank line between.
  const codeNext = line === 0 && !defines && (lines[0]?.trim() ?? '') !== '';
  return { at, insert: define + (codeNext ? '\n\n' : '\n') };
}

// The line at `pos`, with the blank line after it when it's on its own between blank lines, as an added #define is.
function lineRemoval(code: string, pos: number): { from: number; to: number } {
  const from = code.lastIndexOf('\n', pos - 1) + 1;
  const end = code.indexOf('\n', pos);
  if (end < 0) return { from, to: code.length };
  const alone = from === 0 || /\n[ \t]*\n$/.test(code.slice(0, from));
  const blank = /^[ \t]*\n/.exec(code.slice(end + 1));
  return { from, to: end + 1 + (alone && blank ? blank[0].length : 0) };
}

// The uses of `iFloat<row>` in `source`'s code, leaving out comments.
const inputUses = (source: Source, row: number) => source.analysis.tokens.filter((t) => t.text === `iFloat${row}`);

// The edits that name the `row`th iFloat `name` in every GLSL tab, or clear its name when `name` is empty.
// `sources` are the GLSL tabs, with the image last: a new #define goes in the shared tab, if there is one,
// or else in each tab that uses the iFloat, or else the image.
export function renameFloat(sources: Source[], row: number, name: string): FloatRename {
  const input = `iFloat${row}`;
  if (name === input) name = '';
  const defines = sources.flatMap((source) =>
    floatDefines(source.analysis.code).filter((d) => d.row === row).map((define) => ({ source, define })));
  const edits: CodeEdit[] = [];

  if (defines.length > 0) {
    // Given one name, #defines with different bodies would be a macro defined twice.
    const other = defines.find((d) => d.define.body !== defines[0]!.define.body);
    if (name !== '' && other) {
      const ids = [...new Set([defines[0]!.source.id, other.source.id])];
      return { problem: `${input} has different #defines in ${ids.join(' and ')}.` };
    }
    for (const { source, define } of defines) {
      if (define.name === name) continue;
      const target = targetAt(sources, source, define.from);
      if (!target) continue;
      if (name !== '') {
        const problem = nameProblem(name) ?? renameProblem(target, name, sources);
        if (problem) return { problem };
      }
      for (const r of findReferences(target)) {
        // A shared #define's uses, found once for each tab that also defines the name.
        if (edits.some((e) => e.source === r.source && e.from === r.from)) continue;
        if (name === '' && r.source === source && r.from === define.from) {
          edits.push({ source, ...lineRemoval(source.analysis.code, define.from), insert: '' });
        } else {
          edits.push({ source: r.source, from: r.from, to: r.to, insert: name || input });
        }
      }
    }
    return { edits };
  }

  if (name === '') return { edits };
  const problem = nameProblem(name);
  if (problem) return { problem };
  for (const source of sources) {
    const { analysis } = source;
    if (analysis.declarations.some((d) => d.name === name) ||
      analysis.tokens.some((t) => t.text === name && nameAt(analysis, t.from)?.from === t.from)) {
      return { problem: `${name} is already a name in ${source.id}.` };
    }
  }
  const shared = sources.find((s) => s.shared);
  const users = sources.filter((s) => !s.shared && inputUses(s, row).length > 0);
  const homes = shared ? [shared] : users.length > 0 ? users : sources.slice(-1);
  const dotProblem = afterDotProblem(name, shared ? sources : homes);
  if (dotProblem) return { problem: dotProblem };
  for (const home of homes) {
    const { at, insert } = defineInsertion(home.analysis.code, `#define ${name} ${input}`);
    edits.push({ source: home, from: at, to: at, insert });
    // The shared tab goes at the top of every other tab, so they can all use the name.
    for (const source of home === shared ? sources : [home]) {
      for (const t of inputUses(source, row)) edits.push({ source, from: t.from, to: t.to, insert: name });
    }
  }
  return { edits };
}

// Names an iFloat in the code tabs' editors, as one undo step in each tab changed, saying whether it changed
// any code, or says why it can't.
export function applyFloatRename(tabs: CodeTab[], row: number, name: string): { problem: string } | { changed: boolean } {
  const sources = tabs.map((t): Source => ({ id: t.name, analysis: tabAnalysis(t.view.state), shared: t.shared }));
  const result = renameFloat(sources, row, name);
  if ('problem' in result) return result;
  for (const [i, source] of sources.entries()) {
    const changes = result.edits.filter((e) => e.source === source).map(({ from, to, insert }) => ({ from, to, insert }));
    if (changes.length === 0) continue;
    tabs[i]!.view.dispatch({ changes, userEvent: 'rename', annotations: isolateHistory.of('full') });
  }
  return { changed: result.edits.length > 0 };
}
