/**
 * Ubah path aset absolut (mis. "/src/assets/...") agar tetap benar saat
 * aplikasi di-deploy di sub-path seperti GitHub Pages (/laporanmandiri/).
 */
export function assetUrl(path: string): string {
  if (!path) return path;
  if (
    /^[a-z][a-z0-9+.-]*:/i.test(path) ||
    path.startsWith('//') ||
    path.startsWith('data:') ||
    path.startsWith('blob:')
  ) {
    return path;
  }
  const normalized = path.replace(/^\/+/, '');
  return `${import.meta.env.BASE_URL}${normalized}`;
}
