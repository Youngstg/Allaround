import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { HybridPageInput, HybridTextSpan } from './pdf-logic';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorkerUrl;

export type HybridQualityPreset = 'compact' | 'balanced' | 'high';

const MAX_CANVAS_DIMENSION = 2400;

interface RenderConfig {
  dpi: number;
  jpegQuality: number;
}

export const getHybridRenderConfig = (
  preset: HybridQualityPreset,
  pageCount: number
): RenderConfig => {
  if (preset === 'compact') {
    return {
      dpi: pageCount > 5 ? 96 : 115,
      jpegQuality: pageCount > 5 ? 0.56 : 0.62,
    };
  }
  if (preset === 'high') {
    return {
      dpi: 180,
      jpegQuality: 0.85,
    };
  }
  // 'balanced' default: crisp ~150 DPI (adaptive for larger page counts)
  return {
    dpi: pageCount > 6 ? 125 : 150,
    jpegQuality: pageCount > 6 ? 0.72 : 0.78,
  };
};

const canvasToJpegBytes = (canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> => {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          reject(new Error('Gagal mengonversi halaman ke format gambar JPEG.'));
          return;
        }
        const ab = await blob.arrayBuffer();
        resolve(new Uint8Array(ab));
      },
      'image/jpeg',
      quality
    );
  });
};

/**
 * Renders every page of a PDF to JPEG bytes + extracts selectable text spans in PDF coordinates
 * using pdfjs-dist (background parser worker) + HTML5 Canvas.
 */
export const renderPdfPagesForHybrid = async (
  pdfBytes: Uint8Array,
  preset: HybridQualityPreset = 'balanced',
  onProgress?: (currentPage: number, totalPages: number) => void
): Promise<HybridPageInput[]> => {
  const loadingTask = pdfjsLib.getDocument({
    data: pdfBytes.slice(0),
    verbosity: 0,
  });

  const pdfDoc = await loadingTask.promise;
  const totalPages = pdfDoc.numPages;
  const { dpi, jpegQuality } = getHybridRenderConfig(preset, totalPages);

  const pagesData: HybridPageInput[] = [];

  try {
    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      onProgress?.(pageNum, totalPages);

      const page = await pdfDoc.getPage(pageNum);
      const viewport1x = page.getViewport({ scale: 1 });

      // Calculate scale capped safely within MAX_CANVAS_DIMENSION
      let renderScale = dpi / 72;
      const maxDim = Math.max(viewport1x.width, viewport1x.height);
      if (maxDim * renderScale > MAX_CANVAS_DIMENSION) {
        renderScale = MAX_CANVAS_DIMENSION / maxDim;
      }

      const renderViewport = page.getViewport({ scale: renderScale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(renderViewport.width));
      canvas.height = Math.max(1, Math.round(renderViewport.height));

      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) {
        throw new Error('Gagal menginisialisasi kanvas 2D di browser.');
      }

      // White background prevents transparent elements turning black in JPEG
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({
        canvas,
        canvasContext: ctx,
        viewport: renderViewport,
      }).promise;

      const jpegBytes = await canvasToJpegBytes(canvas, jpegQuality);

      // Immediately release canvas GPU/RAM backing store
      canvas.width = 0;
      canvas.height = 0;

      // Extract text spans & transform into PDF bottom-left coordinates at scale=1
      const textContent = await page.getTextContent();
      const textSpans: HybridTextSpan[] = [];

      for (const item of textContent.items) {
        if (!('str' in item) || !item.str || !item.str.trim()) continue;
        const m = pdfjsLib.Util.transform(viewport1x.transform, item.transform);
        // Map viewport (top-left Y-down) back to PDF (bottom-left Y-up)
        const pdfTransform: [number, number, number, number, number, number] = [
          m[0],
          -m[1],
          m[2],
          -m[3],
          m[4],
          viewport1x.height - m[5],
        ];
        textSpans.push({
          str: item.str,
          width: item.width,
          height: item.height,
          transform: pdfTransform,
        });
      }

      pagesData.push({
        width: viewport1x.width,
        height: viewport1x.height,
        jpegBytes,
        textSpans,
      });

      page.cleanup();

      // Yield briefly to keep UI animations smooth
      await new Promise((r) => setTimeout(r, 0));
    }
  } finally {
    await pdfDoc.destroy();
  }

  return pagesData;
};
