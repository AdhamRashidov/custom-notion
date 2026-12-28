import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/** Server HTML'ida `false`, sahifa JS'i ishga tushgach `true`. */
export const useHydrated = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
