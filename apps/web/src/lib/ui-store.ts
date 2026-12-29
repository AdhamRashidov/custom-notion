import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type UiState = {
  sidebarOpen: boolean;
  expanded: Record<string, boolean>;
  lastWorkspaceId: string | null;
  /** Mehmonligi haqidagi eslatmasi yopilgan workspace'lar */
  dismissedGuestBanners: Record<string, boolean>;
  /** Har bir database'da oxirgi ochilgan ko'rinish */
  lastViews: Record<string, string>;
  toggleSidebar: () => void;
  closeSidebar: () => void;
  setExpanded: (id: string, open: boolean) => void;
  setLastWorkspace: (id: string) => void;
  dismissGuestBanner: (workspaceId: string) => void;
  setLastView: (databaseId: string, viewId: string) => void;
};

/** Faqat shu brauzerga tegishli UI holati. Server ma'lumotlari TanStack Query'da turadi. */
export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      sidebarOpen: true,
      expanded: {},
      lastWorkspaceId: null,
      dismissedGuestBanners: {},
      lastViews: {},
      toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
      closeSidebar: () => set({ sidebarOpen: false }),
      setExpanded: (id, open) => set((s) => ({ expanded: { ...s.expanded, [id]: open } })),
      setLastView: (databaseId, viewId) =>
        set((s) => ({ lastViews: { ...s.lastViews, [databaseId]: viewId } })),
      setLastWorkspace: (lastWorkspaceId) => set({ lastWorkspaceId }),
      dismissGuestBanner: (id) =>
        set((s) => ({ dismissedGuestBanners: { ...s.dismissedGuestBanners, [id]: true } })),
    }),
    { name: 'nova-ui' },
  ),
);
