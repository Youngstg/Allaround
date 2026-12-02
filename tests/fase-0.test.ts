import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { PDFDocument } from 'pdf-lib';
import { 
  validatePdfHeader, 
  processPdfCompression,
  buildHybridSandwichPdf,
  MAX_PDF_SIZE_BYTES 
} from '../src/utils/pdf-logic';

const BERKAS_DIR = path.resolve('uat', 'berkas-uji');

describe('Fase 0: Validasi dan Logika Kompresi PDF', () => {

  // ==========================================
  // 1. Validasi Header %PDF-
  // ==========================================
  describe('validatePdfHeader', () => {
    it('harus menerima buffer dengan header %PDF-', () => {
      const headerBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2D, 0x31, 0x2E, 0x34]); // %PDF-1.4
      const result = validatePdfHeader(headerBytes);
      expect(result.valid).toBe(true);
    });

    it('harus menolak buffer yang tidak memiliki header %PDF-', () => {
      const fakeBytes = new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10]); // JPEG magic bytes
      const result = validatePdfHeader(fakeBytes);
      expect(result.valid).toBe(false);
      expect(result.error).toContain('bukan dokumen PDF');
    });

    it('harus menolak buffer yang terlalu kecil (< 5 bytes)', () => {
      const tinyBytes = new Uint8Array([0x25, 0x50]);
      const result = validatePdfHeader(tinyBytes);
      expect(result.valid).toBe(false);
    });
  });

  // ==========================================
  // 2. Batas Ukuran File (Max 25 MB)
  // ==========================================
  describe('Batas Ukuran Berkas 25 MB', () => {
    it('harus menolak file yang melebihi 25 MB seketika', async () => {
      const dummyBuffer = new ArrayBuffer(100);
      const fakeLargeSize = 26 * 1024 * 1024; // 26 MB

      const result = await processPdfCompression(dummyBuffer, fakeLargeSize);
      expect(result.success).toBe(false);
      expect(result.error).toContain('Ukuran file melebihi batas maksimal 25 MB');
    });
  });

  // ==========================================
  // 3. Penanganan PDF Berkata Sandi (B7)
  // ==========================================
  describe('Penanganan PDF Terenkripsi / Password (B7)', () => {
    it('harus menolak PDF berpassword dengan pesan ramah, tanpa ignoreEncryption', async () => {
      const passPath = path.join(BERKAS_DIR, 'pdf_password.pdf');
      if (fs.existsSync(passPath)) {
        const fileBuf = fs.readFileSync(passPath);
        const arrayBuf = fileBuf.buffer.slice(fileBuf.byteOffset, fileBuf.byteOffset + fileBuf.byteLength);

        const result = await processPdfCompression(arrayBuf, fileBuf.length);
        expect(result.success).toBe(false);
        expect(result.error).toBe('PDF ini dikunci kata sandi, buka kuncinya dulu.');
      }
    });
  });

  // ==========================================
  // 4. Penanganan Berkas Rusak & Palsu (B8)
  // ==========================================
  describe('Penanganan Berkas Rusak & Palsu (B8)', () => {
    it('harus menolak file palsu JPEG berekstensi PDF', async () => {
      const fakePath = path.join(BERKAS_DIR, 'file_palsu_jpg.pdf');
      if (fs.existsSync(fakePath)) {
        const fileBuf = fs.readFileSync(fakePath);
        const arrayBuf = fileBuf.buffer.slice(fileBuf.byteOffset, fileBuf.byteOffset + fileBuf.byteLength);

        const result = await processPdfCompression(arrayBuf, fileBuf.length);
        expect(result.success).toBe(false);
        expect(result.error).toContain('bukan dokumen PDF');
      }
    });

    it('harus menolak file PDF rusak 63 byte tanpa menghasilkan file 0 KB', async () => {
      const rusakPath = path.join(BERKAS_DIR, 'pdf_rusak.pdf');
      if (fs.existsSync(rusakPath)) {
        const fileBuf = fs.readFileSync(rusakPath);
        const arrayBuf = fileBuf.buffer.slice(fileBuf.byteOffset, fileBuf.byteOffset + fileBuf.byteLength);

        const result = await processPdfCompression(arrayBuf, fileBuf.length);
        expect(result.success).toBe(false);
        expect(result.error).toBe('File PDF rusak atau tidak lengkap.');
        expect(result.compressedBytes).toBeUndefined();
      }
    });
  });

  // ==========================================
  // 5. Kejujuran Ukuran & Berkas Sudah Optimal (B2 & B9)
  // ==========================================
  describe('Kejujuran Ukuran Kompresi (B2 & B9)', () => {
    it('tidak boleh menggunakan konstanta pengali fiktif 0.45', async () => {
      const smallPdfPath = path.join(BERKAS_DIR, 'pdf_kecil.pdf');
      if (fs.existsSync(smallPdfPath)) {
        const fileBuf = fs.readFileSync(smallPdfPath);
        const arrayBuf = fileBuf.buffer.slice(fileBuf.byteOffset, fileBuf.byteOffset + fileBuf.byteLength);

        const result = await processPdfCompression(arrayBuf, fileBuf.length, 'hybrid');
        expect(result.success).toBe(true);

        // Ukuran hasil tidak boleh merupakan Math.floor(file.size * 0.45)
        const fakeMultiplierSize = Math.floor(fileBuf.length * 0.45);
        expect(result.finalSize).not.toBe(fakeMultiplierSize);
      }
    });

    it('harus mengembalikan file asli jika hasil kompresi membengkak (B9)', async () => {
      const verySmallPdfPath = path.join(BERKAS_DIR, 'pdf_sangat_kecil.pdf');
      if (fs.existsSync(verySmallPdfPath)) {
        const fileBuf = fs.readFileSync(verySmallPdfPath);
        const arrayBuf = fileBuf.buffer.slice(fileBuf.byteOffset, fileBuf.byteOffset + fileBuf.byteLength);

        const result = await processPdfCompression(arrayBuf, fileBuf.length, 'hybrid');
        expect(result.success).toBe(true);
        expect(result.isOptimized).toBe(true);
        expect(result.finalSize).toBe(fileBuf.length);
        expect(result.message).toBe('File sudah optimal, kompresi tidak memperkecil ukuran.');
        // Berkas asli dikembalikan, tidak ada pembengkakan yang dipaksakan
        expect(result.compressedBytes?.length).toBe(fileBuf.length);
      }
    });
  });

  // ==========================================
  // 6. Hybrid Sandwich Engine & Real Deflate Compression
  // ==========================================
  describe('Hybrid Sandwich Engine & Deflate Stream Compression', () => {
    it('harus membangun Hybrid Sandwich PDF lebih kecil dari file besar sambil mempertahankan teks tak kasat mata (selectable)', async () => {
      const sharp = (await import('sharp')).default;
      const tinyJpg = await sharp({
        create: { width: 100, height: 140, channels: 3, background: { r: 255, g: 255, b: 255 } }
      }).jpeg({ quality: 75 }).toBuffer();

      const fakeLargeOriginal = new Uint8Array(500 * 1024); // 500 KB bloated file simulation
      const result = await buildHybridSandwichPdf(
        [
          {
            width: 595,
            height: 842,
            jpegBytes: new Uint8Array(tinyJpg),
            textSpans: [
              {
                str: 'Curriculum Vitae - Budi Santoso 🚀',
                width: 210,
                height: 16,
                transform: [16, 0, 0, 16, 50, 750],
              },
              {
                str: 'Full Stack Engineer',
                width: 120,
                height: 12,
                transform: [12, 0, 0, 12, 50, 725],
              },
            ],
          },
        ],
        fakeLargeOriginal,
        fakeLargeOriginal.length
      );

      expect(result.success).toBe(true);
      expect(result.isOptimized).toBe(false);
      expect(result.finalSize).toBeLessThan(100 * 1024);
      expect(result.textSpanCount).toBe(2);
      expect(result.compressedBytes).toBeDefined();

      // Verifikasi teks dapat diekstrak kembali oleh pdfjs-dist (ctrl+F / select / ATS)
      const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
      const loadedDoc = await pdfjs.getDocument({ data: result.compressedBytes!.slice(0), verbosity: 0 }).promise;
      expect(loadedDoc.numPages).toBe(1);
      const page = await loadedDoc.getPage(1);
      const tc = await page.getTextContent();
      const extractedText = tc.items.map((i: any) => i.str || '').join(' ');
      expect(extractedText).toContain('Curriculum Vitae');
      expect(extractedText).toContain('Full Stack Engineer');
    });

    it('harus tetap mengembalikan file asli jika Hybrid Sandwich menghasilkan ukuran >= file asli', async () => {
      const verySmallPdfPath = path.join(BERKAS_DIR, 'pdf_sangat_kecil.pdf');
      if (fs.existsSync(verySmallPdfPath)) {
        const sharp = (await import('sharp')).default;
        const tinyJpg = await sharp({
          create: { width: 50, height: 50, channels: 3, background: { r: 255, g: 255, b: 255 } }
        }).jpeg({ quality: 80 }).toBuffer();

        const fileBuf = fs.readFileSync(verySmallPdfPath);
        const result = await buildHybridSandwichPdf(
          [{ width: 595, height: 842, jpegBytes: new Uint8Array(tinyJpg), textSpans: [] }],
          new Uint8Array(fileBuf),
          fileBuf.length
        );
        expect(result.success).toBe(true);
        expect(result.isOptimized).toBe(true);
        expect(result.finalSize).toBe(fileBuf.length);
      }
    });

    it('harus mengompresi stream PDF yang belum terkompresi di mode deflate lossless', async () => {
      const doc = await PDFDocument.create();
      const page = doc.addPage([400, 400]);
      // Draw lots of repeated lines to make an uncompressed stream > 64 bytes
      for (let i = 0; i < 40; i++) {
        page.drawText('Repeated compressible PDF content stream line ' + i, { x: 20, y: 380 - i * 8, size: 8 });
      }
      // Save with useObjectStreams: false so content stream stays raw/unfiltered if possible or inspect savings
      const rawBytes = await doc.save({ useObjectStreams: false });
      const arrayBuf = rawBytes.buffer.slice(rawBytes.byteOffset, rawBytes.byteOffset + rawBytes.byteLength);
      const res = await processPdfCompression(arrayBuf, rawBytes.length, 'deflate');
      expect(res.success).toBe(true);
      expect(res.finalSize).toBeLessThanOrEqual(rawBytes.length);
    });
  });
});

