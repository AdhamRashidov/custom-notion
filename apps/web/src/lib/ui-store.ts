import { create } from 'zustand';
import { persist } from 'zustand/middleware';

type UiState = {
  sidebarOpen: boolean;
  expanded: Record<string, boolean>;
  lastWorkspaceId: string | null;
  toggleSidebar: () => void;
  closeSidebar: () => void;
  setExpanded: (id: string, open: boolean) => void;
  setLastWorkspace: (id: string) => void;
};

/** Faqat shu brauzerga tegishli UI holati. Server ma'lumotlari TanStack Query'da turadi. */
export const useUiStore = create<UiState>()(
  persist(
    (set) => ({
      sidebarOpen: true,
      expanded: {},
      lastWorkspaceId: null,
      toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
      closeSidebar: () => set({ sidebarOpen: false }),
      setExpanded: (id, open) => set((s) => ({ expanded: { ...s.expanded, [id]: open } })),
      setLastWorkspace: (lastWorkspaceId) => set({ lastWorkspaceId }),
    }),
    { name: 'nova-ui' },
  ),
);
