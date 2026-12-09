import { useEffect, useRef, useState, useCallback } from 'react';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import type {
  HeadTelemetry,
  ReaderSettings,
  ScrollDirection,
  TrackingStatus,
} from '../types/headscroll';

const SPEED_MAX_PX_PER_SEC = {
  slow: 150,
  medium: 320,
  fast: 560,
} as const;

const INITIAL_TELEMETRY: HeadTelemetry = {
  faceDetected: false,
  rawPitch: 0,
  deltaPitch: 0,
  neutralPitch: 0,
  direction: 'still',
  intensity: 0,
  velocityPxPerSec: 0,
  isCalibrating: false,
  calibrationProgress: 0,
};

interface UseHeadScrollOptions {
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  settings: ReaderSettings;
  enabled: boolean;
  paused: boolean;
}

export function useHeadScroll({
  scrollContainerRef,
  videoRef,
  settings,
  enabled,
  paused,
}: UseHeadScrollOptions) {
  const [status, setStatus] = useState<TrackingStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [telemetry, setTelemetry] = useState<HeadTelemetry>(INITIAL_TELEMETRY);

  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const settingsRef = useRef(settings);
  const pausedRef = useRef(paused);

  // Tracking math refs (kept in refs for 60fps loop without re-renders)
  const smoothedPitchRef = useRef<number | null>(null);
  const neutralPitchRef = useRef<number>(0);
  const hasCalibratedOnceRef = useRef<boolean>(false);
  const isCalibratingRef = useRef<boolean>(false);
  const calibrationSamplesRef = useRef<number[]>([]);
  const velocityRef = useRef<number>(0);
  const scrollRemainderRef = useRef<number>(0);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    pausedRef.current = paused;
    if (paused) {
      velocityRef.current = 0;
    }
  }, [paused]);

  const startCalibration = useCallback(() => {
    calibrationSamplesRef.current = [];
    isCalibratingRef.current = true;
    setTelemetry((prev) => ({
      ...prev,
      isCalibrating: true,
      calibrationProgress: 0,
    }));
  }, []);

  // Initialize webcam + MediaPipe FaceLandmarker when enabled
  useEffect(() => {
    if (!enabled) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      velocityRef.current = 0;
      setStatus('idle');
      setTelemetry(INITIAL_TELEMETRY);
      return;
    }

    let cancelled = false;

    const init = async () => {
      setStatus('initializing');
      setErrorMessage(null);

      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('Webcam API is not available in this browser context.');
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: 'user',
            width: { ideal: 640 },
            height: { ideal: 480 },
            frameRate: { ideal: 30 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;

        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play();
        }

        if (!landmarkerRef.current) {
          const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm');
          try {
            landmarkerRef.current = await FaceLandmarker.createFromOptions(vision, {
              baseOptions: {
                modelAssetPath: '/models/face_landmarker.task',
                delegate: 'GPU',
              },
              runningMode: 'VIDEO',
              numFaces: 1,
              minFaceDetectionConfidence: 0.5,
              minFacePresenceConfidence: 0.5,
              minTrackingConfidence: 0.5,
            });
          } catch {
            // Fallback to CPU delegate if GPU WebGL delegate is unavailable
            landmarkerRef.current = await FaceLandmarker.createFromOptions(vision, {
              baseOptions: {
                modelAssetPath: '/models/face_landmarker.task',
                delegate: 'CPU',
              },
              runningMode: 'VIDEO',
              numFaces: 1,
            });
          }
        }

        if (!cancelled) {
          hasCalibratedOnceRef.current = false;
          smoothedPitchRef.current = null;
          startCalibration();
          setStatus(pausedRef.current ? 'paused' : 'tracking');
        }
      } catch (err: unknown) {
        if (cancelled) return;
        const name = err instanceof DOMException ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setStatus('permission-denied');
          setErrorMessage(
            'Webcam permission was denied. Please allow camera access in your browser address bar and try again.'
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setStatus('no-camera');
          setErrorMessage('No webcam was detected on this device.');
        } else {
          setStatus('error');
          setErrorMessage(
            err instanceof Error ? err.message : 'Unable to initialize webcam head tracking.'
          );
        }
      }
    };

    init();

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [enabled, startCalibration, videoRef]);

  // Detection & 60fps smooth scroll loop
  useEffect(() => {
    if (!enabled) return;

    let rafId = 0;
    let lastFrameTime = performance.now();
    let lastVideoTime = -1;
    let lastTelemetryPush = 0;
    let missingFaceFrames = 0;

    const CALIBRATION_TARGET_FRAMES = 18;

    const tick = (now: number) => {
      const dt = Math.min((now - lastFrameTime) / 1000, 0.1);
      lastFrameTime = now;

      const video = videoRef.current;
      const landmarker = landmarkerRef.current;
      const curSettings = settingsRef.current;

      if (
        video &&
        landmarker &&
        video.readyState >= 2 &&
        video.currentTime !== lastVideoTime
      ) {
        lastVideoTime = video.currentTime;
        const result = landmarker.detectForVideo(video, now);
        const landmarks = result.faceLandmarks?.[0];

        if (landmarks && landmarks.length > 263) {
          missingFaceFrames = 0;
          const forehead = landmarks[10];
          const chin = landmarks[152];
          const noseTip = landmarks[1];
          const leftEye = landmarks[33];
          const rightEye = landmarks[263];

          // 3D sagittal pitch: positive when tilting head down, negative when tilting up
          const faceHeight = Math.max(chin.y - forehead.y, 0.05);
          const pitchRad = Math.atan2(chin.z - forehead.z, faceHeight);
          const pitchDeg = pitchRad * (180 / Math.PI);

          // Blend subtle nose-to-eye vertical ratio for extra stability on laptop webcams
          const eyeMidY = (leftEye.y + rightEye.y) * 0.5;
          const noseOffsetDeg = ((noseTip.y - eyeMidY) / faceHeight - 0.24) * 35;
          const rawPitch = pitchDeg * 0.75 + noseOffsetDeg * 0.25;

          // EMA smoothing
          if (smoothedPitchRef.current === null) {
            smoothedPitchRef.current = rawPitch;
          } else {
            smoothedPitchRef.current =
              0.28 * rawPitch + 0.72 * smoothedPitchRef.current;
          }

          const smoothed = smoothedPitchRef.current;

          // Handle calibration sampling
          if (isCalibratingRef.current) {
            calibrationSamplesRef.current.push(rawPitch);
            const progress = Math.min(
              calibrationSamplesRef.current.length / CALIBRATION_TARGET_FRAMES,
              1
            );

            if (calibrationSamplesRef.current.length >= CALIBRATION_TARGET_FRAMES) {
              const sorted = [...calibrationSamplesRef.current].sort((a, b) => a - b);
              const mid = Math.floor(sorted.length / 2);
              neutralPitchRef.current = sorted[mid];
              smoothedPitchRef.current = neutralPitchRef.current;
              isCalibratingRef.current = false;
              hasCalibratedOnceRef.current = true;
            }

            velocityRef.current = 0;
            if (now - lastTelemetryPush > 60) {
              lastTelemetryPush = now;
              setStatus(pausedRef.current ? 'paused' : 'tracking');
              setTelemetry({
                faceDetected: true,
                rawPitch,
                deltaPitch: 0,
                neutralPitch: neutralPitchRef.current,
                direction: 'still',
                intensity: 0,
                velocityPxPerSec: 0,
                isCalibrating: isCalibratingRef.current,
                calibrationProgress: progress,
              });
            }
          } else {
            const rawDelta = smoothed - neutralPitchRef.current;
            const deltaPitch = curSettings.invertDirection ? -rawDelta : rawDelta;

            // Smart Sensitivity: 1..10 maps deadzone from 6.5° down to 2.45°
            const deadzone = 6.5 - (curSettings.sensitivity - 1) * 0.45;
            const activeRange = 12 - (curSettings.sensitivity - 1) * 0.55;

            let intensity = 0;
            let direction: ScrollDirection = 'still';

            if (Math.abs(deltaPitch) > deadzone) {
              const excess = Math.abs(deltaPitch) - deadzone;
              const norm = Math.min(excess / activeRange, 1);
              // Gentle quadratic curve for fine control near deadzone
              const curved = norm * (0.35 + 0.65 * norm);
              intensity = deltaPitch > 0 ? curved : -curved;
              direction = deltaPitch > 0 ? 'down' : 'up';
            }

            const maxVel = SPEED_MAX_PX_PER_SEC[curSettings.speed];
            const targetVelocity = pausedRef.current ? 0 : intensity * maxVel;
            // Smooth velocity transition
            velocityRef.current = velocityRef.current * 0.75 + targetVelocity * 0.25;
            if (Math.abs(velocityRef.current) < 1.5) {
              velocityRef.current = 0;
            }

            if (now - lastTelemetryPush > 65) {
              lastTelemetryPush = now;
              setStatus(pausedRef.current ? 'paused' : 'tracking');
              setTelemetry({
                faceDetected: true,
                rawPitch,
                deltaPitch,
                neutralPitch: neutralPitchRef.current,
                direction: pausedRef.current ? 'still' : direction,
                intensity: pausedRef.current ? 0 : intensity,
                velocityPxPerSec: velocityRef.current,
                isCalibrating: false,
                calibrationProgress: 1,
              });
            }
          }
        } else {
          missingFaceFrames++;
          if (missingFaceFrames > 12) {
            velocityRef.current = 0;
            if (now - lastTelemetryPush > 150) {
              lastTelemetryPush = now;
              setStatus((prev) =>
                prev === 'initializing' || prev === 'permission-denied' || prev === 'no-camera'
                  ? prev
                  : pausedRef.current
                  ? 'paused'
                  : 'no-face'
              );
              setTelemetry((prev) => ({
                ...prev,
                faceDetected: false,
                direction: 'still',
                intensity: 0,
                velocityPxPerSec: 0,
              }));
            }
          }
        }
      }

      // Apply 60fps sub-pixel smooth scrolling
      const container = scrollContainerRef.current;
      if (container && !pausedRef.current && Math.abs(velocityRef.current) > 0) {
        scrollRemainderRef.current += velocityRef.current * dt;
        const wholePx = Math.trunc(scrollRemainderRef.current);
        if (wholePx !== 0) {
          container.scrollTop += wholePx;
          scrollRemainderRef.current -= wholePx;
        }
      } else {
        scrollRemainderRef.current = 0;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [enabled, scrollContainerRef, videoRef]);

  return {
    status,
    errorMessage,
    telemetry,
    startCalibration,
  };
}
