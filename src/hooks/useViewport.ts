import {useEffect, useState} from 'react';
import {type ViewportSnapshot, viewportManager} from '../utils/viewportManager';

export function useViewport(): ViewportSnapshot {
  const [snapshot, setSnapshot] = useState<ViewportSnapshot>(() =>
    viewportManager.getSnapshot(),
  );

  useEffect(() => {
    return viewportManager.subscribe(setSnapshot);
  }, []);

  return snapshot;
}
