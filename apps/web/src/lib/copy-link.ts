import { toast } from 'sonner';

/** Saytdagi manzilning to'liq havolasini nusxalaydi. */
export async function copyLink(path: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(window.location.origin + path);
    toast('Link copied');
  } catch {
    toast.error('Couldn’t copy the link. Check your browser’s clipboard permission');
  }
}
