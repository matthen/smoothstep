import { format as clangFormat } from '@wasm-fmt/clang-format/node';
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import {
  DEFAULT_CODE, DEFAULT_MAIN_IMAGE, NEW_CANVAS_CODE, NEW_CANVAS_DRAW, newBufferCode, SHARED_PLACEHOLDER,
} from '../lib/document';
import * as tutorial from '../tutorial/shaders';
import { formatJavaScript } from './formatJavaScript';
import { formatGlslWith, glslTokens } from './glslFormat';
import { snippetTemplates } from './snippets';
import { textChanges } from './textDiff';

const formatGlsl = (code: string) => formatGlslWith(code, clangFormat);

interface Bundled {
  name: string;
  code: string;
}

// Every shader and Canvas2D layer the app comes with: the examples, the tutorial's steps and the starting code.
function bundledCode(): {glsl: Bundled[]; js: Bundled[]} {
  const glsl: Bundled[] = [
    {name: "DEFAULT_CODE", code: DEFAULT_CODE}, {name: "DEFAULT_MAIN_IMAGE", code: DEFAULT_MAIN_IMAGE},
    {name: "SHARED_PLACEHOLDER", code: SHARED_PLACEHOLDER}, {name: "newBufferCode", code: newBufferCode(0)},
  ];
  const js: Bundled[] = [
    {name: "NEW_CANVAS_CODE", code: NEW_CANVAS_CODE}, {name: "NEW_CANVAS_DRAW", code: NEW_CANVAS_DRAW},
  ];
  const folder = "public/examples";
  for (const file of readdirSync(folder).filter(name => name.endsWith(".json"))) {
    const doc = JSON.parse(readFileSync(`${folder}/${file}`, "utf8")) as {
      code: string; shared?: string; buffers?: {code: string}[]; layers?: {code: string}[];
    };
    glsl.push({name: file, code: doc.code});
    doc.buffers?.forEach((buffer, i) => glsl.push({name: `${file} iBuffer${i}`, code: buffer.code}));
    if (doc.shared !== undefined) {
      glsl.push({name: `${file} shared`, code: doc.shared});
    }
    doc.layers?.forEach(layer => js.push({name: `${file} Canvas2D`, code: layer.code}));
  }
  for (const [name, code] of Object.entries(tutorial)) {
    (name.startsWith("CANVAS_") && !code.includes("mainImage") ? js : glsl).push({name, code});
  }
  return {glsl, js};
}

const {glsl, js} = bundledCode();

// Applies textChanges's changes, last first so the earlier positions still hold.
function applyChanges(text: string, after: string): string {
  return textChanges(text, after).reverse().reduce((t, c) => t.slice(0, c.from) + c.insert + t.slice(c.to), text);
}

describe("formatting GLSL", () => {
  it("formats every bundled shader, changing only the spacing, the same way twice", () => {
    expect(glsl.length).toBeGreaterThan(50);
    for (const {name, code} of glsl) {
      const formatted = formatGlsl(code);
      expect(glslTokens(formatted), name).toEqual(glslTokens(code));
      expect(formatGlsl(formatted), name).toBe(formatted);
    }
  });

  it("leaves every bundled shader as it is, since it's formatted already", () => {
    for (const {name, code} of glsl) {
      expect(formatGlsl(code), name).toBe(code);
    }
  });

  it("indents by 4, puts a space after keywords and keeps braces on the same line", () => {
    expect(formatGlsl("void f(){\nif(x>1.){y=2.;}else{y=3.;}\nfor(int i=0;i<3;i++){y+=1.;}\n}\n")).toBe(
      "void f() {\n    if (x > 1.) {\n        y = 2.;\n    } else {\n        y = 3.;\n    }\n" +
      "    for (int i = 0; i < 3; i++) {\n        y += 1.;\n    }\n}\n");
  });

  it("keeps preprocessor lines, qualifiers, blocks and swizzles working", () => {
    const code = [
      "#version 300 es", "precision highp float;", "#define SQ(x) ((x)*(x))", "#define OFFSET (1.0)",
      "#define ROT(a) mat2(cos(a),-sin(a),\\", "    sin(a),cos(a))",
      "layout(location=0) out vec4 outColor;", "layout(std140) uniform Block { vec4 a; mat4 m; } blk;",
      "void mainImage(out vec4 fragColor,in vec2 fragCoord){fragColor=vec4(SQ(fragCoord.yx)*iFloat0,OFFSET,1.).bgra;}",
      "",
    ].join("\n");
    expect(formatGlsl(code)).toBe([
      "#version 300 es", "precision highp float;", "#define SQ(x) ((x) * (x))", "#define OFFSET (1.0)",
      "#define ROT(a) mat2(cos(a), -sin(a), sin(a), cos(a))",
      "layout(location = 0) out vec4 outColor;", "layout(std140) uniform Block {", "    vec4 a;", "    mat4 m;", "} blk;",
      "void mainImage(out vec4 fragColor, in vec2 fragCoord) {",
      "    fragColor = vec4(SQ(fragCoord.yx) * iFloat0, OFFSET, 1.).bgra;", "}", "",
    ].join("\n"));
  });

  it("leaves code between // clang-format off and on as it is", () => {
    const grid = "// clang-format off\nint n = a + b +\n        c;\n// clang-format on\n";
    expect(formatGlsl(grid + "float f(){return 1.;}\n")).toBe(grid + "float f() {\n    return 1.;\n}\n");
  });

  it("spaces GLSL's ^^ as an operator and closes up # define", () => {
    expect(formatGlsl("bool a=b^^c&&(d^^e);\n")).toBe("bool a = b ^^ c && (d ^^ e);\n");
    expect(formatGlsl("# define X 1\n#  define F(x) (x*2)\n")).toBe("#define X 1\n#define F(x) (x * 2)\n");
  });

  it("refuses a result that changes more than the spacing, saying on which line", () => {
    expect(() => formatGlslWith("#define F(x) x\n", () => "#define F (x) x\n")).toThrow(/more than the spacing/);
    expect(() => formatGlslWith("a;\nb = c - -d;\n", () => "a;\nb = c--d;\n")).toThrow(/on line 2,/);
  });
});

