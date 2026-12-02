export type DeviceCategory = 'mobile' | 'tablet' | 'desktop';

export interface PlatformInfo {
  device: DeviceCategory;
  isIOS: boolean;
  isAndroid: boolean;
}

/**
 * Pure platform detector used to default the cross-device PWA installation guide
 * to the user's current form factor (mobile, tablet, or desktop).
 */
export function detectDevicePlatform(
  userAgent: string,
  maxTouchPoints = 0
): PlatformInfo {
  const ua = userAgent.toLowerCase();

  // Modern iPadOS reports "Macintosh" in UA with multi-touch (> 1)
  const isIPadOS = /macintosh/.test(ua) && maxTouchPoints > 1;
  const isIPad = /ipad/.test(ua) || isIPadOS;
  const isIPhoneOrPod = /iphone|ipod/.test(ua);
  const isIOS = isIPad || isIPhoneOrPod;

  const isAndroid = /android/.test(ua);
  const isAndroidTablet = isAndroid && !/mobile/.test(ua);
  const isGenericTablet = /tablet|playbook|silk/.test(ua);

  if (isIPad || isAndroidTablet || isGenericTablet) {
    return { device: 'tablet', isIOS, isAndroid };
  }

  if (isIPhoneOrPod || (isAndroid && /mobile/.test(ua)) || /mobi/.test(ua)) {
    return { device: 'mobile', isIOS, isAndroid };
  }

  return { device: 'desktop', isIOS: false, isAndroid: false };
}

export function isStandaloneDisplayMode(
  matchStandaloneMedia: boolean,
  navigatorStandalone?: boolean
): boolean {
  return matchStandaloneMedia || navigatorStandalone === true;
}
