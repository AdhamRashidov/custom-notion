import { useEffect, useEffectEvent } from 'react';

/** Maydon yopilsa ham, brauzer sahifasi yopilsa ham yozilgan qiymat saqlanadi. */
export function useCommitOnLeave(commit: () => void) {
  const onLeave = useEffectEvent(commit);
  useEffect(() => {
    const leave = () => onLeave();
    window.addEventListener('pagehide', leave);
    return () => {
      window.removeEventListener('pagehide', leave);
      leave();
    };
  }, []);
}