describe("formatting JavaScript", () => {
  it("formats every bundled Canvas2D layer the same way twice", async () => {
    expect(js.length).toBeGreaterThan(4);
    for (const {name, code} of js) {
      const formatted = await formatJavaScript(code);
      expect(await formatJavaScript(formatted), name).toBe(formatted);
    }
  });

  it("leaves every bundled Canvas2D layer as it is, since it's formatted already", async () => {
    for (const {name, code} of js) {
      // The starting draw has no newline at the end, as it's inserted into other code.
      expect(await formatJavaScript(code), name).toBe(code.endsWith("\n") ? code : code + "\n");
    }
  });

  it("uses 4-space indents, single quotes and trailing commas", async () => {
    expect(await formatJavaScript('function draw(ctx){ctx.fillStyle="red"\nlet a=[\n1,2]}')).toBe(
      "function draw(ctx) {\n    ctx.fillStyle = 'red';\n    let a = [1, 2];\n}\n");
  });

  it("throws on a syntax error", async () => {
    await expect(formatJavaScript("function draw( {")).rejects.toThrow();
  });
});

// Formats code as it's shown: GLSL statements outside a function are formatted inside one.
async function formatShown(code: string, language: "js" | "glsl"): Promise<string> {
  if (language === "js") {
    return formatJavaScript(code);
  }
  if (/\bvoid\s+\w+\s*\(|^\s*#/m.test(code)) {
    return formatGlsl(code);
  }
  const wrapped = formatGlsl("void f() {\n" + code + "}\n").split("\n");
  return wrapped.slice(1, -2).map(line => line.replace(/^ {4}/, "")).join("\n") + "\n";
}

describe("code shown in the docs and snippets", () => {
  it("is laid out as the formatters lay it out", async () => {
    for (const file of readdirSync("docs").filter(name => name.endsWith(".md"))) {
      for (const [, language, code] of readFileSync(`docs/${file}`, "utf8").matchAll(/```(js|glsl)\n([\s\S]*?)```/g)) {
        expect(await formatShown(code!, language as "js" | "glsl"), file).toBe(code);
      }
    }
  });

  it("includes snippets, as they read with each field's placeholder and the cursor's place a statement", async () => {
    for (const {language, template} of snippetTemplates()) {
      const code = template.replace(/^(\t*)\$\{0\}$/gm, "$1cursor();").replace(/\$\{0\}/g, "")
        .replace(/\$\{\d+:([^{}]*)\}/g, "$1").replace(/^\t+/gm, tabs => "    ".repeat(tabs.length)) + "\n";
      expect(await formatShown(code, language), template.slice(0, 40)).toBe(code);
    }
  });
});

describe("textChanges", () => {
  it("turns each text into the other with small changes", () => {
    for (const {code} of glsl.slice(0, 20)) {
      const formatted = formatGlsl(code);
      expect(applyChanges(code, formatted)).toBe(formatted);
      // Only the spacing changed, so every change is spacing.
      expect(textChanges(code, formatted).every(c => !/\S/.test(code.slice(c.from, c.to) + c.insert))).toBe(true);
    }
  });

  it("changes only what differs, with tokens added and removed", () => {
    expect(textChanges('a("x")', "a('x');")).toEqual([
      {from: 2, to: 3, insert: "'"}, {from: 4, to: 5, insert: "'"}, {from: 6, to: 6, insert: ";"},
    ]);
    expect(applyChanges("let a = 1;\nlet b = 2;\n", "const a = 1;\nlet c = 3;\n")).toBe("const a = 1;\nlet c = 3;\n");
    expect(textChanges("same", "same")).toEqual([]);
  });

  it("falls back to one change when the texts are too far apart", () => {
    const before = Array.from({length: 3000}, (_, i) => "a" + i).join(" ");
    const after = Array.from({length: 3000}, (_, i) => "b" + i).join(" ");
    expect(textChanges(before, after)).toHaveLength(1);
    expect(applyChanges(before, after)).toBe(after);
  });

  it("pairs tokens by place when too many differ but there are as many, so the cursor follows them", () => {
    const before = Array.from({length: 1500}, (_, i) => `f("${i}")`).join(";");
    const after = Array.from({length: 1500}, (_, i) => `f('${i}')`).join("; ");
    const changes = textChanges(before, after);
    expect(changes.length).toBeGreaterThan(1000);
    expect(changes.every(c => c.to - c.from <= 1 && c.insert.length <= 2)).toBe(true);
    expect(applyChanges(before, after)).toBe(after);
  });
});
