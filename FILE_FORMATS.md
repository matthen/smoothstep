# smoothstep.io file formats

smoothstep.io saves one animation as a JSON file, or all of them as a zip, and opens both
(`src/lib/archive.ts`). The old hosted smoothstep.io's "Download my data" made the same zip, so
those downloads open here too.

## The document JSON

An animation is a JSON object, as written by `documentJSON` in `src/lib/document.ts`:

```json
{
  "title": "Untitled animation",
  "code": "void mainImage(out vec4 fragColor, in vec2 fragCoord) { ... }",
  "duration": 12,
  "aspectRatio": [1, 1],
  "textures": [{"id": "iTexture2", "url": "photos/cats1.jpg"},
               {"id": "iTexture5", "url": "9a3c61e0b2d4", "isUserUploaded": true}],
  "variables": [{"id": "iFloat0", "transitions": [{"startDSecs": 10, "endDSecs": 60, "startValue": 0,
                                                   "endValue": 1, "type": "smoothstep"}]},
                {"id": "iFloat3", "value": 0.5, "min": 0, "max": 2}]
}
```

- `textures` lists the texture slots that hold an image, out of `iTexture0` to `iTexture7`; the
  others are empty (black). A built-in texture's `url` is its path under `public/images/textures/`;
  an uploaded image or video has `isUserUploaded: true` and `url` set to its id. An animation with
  every slot empty leaves `textures` out.
- `variables` lists the timeline rows that have something in them, out of `iFloat0` to `iFloat15`;
  the others have no transitions and are 0. Each transition runs from `startDSecs` to `endDSecs`, in
  tenths of a second, with up to one decimal place for times to a hundredth of a second (`12.5` is
  1.25s), and `type` one of `step`, `linear`, `smoothstep`, `easeIn`, `easeOut`, `overshoot` or `exponential`. A
  variable can also have `value`, the number its slider set, which it holds while it has no
  transitions (0 when left out), and `min` and `max`, the ends of its slider. `transitions` and
  these three are each left out when unset. An animation with every row empty leaves `variables` out.
- An entry in `textures` or `variables` without an `id` is the slot at its place in the list, so a
  list of all 8 textures or all 16 variables in order also opens. Older files are written that way.
- `aspectRatio` is the canvas's width and height as two whole numbers from 1 to 100, such as `[16,9]`
  or `[21,9]`, no wider or taller than 10:1.
- `buffers` is optional: up to 4 entries, `[{"code": "..."}, ...]`, read in the code as
  `iBuffer0` to `iBuffer3`. An animation with no buffers leaves it out.
- `shared` is optional: code with definitions every tab can use. An animation with none leaves it
  out.
- `layers` is optional: the Canvas2D layer, as `[{"kind": "canvas2d", "code": "...", "overlay": true}]`.
  `code` is its JavaScript, and `overlay` says whether its drawing is shown over the image (true
  when left out). There is at most one layer for now; `kind` is there so other kinds of layer can
  follow. An animation with no layer leaves it out. Share links, gists, exported files and player
  files all carry it.

`parseDocument` in `src/lib/document.ts` checks these rules whenever an animation is opened or imported.

## One animation: `<title>.smoothstep.json`

File → Export saves the open animation, and the download button in File → Open saves a
stored one. Either way you get a JSON file with the uploaded images and videos it uses embedded:

```json
{
  "format": "smoothstep-animation",
  "version": 1,
  "id": "2fc97bf7c5d3",
  "title": "My animation",
  "created": "2026-11-19T12:00:00.000Z",
  "modified": "2026-11-19T12:30:00.000Z",
  "thumbnail": "data:image/png;base64,...",
  "document": { ...the document JSON... },
  "images": {
    "<image id>": {"filename": "photo.jpg", "width": 2048, "height": 1536,
                   "data": "data:image/jpeg;base64,..."}
  }
}
```

A video is embedded the same way, as a `data:video/mp4`, `data:video/webm` or `data:video/quicktime`
URL, with its length in seconds as `duration` when the browser knew it. Files without `duration`
still open; the length is then read from the video when it shows. `thumbnail` may be null. A bare document JSON (just the object above) also opens.

## Everything: `smoothstep-animations-<date>.zip`

"Export all" in File → Open saves this zip:

```
manifest.json
animations/<id>.json      the document JSON
thumbnails/<id>.png       128px preview (optional)
images/<image id>.<ext>   uploaded images: PNG, JPEG, WebP or GIF (.png/.jpg/.webp/.gif),
                          and videos: MP4, WebM or MOV (.mp4/.webm/.mov)
```

```json
{
  "format": "smoothstep-export",
  "version": 1,
  "exported": "2026-11-19T12:00:00.000Z",
  "animations": [{"id": "2fc97bf7c5d3", "title": "My animation",
                  "created": "...", "modified": "...",
                  "file": "animations/2fc97bf7c5d3.json",
                  "thumbnail": "thumbnails/2fc97bf7c5d3.png"}],
  "images": [{"id": "9a3c61e0b2d4", "filename": "photo.jpg", "width": 2048, "height": 1536,
              "created": "...", "file": "images/9a3c61e0b2d4.jpg", "type": "image/jpeg"}]
}
```

A video's entry also has `duration`, its length in seconds, when that's known, as in the
single-animation file.

The files may sit inside one top-level folder (as when a zip is unpacked and re-zipped);
the importer finds `manifest.json` and reads the other paths relative to it. Times are ISO
8601. Other files and fields are ignored. Zips from the old hosted site also contain a
`README.txt`, and mark an animation that couldn't be read there with `"unreadable": true`.

## Importing

- Uploaded images are at most 4096px (or the GPU's texture limit, if lower). Uploaded videos are
  stored as they are, and are at most 32 MB and 4096px. Importing a file or opening one from a link
  refuses a bigger video, saying why. An image's or video's type is read from its bytes, whatever its
  file name or data URL says. Bytes it doesn't recognise keep the type in the data URL, or the
  zip's `type` or file extension.
- Importing the same file twice changes nothing: an animation is skipped when one with the
  same id has the same document (comparing the JSON, ignoring key order), or, for a bare
  document or an older copy of an edited animation, when any stored animation has it.
  Identical animations with different ids are all kept.
- Ids are hex strings. An imported animation keeps its id, so links to `#anim/<id>` keep
  working. If a different animation with that id is already in the browser and is newer, the
  import is saved alongside it under a new id; otherwise the import replaces it.
- A document without `aspectRatio` (saved before aspect ratios existed) gets `[1, 1]`.
- An image whose id is already in the browser is skipped, since uploaded images never change.
- An animation whose uploaded image is missing still opens; that texture slot is black.

## Share links: `#share/<data>`

A share link carries one document JSON: compressed with raw DEFLATE (RFC 1951), then written as
base64url without padding (`src/lib/share.ts`). Texture slots holding the user's own images are
set to the empty built-in texture first, since a link can't carry the images or videos. Links to a file
(`#url/<address>`) or a GitHub gist (`#gist/<id>`) open a `.smoothstep.json` file or a bare
document JSON. A gist's file is the first one ending in `.smoothstep.json`, or else in `.json`.
