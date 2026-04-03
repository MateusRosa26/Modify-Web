// Device detection for analytics tracking

export type DeviceType = 'mobile' | 'desktop' | 'tablet';

export function getDeviceType(): DeviceType {
  const ua = navigator.userAgent.toLowerCase();
  if (/ipad|tablet|playbook|silk/.test(ua) || (!/mobile/.test(ua) && /android/.test(ua))) {
    return 'tablet';
  }
  if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/.test(ua)) {
    return 'mobile';
  }
  return 'desktop';
}
