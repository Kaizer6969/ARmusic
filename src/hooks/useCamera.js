import { useState, useEffect, useRef, useCallback } from 'react';

function isLowPowerOrMobileDevice() {
  if (typeof navigator === 'undefined') return false;
  const uaMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
  const lowCores = typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency <= 4;
  const lowMem = typeof navigator.deviceMemory === 'number' && navigator.deviceMemory <= 4;
  return uaMobile || lowCores || lowMem;
}

// Device-tiered capture sizes: 640x360 on mobile/low-power (2x faster MediaPipe inference),
// 960x540 on desktop, with graceful fallback to unconstrained.
function getCaptureSizes() {
  if (isLowPowerOrMobileDevice()) {
    return [
      { width: 640, height: 360 },
      { width: 480, height: 360 },
      null,
    ];
  }
  return [
    { width: 960, height: 540 },
    { width: 640, height: 360 },
    null,
  ];
}

export function useCamera(options = {}) {
  const { autoStart = false } = options;

  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const activeCameraIdRef = useRef('');

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [stream, setStream] = useState(null);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [availableCameras, setAvailableCameras] = useState([]);
  const [activeCameraId, setActiveCameraId] = useState('');

  // Keep ref in sync so callbacks always read the latest device id
  activeCameraIdRef.current = activeCameraId;

  // Enumerate video input devices, preferring the front/selfie camera on mobile
  const updateCameraList = useCallback(async (activeStream = null) => {
    try {
      if (!navigator.mediaDevices?.enumerateDevices) return;
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoDevices = devices.filter((d) => d.kind === 'videoinput');
      setAvailableCameras(videoDevices);
      if (videoDevices.length > 0 && !activeCameraIdRef.current) {
        const trackDeviceId = activeStream?.getVideoTracks?.()[0]?.getSettings?.()?.deviceId;
        const frontCam = videoDevices.find((d) => /front|user|selfie|facetime/i.test(d.label || ''));
        setActiveCameraId(trackDeviceId || frontCam?.deviceId || videoDevices[0].deviceId);
      }
    } catch (err) {
      console.warn('Failed to enumerate media devices:', err);
    }
  }, []);

  // Stop active tracks safely via ref (avoids stale closures)
  const stopTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setStream(null);
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  // Start media stream
  const startStream = useCallback(
    async (deviceId = null) => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Camera API is not supported in this browser or context (requires HTTPS/localhost).');
        setIsCameraOn(false);
        return;
      }

      setIsLoading(true);
      setError(null);
      stopTracks();

      const targetDeviceId = deviceId || activeCameraIdRef.current || null;

      // Device-tiered capture keeps MediaPipe inference fast and frame rates smooth across
      // desktop, Android, and iOS so quick strum crossings aren't dropped between frames.
      const buildConstraints = (devId, size) => ({
        video: {
          ...(size
            ? {
              width: { ideal: size.width },
              height: { ideal: size.height },
            }
            : {}),
          frameRate: { ideal: 30, max: 30 },
          facingMode: devId ? undefined : { ideal: 'user' },
          deviceId: devId ? { exact: devId } : undefined,
        },
        audio: false,
      });

      const tryOpen = async (devId) => {
        let lastErr;
        for (const size of getCaptureSizes()) {
          try {
            return await navigator.mediaDevices.getUserMedia(buildConstraints(devId, size));
          } catch (err) {
            lastErr = err;
            // Permission / missing-device errors won't be fixed by a smaller resolution
            if (err?.name === 'NotAllowedError' || err?.name === 'NotFoundError') throw err;
          }
        }
        throw lastErr;
      };

      try {
        let newStream;
        try {
          newStream = await tryOpen(targetDeviceId);
        } catch (primaryErr) {
          // Fallback to default front camera if specific deviceId failed
          if (targetDeviceId && primaryErr?.name !== 'NotAllowedError') {
            newStream = await tryOpen(null);
          } else {
            throw primaryErr;
          }
        }

        streamRef.current = newStream;
        setStream(newStream);

        if (videoRef.current) {
          videoRef.current.srcObject = newStream;
          videoRef.current.play().catch((e) => console.warn('Video play interrupted:', e));
        }

        setIsCameraOn(true);
        await updateCameraList(newStream);
      } catch (err) {
        console.error('Camera stream error:', err);
        const msg =
          err.name === 'NotAllowedError'
            ? 'Camera permission denied. Please allow camera access in your browser.'
            : err.name === 'NotFoundError'
              ? 'No webcam detected on this device.'
              : err.message || 'Unable to start camera.';
        setError(msg);
        setIsCameraOn(false);
      } finally {
        setIsLoading(false);
      }
    },
    [stopTracks, updateCameraList]
  );

  // Stop camera stream
  const stopStream = useCallback(() => {
    stopTracks();
    setIsCameraOn(false);
    setError(null);
  }, [stopTracks]);

  // Toggle camera
  const toggleCamera = useCallback(() => {
    if (isCameraOn || streamRef.current) {
      stopStream();
    } else {
      startStream(activeCameraIdRef.current);
    }
  }, [isCameraOn, stopStream, startStream]);

  // Switch camera device
  const switchCamera = useCallback(
    (deviceId) => {
      setActiveCameraId(deviceId);
      activeCameraIdRef.current = deviceId;
      startStream(deviceId);
    },
    [startStream]
  );

  // Restart camera
  const restart = useCallback(() => {
    startStream(activeCameraIdRef.current);
  }, [startStream]);

  // Optional autoStart + guaranteed unmount cleanup
  useEffect(() => {
    if (autoStart) {
      startStream();
    }
    return () => {
      stopTracks();
    };
  }, [autoStart, startStream, stopTracks]);

  return {
    videoRef,
    canvasRef,
    isLoading,
    error,
    stream,
    isCameraOn,
    startStream,
    stopStream,
    toggleCamera,
    restart,
    switchCamera,
    availableCameras,
    activeCameraId,
  };
}

export default useCamera;
