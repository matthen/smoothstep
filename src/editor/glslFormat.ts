// Formats GLSL with clang-format, given its format function, and checks that only the spacing changed.

export type ClangFormat = (code: string, filename: string, style: string) => string;

// A problem formatting code, with a message to show. format.ts knows it by its name.
class FormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FormatError";
  }
}

// GLSL read as C++: 4-space indents, 120 columns, braces on the same line, nothing reordered or rewrapped.
const GLSL_STYLE = JSON.stringify({
  BasedOnStyle: "LLVM",
  IndentWidth: 4,
  ColumnLimit: 120,
  Standard: "Latest",
  SortIncludes: "Never",
  ReflowComments: false,
  IndentCaseLabels: true,
  AlignEscapedNewlines: "Left",
  AllowShortFunctionsOnASingleLine: "Empty",
  AllowShortIfStatementsOnASingleLine: "WithoutElse",
  AllowShortLoopsOnASingleLine: true,
  // So `uniform Block { ... } name;` keeps its name after the brace, as a struct does.
  Macros: ["uniform=struct"],
});

// GLSL's tokens, so formatting can be checked to change nothing else. A comment counts as one token, whatever
// its spacing, and a #define keeps whether a bracket follows its name straight away, which makes it take arguments.
const TOKEN = new RegExp([
  /\/\/[^\n]*/, /\/\*[\s\S]*?\*\//, /#\s*define\s+\w+\(?/,
  /(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?\w*/, /\w+/,
  /<<=|>>=|\+\+|--|<<|>>|<=|>=|==|!=|&&|\|\||\^\^|[-+*/%&|^]=/, /\S/,
].map(part => part.source).join("|"), "g");

interface Token {
  text: string;
  index: number;
}

// Line continuations become two spaces, so each token's index is still its place in the code.
function tokensAt(code: string): Token[] {
  return Array.from(code.replace(/\\\n/g, "  ").matchAll(TOKEN), m => ({
    text: m[0].replace(/\s+/g, " ").trim().replace(/^# /, "#"), index: m.index,
  }));
}

export function glslTokens(code: string): string[] {
  return tokensAt(code).map(token => token.text);
}

// clang-format reads GLSL's `^^` as two `^`s and spaces `b ^^ c` as `b ^ ^c`, so it's swapped for C++'s `<=>`,
// which is spaced as a binary operator, then swapped back. Code that already has a `<=>` isn't valid GLSL.
const XOR = "^^", STAND_IN = "<=>";

function clangFormatGlsl(code: string, clangFormat: ClangFormat): string {
  const swap = code.includes(XOR) && !code.includes(STAND_IN);
  const formatted = clangFormat(swap ? code.replaceAll(XOR, STAND_IN) : code, "shader.cc", GLSL_STYLE);
  return swap ? formatted.replaceAll(STAND_IN, XOR) : formatted;
}

export function formatGlslWith(code: string, clangFormat: ClangFormat): string {
  const formatted = clangFormatGlsl(code, clangFormat);
  const before = tokensAt(code), after = glslTokens(formatted);
  const differs = before.findIndex((token, i) => token.text !== after[i]);
  if (differs >= 0 || before.length !== after.length) {
    const at = before[differs >= 0 ? differs : Math.min(before.length, after.length) - 1];
    const line = at ? ` on line ${code.slice(0, at.index).split("\n").length}` : "";
    throw new FormatError(`Formatting would have changed more than the spacing${line}, so the code is left as it was.`);
  }
  return formatted;
}
