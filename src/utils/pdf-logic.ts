import {
  PDFDocument,
  PDFRawStream,
  PDFName,
  PDFNumber,
  StandardFonts,
  PDFFont,
  pushGraphicsState,
  popGraphicsState,
  beginText,
  endText,
  setTextRenderingMode,
  TextRenderingMode,
  setFontAndSize,
  setTextMatrix,
  setCharacterSqueeze,
  showText,
} from 'pdf-lib';

export const MAX_PDF_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

export interface PdfValidationResult {
  valid: boolean;
  error?: string;
  isEncrypted?: boolean;
}

export interface PdfDocumentCheckResult {
  valid: boolean;
  error?: string;
  pageCount?: number;
  pdfDoc?: PDFDocument;
}

export interface HybridTextSpan {
  str: string;
  width: number;
  height: number;
  /** Affine matrix [a, b, c, d, tx, ty] in PDF bottom-left page coordinates (scale=1) */
  transform: [number, number, number, number, number, number];
}

export interface HybridPageInput {
  width: number;
  height: number;
  jpegBytes: Uint8Array;
  textSpans: HybridTextSpan[];
}

export interface PdfCompressionResult {
  success: boolean;
  isOptimized?: boolean;
  compressedBytes?: Uint8Array;
  finalSize?: number;
  originalSize?: number;
  pageCount?: number;
  textSpanCount?: number;
  modeUsed?: 'hybrid' | 'deflate';
  message?: string;
  error?: string;
}

/**
 * Validates whether the given buffer has a standard %PDF- header in the first 1024 bytes.
 */
export const validatePdfHeader = (buffer: ArrayBuffer | Uint8Array): PdfValidationResult => {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  if (bytes.length < 5) {
    return { valid: false, error: 'File terlalu kecil atau bukan PDF yang valid.' };
  }

  // Look for '%PDF-' (0x25, 0x50, 0x44, 0x46, 0x2D)
  const headerLimit = Math.min(bytes.length - 4, 1024);
  let found = false;
  for (let i = 0; i < headerLimit; i++) {
    if (
      bytes[i] === 0x25 &&
      bytes[i + 1] === 0x50 &&
      bytes[i + 2] === 0x44 &&
      bytes[i + 3] === 0x46 &&
      bytes[i + 4] === 0x2d
    ) {
      found = true;
      break;
    }
  }

  if (!found) {
    return { valid: false, error: 'File ini bukan dokumen PDF yang valid.' };
  }

  return { valid: true };
};

/**
 * Validates size limit, %PDF- header, encryption status, and readable pages structure.
 */
export const validatePdfDocument = async (
  buffer: ArrayBuffer | Uint8Array,
  originalSize: number
): Promise<PdfDocumentCheckResult> => {
  if (originalSize > MAX_PDF_SIZE_BYTES) {
    return {
      valid: false,
      error: 'Ukuran file melebihi batas maksimal 25 MB. Silakan pilih dokumen yang lebih kecil.',
    };
  }

  const headerCheck = validatePdfHeader(buffer);
  if (!headerCheck.valid) {
    return {
      valid: false,
      error: headerCheck.error || 'File ini bukan dokumen PDF yang valid.',
    };
  }

  let pdfDoc: PDFDocument;
  try {
    pdfDoc = await PDFDocument.load(buffer);
  } catch (loadErr: any) {
    const msg = loadErr?.message || '';
    if (/encrypted/i.test(msg)) {
      return {
        valid: false,
        error: 'PDF ini dikunci kata sandi, buka kuncinya dulu.',
      };
    }
    return {
      valid: false,
      error: 'File PDF rusak atau tidak lengkap.',
    };
  }

  let pageCount = 0;
  try {
    pageCount = pdfDoc.getPageCount();
  } catch {
    return {
      valid: false,
      error: 'File PDF rusak atau tidak lengkap.',
    };
  }

  if (pageCount === 0) {
    return {
      valid: false,
      error: 'File PDF rusak atau tidak lengkap.',
    };
  }

  return { valid: true, pageCount, pdfDoc };
};

/**
 * Compresses raw bytes using native zlib-wrapped deflate (RFC 1950) when available.
 */
export const deflateBytes = async (data: Uint8Array): Promise<Uint8Array | null> => {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const cs = new CompressionStream('deflate');
    const writer = cs.writable.getWriter();
    writer.write(new Uint8Array(data));
    writer.close();
    const buffer = await new Response(cs.readable).arrayBuffer();
    return new Uint8Array(buffer);
  } catch {
    return null;
  }
};

