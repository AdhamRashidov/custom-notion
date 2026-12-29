let isLeaving = false;

/**
 * Manzilni to'liq qayta yuklab ochadi: xotiradagi barcha foydalanuvchi ma'lumoti tozalanadi. Chiqilganda
 * sessiyasi tugagan so'rovlar ham birdan shu yerga keladi: birinchi boshlangan o'tish qoladi.
 */
export function reloadAt(path: string): void {
  if (isLeaving) return;
  isLeaving = true;
  window.setTimeout(() => (isLeaving = false), 1000); // o'tish bekor qilingan bo'lishi mumkin
  window.location.assign(path);
}
