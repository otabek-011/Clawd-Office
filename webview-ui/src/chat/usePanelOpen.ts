import { useCallback, useState } from 'react';

/** Room for the team chat beside the office and the control panel. */
const TEAM_MIN_WIDTH_PX = 1100;
const TEAM_MIN_HEIGHT_PX = 480;

/** Whether the control panel is open, remembered per viewer. */
export const useControlPanelOpen = () => usePanelOpen('clawd-office.panelOpen', () => true);

/** Whether the team chat is; until the viewer chose, where there is room for it. */
export const useTeamPanelOpen = () =>
  usePanelOpen(
    'clawd-office.teamPanelOpen',
    () => window.innerWidth >= TEAM_MIN_WIDTH_PX && window.innerHeight > TEAM_MIN_HEIGHT_PX,
  );

function usePanelOpen(key: string, byDefault: () => boolean): [boolean, () => void] {
  const [open, setOpen] = useState(() => {
    try {
      const stored = localStorage.getItem(key);
      return stored === null ? byDefault() : stored === '1';
    } catch {
      return byDefault();
    }
  });
  const toggle = useCallback(() => {
    setOpen(!open);
    try {
      localStorage.setItem(key, open ? '0' : '1');
    } catch {
      // Storage off: not remembered.
    }
  }, [key, open]);
  return [open, toggle];
}