/**
 * Strips metadata dictionaries cleanly.
 */
const stripDocMetadata = (doc: PDFDocument) => {
  doc.setTitle('');
  doc.setAuthor('');
  doc.setSubject('');
  doc.setKeywords([]);
  doc.setProducer('AllAround PDF Engine');
  doc.setCreator('AllAround Web');
};

/**
 * Lossless structural optimization & Flate stream compression using pdf-lib.
 */
export const processPdfCompression = async (
  arrayBuffer: ArrayBuffer,
  originalSize: number,
  compressionMode: 'hybrid' | 'deflate' = 'hybrid'
): Promise<PdfCompressionResult> => {
  const originalCopy = new Uint8Array(arrayBuffer).slice(0);
  const check = await validatePdfDocument(originalCopy, originalSize);

  if (!check.valid || !check.pdfDoc) {
    return {
      success: false,
      error: check.error || 'File PDF rusak atau tidak lengkap.',
    };
  }

  const srcDoc = check.pdfDoc;
  const pageCount = check.pageCount || srcDoc.getPageCount();

  // Copy pages into a fresh PDFDocument to eliminate orphan/deleted objects & XMP metadata streams
  let workingDoc: PDFDocument;
  try {
    const cleanDoc = await PDFDocument.create();
    const copiedPages = await cleanDoc.copyPages(srcDoc, srcDoc.getPageIndices());
    for (const p of copiedPages) {
      cleanDoc.addPage(p);
    }
    workingDoc = cleanDoc;
  } catch {
    // Fallback to modifying loaded doc directly if copyPages encounters exotic stream references
    workingDoc = srcDoc;
  }

  stripDocMetadata(workingDoc);

  // Flate-compress any uncompressed indirect streams (> 64 bytes)
  for (const [, obj] of workingDoc.context.enumerateIndirectObjects()) {
    if (obj instanceof PDFRawStream) {
      const filter = obj.dict.get(PDFName.of('Filter'));
      if (!filter && obj.contents.length > 64) {
        const compressedStream = await deflateBytes(obj.contents);
        if (compressedStream && compressedStream.length < obj.contents.length) {
          (obj as any).contents = compressedStream;
          obj.dict.set(PDFName.of('Filter'), PDFName.of('FlateDecode'));
          obj.dict.set(PDFName.of('Length'), PDFNumber.of(compressedStream.length));
        }
      }
    }
  }

  const compressedData = await workingDoc.save({
    useObjectStreams: true,
    addDefaultPage: false,
  });

  const realLength = compressedData.length;

  // Anti-bloat guard: never return a larger file than the input
  if (realLength >= originalSize) {
    return {
      success: true,
      isOptimized: true,
      compressedBytes: originalCopy,
      finalSize: originalSize,
      originalSize,
      pageCount,
      modeUsed: compressionMode,
      message: 'File sudah optimal, kompresi tidak memperkecil ukuran.',
    };
  }

  return {
    success: true,
    isOptimized: false,
    compressedBytes: compressedData,
    finalSize: realLength,
    originalSize,
    pageCount,
    modeUsed: compressionMode,
    message: 'Selesai! PDF berhasil dikompres.',
  };
};

/**
 * Sanitizes string so StandardFonts.Helvetica (WinAnsi) never throws on exotic Unicode/icon glyphs.
 */
export const sanitizeTextForWinAnsi = (text: string, font: PDFFont): string => {
  // Fast path: printable ASCII
  if (/^[\x20-\x7E]+$/.test(text)) {
    return text;
  }

  let safe = '';
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (code >= 0x20 && code <= 0x7e) {
      safe += ch;
      continue;
    }
    // Check if WinAnsi supports this character
    try {
      font.encodeText(ch);
      safe += ch;
    } catch {
      safe += ' ';
    }
  }
  return safe;
};

/**
 * Builds a Hybrid Sandwich PDF:
 * - Bottom layer: crisp compressed JPEG rendering of each page
 * - Top layer: invisible selectable/searchable text spans aligned to original coordinates
 */
