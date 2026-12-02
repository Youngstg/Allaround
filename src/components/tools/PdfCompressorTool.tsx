import React, { useState, useRef, useEffect } from 'react';
import {
  UploadCloud, FileCheck, Download, Sparkles,
  CheckCircle2, RefreshCw, AlertCircle, Info
} from 'lucide-react';
import {
  MAX_PDF_SIZE_BYTES,
  PdfCompressionResult,
  buildHybridSandwichPdf,
  processPdfCompression,
  validatePdfDocument,
} from '../../utils/pdf-logic';
import {
  HybridQualityPreset,
  renderPdfPagesForHybrid,
} from '../../utils/pdf-hybrid-renderer';

export const PdfCompressorTool: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [compressionMode, setCompressionMode] = useState<'hybrid' | 'deflate'>('hybrid');
  const [hybridPreset, setHybridPreset] = useState<HybridQualityPreset>('balanced');
  const [isProcessing, setIsProcessing] = useState(false);
  const [resultBytes, setResultBytes] = useState<Uint8Array | null>(null);
  const [resultSize, setResultSize] = useState<number | null>(null);
  const [isOptimized, setIsOptimized] = useState<boolean>(false);
  const [textSpanCount, setTextSpanCount] = useState<number | null>(null);
  const [modeUsed, setModeUsed] = useState<'hybrid' | 'deflate' | null>(null);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  const workerRef = useRef<Worker | null>(null);

  useEffect(() => {
    if (typeof Worker !== 'undefined') {
      try {
        workerRef.current = new Worker(
          new URL('../../workers/pdf-compress.worker.ts', import.meta.url),
          { type: 'module' }
        );
      } catch (err) {
        console.warn('Web Worker initialization failed, fallback to direct async:', err);
      }
    }

    return () => {
      workerRef.current?.terminate();
    };
  }, []);

  const formatSize = (bytes: number) => {
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const resetResults = () => {
    setResultBytes(null);
    setResultSize(null);
    setIsOptimized(false);
    setTextSpanCount(null);
    setModeUsed(null);
    setStatusMessage('');
  };

  const validateAndSelectFile = (selected: File) => {
    setErrorMessage('');
    resetResults();

    if (!selected.name.toLowerCase().endsWith('.pdf') && selected.type !== 'application/pdf') {
      setErrorMessage('File ini bukan dokumen PDF yang valid. Silakan pilih file dengan ekstensi .pdf');
      setFile(null);
      return;
    }

    if (selected.size > MAX_PDF_SIZE_BYTES) {
      setErrorMessage('Ukuran file melebihi batas maksimal 25 MB. Silakan pilih dokumen yang lebih kecil.');
      setFile(null);
      return;
    }

    setFile(selected);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSelectFile(e.target.files[0]);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSelectFile(e.dataTransfer.files[0]);
    }
  };

  const runWorkerTask = (payload: Record<string, unknown>): Promise<PdfCompressionResult> => {
    return new Promise((resolve, reject) => {
      const worker = workerRef.current;
      if (!worker) {
        reject(new Error('Worker unavailable'));
        return;
      }

      const taskId = `${Date.now()}_${Math.random()}`;
      const handleMessage = (e: MessageEvent) => {
        if (e.data.id !== taskId) return;
        cleanup();
        resolve(e.data as PdfCompressionResult);
      };
      const handleError = (err: ErrorEvent) => {
        cleanup();
        reject(new Error(err.message || 'Web Worker error'));
      };
      const cleanup = () => {
        worker.removeEventListener('message', handleMessage);
        worker.removeEventListener('error', handleError);
      };

      worker.addEventListener('message', handleMessage);
      worker.addEventListener('error', handleError);
      worker.postMessage({ id: taskId, ...payload });
    });
  };

  const applyResult = (result: PdfCompressionResult) => {
    if (!result.success) {
      setErrorMessage(result.error || 'Gagal memproses file PDF.');
      resetResults();
      return;
    }

    setResultBytes(result.compressedBytes || null);
    setResultSize(result.finalSize ?? null);
    setIsOptimized(Boolean(result.isOptimized));
    setTextSpanCount(result.textSpanCount ?? null);
    setModeUsed(result.modeUsed || compressionMode);
    setStatusMessage(result.message || 'Selesai!');
  };

  const compressPdf = async () => {
    if (!file) return;
    setIsProcessing(true);
    setErrorMessage('');
    resetResults();
    setStatusMessage('Memvalidasi struktur PDF...');

    try {
      const arrayBuffer = await file.arrayBuffer();
      const originalBytes = new Uint8Array(arrayBuffer).slice(0);

      // Strict validation upfront (size, %PDF- header, encryption, corrupt pages)
      const docCheck = await validatePdfDocument(originalBytes, file.size);
      if (!docCheck.valid) {
        setIsProcessing(false);
        setErrorMessage(docCheck.error || 'File PDF tidak valid.');
        setStatusMessage('');
        return;
      }

      if (compressionMode === 'deflate') {
        setStatusMessage('Mengoptimalkan struktur & stream PDF di Web Worker...');
        const bufferCopy = originalBytes.buffer.slice(
          originalBytes.byteOffset,
          originalBytes.byteOffset + originalBytes.byteLength
        );

        let result: PdfCompressionResult;
        if (workerRef.current) {
          result = await runWorkerTask({
            type: 'deflate',
            arrayBuffer: bufferCopy,
            originalSize: file.size,
            compressionMode: 'deflate',
          });
        } else {
          result = await processPdfCompression(bufferCopy, file.size, 'deflate');
        }

        setIsProcessing(false);
        applyResult(result);
        return;
      }

      // Hybrid Sandwich Engine: render pages + extract selectable text layer + assemble in Web Worker
      let activePreset: HybridQualityPreset = hybridPreset;
      let pagesData = await renderPdfPagesForHybrid(
        originalBytes,
        activePreset,
        (curr, total) => setStatusMessage(`Merender & mengekstrak teks halaman ${curr} dari ${total}...`)
      );

      setStatusMessage('Menyusun dokumen Hybrid Sandwich di Web Worker...');
      let result: PdfCompressionResult = workerRef.current
        ? await runWorkerTask({
            type: 'hybrid-assemble',
            pagesData,
            originalBytes,
            originalSize: file.size,
          })
        : await buildHybridSandwichPdf(pagesData, originalBytes, file.size);

      // If balanced/high didn't reduce size on a heavy/scanned PDF (> 50 KB), auto-try compact preset
      if (result.success && result.isOptimized && activePreset !== 'compact' && file.size > 50 * 1024) {
        activePreset = 'compact';
        setStatusMessage('Mengoptimalkan ulang ke mode Ekstra Kecil agar ukuran berkurang...');
        pagesData = await renderPdfPagesForHybrid(
          originalBytes,
          activePreset,
          (curr, total) => setStatusMessage(`Mengompresi ulang halaman ${curr} dari ${total}...`)
        );
        result = workerRef.current
          ? await runWorkerTask({
              type: 'hybrid-assemble',
              pagesData,
              originalBytes,
              originalSize: file.size,
            })
          : await buildHybridSandwichPdf(pagesData, originalBytes, file.size);
      }

      setIsProcessing(false);
      applyResult(result);
    } catch (err: any) {
      console.error(err);
      setIsProcessing(false);
      setErrorMessage('Terjadi kesalahan saat memproses PDF: ' + (err?.message || 'Gagal memproses.'));
      setStatusMessage('');
    }
  };

  const downloadCompressed = () => {
    if (!resultBytes || !file) return;
    const blob = new Blob([resultBytes as unknown as BlobPart], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = isOptimized ? file.name : `compressed_${file.name}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const reductionPercent = file && resultSize && file.size > resultSize
    ? (((file.size - resultSize) / file.size) * 100).toFixed(1)
    : '0.0';

  return (
    <div className="animate-fade-in" style={{ maxWidth: '800px', margin: '0 auto' }}>
      {/* Header Tool */}
      <div style={{ marginBottom: '28px', textAlign: 'center' }}>
        <div style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '8px',
          padding: '6px 16px',
          borderRadius: '100px',
          background: 'var(--cat-pdf-light)',
          color: 'var(--cat-pdf-dark)',
          border: '1px solid var(--cat-pdf-border)',
          fontWeight: 600,
          fontSize: '13px',
          marginBottom: '12px',
        }}>
          <Sparkles size={15} />
          <span>Solusi Kompresi CV dan Dokumen Kerja</span>
        </div>
        <h1 style={{ fontSize: 'clamp(1.5rem, 3.5vw, 2rem)', fontWeight: 800, marginBottom: '8px', fontFamily: 'var(--font-heading)', color: 'var(--color-text-primary)' }}>
          PDF Compressor
        </h1>
        <p style={{ color: 'var(--color-text-secondary)', fontSize: '15px' }}>
          Pangkas ukuran file PDF ke bawah 1 MB dengan tetap menjaga teks 100% bisa diselect dan dicopy.
        </p>
      </div>

      {/* Error Alert Banner */}
      {errorMessage && (
        <div style={{
          display: 'flex',
          alignItems: 'flex-start',
          gap: '12px',
          padding: '14px 18px',
          borderRadius: 'var(--radius-md)',
          background: '#FEF2F2',
          border: '1px solid #FCA5A5',
          color: '#991B1B',
          fontSize: '14px',
          marginBottom: '20px',
          lineHeight: 1.5,
        }}>
          <AlertCircle size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div style={{ flex: 1, fontWeight: 500 }}>{errorMessage}</div>
          <button
            onClick={() => setErrorMessage('')}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#991B1B', fontWeight: 700 }}
            aria-label="Tutup error"
          >
            ✕
          </button>
        </div>
      )}

      {/* Upload Box */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        style={{
          border: '2px dashed var(--cat-pdf-primary)',
          borderRadius: 'var(--radius-lg)',
          background: 'var(--cat-pdf-light)',
          padding: '40px 24px',
          textAlign: 'center',
          cursor: 'pointer',
          position: 'relative',
          transition: 'all var(--transition-normal)',
          marginBottom: '24px',
        }}
      >
        <input
          type="file"
          accept=".pdf,application/pdf"
          onChange={handleFileChange}
          style={{
            position: 'absolute',
            inset: 0,
            opacity: 0,
            cursor: 'pointer',
            width: '100%',
            height: '100%',
          }}
          aria-label="Pilih dokumen PDF"
        />

        <div style={{
          width: '60px',
          height: '60px',
          borderRadius: '18px',
          background: 'var(--color-bg-surface)',
          border: '1px solid var(--color-border)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 16px',
          boxShadow: 'var(--shadow-sm)',
        }}>
          {file ? <FileCheck size={30} color="var(--cat-pdf-dark)" /> : <UploadCloud size={30} color="var(--cat-pdf-dark)" />}
        </div>

        {file ? (
          <div>
            <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--color-text-primary)' }}>
              {file.name}
            </div>
            <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginTop: '4px' }}>
              Ukuran asli: <strong>{formatSize(file.size)}</strong>
            </div>
            <div style={{ fontSize: '12px', color: 'var(--cat-pdf-dark)', marginTop: '8px', fontWeight: 600 }}>
              Klik atau tarik file lain untuk mengganti
            </div>
          </div>
        ) : (
          <div>
            <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--color-text-primary)' }}>
              Tarik file PDF ke sini, atau klik untuk memilih
            </div>
            <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginTop: '6px' }}>
              Maksimal 25 MB • Diproses 100% lokal di browser Anda
            </div>
          </div>
        )}
      </div>

      {/* Preset Options */}
      <div className="glass-card" style={{ padding: '24px', marginBottom: '24px', background: 'var(--color-bg-card)' }}>
        <h3 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '14px', fontFamily: 'var(--font-heading)', color: 'var(--color-text-primary)' }}>
          Pilih Mode Kompresi
        </h3>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
          <div
            onClick={() => setCompressionMode('hybrid')}
            style={{
              padding: '16px',
              borderRadius: 'var(--radius-md)',
              border: compressionMode === 'hybrid' ? '2px solid var(--cat-pdf-dark)' : '1px solid var(--color-border)',
              background: compressionMode === 'hybrid' ? 'var(--cat-pdf-light)' : 'var(--color-bg-surface)',
              cursor: 'pointer',
              transition: 'all var(--transition-fast)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
              <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--cat-pdf-dark)' }}>
                Hybrid Sandwich (Target &lt; 1MB)
              </span>
              {compressionMode === 'hybrid' && <CheckCircle2 size={16} color="var(--cat-pdf-dark)" />}
            </div>
            <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', lineHeight: 1.4 }}>
              Mengompresi gambar/kurva berat hingga hemat besar, dengan overlay layer teks agar tetap bisa diselect dan dicopy.
            </p>
          </div>

          <div
            onClick={() => setCompressionMode('deflate')}
            style={{
              padding: '16px',
              borderRadius: 'var(--radius-md)',
              border: compressionMode === 'deflate' ? '2px solid var(--cat-pdf-dark)' : '1px solid var(--color-border)',
              background: compressionMode === 'deflate' ? 'var(--cat-pdf-light)' : 'var(--color-bg-surface)',
              cursor: 'pointer',
              transition: 'all var(--transition-fast)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
              <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--color-text-primary)' }}>
                Deflate Lossless
              </span>
              {compressionMode === 'deflate' && <CheckCircle2 size={16} color="var(--cat-pdf-dark)" />}
            </div>
            <p style={{ fontSize: '12px', color: 'var(--color-text-secondary)', lineHeight: 1.4 }}>
              Kompresi struktur internal, metadata, dan stream tak terkompresi tanpa mengubah kualitas visual asli.
            </p>
          </div>
        </div>

        {/* Hybrid Quality Level Selector */}
        {compressionMode === 'hybrid' && (
          <div style={{ marginTop: '16px', paddingTop: '14px', borderTop: '1px solid var(--color-border)' }}>
            <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--color-text-secondary)', marginBottom: '8px' }}>
              Tingkat Kompresi Visual:
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {([
                { id: 'compact', label: 'Ekstra Kecil (< 1 MB)' },
                { id: 'balanced', label: 'Seimbang (150 DPI)' },
                { id: 'high', label: 'Tajam (180 DPI)' },
              ] as const).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setHybridPreset(preset.id)}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '100px',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    border: hybridPreset === preset.id ? '1.5px solid var(--cat-pdf-dark)' : '1px solid var(--color-border)',
                    background: hybridPreset === preset.id ? 'var(--cat-pdf-light)' : 'var(--color-bg-surface)',
                    color: hybridPreset === preset.id ? 'var(--cat-pdf-dark)' : 'var(--color-text-secondary)',
                  }}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Action Button */}
        <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'center' }}>
          <button
            onClick={compressPdf}
            disabled={!file || isProcessing}
            className="btn-primary"
            style={{
              width: '100%',
              maxWidth: '320px',
              padding: '13px',
              fontSize: '14px',
              opacity: !file || isProcessing ? 0.6 : 1,
              cursor: !file || isProcessing ? 'not-allowed' : 'pointer',
            }}
          >
            {isProcessing ? (
              <>
                <RefreshCw size={17} className="animate-spin" />
                <span>Sedang Mengompresi...</span>
              </>
            ) : (
              <>
                <Sparkles size={17} />
                <span>Kompres PDF Sekarang</span>
              </>
            )}
          </button>
        </div>

        {statusMessage && !errorMessage && (
          <div style={{ textAlign: 'center', marginTop: '12px', fontSize: '13px', color: 'var(--color-text-secondary)' }}>
            {statusMessage}
          </div>
        )}
      </div>

      {/* Result Card */}
      {resultSize !== null && file && (
        <div className="glass-card animate-fade-in" style={{
          padding: '24px',
          background: 'var(--color-bg-card)',
          border: '1px solid var(--cat-pdf-border)',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--cat-pdf-dark)', fontWeight: 700, fontSize: '15px', marginBottom: '16px' }}>
            <CheckCircle2 size={18} />
            <span>{isOptimized ? 'Pemeriksaan Selesai' : 'Kompresi Berhasil Dilakukan'}</span>
          </div>

          {isOptimized && (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '13px',
              color: '#0369A1',
              background: '#F0F9FF',
              padding: '10px 16px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid #BAE6FD',
              marginBottom: '16px',
              fontWeight: 500,
            }}>
              <Info size={16} />
              <span>File sudah optimal, kompresi tidak memperkecil ukuran. Berkas asli tetap dipertahankan.</span>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 140px), 1fr))', gap: '14px', textAlign: 'center', marginBottom: '20px' }}>
            <div style={{ background: 'var(--color-bg-surface)', padding: '14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-border)' }}>
              <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>Ukuran Asli</div>
              <div style={{ fontSize: '17px', fontWeight: 800, color: 'var(--color-text-primary)', marginTop: '4px' }}>
                {formatSize(file.size)}
              </div>
            </div>

            <div style={{ background: 'var(--color-bg-surface)', padding: '14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--cat-pdf-border)' }}>
              <div style={{ fontSize: '12px', color: 'var(--cat-pdf-dark)' }}>Ukuran Hasil</div>
              <div style={{ fontSize: '17px', fontWeight: 800, color: 'var(--cat-pdf-dark)', marginTop: '4px' }}>
                {formatSize(resultSize)}
              </div>
            </div>

            <div style={{ background: 'var(--color-bg-surface)', padding: '14px', borderRadius: 'var(--radius-md)', border: '1px solid var(--cat-txt-border)' }}>
              <div style={{ fontSize: '12px', color: 'var(--cat-txt-dark)' }}>Penghematan</div>
              <div style={{ fontSize: '17px', fontWeight: 800, color: 'var(--cat-txt-dark)', marginTop: '4px' }}>
                {isOptimized ? '0.0%' : `-${reductionPercent}%`}
              </div>
            </div>
          </div>

          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '13px',
            color: 'var(--cat-txt-dark)',
            background: 'var(--cat-txt-light)',
            padding: '10px 16px',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--cat-txt-border)',
            marginBottom: '20px',
            fontWeight: 500,
          }}>
            <CheckCircle2 size={16} />
            <span>
              {modeUsed === 'deflate' || isOptimized
                ? 'Teks tetap bisa diselect, dicopy, dan dicari secara utuh.'
                : textSpanCount && textSpanCount > 0
                  ? `Teks tetap bisa diselect, dicopy, dan dicari (${textSpanCount} segmen teks dipertahankan).`
                  : 'Dokumen berbasis gambar berhasil dikompresi dengan ketajaman tetap terjaga.'}
            </span>
          </div>

          <button
            onClick={downloadCompressed}
            className="btn-primary"
            style={{
              width: '100%',
              padding: '14px',
              fontSize: '14px',
            }}
          >
            <Download size={18} />
            <span>
              {isOptimized
                ? `Unduh Berkas Asli (${formatSize(resultSize)})`
                : `Unduh File PDF Terkompres (${formatSize(resultSize)})`}
            </span>
          </button>
        </div>
      )}
    </div>
  );
};

export default PdfCompressorTool;
