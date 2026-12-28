const BROWSERS: [RegExp, string][] = [
  [/Edg\//, 'Edge'],
  [/OPR\//, 'Opera'],
  [/YaBrowser\//, 'Yandex Browser'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\//, 'Chrome'],
  [/Safari\//, 'Safari'],
];
const SYSTEMS: [RegExp, string][] = [
  [/iPhone/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Android/, 'Android'],
  [/Mac OS X/, 'macOS'],
  [/Windows/, 'Windows'],
  [/Linux/, 'Linux'],
];

/** "Chrome on macOS". Tartib muhim: Edge va Opera ham o'zini Chrome deb ko'rsatadi. */
export function deviceName(userAgent: string | null): string {
  const match = (list: [RegExp, string][]) => list.find(([re]) => re.test(userAgent ?? ''))?.[1];
  return [match(BROWSERS), match(SYSTEMS)].filter(Boolean).join(' on ') || 'Unknown device';
}
