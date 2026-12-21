'use strict';

window.RawToReels = window.RawToReels || {};
var app = window.RawToReels;

app.$ = (id) => document.getElementById(id);
app.elements = {
  video: app.$('video'), stage: app.$('stage'), scrub: app.$('scrub'),
  layers: app.$('caption-layers'), editor: app.$('editor'), status: app.$('status')
};
