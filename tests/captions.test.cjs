const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function studio() {
  const app = { state: { selected: -1, model: null, videoURL: null }, elements: { video: { duration: 4 } } };
  const context = vm.createContext({ window: { RawToReels: app }, structuredClone });
  for (const file of ['utils.js', 'captions.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'app', 'js', file), 'utf8'), context, { filename: file });
  }
  app.captionStyle = style();
  app._context = context;
  return app;
}

function style() {
  return { font: 'system', size: 28, position: 20, color: '#ffffff', outlineColor: '#000000', outline: 3, bgColor: '#000000', bg: 0, uppercase: false };
}

function reels() {
  return {
    schema_version: '1.0', source: 'test.mp4', transcript_end_seconds: 4,
    timestamp_unit: 'seconds_from_source_start', target_duration_seconds: { min: 1, max: 3 },
    options: [{ id: 'option_1', title: 'Cut', duration_seconds: 2, clips: [
      { start: 0, end: 1, captions: [{ start: 0, end: 1, text: 'First' }] },
      { start: 3, end: 4, captions: [{ start: 3, end: 4, text: 'Second' }] }
    ] }]
  };
}

function supplement(id, start, end, entire = false) {
  return { id, text: 'Extra', start, end, entire, marks: [{ start: 0, end: 5, color: '#ff3030' }], position: { x: 30, y: 45 } };
}

test('loads original reel files without supplemental captions', () => {
  const app = studio();
  const model = app.fromReels(reels());
  assert.equal(model.supplemental.source.length, 0);
  assert.equal(model.supplemental.options[0].length, 0);
  assert.equal(model.options[0].clips[0].captions[0].position, undefined);
});

test('loads 1.1 transcript projects with their existing style and word colors', () => {
  const app = studio();
  const raw = { schema_version: '1.1', source: 'test.mp4', language: 'en', segments: [{ start: 0, end: 1, text: 'Hello' }], caption_studio: { style: style(), options: { 0: [[{ start: 0, end: 5, color: '#ff3030' }]] } } };
  const model = app.fromTranscript(raw);
  assert.equal(model.cues[0].marks[0].color, '#ff3030');
  assert.equal(model.captionStyle.size, 28);
  assert.equal(model.supplemental.source.length, 0);
});

test('round trips positions and supplemental captions in 1.2', () => {
  const app = studio();
  const model = app.fromReels(reels());
  app.state.model = model;
  model.options[0].clips[0].captions[0].position = { x: 25, y: 45 };
  model.supplemental.source.push({ ...supplement('cap-source', .2, .4, true), supplemental: true });
  model.supplemental.options[0].push({ ...supplement('cap-option', .75, 1.25), supplemental: true });
  const saved = { ...reels(), schema_version: '1.2', caption_studio: app.serializeCaptionStudio() };
  assert.equal(saved.caption_studio.supplemental.source[0].supplemental, undefined);
  const reopened = app.fromReels(saved);
  assert.deepEqual({ ...reopened.options[0].clips[0].captions[0].position }, { x: 25, y: 45 });
  assert.equal(reopened.supplemental.options[0][0].marks[0].color, '#ff3030');
  assert.equal(reopened.supplemental.source[0].entire, true);
});

test('supplemental timing follows reel time across a source cut', () => {
  const app = studio();
  const model = app.fromReels(reels());
  model.supplemental.options[0].push({ ...supplement('cap-cut', .75, 1.25), supplemental: true });
  app.state.model = model;
  app.state.selected = 0;
  assert.ok(app.captionsAt(.9, .9).some((cue) => cue.id === 'cap-cut'));
  assert.ok(app.captionsAt(3.1, 1.1).some((cue) => cue.id === 'cap-cut'));
  assert.ok(!app.captionsAt(3.5, 1.5).some((cue) => cue.id === 'cap-cut'));
});

test('entire-video supplemental captions cover both cuts and full source', () => {
  const app = studio();
  const model = app.fromReels(reels());
  model.supplemental.source.push({ ...supplement('cap-source', .2, .4, true), supplemental: true });
  model.supplemental.options[0].push({ ...supplement('cap-entire', .2, .4, true), supplemental: true });
  app.state.model = model;
  app.state.selected = 0;
  assert.ok(app.captionsAt(3.5, 1.5).some((cue) => cue.id === 'cap-entire'));
  app.state.selected = -1;
  assert.ok(app.captionsAt(2.5, 2.5).some((cue) => cue.id === 'cap-source'));
});

test('round trips positions and supplemental text in a source transcript', () => {
  const app = studio();
  const raw = { source: 'test.mp4', language: 'en', segments: [{ start: 0, end: 1, text: 'Hello' }] };
  const model = app.fromTranscript(raw);
  app.state.model = model;
  model.cues[0].position = { x: 40, y: 55 };
  model.supplemental.source.push({ ...supplement('cap-source', 1, 2), supplemental: true });
  const saved = { ...raw, schema_version: '1.2', caption_studio: app.serializeCaptionStudio() };
  const reopened = app.fromTranscript(saved);
  assert.equal(reopened.cues[0].position.y, 55);
  assert.equal(reopened.supplemental.source[0].text, 'Extra');
});

test('rejects invalid positions, duplicate IDs, and times outside a reel', () => {
  const app = studio();
  const base = app.fromReels(reels());
  app.state.model = base;
  base.supplemental.source.push({ ...supplement('cap-repeat', .2, .4), supplemental: true });
  base.supplemental.options[0].push({ ...supplement('cap-repeat', .75, 1.25), supplemental: true });
  const saved = { ...reels(), schema_version: '1.2', caption_studio: app.serializeCaptionStudio() };
  assert.throws(() => app.fromReels(saved), /invalid values/);
  saved.caption_studio.supplemental.options[0][0].id = 'cap-unique';
  saved.caption_studio.positions[0][0] = { x: 101, y: 20 };
  assert.throws(() => app.fromReels(saved), /invalid position/);
  saved.caption_studio.positions[0][0] = null;
  saved.caption_studio.supplemental.options[0][0].end = 3;
  assert.throws(() => app.fromReels(saved), /invalid values/);
});

test('undo restores caption positions and deleted supplemental captions', () => {
  const app = studio();
  const model = app.fromReels(reels());
  app.state.model = model;
  app.state.history = [];
  app.state.activeCueIndex = 0;
  app.state.sourceTime = 0;
  app.state.applyPositionAll = false;
  app.$ = () => ({ disabled: false });
  app.stop = app.updateStylePreview = app.renderEditor = app.setStatus = () => {};
  const cue = model.options[0].clips[0].captions[0];
  const extra = { ...supplement('cap-undo', .5, 1), supplemental: true };
  model.supplemental.options[0].push(extra);
  app.saveHistory();
  cue.position = { x: 80, y: 60 };
  app.state.applyPositionAll = true;
  model.supplemental.options[0].splice(0, 1);
  app.undo();
  assert.equal(cue.position, undefined);
  assert.equal(model.supplemental.options[0][0].id, 'cap-undo');
  assert.equal(app.state.applyPositionAll, false);
});

test('canvas export draws each caption at its selected horizontal position', () => {
  const app = studio();
  app.$ = () => ({ addEventListener() {} });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'video-export.js'), 'utf8'), app._context, { filename: 'video-export.js' });
  const draws = [];
  const context = {
    measureText: (value) => ({ width: value.length * 10 }),
    fillRect() {}, save() {}, restore() {},
    fillText: (value, x, y) => draws.push({ value, x, y }),
    strokeText() {},
  };
  const canvas = { width: 720, height: 1280 };
  const media = { readyState: 0 };
  const left = { text: 'Left', marks: [], position: { x: 25, y: 20 } };
  const right = { text: 'Right', marks: [], position: { x: 75, y: 20 } };
  vm.runInContext('drawFrame', app._context)(context, canvas, media, [left, right]);
  assert.equal(draws.length, 2);
  assert.ok(draws[0].x < draws[1].x);
  assert.ok(draws[0].x < canvas.width / 2 && draws[1].x > canvas.width / 2);
});

