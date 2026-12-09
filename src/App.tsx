import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Crosshair,
  FileText,
  FileUp,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { PdfViewer } from './components/PdfViewer';
import { CameraHud } from './components/CameraHud';
import { useHeadScroll } from './hooks/useHeadScroll';
import { createSampleStudyPdf } from './utils/samplePdf';
import type { ReaderSettings, ScrollSpeed } from './types/headscroll';

const DEFAULT_SETTINGS: ReaderSettings = {
  speed: 'medium',
  sensitivity: 5,
  showCameraPreview: true,
  mirrorCamera: true,
  invertDirection: false,
};

export function App() {
  const [pdfData, setPdfData] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [scale, setScale] = useState(1.25);

  const [webcamEnabled, setWebcamEnabled] = useState(false);
  const [paused, setPaused] = useState(false);
  const [webcamNonce, setWebcamNonce] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [settings, setSettings] = useState<ReaderSettings>(DEFAULT_SETTINGS);

  const appRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const settingsPanelRef = useRef<HTMLDivElement>(null);

  const { status, errorMessage, telemetry, startCalibration } = useHeadScroll({
    scrollContainerRef,
    videoRef,
    settings,
    enabled: webcamEnabled,
    paused,
  });

  const handleFileSelected = useCallback(async (file: File) => {
    const buffer = await file.arrayBuffer();
    setPdfData(new Uint8Array(buffer));
    setFileName(file.name);
  }, []);

  const handleLoadSample = useCallback(() => {
    const sampleBytes = createSampleStudyPdf();
    setPdfData(sampleBytes);
    setFileName('GK_Banking_Awareness_Sample.pdf');
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await appRef.current?.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen errors if blocked by browser policy
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Close settings popover on outside click
  useEffect(() => {
    if (!settingsOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (
        settingsPanelRef.current &&
        !settingsPanelRef.current.contains(e.target as Node)
      ) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [settingsOpen]);

  // Global keyboard shortcuts (preserving native Up/Down/PageUp/PageDown scrolling)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.code === 'Space' || e.key.toLowerCase() === 'p') {
        if (webcamEnabled) {
          e.preventDefault();
          setPaused((prev) => !prev);
        }
      } else if (e.key.toLowerCase() === 'c') {
        if (webcamEnabled) {
          e.preventDefault();
          startCalibration();
        }
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === '=' || e.key === '+') {
        e.preventDefault();
        setScale((s) => Math.min(2.4, Number((s + 0.15).toFixed(2))));
      } else if (e.key === '-') {
        e.preventDefault();
        setScale((s) => Math.max(0.6, Number((s - 0.15).toFixed(2))));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [webcamEnabled, startCalibration, toggleFullscreen]);

  const handleToggleWebcam = () => {
    if (webcamEnabled) {
      setWebcamEnabled(false);
      setPaused(false);
    } else {
      setPaused(false);
      setWebcamEnabled(true);
    }
  };

  const handleRetryWebcam = () => {
    setWebcamEnabled(false);
    setTimeout(() => {
      setWebcamNonce((n) => n + 1);
      setWebcamEnabled(true);
    }, 50);
  };

  const speedOptions: Array<{ value: ScrollSpeed; label: string }> = [
    { value: 'slow', label: 'Slow' },
    { value: 'medium', label: 'Medium' },
    { value: 'fast', label: 'Fast' },
  ];

  return (
    <div ref={appRef} className={`app-shell ${isFullscreen ? 'is-fullscreen' : ''}`}>
      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf,.pdf"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileSelected(file);
          e.target.value = '';
        }}
      />

      {/* Top Navigation & Controls Bar (hidden in fullscreen for distraction-free reading) */}
      {!isFullscreen && (
        <header className="topbar">
          <div className="topbar-left">
            <div className="brand">
              <div className="brand-mark">HS</div>
              <div>
                <div className="brand-name">HeadScroll</div>
                <div className="brand-sub">Hands-Free PDF Reader</div>
              </div>
            </div>

            <span
              className="privacy-pill"
              title="All webcam face tracking and PDF rendering happen locally inside your browser."
            >
              <ShieldCheck size={14} />
              <span>100% Local &amp; Private</span>
            </span>
          </div>

          <div className="topbar-center">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <FileUp size={15} />
              <span>{pdfData ? 'Change PDF' : 'Upload PDF'}</span>
            </button>

            {!pdfData && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleLoadSample}
              >
                <FileText size={15} />
                <span>Sample PDF</span>
              </button>
            )}

            {pdfData && (
              <>
                <div className="divider-v" />
                <span className="file-pill" title={fileName ?? ''}>
                  {fileName}
                </span>
                <span className="page-counter">
                  {currentPage} / {numPages || 1}
                </span>
                <div className="zoom-group">
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm icon-only"
                    onClick={() =>
                      setScale((s) => Math.max(0.6, Number((s - 0.15).toFixed(2))))
                    }
                    title="Zoom Out (-)"
                    aria-label="Zoom Out"
                  >
                    <ZoomOut size={15} />
                  </button>
                  <span className="zoom-label">{Math.round(scale * 100)}%</span>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm icon-only"
                    onClick={() =>
                      setScale((s) => Math.min(2.4, Number((s + 0.15).toFixed(2))))
                    }
                    title="Zoom In (+)"
                    aria-label="Zoom In"
                  >
                    <ZoomIn size={15} />
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="topbar-right" ref={settingsPanelRef}>
            <button
              type="button"
              className={`btn btn-sm ${webcamEnabled ? 'btn-danger-soft' : 'btn-primary'}`}
              onClick={handleToggleWebcam}
            >
              {webcamEnabled ? <CameraOff size={15} /> : <Camera size={15} />}
              <span>{webcamEnabled ? 'Stop Webcam' : 'Enable HeadScroll'}</span>
            </button>

            {webcamEnabled && (
              <>
                <button
                  type="button"
                  className={`btn btn-sm ${paused ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setPaused((p) => !p)}
                  title="Pause / Resume (Space)"
                >
                  {paused ? <Play size={15} /> : <Pause size={15} />}
                  <span>{paused ? 'Resume' : 'Pause'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={startCalibration}
                  title="Calibrate Neutral Head Position (C)"
                >
                  <Crosshair size={15} />
                  <span>Calibrate</span>
                </button>
              </>
            )}

            <button
              type="button"
              className={`btn btn-secondary btn-sm ${settingsOpen ? 'active' : ''}`}
              onClick={() => setSettingsOpen((o) => !o)}
              title="Sensitivity & Speed Settings"
              aria-expanded={settingsOpen}
            >
              <SlidersHorizontal size={15} />
              <span>Controls</span>
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm icon-only"
              onClick={toggleFullscreen}
              title="Fullscreen Reading (F)"
              aria-label="Toggle Fullscreen"
            >
              <Maximize2 size={15} />
            </button>

            {settingsOpen && (
              <div className="settings-popover" role="dialog" aria-label="HeadScroll Settings">
                <div className="settings-section">
                  <label className="settings-label">Scroll Speed</label>
                  <div className="segmented-control">
                    {speedOptions.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className={`seg-btn ${settings.speed === opt.value ? 'selected' : ''}`}
                        onClick={() =>
                          setSettings((prev) => ({ ...prev, speed: opt.value }))
                        }
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="settings-section">
                  <div className="settings-label-row">
                    <label htmlFor="sensitivity-slider" className="settings-label">
                      Smart Sensitivity
                    </label>
                    <span className="settings-value">{settings.sensitivity} / 10</span>
                  </div>
                  <input
                    id="sensitivity-slider"
                    type="range"
                    min={1}
                    max={10}
                    step={1}
                    value={settings.sensitivity}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        sensitivity: Number(e.target.value),
                      }))
                    }
                  />
                  <div className="slider-hints">
                    <span>Gentle (wider still zone)</span>
                    <span>Responsive</span>
                  </div>
                </div>

                <div className="settings-toggles">
                  <label className="toggle-row">
                    <span>Show Mini Camera Preview</span>
                    <input
                      type="checkbox"
                      checked={settings.showCameraPreview}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          showCameraPreview: e.target.checked,
                        }))
                      }
                    />
                  </label>
                  <label className="toggle-row">
                    <span>Mirror Camera View</span>
                    <input
                      type="checkbox"
                      checked={settings.mirrorCamera}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          mirrorCamera: e.target.checked,
                        }))
                      }
                    />
                  </label>
                  <label className="toggle-row">
                    <span>Invert Tilt Direction</span>
                    <input
                      type="checkbox"
                      checked={settings.invertDirection}
                      onChange={(e) =>
                        setSettings((prev) => ({
                          ...prev,
                          invertDirection: e.target.checked,
                        }))
                      }
                    />
                  </label>
                </div>

                <div className="shortcuts-box">
                  <div className="shortcuts-title">Shortcuts (Manual controls always work)</div>
                  <div className="shortcut-grid">
                    <span><kbd>Space</kbd> Pause / Resume</span>
                    <span><kbd>C</kbd> Calibrate</span>
                    <span><kbd>F</kbd> Fullscreen</span>
                    <span><kbd>+</kbd>/<kbd>-</kbd> Zoom</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </header>
      )}

      {/* Floating Fullscreen Pill */}
      {isFullscreen && (
        <div className="fullscreen-pill">
          {pdfData && (
            <span className="fs-page">
              Page {currentPage} / {numPages || 1}
            </span>
          )}
          {webcamEnabled ? (
            <>
              <button
                type="button"
                className="btn btn-sm btn-secondary"
                onClick={() => setPaused((p) => !p)}
              >
                {paused ? <Play size={14} /> : <Pause size={14} />}
                <span>{paused ? 'Resume' : 'Pause'}</span>
              </button>
              <button
                type="button"
                className="btn btn-sm btn-secondary"
                onClick={startCalibration}
              >
                <Crosshair size={14} />
                <span>Calibrate</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={handleToggleWebcam}
            >
              <Camera size={14} />
              <span>Enable HeadScroll</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm btn-ghost"
            onClick={toggleFullscreen}
            title="Exit Fullscreen (F)"
          >
            <Minimize2 size={14} />
            <span>Exit</span>
          </button>
        </div>
      )}

      {/* Main Reader Canvas */}
      <main className="reader-main">
        <PdfViewer
          pdfData={pdfData}
          fileName={fileName}
          scale={scale}
          scrollContainerRef={scrollContainerRef}
          onDocumentLoaded={setNumPages}
          onCurrentPageChange={setCurrentPage}
          onFileSelected={handleFileSelected}
          onLoadSample={handleLoadSample}
        />

        <CameraHud
          key={webcamNonce}
          videoRef={videoRef}
          enabled={webcamEnabled}
          paused={paused}
          status={status}
          errorMessage={errorMessage}
          telemetry={telemetry}
          settings={settings}
          onTogglePause={() => setPaused((p) => !p)}
          onCalibrate={startCalibration}
          onTogglePreview={() =>
            setSettings((prev) => ({
              ...prev,
              showCameraPreview: !prev.showCameraPreview,
            }))
          }
          onRetryWebcam={handleRetryWebcam}
        />
      </main>
    </div>
  );
}

export default App;
