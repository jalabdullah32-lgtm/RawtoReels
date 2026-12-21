---
tool: codex
---

# Fix Caption Studio font size slider

## Goal

Make the Font size slider visibly grow and shrink speech captions in the video preview. The preview and exported video should use the same selected size.

## Proposed user experience

In the Style tab, dragging Font size changes the caption text size immediately. The text stays anchored at its chosen Height from bottom, apart from the space naturally needed by larger or smaller text. A downloaded video shows the same relative text size as the preview.

## Current project context

The slider updates `captionStyle.size`, and `app.updateStylePreview()` applies a scaled `fontSize` to the outer `#overlay` element. The visible child `.overlay-text` has a fixed `font-size: 28px`, so it does not inherit that value. Changes to the outer overlay can affect its line box and make the caption appear to shift. The canvas exporter already calculates font size from `captionStyle.size`. This explains the reported behavior from code inspection; browser reproduction remains part of verification.

## Relevant files and components

- `app/css/studio.css`: the fixed font size on `.overlay-text` and the overlay's layout rules.
- `app/js/caption-style.js`: the slider state, preview scaling, and style updates.
- `app/js/video-export.js`: the canvas font calculation used for the exported video.
- `app/index.html`: the Font size and Height from bottom controls and preview elements.

## Implementation steps

1. Remove the fixed font size from the visible caption text or apply the computed size directly to it, so the slider controls the text that users see. Keep the size scaled to the 9:16 preview width.
2. Check the overlay layout at small, default, and large values. Adjust only what is needed to keep the caption's bottom anchor stable while the text changes size and wraps.
3. Compare preview and canvas export sizing at the same values. Align their calculations if the browser check reveals a mismatch.

## Testing approach

- Open Caption Studio with a caption visible. Move Font size through its minimum, default, and maximum values and confirm that the text itself changes size immediately.
- At a fixed Height from bottom setting, confirm the caption does not drift vertically as the slider moves, apart from the expected change in text height and wrapping.
- Check a short and a wrapping caption in the preview.
- Export a short clip at two clearly different font sizes and compare each result with its preview.
- Confirm the font size preset and reset controls still update the preview.

## Risks and roadblocks

- Preview text uses CSS while export text uses canvas. Line wrapping can differ even when font sizes match; verify both with a wrapping caption.
- The preview scales size from the stage width. A direct change to the child text must retain that scaling.

## Definition of done

- The Font size slider visibly and continuously changes caption text size in the preview.
- The selected height remains visually stable as size changes.
- Exported captions reflect the selected size and closely match the preview.
- Presets and Reset style continue to work.

## Status

Completed. The preview caption now inherits the slider's scaled font size, and the user confirmed the fix works.

---
_Authored with Codex._
---
