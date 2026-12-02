import { describe, expect, it } from 'vitest';

import {
  canonicalJSON, canvasLayer, documentJSON, EMPTY_TEXTURE, emptyVariables, layerTextureURLs, MAX_BUFFERS, newDocument,
  NUM_TEXTURES, parseDocument, InvalidDocumentError, sameExtras, shaderExtras, sliderRange, variableValue, variableValues,
  withCanvasLayer, type AnimationDocument, type Transition,
} from './document';

describe("layerTextureURLs", () => {
  it("gives the Canvas2D layer null for an empty slot or one without a URL, and the URL otherwise", () => {
    const slots = [
      {id: "iTexture0", url: EMPTY_TEXTURE, isUserUploaded: false},
      {id: "iTexture1", url: EMPTY_TEXTURE, isUserUploaded: true},
      {id: "iTexture2", url: "noise.png", isUserUploaded: false},
      {id: "iTexture3", url: "photo.png", isUserUploaded: false},
    ];
    expect(layerTextureURLs(slots, ["black", "upload", "noise", ""])).toEqual([null, "upload", "noise", null]);
  });
});

describe("newDocument", () => {
  it("turns its phase once round over the animation, so the colours loop without a jump", () => {
    const doc = newDocument();
    expect(doc.code).toMatch(/#define phase iFloat0\b/);
    const [start] = variableValues(doc.variables, 0);
    const [middle] = variableValues(doc.variables, doc.duration / 2);
    const [end] = variableValues(doc.variables, doc.duration);
    expect(start).toBe(0);
    expect(middle).toBeCloseTo(Math.PI, 2);
    expect(Math.cos(end!)).toBeCloseTo(Math.cos(start!), 6);
    expect(Math.sin(end!)).toBeCloseTo(Math.sin(start!), 3);
  });
});

describe("parseDocument", () => {
  it("accepts a new document and returns an equal copy", () => {
    const doc = newDocument();
    expect(parseDocument(JSON.parse(JSON.stringify(doc)))).toEqual(doc);
  });

  it("gives documents saved before aspect ratios a square one", () => {
    const doc: Record<string, unknown> = {...newDocument()};
    delete doc.aspectRatio;
    expect(parseDocument(doc).aspectRatio).toEqual([1, 1]);
  });

  it("keeps buffers and shared code, and leaves them out when there are none", () => {
    const doc = {...newDocument(), buffers: [{code: "a"}, {code: "b", extra: 1}], shared: "float x;"};
    expect(parseDocument(doc)).toEqual({...newDocument(), buffers: [{code: "a"}, {code: "b"}], shared: "float x;"});
    const empty = parseDocument({...newDocument(), buffers: [], shared: ""});
    expect("buffers" in empty || "shared" in empty).toBe(false);
  });

  it("refuses more buffers than the renderer has, and code that isn't text", () => {
    const fiveBuffers = Array.from({length: MAX_BUFFERS + 1}, () => ({code: ""}));
    expect(() => parseDocument({...newDocument(), buffers: fiveBuffers})).toThrow(InvalidDocumentError);
    expect(() => parseDocument({...newDocument(), buffers: [{code: 1}]})).toThrow(InvalidDocumentError);
    expect(() => parseDocument({...newDocument(), shared: 1})).toThrow(InvalidDocumentError);
  });

  it("keeps a Canvas2D layer, drawn over the image unless it says not, and leaves out an empty list", () => {
    const layer = {kind: "canvas2d", code: "function draw(ctx) {}", overlay: false, extra: 1};
    expect(parseDocument({...newDocument(), layers: [layer]}).layers).toEqual(
      [{kind: "canvas2d", code: "function draw(ctx) {}", overlay: false}]);
    expect(parseDocument({...newDocument(), layers: [{kind: "canvas2d", code: ""}]}).layers![0]!.overlay).toBe(true);
    expect("layers" in parseDocument({...newDocument(), layers: []})).toBe(false);
  });

  it("refuses layers of unknown kinds, more than one layer, and layer code that isn't text", () => {
    const layer = {kind: "canvas2d", code: "", overlay: true};
    for (const layers of [[layer, layer], [{...layer, kind: "webgl"}], [{...layer, code: 1}], layer]) {
      expect(() => parseDocument({...newDocument(), layers})).toThrow(InvalidDocumentError);
    }
  });

  it("adds and removes the Canvas2D layer, and builds again when its code changes", () => {
    const layer = {kind: "canvas2d" as const, code: "a", overlay: true};
    const doc = withCanvasLayer(newDocument(), layer);
    expect(canvasLayer(doc)).toEqual(layer);
    expect("layers" in withCanvasLayer(doc, null)).toBe(false);
    expect(sameExtras(shaderExtras(doc), shaderExtras(withCanvasLayer(doc, {...layer, code: "b"})))).toBe(false);
    expect(sameExtras(shaderExtras(doc), shaderExtras(withCanvasLayer(doc, {...layer, overlay: false})))).toBe(true);
  });

  it("drops unknown fields, like the old editor's transition state", () => {
    const doc = newDocument();
    const t = {startDSecs: 0, endDSecs: 10, startValue: 0, endValue: 1, type: "linear", row: 0, isHover: false};
    (doc.variables[1]!.transitions as unknown[]).push(t);
    expect(parseDocument(doc).variables[1]!.transitions[0]).toEqual(
      {startDSecs: 0, endDSecs: 10, startValue: 0, endValue: 1, type: "linear"});
  });

  it("keeps a slider's value and range when they're numbers, and leaves them out otherwise", () => {
    const doc = newDocument();
    doc.variables[0] = {transitions: [], value: 0.4, min: -1, max: 2};
    (doc.variables[1] as unknown as Record<string, unknown>).value = "0.4";
    (doc.variables[2] as unknown as Record<string, unknown>).max = Infinity;
    const parsed = parseDocument(JSON.parse(JSON.stringify(doc)));
    expect(parsed.variables[0]).toEqual({transitions: [], value: 0.4, min: -1, max: 2});
    expect(parsed.variables[1]).toEqual({transitions: []});
    expect(parseDocument(doc).variables[2]).toEqual({transitions: []});
  });

  it("reads the old timeline's blank and string values as numbers", () => {
    const doc = newDocument();
    (doc.variables[1]!.transitions as unknown[]).push(
      {startDSecs: 0, endDSecs: 10, startValue: "", endValue: "2.5", type: "linear"});
    const t = parseDocument(doc).variables[1]!.transitions[0]!;
    expect([t.startValue, t.endValue]).toEqual([0, 2.5]);
  });

  it("keeps transition times to a hundredth of a second", () => {
    const doc = newDocument();
    (doc.variables[1]!.transitions as unknown[]).push(
      {startDSecs: 12.5, endDSecs: 20.04, startValue: 0, endValue: 1, type: "linear"});
    const t = parseDocument(doc).variables[1]!.transitions[0]!;
    expect([t.startDSecs, t.endDSecs]).toEqual([12.5, 20]);
  });

  it("keeps a custom aspect ratio", () => {
    const doc = newDocument() as unknown as Record<string, unknown>;
    doc.aspectRatio = [21, 9];
    expect(parseDocument(doc).aspectRatio).toEqual([21, 9]);
  });

  it.each([
    ["a non-numeric value", (d: Record<string, unknown>) => {
      (d.variables as {transitions: unknown[]}[])[0]!.transitions.push(
        {startDSecs: 0, endDSecs: 10, startValue: "abc", endValue: 1, type: "linear"});
    }],
    ["a missing title", (d: Record<string, unknown>) => {delete d.title;}],
    ["a zero duration", (d: Record<string, unknown>) => {d.duration = 0;}],
    ["a fractional aspect ratio", (d: Record<string, unknown>) => {d.aspectRatio = [2.5, 1];}],
    ["an aspect ratio wider than 10:1", (d: Record<string, unknown>) => {d.aspectRatio = [11, 1];}],
    ["an aspect ratio over 100", (d: Record<string, unknown>) => {d.aspectRatio = [200, 100];}],
    ["string aspect ratios", (d: Record<string, unknown>) => {d.aspectRatio = ["1", "1"];}],
    ["17 variables", (d: Record<string, unknown>) => {(d.variables as unknown[]).push({transitions: []});}],
    ["two textures for one slot", (d: Record<string, unknown>) => {
      (d.textures as {id: string}[])[1]!.id = "iTexture7";
    }],
    ["an iFloat past the last", (d: Record<string, unknown>) => {d.variables = [{id: "iFloat16", transitions: []}];}],
    ["an id for the wrong kind of slot", (d: Record<string, unknown>) => {d.variables = [{id: "iTexture1"}];}],
    ["a backwards transition", (d: Record<string, unknown>) => {
      (d.variables as {transitions: unknown[]}[])[0]!.transitions.push(
        {startDSecs: 10, endDSecs: 10, startValue: 0, endValue: 1, type: "linear"});
    }],
    ["an unknown transition type", (d: Record<string, unknown>) => {
      (d.variables as {transitions: unknown[]}[])[0]!.transitions.push(
        {startDSecs: 0, endDSecs: 10, startValue: 0, endValue: 1, type: "bounce"});
    }],
  ])("rejects %s", (_, change) => {
    const doc = JSON.parse(JSON.stringify(newDocument())) as Record<string, unknown>;
    change(doc);
    expect(() => parseDocument(doc)).toThrow(InvalidDocumentError);
  });
});

describe("documentJSON", () => {
  function busyDocument(): AnimationDocument {
    const doc = withCanvasLayer({...newDocument(), shared: "float x;", buffers: [{code: "b"}]},
      {kind: "canvas2d", code: "c", overlay: false});
    doc.textures[2] = {id: "iTexture2", url: "noise.png", isUserUploaded: false};
    doc.textures[5] = {id: "iTexture5", url: "0a1b2c", isUserUploaded: true};
    doc.variables[3] = {transitions: [], value: 0};
    doc.variables[15] = {transitions: [], min: -1, max: 2};
    return doc;
  }

  it("reads back as the same document", () => {
    for (const doc of [newDocument(), busyDocument(), {...newDocument(), variables: emptyVariables()}]) {
      expect(parseDocument(JSON.parse(JSON.stringify(documentJSON(doc))))).toEqual(doc);
    }
  });

  it("leaves out empty texture slots and iFloat rows, and fields left at their defaults", () => {
    const json = documentJSON(busyDocument());
    expect(json.textures).toEqual([{id: "iTexture2", url: "noise.png"}, {id: "iTexture5", url: "0a1b2c", isUserUploaded: true}]);
    expect(json.variables).toEqual([
      {id: "iFloat0", transitions: newDocument().variables[0]!.transitions},
      {id: "iFloat3", value: 0},
      {id: "iFloat15", min: -1, max: 2},
    ]);
    const empty = documentJSON({...newDocument(), variables: emptyVariables()});
    expect("textures" in empty || "variables" in empty).toBe(false);
  });

  it("reads files that list every slot in order, as older files do, as before", () => {
    const old = JSON.parse(JSON.stringify(busyDocument())) as Record<string, unknown>;
    expect((old.textures as unknown[]).length).toBe(NUM_TEXTURES);
    expect(parseDocument(old)).toEqual(busyDocument());
    // Entries without ids take their place in the list, whatever comes after.
    old.variables = (old.variables as unknown[]).slice(0, 4);
    expect(parseDocument(old).variables).toEqual(busyDocument().variables.map((v, i) => i < 4 ? v : {transitions: []}));
  });
});

describe("variableValue", () => {
  const transitions: Transition[] = [
    {startDSecs: 10, endDSecs: 20, startValue: 0, endValue: 1, type: "linear"},
    {startDSecs: 30, endDSecs: 40, startValue: 5, endValue: 7, type: "smoothstep"},
    {startDSecs: 50, endDSecs: 60, startValue: 2, endValue: 3, type: "step"},
  ];

  it("is 0 with no transitions", () => {
    expect(variableValue([], 3)).toBe(0);
  });

  it.each([
    [0, 0],     // before the first transition: its start value
    [1.5, 0.5], // linear, halfway
    [2.5, 1],   // between transitions: the previous end value
    [3.5, 6],   // smoothstep at t = 0.5
    [3.25, 5 + 2 * (0.25 * 0.25 * (3 - 0.5))],
    [5.4, 2],   // step, before halfway
    [5.6, 3],   // step, after halfway
    [9, 3],     // after the last transition
  ])("at %s seconds is %s", (time, expected) => {
    expect(variableValue(transitions, time)).toBeCloseTo(expected, 10);
  });

  it("eases in, eases out, and overshoots then settles", () => {
    const at = (type: Transition["type"], time: number) =>
      variableValue([{startDSecs: 0, endDSecs: 10, startValue: 0, endValue: 1, type}], time);
    expect(at("easeIn", 0.5)).toBeCloseTo(0.125, 10);
    expect(at("easeOut", 0.5)).toBeCloseTo(0.875, 10);
    expect(at("overshoot", 0.58)).toBeCloseTo(1.1, 3);
    for (const type of ["easeIn", "easeOut", "overshoot"] as const) {
      expect(at(type, 0)).toBeCloseTo(0, 10);
      expect(at(type, 1)).toBeCloseTo(1, 10);
    }
  });

  it("grows exponentially by the same factor in equal times, and moves linearly through 0", () => {
    const at = (startValue: number, endValue: number, time: number) =>
      variableValue([{startDSecs: 0, endDSecs: 10, startValue, endValue, type: "exponential"}], time);
    expect(at(1, 100, 0.5)).toBeCloseTo(10, 10);
    expect(at(1, 100, 0.25) / at(1, 100, 0)).toBeCloseTo(at(1, 100, 1) / at(1, 100, 0.75), 10);
    expect(at(-2, -8, 0.5)).toBeCloseTo(-4, 10);
    expect(at(0, 1, 0.5)).toBeCloseTo(0.5, 10);
    expect(at(-1, 1, 0.25)).toBeCloseTo(-0.5, 10);
    expect(at(3, 0.75, 1)).toBeCloseTo(0.75, 10);
  });
});

describe("canonicalJSON", () => {
  it("ignores key order", () => {
    expect(canonicalJSON({b: 1, a: [{d: 2, c: 3}]})).toBe(canonicalJSON({a: [{c: 3, d: 2}], b: 1}));
  });
});

describe("variableValues", () => {
  it("uses a slider's value while a variable has no transitions, and the timeline once it has", () => {
    const transition: Transition = {startDSecs: 0, endDSecs: 10, startValue: 2, endValue: 4, type: "linear"};
    const values = variableValues([{transitions: []}, {transitions: [], value: 0.7}, {transitions: [transition], value: 9}], 1);
    expect(values).toEqual([0, 0.7, 4]);
  });
});

describe("sliderRange", () => {
  it("covers 0 to 1, widened to the timeline's values and the slider's value", () => {
    expect(sliderRange({transitions: []})).toEqual([0, 1]);
    expect(sliderRange({transitions: [], value: 3})).toEqual([0, 3]);
    expect(sliderRange({transitions: [{startDSecs: 0, endDSecs: 10, startValue: -1, endValue: 0.5, type: "step"}]}))
      .toEqual([-1, 1]);
  });

  it("uses the ends set for it", () => {
    expect(sliderRange({transitions: [], value: 3, min: 2, max: 10})).toEqual([2, 10]);
    expect(sliderRange({transitions: [], max: 0.5})).toEqual([0, 0.5]);
  });
});
