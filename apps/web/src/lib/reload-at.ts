let target: string | null = null;

/**
 * Manzilni to'liq qayta yuklab ochadi: xotiradagi barcha foydalanuvchi ma'lumoti tozalanadi. Sessiya
 * tugaganda bir nechta so'rov birdan shu yerga keladi: takrori boshlangan o'tishni uzib qo'ymaydi.
 */
export function reloadAt(path: string): void {
  if (path === target) return;
  target = path;
  window.setTimeout(() => (target = null), 1000); // o'tish bekor qilingan bo'lishi mumkin
  window.location.assign(path);
}
