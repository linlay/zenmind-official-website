import { useEffect, useState } from 'react';
import { brand } from '../content/site.js';
import { desktopInstallerPlatforms, plannedPlatforms } from '../content/installers.js';

const platforms = [...desktopInstallerPlatforms, ...plannedPlatforms];
const defaultPlatform = desktopInstallerPlatforms.find((entry) => entry.fallback)?.key || 'unknown';

export function normalizePlatform(value) {
  const source = String(value || '');
  const match = platforms.find((entry) => entry.detect?.test(source));
  if (match) return match.key;
  return /unknown|other/i.test(source) ? 'unknown' : null;
}

export function detectDesktopPlatform() {
  const params = new URLSearchParams(window.location.search);
  const platformOverride = params.get('platform') || window[brand.platformOverrideKey];
  if (platformOverride) {
    return normalizePlatform(platformOverride) || 'unknown';
  }

  const userAgentDataPlatform = navigator.userAgentData?.platform;
  const platform = normalizePlatform(userAgentDataPlatform || navigator.platform);
  if (platform) {
    return platform;
  }

  return normalizePlatform(navigator.userAgent) || defaultPlatform;
}

export function useDetectedDesktopPlatform() {
  const [platform, setPlatform] = useState(defaultPlatform);

  useEffect(() => {
    setPlatform(detectDesktopPlatform());
  }, []);

  return platform;
}
