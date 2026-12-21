'use strict';

var app = window.RawToReels;
var state = app.state;

app.$('prev-cue').addEventListener('click', () => {
  const cues = app.visibleCaptions();
  const current = state.activeCueIndex;
  const upcoming = current < 0 ? cues.findIndex((cue) => app.captionStart(cue) > app.elapsedAt(state.sourceTime)) : current;
  app.jumpToCue(Math.max(0, upcoming - 1));
});
app.$('next-cue').addEventListener('click', () => {
  const cues = app.visibleCaptions(); const current = state.activeCueIndex; const upcoming = cues.findIndex((cue) => app.captionStart(cue) > app.elapsedAt(state.sourceTime) + .025);
  app.jumpToCue(upcoming >= 0 ? upcoming : Math.min(cues.length - 1, current + 1));
});
app.$('apply-all-position').addEventListener('change', (event) => { if (state.applyPositionAll !== event.target.checked) { app.saveHistory(); state.applyPositionAll = event.target.checked; } });
app.$('add-caption').addEventListener('click', () => {
  const duration = app.reelDuration();
  if (duration <= 0) return;
  const playhead = Math.min(Math.max(0, app.elapsedAt(state.sourceTime)), duration);
  const start = playhead < duration ? playhead : Math.max(0, duration - 4);
  const cue = { id: `cap-${crypto.randomUUID()}`, text: 'New caption', start, end: Math.min(duration, start + 4), entire: false, marks: [], supplemental: true };
  cue.position = app.defaultCaptionPosition(cue);
  app.saveHistory(); app.currentSupplemental().push(cue);
  state.activeCueIndex = app.visibleCaptions().indexOf(cue);
  app.renderEditor(); app.jumpToCue(state.activeCueIndex);
  const box = elements.editor.querySelector(`.cue[data-index="${state.activeCueIndex}"] .text-box`);
  box?.focus({ preventScroll: true });
  if (box) { app.restoreSelection(box, 0, cue.text.length); state.selection = { index: state.activeCueIndex, start: 0, end: cue.text.length, backward: false }; }
  app.setStatus('Supplemental caption added.');
});
app.$('undo').addEventListener('click', app.undo);
document.addEventListener('keydown', (event) => {
  if (event.altKey || !(event.ctrlKey || event.metaKey)) return;
  const box = document.activeElement?.closest?.('.text-box');
  if (!event.shiftKey && event.key.toLowerCase() === 'z' && (box || document.activeElement?.closest?.('.cue-tools') || document.activeElement?.id === 'undo')) { event.preventDefault(); app.undo(); return; }
  const shortcut = event.shiftKey && event.code?.match(/^Digit([0-4])$/);
  if (!shortcut || !box) return;
  event.preventDefault(); state.selection = app.captureSelection() || state.selection;
  app.applyWordColor(Number(box.closest('.cue').dataset.index), [null, '#ffffff', '#ff3030', '#ffcb00', '#0868f9'][Number(shortcut[1])]);
});
document.addEventListener('selectionchange', () => { const selection = app.captureSelection(); if (selection) state.selection = selection; });
app.$('reset').addEventListener('click', () => {
  const cues = app.allCues();
  if (cues.every((cue, index) => cue.text === state.originalTexts[index] && JSON.stringify(cue.marks || []) === JSON.stringify(state.originalMarks[index] || []))) return;
  app.saveHistory();
  cues.forEach((cue, index) => { cue.text = state.originalTexts[index]; cue.marks = (state.originalMarks[index] || []).map((mark) => ({ ...mark })); if (cue.reference && state.model.kind === 'reels') cue.reference.text = cue.text; });
  app.renderEditor();
});
app.$('clear').addEventListener('click', () => app.loadModel({ kind: 'empty', raw: null, cues: [], options: [], extent: state.videoURL ? app.duration() : 0 }));
app.$('media-json-file').addEventListener('change', async (event) => {
  const file = event.target.files[0]; if (!file) return;
  try { const raw = JSON.parse(await file.text()); const next = Array.isArray(raw.segments) && raw.groups !== undefined ? app.fromLegacy(raw) : raw.options !== undefined ? app.fromReels(raw) : app.fromTranscript(raw); app.loadModel(next); }
  catch (error) { app.setStatus(`Could not load JSON: ${error.message}`, true); }
  event.target.value = '';
});
app.$('download-json').addEventListener('click', () => {
  let payload;
  if (state.model.kind === 'reels') {
    app.allCues().forEach((cue) => { if (cue.reference) cue.reference.text = cue.text; });
    payload = structuredClone(state.model.raw);
  } else if (state.model.kind === 'transcript') {
    payload = structuredClone(state.model.raw);
    payload.segments = state.model.cues.map((cue) => ({ start: cue.start, end: cue.end, text: cue.text }));
  } else {
    const cues = app.allCues();
    payload = { segments: cues.map((cue) => [[cue.text, cue.start, cue.end]]), groups: cues.map((_, index) => [[[index, 0, 0]]]) };
  }
  payload.schema_version = '1.2';
  payload.caption_studio = app.serializeCaptionStudio();
  const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })); const link = document.createElement('a'); link.href = url; link.download = 'edited_captions.json'; link.click(); app.setStatus('Caption project saved.'); setTimeout(() => URL.revokeObjectURL(url), 60000);
});
app.$('video-file').addEventListener('change', (event) => { app.loadVideo(event.target.files[0]); event.target.value = ''; });
app.$('export').addEventListener('click', app.exportVideo);
app.updateStylePreview();
app.loadModel(app.sample());
app.refreshLibrary();
