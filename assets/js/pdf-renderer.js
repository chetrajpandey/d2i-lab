// Shared by the static poster gallery and the local upload form.
let library;
const root = new URL('../vendor/pdfjs/', import.meta.url);
const documents = new Map();
async function engine() {
  if (!library) library = import(new URL('pdf.min.mjs', root).href).then(pdfjs => {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdf.worker.min.mjs', root).href;
    return pdfjs;
  });
  return library;
}
export async function loadPDF(source) {
  const pdfjs = await engine();
  const options = { cMapUrl: new URL('cmaps/', root).href, cMapPacked: true,
    standardFontDataUrl: new URL('standard_fonts/', root).href,
    wasmUrl: new URL('wasm/', root).href, isEvalSupported: false };
  if (typeof source === 'string') {
    if (!documents.has(source)) documents.set(source, pdfjs.getDocument({ ...options, url: source }).promise.catch(e => { documents.delete(source); throw e; }));
    return documents.get(source);
  }
  return pdfjs.getDocument({ ...options, data: new Uint8Array(source) }).promise;
}
export async function drawPDFPage(pdf, number, canvas, scale, maxPixels = 10000000) {
  const page = await pdf.getPage(number);
  const view = page.getViewport({ scale });
  const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(maxPixels / (view.width * view.height)));
  canvas.width = Math.max(1, Math.ceil(view.width * ratio));
  canvas.height = Math.max(1, Math.ceil(view.height * ratio));
  canvas.style.width = `${view.width}px`;
  canvas.style.height = `${view.height}px`;
  const task = page.render({ canvasContext: canvas.getContext('2d'), viewport: view,
    transform: ratio === 1 ? null : [ratio, 0, 0, ratio, 0, 0], background: '#ffffff' });
  await task.promise;
  return view;
}
export async function createPDFCover(file) {
  const pdf = await loadPDF(await file.arrayBuffer());
  try {
    const first = await pdf.getPage(1), base = first.getViewport({ scale: 1 });
    const canvas = document.createElement('canvas');
    await drawPDFPage(pdf, 1, canvas, 1100 / base.width, 2500000);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', .9));
    if (!blob) throw new Error('Cover image could not be generated.');
    return blob;
  } finally { await pdf.destroy(); }
}
