// Formatting the code with Shift+Alt+F and File → Format on save, in the shader and Canvas2D tabs.
import { expect, test, type Page } from '@playwright/test';

import { addTab, editorCode, fileMenu, offline, setCode } from './helpers';

const MESSY_SHADER = "void mainImage(out vec4 fragColor,in vec2 fragCoord){\n" +
  "vec2 uv=fragCoord/iResolution.xy;\nif(uv.x>0.5){uv.y*=2.;}\n  fragColor=vec4(uv,0.5,1.);}";
const NEAT_SHADER = "void mainImage(out vec4 fragColor, in vec2 fragCoord) {\n" +
  "    vec2 uv = fragCoord / iResolution.xy;\n    if (uv.x > 0.5) {\n        uv.y *= 2.;\n    }\n" +
  "    fragColor = vec4(uv, 0.5, 1.);\n}";

const MESSY_CANVAS = "function draw(ctx,{time}){\nclear(ctx)\nctx.fillStyle=\"white\"\n" +
  "ctx.fillRect(100+50*Math.sin(time),100,200,200)}";
const NEAT_CANVAS = "function draw(ctx, { time }) {\n    clear(ctx);\n    ctx.fillStyle = 'white';\n" +
  "    ctx.fillRect(100 + 50 * Math.sin(time), 100, 200, 200);\n}\n";

// Formats the open tab, waiting for the formatter to load.
async function format(page: Page, expected: string) {
  await page.keyboard.press("Shift+Alt+F");
  await expect.poll(() => editorCode(page)).toBe(expected);
}

test("Shift+Alt+F formats a shader and the Canvas2D tab, and one undo takes each back", async ({page, context}) => {
  const errors = await offline(context);
  await page.goto("./#new");
  await setCode(page, MESSY_SHADER);
  await format(page, NEAT_SHADER);
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => editorCode(page)).toBe(MESSY_SHADER);
  await page.keyboard.press("Shift+Alt+F");
  await expect.poll(() => editorCode(page)).toBe(NEAT_SHADER);
  await page.keyboard.press("Shift+Enter");
  await expect(page.getByRole("button", {name: "Build"})).toBeHidden();
  await expect(page.getByRole("tab", {name: /^Image/})).not.toHaveAttribute("data-error");

  await addTab(page, "Add the Canvas2D layer");
  await setCode(page, MESSY_CANVAS);
  await format(page, NEAT_CANVAS);
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => editorCode(page)).toBe(MESSY_CANVAS);
  expect(errors).toEqual([]);
});

test("code with a syntax error stays as it was, with a message", async ({page, context}) => {
  await offline(context);
  await page.goto("./#new");
  await addTab(page, "Add the Canvas2D layer");
  await setCode(page, "function draw(ctx {");
  await fileMenu(page, "Format code");
  await expect(page.getByText("Couldn't format Canvas2D.js")).toBeVisible();
  await expect(page.getByText(/There's a syntax error/)).toBeVisible();
  expect(await editorCode(page)).toBe("function draw(ctx {");
});

test("Format on save formats only the tabs edited since the last save, and stays on", async ({page, context}) => {
  const errors = await offline(context);
  await page.goto("./#new");
  await addTab(page, "Add the Canvas2D layer");
  await setCode(page, MESSY_CANVAS);
  await page.keyboard.press("ControlOrMeta+s");
  await expect(page.getByText("Saved to your animations.")).toBeVisible();

  await page.getByRole("button", {name: "File", exact: true}).click();
  const checkbox = page.getByRole("checkbox", {name: "Format on save"});
  await expect(checkbox).not.toBeChecked();
  await checkbox.click();
  await expect(checkbox).toBeChecked();
  await page.keyboard.press("Escape");

  await page.getByRole("tab", {name: /^Image/}).click();
  await setCode(page, MESSY_SHADER);
  await page.keyboard.press("ControlOrMeta+s");
  await expect.poll(() => editorCode(page)).toBe(NEAT_SHADER);
  await expect(page.getByText("Animation saved.")).toBeVisible();
  // The Canvas2D tab wasn't edited since the last save, so it's as it was.
  await page.getByRole("tab", {name: /^Canvas2D/}).click();
  expect(await editorCode(page)).toBe(MESSY_CANVAS);

  // What was saved is the formatted code.
  await page.reload();
  await expect.poll(() => editorCode(page)).toBe(NEAT_SHADER);
  await page.getByRole("button", {name: "File", exact: true}).click();
  await expect(page.getByRole("checkbox", {name: "Format on save"})).toBeChecked();
  expect(errors).toEqual([]);
});
