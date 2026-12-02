// The changes that turn one text into another, kept small so the cursor and undo history follow them.

export interface TextChange {
  from: number;
  to: number;
  insert: string;
}

interface Token {
  text: string;
  from: number;
  to: number;
}

// Beyond this many differing tokens the diff gets slow, so tokens are paired by place or the differing middle replaced.
const MAX_EDITS = 1000;

function tokens(text: string): Token[] {
  return Array.from(text.matchAll(/\w+|[^\s\w]/g), m => ({text: m[0], from: m.index, to: m.index + m[0].length}));
}

// Myers' diff of two token lists: the index pairs of the tokens they share, in order, or null if too far apart.
function matchedTokens(a: readonly string[], b: readonly string[]): [number, number][] | null {
  const n = a.length, m = b.length, offset = MAX_EDITS + 1;
  const v = new Int32Array(2 * offset + 1);
  const trace: Int32Array[] = [];
  for (let d = 0; d <= MAX_EDITS; d++) {
    trace.push(v.slice());
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[offset + k - 1]! < v[offset + k + 1]!) ? v[offset + k + 1]! : v[offset + k - 1]! + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) {
        x++;
        y++;
      }
      v[offset + k] = x;
      if (x >= n && y >= m) {
        return backtrack(trace, offset, n, m, a, b);
      }
    }
  }
  return null;
}

function backtrack(
  trace: Int32Array[], offset: number, n: number, m: number, a: readonly string[], b: readonly string[],
): [number, number][] {
  const pairs: [number, number][] = [];
  let x = n, y = m;
  for (let d = trace.length - 1; d >= 0; d--) {
    const v = trace[d]!;
    const k = x - y;
    const prevK = k === -d || (k !== d && v[offset + k - 1]! < v[offset + k + 1]!) ? k + 1 : k - 1;
    const prevX = d === 0 ? 0 : v[offset + prevK]!;
    const prevY = prevX - prevK;
    while (x > prevX && y > prevY && a[x - 1] === b[y - 1]) {
      pairs.push([--x, --y]);
    }
    if (d > 0) {
      x = prevX;
      y = prevY;
    }
  }
  return pairs.reverse();
}

// Too far apart to diff, but with as many tokens, as when every string's quotes change: pairs the tokens by place,
// so the cursor still follows them.
function sameTokensInPlace(a: readonly Token[], b: readonly Token[]): [number, number][] | null {
  return a.length === b.length ? a.flatMap((token, i) => token.text === b[i]!.text ? [[i, i] as [number, number]] : []) :
    null;
}

// The changes from `before` to `after`: each run of text between two tokens they share that differs.
export function textChanges(before: string, after: string): TextChange[] {
  if (before === after) {
    return [];
  }
  const a = tokens(before), b = tokens(after);
  const pairs = matchedTokens(a.map(t => t.text), b.map(t => t.text)) ?? sameTokensInPlace(a, b);
  if (!pairs) {
    let start = 0, end = 0;
    while (start < before.length && before[start] === after[start]) start++;
    while (end < before.length - start && end < after.length - start &&
      before[before.length - 1 - end] === after[after.length - 1 - end]) end++;
    return [{from: start, to: before.length - end, insert: after.slice(start, after.length - end)}];
  }
  const changes: TextChange[] = [];
  let fromA = 0, fromB = 0;
  for (const [i, j] of [...pairs, [a.length, b.length] as const]) {
    const toA = i < a.length ? a[i]!.from : before.length;
    const toB = j < b.length ? b[j]!.from : after.length;
    if (before.slice(fromA, toA) !== after.slice(fromB, toB)) {
      changes.push({from: fromA, to: toA, insert: after.slice(fromB, toB)});
    }
    fromA = i < a.length ? a[i]!.to : before.length;
    fromB = j < b.length ? b[j]!.to : after.length;
  }
  return changes;
}
