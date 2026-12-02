// The libraries a Canvas2D layer can use, and the `import` lines that ask for them. The files are
// in public/libs/, made by tools/buildLayerAssets.mjs.
import type { LineError } from '../lib/types';

interface Library {
  // What it's imported as, which is also its file's name in public/libs/.
  name: string;
  title: string;
  url: string;
  licence: string;
  // What it's for, and a line that imports it, for Help.
  about: string;
  example: string;
}

export const LIBRARIES: readonly Library[] = [
  {name: "planck", title: "planck.js", url: "https://piqnt.com/planck.js/", licence: "MIT",
    about: "2D physics (a JavaScript Box2D)", example: "import planck from 'planck';"},
  {name: "matter-js", title: "matter.js", url: "https://brm.io/matter-js/", licence: "MIT",
    about: "2D physics", example: "import Matter from 'matter-js';"},
  {name: "simplex-noise", title: "simplex-noise", url: "https://github.com/jwagner/simplex-noise.js", licence: "MIT",
    about: "Smooth noise in 2D, 3D and 4D", example: "import { createNoise2D } from 'simplex-noise';"},
  {name: "d3-delaunay", title: "d3-delaunay", url: "https://github.com/d3/d3-delaunay", licence: "ISC",
    about: "Delaunay triangulations and Voronoi diagrams", example: "import { Delaunay } from 'd3-delaunay';"},
];

// Other names people write for them.
const ALIASES: Record<string, string> = {
  "planck-js": "planck", "planck.js": "planck", "matter": "matter-js", "matter.js": "matter-js",
};

function libraryNamed(name: string): Library | undefined {
  const known = ALIASES[name.toLowerCase()] ?? name.toLowerCase();
  return LIBRARIES.find(library => library.name === known);
}

export interface ParsedImports {
  // The code with each import line turned into a line that reads the library, so line numbers hold.
  code: string;
  // The libraries to put in the worker, by name.
  libraries: string[];
  errors: LineError[];
}

const NAME = "[A-Za-z_$][\\w$]*";
export const IMPORT_LINE = /^\s*import\s+(?:(.+?)\s+from\s+)?(["'])([^"']*)\2\s*;?\s*(?:\/\/.*)?$/;
const DEFAULT_CLAUSE = new RegExp(`^(${NAME})$`);
const NAMESPACE_CLAUSE = new RegExp(`^\\*\\s*as\\s+(${NAME})$`);
const NAMED_ONE = `${NAME}(?:\\s+as\\s+${NAME})?`;
const NAMED_CLAUSE = new RegExp(`^\\{\\s*((?:${NAMED_ONE}(?:\\s*,\\s*${NAMED_ONE})*\\s*,?)?)\\s*\\}$`);

// What an import clause, like `planck`, `* as planck` or `{Delaunay, Voronoi as V}`, declares.
function declarations(clause: string, read: string): string[] | null {
  const parts = clause.includes("{") ? clause.split(/,(?=\s*\{)/) : clause.split(/,(?=\s*\*)/);
  const out: string[] = [];
  for (const part of parts.map(p => p.trim())) {
    const byDefault = DEFAULT_CLAUSE.exec(part);
    const namespace = NAMESPACE_CLAUSE.exec(part);
    const named = NAMED_CLAUSE.exec(part);
    if (byDefault) {
      out.push(`${byDefault[1]} = ${read.replace(")", ", true)")}`);
    } else if (namespace) {
      out.push(`${namespace[1]} = ${read}`);
    } else if (named) {
      const names = named[1]!.split(",").map(n => n.trim()).filter(Boolean).map(n => n.replace(/\s+as\s+/, ": "));
      out.push(`{${names.join(", ")}} = ${read}`);
    } else {
      return null;
    }
  }
  return out;
}

// An import that starts on line `start`, as one line, and the line it ends on. Prettier puts the names of a long
// named import on lines of their own, between `import {` and `} from '...'`.
function importAt(lines: readonly string[], start: number): {text: string; end: number} {
  let text = lines[start]!, end = start;
  if (!/^\s*import\s+(?:[\w$]+\s*,\s*)?\{[^}]*$/.test(text)) {
    return {text, end};
  }
  text = text.replace(/\/\/.*$/, "");
  while (end + 1 < lines.length && /^[\w$\s,]*(?:\}.*)?$/.test(lines[end + 1]!.replace(/\/\/.*$/, ""))) {
    end++;
    text += " " + lines[end]!.replace(/\/\/.*$/, "").trim();
    if (text.includes("}")) {
      break;
    }
  }
  return {text, end};
}

// What an import, as one line, declares, and the library it reads, or an error.
function readImport(text: string): {library: string; declared: string[]} | {error: string} {
  const match = IMPORT_LINE.exec(text);
  if (!match) {
    return {error: text.includes("{") && !text.includes("}") ?
      "This import's { needs a } after the names, like: import { Delaunay } from 'd3-delaunay';" :
      "Imports are written like: import planck from 'planck';"};
  }
  const library = libraryNamed(match[3]!);
  if (!library) {
    return {error: `There's no built-in library called "${match[3]}". ` +
      "The libraries are " + LIBRARIES.map(l => l.name).join(", ") + "."};
  }
  const read = `__smoothstep.lib(${JSON.stringify(library.name)})`;
  const declared = match[1] === undefined ? [] : declarations(match[1], read);
  if (!declared) {
    return {error: "Imports are written like: import planck from 'planck';"};
  }
  return {library: library.name, declared: declared.length > 0 ? [`const ${declared.join(", ")};`] : [read + ";"]};
}

// Reads the imports at the top of a layer's code. Only comments and blank lines may come before or between them.
export function parseImports(code: string): ParsedImports {
  const lines = code.split("\n");
  const libraries: string[] = [];
  const errors: LineError[] = [];
  let inComment = false;
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i]!.trim();
    if (inComment || trimmed.startsWith("/*")) {
      inComment = !trimmed.includes("*/");
      continue;
    }
    if (trimmed === "" || trimmed.startsWith("//")) {
      continue;
    }
    if (!/^import\b/.test(trimmed)) {
      break;
    }
    const {text, end} = importAt(lines, i);
    const read = readImport(text);
    if ("error" in read) {
      errors.push({line: i, message: read.error});
    } else {
      if (!libraries.includes(read.library)) {
        libraries.push(read.library);
      }
      // The import's other lines are left blank, so line numbers hold.
      lines.splice(i, end - i + 1, ...read.declared, ...Array<string>(end - i).fill(""));
    }
    i = end;
  }
  return {code: lines.join("\n"), libraries, errors};
}
