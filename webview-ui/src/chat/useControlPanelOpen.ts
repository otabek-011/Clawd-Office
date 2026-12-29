import { useCallback, useEffect, useState } from 'react';

const OPEN_KEY = 'clawd-office.panelOpen';

/** Whether the control panel is open, remembered per viewer. */
export function useControlPanelOpen(): [boolean, () => void] {
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(OPEN_KEY) !== '0';
    } catch {
      return true;
    }
  });
  const toggle = useCallback(() => setOpen((v) => !v), []);
  useEffect(() => {
    try {
      localStorage.setItem(OPEN_KEY, open ? '1' : '0');
    } catch {
      // Storage off: the panel just opens again next time.
    }
  }, [open]);
  return [open, toggle];
}
