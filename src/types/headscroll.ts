export type ScrollSpeed = 'slow' | 'medium' | 'fast';

export type TrackingStatus =
  | 'idle'
  | 'initializing'
  | 'permission-denied'
  | 'no-camera'
  | 'tracking'
  | 'paused'
  | 'no-face'
  | 'error';

export type ScrollDirection = 'up' | 'down' | 'still';

export interface HeadTelemetry {
  faceDetected: boolean;
  /** Raw vertical pitch/tilt in degrees (positive = looking/tilting down, negative = up) */
  rawPitch: number;
  /** Smoothed pitch relative to calibrated neutral (degrees) */
  deltaPitch: number;
  /** Calibrated neutral pitch (degrees) */
  neutralPitch: number;
  /** Current scroll direction after deadzone */
  direction: ScrollDirection;
  /** Normalized scroll intensity from -1 (max up) to +1 (max down), 0 in deadzone */
  intensity: number;
  /** Actual scroll velocity in px/sec */
  velocityPxPerSec: number;
  /** True while calibration is sampling frames */
  isCalibrating: boolean;
  /** Calibration progress 0..1 */
  calibrationProgress: number;
}

export interface ReaderSettings {
  speed: ScrollSpeed;
  /** Sensitivity 1..10 (higher = smaller deadzone & steeper response) */
  sensitivity: number;
  /** Show mini webcam preview with head-tilt HUD */
  showCameraPreview: boolean;
  /** Mirror webcam preview horizontally */
  mirrorCamera: boolean;
  /** Invert head tilt direction if user prefers */
  invertDirection: boolean;
}
