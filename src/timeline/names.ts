// Names the code gives the timeline's variables, as in `#define radius iFloat1`, by row.

// One `#define name iFloatN` line, with where its name is, and its body without spaces, as `(iFloat1)`.
export interface FloatDefine {
  row: number;
  name: string;
  from: number;
  to: number;
  body: string;
}

// The code with its comments' characters, other than newlines, made spaces, so offsets stay the same.
function blankComments(code: string): string {
  return code.replace(/\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)/g, comment => comment.replace(/[^\n]/g, " "));
}

export function floatDefines(code: string): FloatDefine[] {
  const pattern = /^([ \t]*#[ \t]*define[ \t]+)(\w+)[ \t]+(\(?[ \t]*iFloat(\d+)[ \t]*\)?)[ \t]*$/gm;
  return [...blankComments(code).matchAll(pattern)].map(match => {
    const from = match.index + match[1]!.length;
    return {row: Number(match[4]), name: match[2]!, from, to: from + match[2]!.length, body: match[3]!.replace(/\s/g, "")};
  });
}

// The first name wins when a variable has more than one.
export function floatNames(code: string, count = 16): (string | null)[] {
  const names: (string | null)[] = Array.from({length: count}, () => null);
  for (const {row, name} of floatDefines(code)) {
    if (row < count && names[row] === null) {
      names[row] = name;
    }
  }
  return names;
}
