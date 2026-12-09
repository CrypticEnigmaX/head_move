import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Crosshair,
  Eye,
  EyeOff,
  Minus,
  Pause,
  Play,
  ShieldCheck,
} from 'lucide-react';
import type { HeadTelemetry, ReaderSettings, TrackingStatus } from '../types/headscroll';

interface CameraHudProps {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  enabled: boolean;
  paused: boolean;
  status: TrackingStatus;
  errorMessage: string | null;
  telemetry: HeadTelemetry;
  settings: ReaderSettings;
  onTogglePause: () => void;
  onCalibrate: () => void;
  onTogglePreview: () => void;
  onRetryWebcam: () => void;
}

export const CameraHud: React.FC<CameraHudProps> = ({
  videoRef,
  enabled,
  paused,
  status,
  errorMessage,
  telemetry,
  settings,
  onTogglePause,
  onCalibrate,
  onTogglePreview,
  onRetryWebcam,
}) => {
  // Clamp indicator position between -100% and +100% of gauge track
  const deadzone = 6.5 - (settings.sensitivity - 1) * 0.45;
  const maxVisualDelta = 15;
  const clampedNorm = Math.max(-1, Math.min(1, telemetry.deltaPitch / maxVisualDelta));
  const deadzonePct = Math.min(45, (deadzone / maxVisualDelta) * 50);

  const getStatusLabel = () => {
    if (!enabled) return 'Webcam Off';
    if (status === 'initializing') return 'Starting Camera...';
    if (status === 'permission-denied') return 'Permission Denied';
    if (status === 'no-camera') return 'No Camera Found';
    if (status === 'error') return 'Camera Error';
    if (telemetry.isCalibrating) {
      return `Calibrating (${Math.round(telemetry.calibrationProgress * 100)}%)`;
    }
    if (paused) return 'Paused';
    if (status === 'no-face') return 'Face Not Detected';
    if (telemetry.direction === 'down') return 'Scrolling Down';
    if (telemetry.direction === 'up') return 'Scrolling Up';
    return 'Still • Neutral';
  };

  return (
    <aside className={`camera-hud ${!enabled ? 'hud-hidden' : ''}`} aria-label="Head Tracking HUD">
      {/* Keep the <video> element mounted whenever enabled so tracking works even when preview is collapsed */}
      <div className={`hud-video-box ${settings.showCameraPreview ? '' : 'video-collapsed'}`}>
        <video
          ref={videoRef}
          playsInline
          muted
          className={`hud-video ${settings.mirrorCamera ? 'mirrored' : ''}`}
        />

        {telemetry.isCalibrating && (
          <div className="hud-calibrating-overlay">
            <Crosshair size={20} className="spin-slow" />
            <span>Hold natural posture...</span>
            <div className="calib-bar">
              <div
                className="calib-bar-fill"
                style={{ width: `${Math.round(telemetry.calibrationProgress * 100)}%` }}
              />
            </div>
          </div>
        )}

        {(status === 'permission-denied' || status === 'no-camera' || status === 'error') && (
          <div className="hud-error-overlay">
            <p>{errorMessage}</p>
            <button type="button" className="btn btn-primary btn-sm" onClick={onRetryWebcam}>
              Retry Camera
            </button>
          </div>
        )}

        <div className="hud-privacy-tag" title="Video is processed locally in your browser and never uploaded">
          <ShieldCheck size={12} />
          <span>Local</span>
        </div>
      </div>

      {/* Live Head-Tilt Gauge */}
      <div className="hud-body">
        <div className="hud-status-row">
          <span className={`status-dot dot-${paused ? 'paused' : telemetry.direction} dot-${status}`} />
          <span className="hud-status-text">{getStatusLabel()}</span>
          <span className="hud-dir-icon">
            {telemetry.direction === 'down' && !paused && <ArrowDown size={14} />}
            {telemetry.direction === 'up' && !paused && <ArrowUp size={14} />}
            {(telemetry.direction === 'still' || paused) && <Minus size={14} />}
          </span>
        </div>

        {/* Vertical tilt meter */}
        <div className="tilt-gauge" title="Head tilt relative to calibrated neutral">
          <span className="gauge-label">UP</span>
          <div className="gauge-track">
            <div
              className="gauge-deadzone"
              style={{
                left: `${50 - deadzonePct}%`,
                width: `${deadzonePct * 2}%`,
              }}
            />
            <div
              className={`gauge-thumb ${telemetry.direction !== 'still' && !paused ? 'active' : ''}`}
              style={{
                left: `${50 + clampedNorm * 46}%`,
              }}
            />
          </div>
          <span className="gauge-label">DOWN</span>
        </div>

        <div className="hud-actions">
          <button
            type="button"
            className={`btn btn-sm ${paused ? 'btn-primary' : 'btn-secondary'}`}
            onClick={onTogglePause}
            title="Pause / Resume tracking (Space)"
          >
            {paused ? <Play size={14} /> : <Pause size={14} />}
            <span>{paused ? 'Resume' : 'Pause'}</span>
          </button>
          <button
            type="button"
            className="btn btn-sm btn-secondary"
            onClick={onCalibrate}
            title="Calibrate natural head position (C)"
          >
            <Crosshair size={14} />
            <span>Calibrate</span>
          </button>
          <button
            type="button"
            className="btn btn-sm btn-ghost icon-only"
            onClick={onTogglePreview}
            title={settings.showCameraPreview ? 'Hide camera preview' : 'Show camera preview'}
            aria-label={settings.showCameraPreview ? 'Hide camera preview' : 'Show camera preview'}
          >
            {settings.showCameraPreview ? <EyeOff size={14} /> : <Eye size={14} />}
          </button>
        </div>
      </div>
    </aside>
  );
};
