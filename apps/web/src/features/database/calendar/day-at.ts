/** Ko'rsatkich ostidagi kun: kataklar `data-day` bilan belgilangan. */
export function dayAt({ clientX, clientY }: { clientX: number; clientY: number }): string | null {
  for (const element of document.elementsFromPoint(clientX, clientY)) {
    if (element instanceof HTMLElement && element.dataset.day) return element.dataset.day;
  }
  return null;
}