export const buildHybridSandwichPdf = async (
  pagesData: HybridPageInput[],
  originalBytes: Uint8Array,
  originalSize: number
): Promise<PdfCompressionResult> => {
  if (!pagesData || pagesData.length === 0) {
    return {
      success: false,
      error: 'File PDF rusak atau tidak memiliki halaman.',
    };
  }

  const outDoc = await PDFDocument.create();
  stripDocMetadata(outDoc);
  const helveticaFont = await outDoc.embedFont(StandardFonts.Helvetica);

  let totalTextSpans = 0;

  for (const pageData of pagesData) {
    const pageWidth = Math.max(1, pageData.width);
    const pageHeight = Math.max(1, pageData.height);
    const page = outDoc.addPage([pageWidth, pageHeight]);

    // Layer 1 (Bottom): Compressed JPEG image spanning the full page
    const jpgImage = await outDoc.embedJpg(pageData.jpegBytes);
    page.drawImage(jpgImage, {
      x: 0,
      y: 0,
      width: pageWidth,
      height: pageHeight,
    });

    // Layer 2 (Top): Invisible selectable text layer (render mode = 3)
    const validSpans = (pageData.textSpans || []).filter(
      (s) => s.str && s.str.trim().length > 0
    );

    if (validSpans.length > 0) {
      const fontKey = page.node.newFontDictionary(helveticaFont.name, helveticaFont.ref);
      const ops = [
        pushGraphicsState(),
        beginText(),
        setTextRenderingMode(TextRenderingMode.Invisible),
      ];

      let emittedOnPage = 0;
      for (const span of validSpans) {
        const cleanStr = sanitizeTextForWinAnsi(span.str, helveticaFont);
        if (!cleanStr.trim()) continue;

        const [a, b, c, d, tx, ty] = span.transform;
        const scaleX = Math.hypot(a, b);
        const scaleY = Math.hypot(c, d);
        const fontSize = Math.max(1, scaleY || scaleX || span.height || 10);

        const ux = scaleX > 0 ? a / scaleX : 1;
        const uy = scaleX > 0 ? b / scaleX : 0;
        const vx = scaleY > 0 ? c / scaleY : 0;
        const vy = scaleY > 0 ? d / scaleY : 1;

        // Match target PDF text width using horizontal scaling (Tz)
        let horizontalScale = 100;
        if (span.width > 0) {
          try {
            const measuredWidth = helveticaFont.widthOfTextAtSize(cleanStr, fontSize);
            if (measuredWidth > 0) {
              horizontalScale = Math.min(400, Math.max(25, (span.width / measuredWidth) * 100));
            }
          } catch {
            horizontalScale = 100;
          }
        }

        const encoded = helveticaFont.encodeText(cleanStr);
        ops.push(
          setFontAndSize(fontKey, fontSize),
          setCharacterSqueeze(horizontalScale),
          setTextMatrix(ux, uy, vx, vy, tx, ty),
          showText(encoded)
        );
        emittedOnPage++;
      }

      ops.push(endText(), popGraphicsState());

      if (emittedOnPage > 0) {
        page.pushOperators(...ops);
        totalTextSpans += emittedOnPage;
      }
    }
  }

  const outBytes = await outDoc.save({
    useObjectStreams: true,
    addDefaultPage: false,
  });

  // If hybrid output isn't smaller than original (e.g., tiny text-only PDF), try lossless deflate before giving up
  if (outBytes.length >= originalSize) {
    const rawCopy = originalBytes.slice(0);
    const ab = rawCopy.buffer.slice(rawCopy.byteOffset, rawCopy.byteOffset + rawCopy.byteLength);
    const deflateResult = await processPdfCompression(ab, originalSize, 'deflate');
    if (deflateResult.success && !deflateResult.isOptimized && deflateResult.finalSize && deflateResult.finalSize < originalSize) {
      return deflateResult;
    }

    return {
      success: true,
      isOptimized: true,
      compressedBytes: rawCopy,
      finalSize: originalSize,
      originalSize,
      pageCount: pagesData.length,
      textSpanCount: totalTextSpans,
      modeUsed: 'hybrid',
      message: 'File sudah optimal, kompresi tidak memperkecil ukuran.',
    };
  }

  return {
    success: true,
    isOptimized: false,
    compressedBytes: outBytes,
    finalSize: outBytes.length,
    originalSize,
    pageCount: pagesData.length,
    textSpanCount: totalTextSpans,
    modeUsed: 'hybrid',
    message: 'Selesai! PDF berhasil dikompres dengan Hybrid Sandwich Engine.',
  };
};
