import {
  processPdfCompression,
  buildHybridSandwichPdf,
  HybridPageInput,
} from '../utils/pdf-logic';

export type WorkerCompressionMessage =
  | {
      id: string;
      type?: 'deflate';
      arrayBuffer: ArrayBuffer;
      originalSize: number;
      compressionMode?: 'hybrid' | 'deflate';
    }
  | {
      id: string;
      type: 'hybrid-assemble';
      pagesData: HybridPageInput[];
      originalBytes: Uint8Array;
      originalSize: number;
    };

self.onmessage = async (e: MessageEvent<WorkerCompressionMessage>) => {
  const payload = e.data;
  const { id } = payload;

  try {
    if (payload.type === 'hybrid-assemble') {
      const result = await buildHybridSandwichPdf(
        payload.pagesData,
        payload.originalBytes,
        payload.originalSize
      );
      self.postMessage({ id, ...result });
      return;
    }

    const result = await processPdfCompression(
      payload.arrayBuffer,
      payload.originalSize,
      payload.compressionMode || 'deflate'
    );
    self.postMessage({ id, ...result });
  } catch (err: any) {
    self.postMessage({
      id,
      success: false,
      error: 'Terjadi kesalahan saat memproses PDF: ' + (err?.message || 'Gagal memproses.'),
    });
  }
};