test('preview placement clamps the complete caption box inside the frame', () => {
  const app = studio();
  app.elements.stage = { getBoundingClientRect: () => ({ width: 360, height: 640 }) };
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'caption-preview.js'), 'utf8'), app._context, { filename: 'caption-preview.js' });
  const layer = { style: {}, getBoundingClientRect: () => ({ width: 144, height: 100 }) };
  const placed = vm.runInContext('placeLayer', app._context)(layer, { x: 0, y: 100 });
  assert.equal(placed.x, 20);
  assert.equal(placed.y, 84.375);
  assert.equal(layer.style.left, '20%');
});

test('canvas wrapping keeps long colored words inside the text width', () => {
  const app = studio();
  app.$ = () => ({ addEventListener() {} });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'app', 'js', 'video-export.js'), 'utf8'), app._context, { filename: 'video-export.js' });
  const lines = vm.runInContext('captionLines', app._context)(
    { measureText: (value) => ({ width: value.length * 10 }) },
    { text: 'abcdefghij', marks: [{ start: 3, end: 7, color: '#ff3030' }] },
    app.captionStyle,
    30
  );
  assert.ok(lines.length > 1);
  assert.ok(lines.every((line) => line.width <= 30));
  assert.equal(lines.flatMap((line) => line.words.flatMap((word) => word.runs.map((run) => run.text))).join(''), 'abcdefghij');
  assert.ok(lines.flatMap((line) => line.words.flatMap((word) => word.runs)).some((run) => run.color === '#ff3030'));
});
