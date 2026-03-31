// Device detection for analytics tracking
// Bucketed screen sizes for LGPD compliance (no exact pixels)

export interface DeviceInfo {
  device_type: 'mobile' | 'desktop' | 'tablet';
  browser: string;
  os: string;
  screen_size: 'small' | 'medium' | 'large';
}

function detectDeviceType(): 'mobile' | 'desktop' | 'tablet' {
  const ua = navigator.userAgent.toLowerCase();
  if (/ipad|tablet|playbook|silk/.test(ua) || (!/mobile/.test(ua) && /android/.test(ua))) {
    return 'tablet';
  }
  if (/mobile|iphone|ipod|android|blackberry|opera mini|iemobile/.test(ua)) {
    return 'mobile';
  }
  return 'desktop';
}

function detectBrowser(): string {
  const ua = navigator.userAgent;
  if (ua.includes('Firefox/')) return 'Firefox';
  if (ua.includes('Edg/')) return 'Edge';
  if (ua.includes('OPR/') || ua.includes('Opera')) return 'Opera';
  if (ua.includes('Chrome/') && !ua.includes('Edg/')) return 'Chrome';
  if (ua.includes('Safari/') && !ua.includes('Chrome/')) return 'Safari';
  return 'Other';
}

function detectOS(): string {
  const ua = navigator.userAgent;
  if (ua.includes('Windows')) return 'Windows';
  if (ua.includes('Mac OS')) return 'macOS';
  if (ua.includes('Linux') && !ua.includes('Android')) return 'Linux';
  if (ua.includes('Android')) return 'Android';
  if (/iPhone|iPad|iPod/.test(ua)) return 'iOS';
  return 'Other';
}

function getScreenSize(): 'small' | 'medium' | 'large' {
  const width = window.screen.width;
  if (width <= 768) return 'small';
  if (width <= 1280) return 'medium';
  return 'large';
}

export function getDeviceInfo(): DeviceInfo {
  return {
    device_type: detectDeviceType(),
    browser: detectBrowser(),
    os: detectOS(),
    screen_size: getScreenSize(),
  };
}
