---
tool: codex
---

# Caption placement and supplemental captions

## Goal

Let people position a selected caption anywhere within the video frame and add independently timed text that can appear alongside transcribed captions. Preview, saved caption JSON, and exported video must agree.

## Proposed user experience

Selecting a caption row shows a blue outline around that caption in the preview. Dragging moves it horizontally or vertically while temporary center alignment guides appear. The full caption box stays within the 9:16 frame. Reset position returns the selected caption to its default placement. Moving one caption leaves the others in place.

An optional Apply position to all captions checkbox is off by default. When checked for a drag, the resulting position is copied to **speech captions in the current reel only**. Other supplemental captions keep their positions. Reset position affects the selected caption only.

A + Add caption button sits in the Captions tab. A new supplemental caption appears as a row with a subtle purple highlight and no labeled pill. It uses the existing text editor, word color controls, and preview positioning. Its start and end fields use the selected reel's playback clock; duration is calculated from them. Show for entire video spans the current reel's full playback duration, or the full source duration when Full source is selected. A supplemental caption can overlap speech, move independently, and be deleted independently. The proposed initial range is from the current playhead to four seconds later, capped at the timeline end.

Use the attached mockup as a reference for the preview outline, drag guides, control placement, and purple row treatment. Follow the app's existing light palette, typography, and layout. The mockup's phone controls, dark theme, and italic title are illustrative, not additional features.

## Current project context

- `app/index.html` contains one caption overlay in the video frame and a Captions tab built around speech rows.
- `app/js/playback.js` renders one active speech cue into that overlay. Its playback logic also updates the active row, so editing selection and playback activity need to be separated for overlapping captions.
- `app/js/video-export.js` draws one speech cue per frame. It uses source time while rendering each cut; supplemental timing must use elapsed reel time to remain correct across cuts.
- `app/js/captions.js` stores timed speech cues, word color ranges, selection, and undo. Its current snapshots assume a fixed list of cues.
- `app/js/app.js` saves schema 1.1 with global style and per-cue word colors. `app/js/captions.js` validates that structure strictly. Position and supplemental data need a versioned extension while older files remain loadable.
- `app/js/caption-style.js` and `app/css/studio.css` use one global Height from bottom setting for speech captions. A caption without an individual position should continue to follow it.

## Relevant files and components

| Area | Files | Planned change |
| --- | --- | --- |
| Captions tab and preview | `app/index.html`, `app/css/studio.css`, `app/css/base.css` | Add the requested controls, separate preview layers, selection outline, guides, and subtle purple row styling within the existing design system. |
| Caption model and editing | `app/js/captions.js`, `app/js/state.js`, `app/js/dom.js` | Add stable supplemental items, individual positions, timing edits, selection, deletion, and complete undo snapshots. |
| Live preview and style | `app/js/playback.js`, `app/js/caption-style.js` | Resolve all captions active at the playhead and position their preview layers consistently. |
| Save and load | `app/js/app.js`, `app/js/captions.js` | Save and validate position and supplemental data while accepting earlier JSON versions. |
| Video export | `app/js/video-export.js` | Draw every active caption at its stored position and use reel elapsed time for supplemental text. |

## Implementation steps

1. Extend the caption model. Give speech cues an optional frame-relative position. Store supplemental items separately for Full source and each reel option, with stable identity, text, word colors, position, start/end times, and an entire-video flag. Keep the existing global position as the fallback for speech cues without an override.
2. Extend the strict project format, likely to schema 1.2. Store per-cue positions and supplemental items under `caption_studio`; validate IDs, text, times, positions, and word color ranges. Continue loading NebulaOne 1.0 and Caption Studio 1.1 files without changing NebulaOne output.
3. Update the Captions tab. Show speech and supplemental rows in playback order. Add the requested button, purple highlight, timing fields, calculated duration, entire-video checkbox, independent delete action, Reset position, and apply-all checkbox. Reuse the current text and word color editing behavior.
4. Separate editor selection from playback activity. Selecting a row should show its preview outline and seek to a time when it is visible. Playback may change visible captions without stealing the caption being edited. Keep Previous and Next navigation useful with the combined list.
5. Render speech and supplemental captions as separate preview layers. Drag only the selected visible layer, convert pointer movement into frame-relative coordinates, and clamp the complete rendered box within the frame. Show center guides during a drag and hide them when it ends. Save one undo step for a completed drag.
6. Implement Reset position and the opt-in apply-all behavior. A completed drag with apply-all enabled copies the selected position to speech cues in the current reel; individual drags and resets otherwise affect only the selected caption.
7. Update export to draw every caption active at each frame. Resolve supplemental start/end against elapsed reel time, including across cut boundaries. Preserve word colors and placement. Exclude the blue outline and alignment guides from exported frames.
8. Include add, delete, timing, checkbox, text, word color, and position changes in undo. Keep existing Reset text and style controls working as before.

## Testing approach

- Select and drag a speech caption horizontally and vertically. Confirm other captions stay put, the box stays in frame, and Reset position restores its default.
- Repeat with a supplemental caption. Check overlap with speech and that each layer can be selected and moved independently.
- Check that guides appear only while dragging and that the blue outline follows the selected visible caption.
- Enable apply-all and drag; confirm only speech captions in the current reel receive the new position. Check other reel options and supplemental captions remain unchanged.
- Edit supplemental start/end times, verify duration updates, reject an invalid interval, and check Show for entire video across a cut.
- Add, edit, word-color, delete, and undo supplemental captions. Check speech editing, navigation, presets, Reset text, and undo still work.
- Save and reopen a project with positioned speech and supplemental captions. Load existing 1.0 and 1.1 files. Export a short reel and compare caption content, timing, colors, and placement with the preview; verify editor outlines and guides are absent.

## Risks and roadblocks

- Speech captions use source timestamps, while supplemental captions use elapsed reel timestamps. Preview and export must use the same timeline conversion at cut boundaries.
- Preview uses DOM/CSS and export uses canvas. Position coordinates and text wrapping may differ unless both use the same frame-relative rules and are checked with short and wrapping text.
- Existing undo and selection use cue indexes. Adding or deleting supplemental rows can shift indexes, so identity and snapshots must remain stable.
- Schema 1.1 validation rejects unknown metadata. A partial save/load change would produce files the app cannot reopen.

## Definition of done

- A selected caption can be dragged anywhere its full box fits within the preview, with a blue outline and temporary guides.
- Reset position and the opt-in, speech-only apply-all behavior work as described.
- Supplemental captions can be added, edited, colored, timed, positioned, shown for an entire timeline, and deleted independently while overlapping speech.
- Preview, reopened JSON, and exported video agree on caption content, timing, word colors, and placement. Editor selection controls never appear in the export.
- Existing speech editing and older project imports still work.

## Status

Implementation in progress. The caption model, editor controls, layered preview dragging, schema 1.2 save/load, and multi-caption export are implemented. Automated checks cover old imports, round trips, cross-cut timing, undo, and canvas placement. Manual browser review of the drag behavior and exported clips is still pending.

---
_Authored with Codex._
---
