# Keyboard Shortcuts

These are also in the app, under Help → Keyboard shortcuts.
`Mod` is `Cmd` on a Mac and `Ctrl` elsewhere, and `Alt` is `Option` on a Mac.

## In the code editor

| shortcut | description |
|---|---|
| `Shift + Enter` or `Mod + Enter` | build the code |
| `Mod + S` | save the animation in this browser (this works outside the editor too) |
| `Shift + Alt + F` | format the code in this tab ([Formatting](#formatting)) |
| `Mod + F` | find |
| `Mod + G` | find the next match |
| `Shift + Mod + G` | find the previous match |
| `Shift + Ctrl + F` (Mac: `Cmd + Alt + F`) | find and replace |
| `Shift + Ctrl + R` (Mac: `Shift + Cmd + Alt + F`) | replace all |
| `Alt + G` | go to a line |
| `F12`, or `Mod` and click a name | in a shader tab, go to where the name is defined |
| `Shift + F12` | in a shader tab, list every use of the name at the cursor |
| `F2` | in a shader tab, rename the name at the cursor everywhere it's used |
| `Alt + Enter` | in a shader tab, show the value of the selection or the name at the cursor on the canvas, or the image again ([Checking values](coding-specification.md#checking-values)) |
| `Mod + /` | comment or uncomment |
| `Tab` | indent the selection, or insert four spaces; in a snippet, go to its next blank |
| `Shift + Tab` | re-indent the line or selection; in a snippet, go back a blank |
| `Mod + Z` | undo |
| `Ctrl + Y` (Mac: `Shift + Cmd + Z`) | redo |
| `Ctrl + Space` | show completions (`Tab` or `Enter` picks one) |
| `Mod + D` | also select the next match of the selection |
| `Alt + ↑` or `Alt + ↓` | move the line up or down |
| `Esc` | close the find panel, the list of uses, completions or a picker |

## Playing the animation

Click the canvas or an empty part of the page first, so the code editor doesn't have focus.

| shortcut | description |
|---|---|
| `Space` | play or pause |
| `←` or `→` | back or forward 0.1 seconds |
| `,` or `.` | back or forward one frame (1/60 second) |
| `0` to `9` | jump to 0%, 10%, … 90% of the way through |
| `Backspace` or `Delete` | delete the selected transition on the timeline |
| `Ctrl` (`⌘` on a Mac) and scroll, or pinch | zoom the timeline in or out, around the pointer |
| `Esc` | leave full screen, which the button at the end of the play bar opens |

## Editor helpers

Click a number in the code for a slider that you can drag sideways to change it, and up or down to
zoom in or out. A `vec2` value brings up a 2D picker. A `vec3` brings up a colour picker when its
values are between 0 and 1, and a 3D direction picker otherwise. Once the code is built, dragging a
picker changes the canvas as you go, and a simulation keeps running with the new value until you let
go, when it starts again from frame 0. Click a built-in function, like `smoothstep`, or an input, like
`iTime`, to see its definition. The editor also suggests completions as you type.

In a shader tab, hold `Cmd` on a Mac or `Ctrl` elsewhere and click one of your own names, like a
function, a `#define`, a variable or a parameter, to go to where it's defined. Names you can follow
are underlined while you hold the key. A name from the shared code opens the shared.glsl tab at its
definition. `F12` does the same for the name at the cursor.

`Shift + F12` lists every use of the name at the cursor in a panel under the code, with each one's tab
and line, and marks them in the code. Click one to go there. `F2` renames the name at the cursor: type
the new name over it and press `Enter`, or `Esc` to leave it. Every use changes, and `Mod + Z` undoes
the rename in one step. A local variable or parameter only changes in its own function. A name from
the shared code changes in every shader tab. Built-in names can't be renamed, and neither can a new
name that's already used where the old one is, or a local variable that a `#define` uses. Clicking one of your own functions, `#define`s or
globals shows links to all three: Go to definition, Find references and Rename. These work in the
shader tabs only.

Code longer than the editor gets a minimap down its right edge: each line as small blocks in its
colours, with a box over the part you can see. Click it to jump there, or drag the box to scroll.
Phones and narrow editors don't show it.

Under **Snippets** at the end of the completions are starting points for common code, marked ⋯.
In a shader tab: `mainImage`, `feedback` (a shader that builds on its own last frame), `raymarch`
(a ray-marching loop) and `iCanvas2D` (puts the Canvas2D drawing over `col`). In the Canvas2D.js tab:
`draw`, `setup`, `drawList`, `planck` (a ball falling under gravity, with its import line),
`textures` and `trail` (fading trails). Type the start of a name and pick it, then press `Tab` to
move from one blank in it to the next.

In the Canvas2D.js tab, click a number for the same slider, or a colour string like `"#ffcc00"` or
`"rgba(255, 0, 0, 0.5)"` for a colour picker that writes the colour back in the same form. Click a
drawing helper, like `Disk`, an input, like `time`, or a `ctx` method or property, like `fillRect`, to
see what it does.

Links in comments are underlined, and you can click them. A web address opens in a new tab. A menu
item or tab named in square brackets, like `[Help → Tutorial]` or `the [Sliders] tab`, opens that
menu item or tab. The names that work are the File and Help menu items, `[Timeline]`, `[Sliders]`,
`[Textures]`, `[Console]`, and the code tabs `[Image.glsl]`, `[shared.glsl]`, `[Canvas2D.js]` and `[iBuffer0.glsl]`
to `[iBuffer3.glsl]`, with or without the extension. A link to `[shared.glsl]` adds that tab if the
animation doesn't have it yet.

A Markdown link into these docs opens them in the Docs tab, at that page and heading:
`// See [drawList](docs/canvas2d#drawlist).` In the parentheses, `canvas2d` is the page's file in
`docs/` without `.md`, and `drawlist` is the heading, as in the docs site's addresses. A link to the
docs site itself, like `https://smoothstep.io/docs/canvas2d.html#drawlist`, opens the Docs tab
too.

## Formatting

`Shift + Alt + F`, or File → Format code, tidies the layout of the code in the open tab. It indents
by 4 spaces, puts spaces around operators and after words like `if` and `for`, keeps opening braces
on the line before, and breaks lines longer than 120 characters. It only changes the spacing in a
shader tab, which clang-format lays out. Prettier lays out the Canvas2D.js tab, and also switches
strings to single quotes and adds semicolons and trailing commas. `Mod + Z` undoes the formatting
in one step. If the code can't be formatted, for example because the JavaScript has a syntax error,
it stays as it was and a message says why. Each formatter loads the first time you use it.

Tick File → Format on save to format the code each time you save. It only formats the tabs you've
changed since the last save. The setting starts off, and this browser remembers it.
