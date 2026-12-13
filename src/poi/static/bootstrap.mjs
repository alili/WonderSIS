if (typeof ReadableStream !== 'undefined' && ReadableStream.prototype && typeof ReadableStream.prototype[Symbol.asyncIterator] !== 'function') {
  ReadableStream.prototype[Symbol.asyncIterator] = function () {
    const reader = this.getReader();
    return {
      next() { return reader.read(); },
      return() {
        try { reader.releaseLock(); } catch (e) {}
        return Promise.resolve({ value: undefined, done: true });
      },
      [Symbol.asyncIterator]() { return this; }
    };
  };
}
if (typeof URL !== 'undefined' && typeof URL.parse !== 'function') {
  URL.parse = function (u, b) {
    try { return b !== undefined ? new URL(u, b) : new URL(u); } catch (e) { return null; }
  };
}

let enginePromise = null;

function loadPinyin() {
  return import('./pinyin.mjs')
    .then((mod) => {
      window.pinyin = mod.pinyin || (mod.default && mod.default.pinyin) || null;
      return window.pinyin;
    })
    .catch(() => null);
}

function loadPdfjs() {
  return import('./pdf.min.mjs')
    .then((pdfjsLib) => {
      if (pdfjsLib && pdfjsLib.GlobalWorkerOptions) {
        pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('./pdf.worker.min.mjs', import.meta.url).href;
      }
      window.pdfjsLib = pdfjsLib;
      return pdfjsLib;
    })
    .catch(() => null);
}

function loadPoiEngine() {
  if (!enginePromise) {
    enginePromise = import('./poi_engine.js');
  }
  return enginePromise;
}

window.__loadPoiEngine = loadPoiEngine;
window.__poiEnginePromise = loadPoiEngine();
window.__poiBootstrapReady = Promise.all([loadPinyin(), loadPdfjs(), window.__poiEnginePromise]);
