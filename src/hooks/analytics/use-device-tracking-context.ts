// Placeholder for device tracking context
export const useDeviceTrackingContext = () => {
  return {
    deviceId: 'web_device_' + Math.random().toString(36).substring(2, 15),
    fingerprint: 'web_fingerprint_' + Math.random().toString(36).substring(2, 15),
    deviceFingerprint: {
      fingerprint: 'web_fingerprint_' + Math.random().toString(36).substring(2, 15)
    },
    isTracking: false,
    correlatedDevices: [],
    mergeResult: null,
    isMerging: false,
    correlationStrength: 0
  };
};
