import { describe, expect, it } from 'vitest';

import { analyse } from '../editor/glslDefinitions';
import type { Source } from '../editor/glslReferences';
import { defineInsertion, renameFloat } from './renameFloat';

const source = (id: string, code: string, shared = false): Source => ({ id, analysis: analyse(code), shared });

// Each tab's code after naming iFloat`row` `name`, or the problem.
function rename(tabs: Record<string, string>, row: number, name: string): Record<string, string> | string {
  const sources = Object.entries(tabs).map(([id, code]) => source(id, code, id === 'shared.glsl'));
  const result = renameFloat(sources, row, name);
  if ('problem' in result) return result.problem;
  return Object.fromEntries(sources.map((s) => {
    const edits = result.edits.filter((e) => e.source === s).sort((a, b) => b.from - a.from);
    let code = s.analysis.code;
    for (const e of edits) code = code.slice(0, e.from) + e.insert + code.slice(e.to);
    return [s.id, code];
  }));
}

const IMAGE = `#define radius iFloat1 // size
float radiusOf(float r) { return r; }
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
  // radius from the timeline
  float d = radius * 2.;
  fragColor = vec4(d);
}`;

describe('renameFloat', () => {
  it('renames the #define and its uses, but not comments or longer names', () => {
    const out = rename({ 'Image.glsl': IMAGE }, 1, 'size');
    expect(out).toEqual({ 'Image.glsl': IMAGE.replace('#define radius', '#define size').replace('d = radius', 'd = size') });
  });

  it('renames a shared #define in every tab', () => {
    const out = rename({
      'shared.glsl': '#define speed iFloat2\n',
      'iBuffer0.glsl': 'float a = speed;',
      'Image.glsl': 'float b = speed + 1.;',
    }, 2, 'rate');
    expect(out).toEqual({
      'shared.glsl': '#define rate iFloat2\n',
      'iBuffer0.glsl': 'float a = rate;',
      'Image.glsl': 'float b = rate + 1.;',
    });
  });

  it('clearing the name removes the #define and puts the iFloat back', () => {
    expect(rename({ 'Image.glsl': IMAGE }, 1, '')).toEqual({
      'Image.glsl': IMAGE.replace('#define radius iFloat1 // size\n', '').replace('d = radius', 'd = iFloat1'),
    });
    expect(rename({ 'Image.glsl': IMAGE }, 1, 'iFloat1')).toEqual(rename({ 'Image.glsl': IMAGE }, 1, ''));
  });

  it('clearing a name just added gives back the code as it was', () => {
    for (const code of ['float a = iFloat2;', '// Title\nfloat a = iFloat2;', '// Title\n\nfloat a = iFloat2;']) {
      const named = rename({ 'Image.glsl': code }, 2, 'tint') as Record<string, string>;
      expect(rename(named, 2, '')).toEqual({ 'Image.glsl': code });
    }
  });

  it('adds a #define to the shared tab, and names the uses in every tab', () => {
    const out = rename({
      'shared.glsl': '// Helpers\nfloat twice(float x) { return 2. * x; }',
      'Image.glsl': 'float a = iFloat3; // iFloat3\nfloat b = iFloat30;',
    }, 3, 'glow');
    expect(out).toEqual({
      'shared.glsl': '// Helpers\n#define glow iFloat3\nfloat twice(float x) { return 2. * x; }',
      'Image.glsl': 'float a = glow; // iFloat3\nfloat b = iFloat30;',
    });
  });

  it('without a shared tab, adds the #define to each tab that uses the iFloat, or else the image', () => {
    const tabs = { 'iBuffer0.glsl': 'float a = iFloat0;', 'iBuffer1.glsl': 'float b;', 'Image.glsl': 'float c = iFloat0;' };
    expect(rename(tabs, 0, 'mix0')).toEqual({
      'iBuffer0.glsl': '#define mix0 iFloat0\n\nfloat a = mix0;',
      'iBuffer1.glsl': 'float b;',
      'Image.glsl': '#define mix0 iFloat0\n\nfloat c = mix0;',
    });
    expect(rename(tabs, 4, 'spare')).toMatchObject({ 'iBuffer0.glsl': 'float a = iFloat0;', 'Image.glsl': '#define spare iFloat4\n\nfloat c = iFloat0;' });
  });

  it("refuses names that aren't GLSL names, or are taken", () => {
    const image = { 'Image.glsl': IMAGE };
    expect(rename(image, 1, '2fast')).toMatch(/starts with a letter/);
    expect(rename(image, 1, 'float')).toBe('float is part of GLSL.');
    expect(rename(image, 1, 'iTime')).toBe('iTime is already one of the inputs.');
    expect(rename(image, 1, 'radiusOf')).toBe('radiusOf is already a name in Image.glsl.');
    expect(rename(image, 4, 'radius')).toBe('radius is already a name in Image.glsl.');
    expect(rename(image, 4, 'fragColor')).toBe('fragColor is already a name in Image.glsl.');
    expect(rename({ 'Image.glsl': 'float a = speed;' }, 4, 'speed')).toBe('speed is already a name in Image.glsl.');
  });

  it('leaves the code alone when the name is unchanged', () => {
    expect(rename({ 'Image.glsl': IMAGE }, 1, 'radius')).toEqual({ 'Image.glsl': IMAGE });
    expect(rename({ 'Image.glsl': 'float a = iFloat2;' }, 2, '')).toEqual({ 'Image.glsl': 'float a = iFloat2;' });
  });
});

describe('defineInsertion', () => {
  const insert = (code: string) => {
    const { at, insert } = defineInsertion(code, '#define x iFloat0');
    return code.slice(0, at) + insert + code.slice(at);
  };

  it('goes after the opening comments, or first with a blank line before code', () => {
    expect(insert('// Title\n/* about\n   it */\n\nvoid f() {}')).toBe('// Title\n/* about\n   it */\n#define x iFloat0\n\nvoid f() {}');
    expect(insert('void f() {}')).toBe('#define x iFloat0\n\nvoid f() {}');
  });

  it('goes after the #defines that follow the comments', () => {
    expect(insert('// Title\n\n#define a 1\n#define b \\\n  2\nvoid f() {}'))
      .toBe('// Title\n\n#define a 1\n#define b \\\n  2\n#define x iFloat0\nvoid f() {}');
  });

  it('goes on a line of its own at the end of code that is only comments', () => {
    expect(insert('// Title')).toBe('// Title\n#define x iFloat0\n');
    expect(insert('')).toBe('#define x iFloat0\n');
  });
});
