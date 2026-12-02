// Formats GLSL with clang-format, given its format function, and checks that only the spacing changed.

export type ClangFormat = (code: string, filename: string, style: string) => string;

// A problem formatting code, with a message to show.
export class FormatError extends Error {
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

export function glslTokens(code: string): string[] {
  return Array.from(code.replace(/\\\n/g, " ").matchAll(TOKEN), m => m[0].replace(/\s+/g, " ").trim());
}

export function formatGlslWith(code: string, clangFormat: ClangFormat): string {
  const formatted = clangFormat(code, "shader.cc", GLSL_STYLE);
  const before = glslTokens(code), after = glslTokens(formatted);
  if (before.length !== after.length || before.some((token, i) => token !== after[i])) {
    throw new FormatError("Formatting would have changed more than the spacing, so the code is left as it was.");
  }
  return formatted;
}
