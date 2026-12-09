import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { FileUp, BookOpen, AlertCircle } from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

interface PdfPageProps {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  containerRef: React.RefObject<HTMLDivElement | null>;
  onPageVisible: (pageNumber: number, ratio: number) => void;
}

const PdfPage: React.FC<PdfPageProps> = ({
  pdfDoc,
  pageNumber,
  scale,
  containerRef,
  onPageVisible,
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const renderTaskRef = useRef<RenderTask | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
    width: 612 * scale,
    height: 792 * scale,
  });
  const [shouldRender, setShouldRender] = useState(pageNumber <= 3);
  const [renderedKey, setRenderedKey] = useState<string>('');

  // Observe visibility to lazily render pages and report active page
  useEffect(() => {
    const el = wrapperRef.current;
    const root = containerRef.current;
    if (!el || !root) return;

    const preloadObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setShouldRender(true);
          }
        }
      },
      { root, rootMargin: '800px 0px' }
    );

    const activeObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          onPageVisible(pageNumber, entry.intersectionRatio);
        }
      },
      { root, threshold: [0, 0.25, 0.5, 0.75, 1] }
    );

    preloadObserver.observe(el);
    activeObserver.observe(el);

    return () => {
      preloadObserver.disconnect();
      activeObserver.disconnect();
    };
  }, [containerRef, onPageVisible, pageNumber]);

  // Render page to canvas when visible or scale changes
  useEffect(() => {
    if (!shouldRender) return;
    let cancelled = false;
    const targetKey = `${pageNumber}-${scale}`;

    const renderPage = async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const viewport = page.getViewport({ scale });
        setDimensions({ width: viewport.width, height: viewport.height });

        if (renderedKey === targetKey) return;

        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        if (renderTaskRef.current) {
          try {
            renderTaskRef.current.cancel();
          } catch {
            // ignore cancellation errors
          }
        }

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${viewport.width}px`;
        canvas.style.height = `${viewport.height}px`;

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const task = page.render({
          canvasContext: ctx,
          viewport,
          canvas,
        });
        renderTaskRef.current = task;
        await task.promise;
        if (!cancelled) {
          setRenderedKey(targetKey);
        }
      } catch (err: unknown) {
        if (
          err &&
          typeof err === 'object' &&
          'name' in err &&
          (err as { name: string }).name === 'RenderingCancelledException'
        ) {
          return;
        }
      }
    };

    renderPage();

    return () => {
      cancelled = true;
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, [pdfDoc, pageNumber, scale, shouldRender, renderedKey]);

  return (
    <div
      ref={wrapperRef}
      data-page-number={pageNumber}
      className="pdf-page-wrapper"
      style={{
        width: `${dimensions.width}px`,
        minHeight: `${dimensions.height}px`,
      }}
    >
      <canvas ref={canvasRef} className="pdf-page-canvas" />
      <span className="pdf-page-badge">Page {pageNumber}</span>
    </div>
  );
};

interface PdfViewerProps {
  pdfData: Uint8Array | null;
  fileName: string | null;
  scale: number;
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  onDocumentLoaded: (numPages: number) => void;
  onCurrentPageChange: (page: number) => void;
  onFileSelected: (file: File) => void;
  onLoadSample: () => void;
}

export const PdfViewer: React.FC<PdfViewerProps> = ({
  pdfData,
  fileName,
  scale,
  scrollContainerRef,
  onDocumentLoaded,
  onCurrentPageChange,
  onFileSelected,
  onLoadSample,
}) => {
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const visibilityMapRef = useRef<Map<number, number>>(new Map());
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!pdfData) {
      setPdfDoc(null);
      setNumPages(0);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    visibilityMapRef.current.clear();

    // Clone buffer because pdfjs transfers/detaches the underlying ArrayBuffer to worker
    const copy = new Uint8Array(pdfData);
    const loadingTask = pdfjsLib.getDocument({ data: copy });

    loadingTask.promise
      .then((doc) => {
        if (cancelled) {
          doc.destroy();
          return;
        }
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        onDocumentLoaded(doc.numPages);
        onCurrentPageChange(1);
        setLoading(false);
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop = 0;
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load PDF document.');
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
      loadingTask.destroy();
    };
  }, [pdfData, onDocumentLoaded, onCurrentPageChange, scrollContainerRef]);

  const handlePageVisible = useCallback(
    (pageNumber: number, ratio: number) => {
      visibilityMapRef.current.set(pageNumber, ratio);
      let bestPage = 1;
      let bestRatio = -1;
      for (const [page, r] of visibilityMapRef.current.entries()) {
        if (r > bestRatio) {
          bestRatio = r;
          bestPage = page;
        }
      }
      if (bestRatio > 0) {
        onCurrentPageChange(bestPage);
      }
    },
    [onCurrentPageChange]
  );

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && file.type === 'application/pdf') {
      onFileSelected(file);
    } else if (file && file.name.toLowerCase().endsWith('.pdf')) {
      onFileSelected(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  return (
    <div
      ref={scrollContainerRef}
      className={`pdf-scroll-container ${isDragging ? 'dragging' : ''}`}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      tabIndex={0}
      aria-label="PDF Document Reader"
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onFileSelected(file);
          e.target.value = '';
        }}
      />

      {!pdfData && !loading && (
        <div className="empty-state">
          <div className="empty-card">
            <div className="empty-icon-wrap">
              <BookOpen size={36} />
            </div>
            <h1>Keep your hands warm. Read hands-free.</h1>
            <p className="empty-subtitle">
              Upload any local PDF — GK notes, current affairs, banking awareness, or textbooks — and
              scroll naturally with subtle head tilts. All webcam processing stays 100% inside your
              browser.
            </p>

            <div className="empty-actions">
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => fileInputRef.current?.click()}
              >
                <FileUp size={18} />
                Upload Local PDF
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-lg"
                onClick={onLoadSample}
              >
                Try Sample Study PDF
              </button>
            </div>

            <div className="empty-steps">
              <div className="step-pill">
                <span className="step-num">1</span>
                <span>Open a PDF</span>
              </div>
              <div className="step-pill">
                <span className="step-num">2</span>
                <span>Allow Webcam</span>
              </div>
              <div className="step-pill">
                <span className="step-num">3</span>
                <span>Calibrate &amp; Tilt to Scroll</span>
              </div>
            </div>
            <p className="drop-hint">Or drag &amp; drop a PDF file anywhere here</p>
          </div>
        </div>
      )}

      {loading && (
        <div className="empty-state">
          <div className="loading-card">
            <div className="spinner" />
            <p>Rendering {fileName ?? 'PDF'}...</p>
          </div>
        </div>
      )}

      {error && (
        <div className="empty-state">
          <div className="error-card">
            <AlertCircle size={28} />
            <h3>Could not open PDF</h3>
            <p>{error}</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => fileInputRef.current?.click()}
            >
              Choose Another File
            </button>
          </div>
        </div>
      )}

      {pdfDoc && !loading && !error && (
        <div className="pdf-pages-stack">
          {Array.from({ length: numPages }, (_, i) => i + 1).map((pageNum) => (
            <PdfPage
              key={`${fileName}-${pageNum}`}
              pdfDoc={pdfDoc}
              pageNumber={pageNum}
              scale={scale}
              containerRef={scrollContainerRef}
              onPageVisible={handlePageVisible}
            />
          ))}
        </div>
      )}
    </div>
  );
};
