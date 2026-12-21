'use strict';

var app = window.RawToReels;
var state = app.state;
var elements = app.elements;

const previewLayers = new Map();

function placeLayer(layer, position) {
  const frame = elements.stage.getBoundingClientRect();
  if (!frame.width || !frame.height) return position;
  const box = layer.getBoundingClientRect();
  const halfWidth = box.width / frame.width * 50;
  const height = box.height / frame.height * 100;
  const x = Math.max(halfWidth, Math.min(100 - halfWidth, position.x));
  const y = Math.max(0, Math.min(100 - height, position.y));
  layer.style.left = `${x}%`;
  layer.style.bottom = `${y}%`;
  return { x, y };
}

function makeLayer(cue) {
  const layer = document.createElement('div');
  layer.className = 'caption-layer';
  const text = document.createElement('span');
  text.className = 'overlay-text';
  layer.append(text);
  let gesture = null;
  layer.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || state.exporting) return;
    const index = app.visibleCaptions().indexOf(cue);
    if (index < 0) return;
    app.stop();
    app.setActiveCue(index);
    elements.editor.querySelector(`.cue[data-index="${index}"]`)?.scrollIntoView({ block: 'nearest' });
    const original = cue.position ? { ...cue.position } : null;
    gesture = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, original, position: app.captionPosition(cue), snapshot: app.historySnapshot(), moved: false };
    layer.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  layer.addEventListener('pointermove', (event) => {
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    const frame = elements.stage.getBoundingClientRect();
    if (!frame.width || !frame.height) return;
    if (Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY) < 2) return;
    const candidate = { x: gesture.position.x + (event.clientX - gesture.startX) / frame.width * 100, y: gesture.position.y - (event.clientY - gesture.startY) / frame.height * 100 };
    const placed = placeLayer(layer, candidate);
    if (Math.abs(placed.x - gesture.position.x) > .05 || Math.abs(placed.y - gesture.position.y) > .05) {
      cue.position = placed;
      gesture.moved = true;
      layer.classList.add('dragging');
      elements.stage.classList.add('dragging-caption');
    }
  });
  const finish = (event) => {
    if (!gesture || event.pointerId !== gesture.pointerId) return;
    const current = gesture;
    gesture = null;
    layer.classList.remove('dragging');
    elements.stage.classList.remove('dragging-caption');
    if (event.type === 'pointercancel') {
      if (current.original) cue.position = current.original;
      else delete cue.position;
    } else if (current.moved) {
      app.pushHistory(current.snapshot);
      if (state.applyPositionAll) app.visibleCues().forEach((speech) => { speech.position = { ...cue.position }; });
      app.setStatus(state.applyPositionAll ? 'Position applied to speech captions in this reel.' : 'Caption position updated.');
    }
    if (current.moved) app.renderEditor();
    else app.renderPreview();
  };
  layer.addEventListener('pointerup', finish);
  layer.addEventListener('pointercancel', finish);
  return layer;
}

app.renderPreview = () => {
  if (!state.model) return;
  const style = app.captionStyle;
  const scale = (elements.stage.clientWidth || 360) / 360;
  const cues = app.captionsAt(state.sourceTime, app.elapsedAt(state.sourceTime));
  for (const [cue, layer] of previewLayers) {
    if (cues.includes(cue)) continue;
    layer.remove();
    previewLayers.delete(cue);
  }
  cues.forEach((cue, order) => {
    let layer = previewLayers.get(cue);
    if (!layer) { layer = makeLayer(cue); previewLayers.set(cue, layer); elements.layers.append(layer); }
    const selected = app.visibleCaptions()[state.activeCueIndex] === cue;
    layer.classList.toggle('selected', selected);
    layer.style.zIndex = selected ? '100' : String(order);
    layer.style.fontFamily = app.fontFamily();
    layer.style.fontSize = `${style.size * scale}px`;
    const text = layer.firstElementChild;
    const marks = JSON.stringify(cue.marks || []);
    if (layer._captionText !== cue.text || layer._captionMarks !== marks) {
      app.renderColoredText(text, cue);
      layer._captionText = cue.text;
      layer._captionMarks = marks;
    }
    text.style.color = style.color;
    text.style.webkitTextStroke = `${style.outline * scale}px ${style.outlineColor}`;
    text.style.paintOrder = 'stroke fill';
    text.style.background = app.rgba(style.bgColor, style.bg / 100);
    text.style.textTransform = style.uppercase ? 'uppercase' : 'none';
    text.style.padding = style.bg > 0 ? `${5 * scale}px ${9 * scale}px` : '0';
    text.style.borderRadius = `${7 * scale}px`;
    placeLayer(layer, app.captionPosition(cue));
  });
};
