import { useCallback, useEffect, useRef, useState } from 'react';
import { Box, Grow, ListItemIcon, MenuItem, MenuList, Paper, Popper } from '@mui/material';
import CheckIcon from '@mui/icons-material/Check';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import ContrastIcon from '@mui/icons-material/Contrast';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import SettingsBrightnessIcon from '@mui/icons-material/SettingsBrightness';
import { useTranslation } from 'react-i18next';
import { useColorMode } from '../hooks/useColorMode.jsx';

const OPTIONS = [
  { value: 'light', labelKey: 'nav.themeLight', Icon: LightModeOutlinedIcon },
  { value: 'dark', labelKey: 'nav.themeDark', Icon: DarkModeOutlinedIcon },
  { value: 'system', labelKey: 'nav.themeSystem', Icon: SettingsBrightnessIcon },
];

/** A pointer that rests this long on the way is not heading to the submenu any more. */
const REST_CHECK_MS = 50;

/** Ray casting: is the point inside the polygon? */
function isInPolygon(point, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = polygon[i];
    const b = polygon[j];
    const crosses = a.y > point.y !== b.y > point.y;
    if (crosses && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

/** Five points: where the pointer left the trigger plus the four corners of the submenu. */
function getTravelArea(from, rect) {
  const opensLeft = rect.left < from.x;
  const near = opensLeft ? rect.right : rect.left;
  const far = opensLeft ? rect.left : rect.right;
  return [
    from,
    { x: near, y: rect.top },
    { x: far, y: rect.top },
    { x: far, y: rect.bottom },
    { x: near, y: rect.bottom },
  ];
}

/**
 * "Appearance" entry with a submenu that opens on hover, tap or arrow key.
 *
 * On the way to the submenu the pointer crosses other items. The submenu stays
 * open while the pointer keeps moving inside the area between the two; if it
 * stops there, the submenu closes so the item under the pointer is not blocked.
 *
 * Extra props come from MenuList (roving focus) and must reach the MenuItem.
 */
export default function AppearanceMenuItem({ onDone, ...menuItemProps }) {
  const { t } = useTranslation();
  const { preference, setPreference } = useColorMode();

  const [anchorEl, setAnchorEl] = useState(null);
  const [open, setOpen] = useState(false);
  const [focusOnOpen, setFocusOnOpen] = useState(false);
  const submenuRef = useRef(null);
  const lastPointRef = useRef(null);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open || !anchorEl) return undefined;
    let restTimer;

    const onPointerMove = (e) => {
      if (e.pointerType !== 'mouse') return;
      globalThis.clearTimeout(restTimer);

      const submenu = submenuRef.current;
      if (submenu?.contains(e.target)) return;
      const point = { x: e.clientX, y: e.clientY };
      if (anchorEl.contains(e.target)) {
        lastPointRef.current = point;
        return;
      }

      const from = lastPointRef.current;
      const rect = submenu?.getBoundingClientRect();
      if (from && rect) {
        if (isInPolygon(point, getTravelArea(from, rect))) {
          restTimer = globalThis.setTimeout(close, REST_CHECK_MS);
          return;
        }
      }
      close();
    };

    document.addEventListener('pointermove', onPointerMove);
    return () => {
      globalThis.clearTimeout(restTimer);
      document.removeEventListener('pointermove', onPointerMove);
    };
  }, [open, anchorEl, close]);

  const openWithFocus = () => {
    setFocusOnOpen(true);
    setOpen(true);
  };

  return (
    <>
      <MenuItem
        {...menuItemProps}
        ref={setAnchorEl}
        selected={open}
        aria-haspopup="menu"
        aria-expanded={open}
        onPointerEnter={(e) => {
          if (e.pointerType !== 'mouse') return;
          lastPointRef.current = { x: e.clientX, y: e.clientY };
          setFocusOnOpen(false);
          setOpen(true);
        }}
        onClick={openWithFocus}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            openWithFocus();
          }
        }}
      >
        <ListItemIcon>
          <ContrastIcon fontSize="small" />
        </ListItemIcon>
        <Box component="span" sx={{ flex: 1, mr: 2 }}>
          {t('nav.appearance')}
        </Box>
        <ChevronRightIcon fontSize="small" sx={{ color: 'text.secondary', mr: -0.5 }} />
      </MenuItem>

      <Popper
        open={open}
        anchorEl={anchorEl}
        placement="left-start"
        transition
        // Stay inside the menu's modal so it is not hidden from assistive technology.
        container={() => anchorEl?.closest('.MuiModal-root')}
        modifiers={[
          { name: 'offset', options: { offset: [-8, 4] } },
          { name: 'flip', options: { fallbackPlacements: ['right-start', 'bottom-end'] } },
        ]}
        sx={{ zIndex: 1 }}
        // React events bubble through portals: keep the parent menu's keyboard handling out.
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Escape') {
            e.preventDefault();
            close();
            anchorEl?.focus();
          }
        }}
      >
        {({ TransitionProps }) => (
          <Grow {...TransitionProps} timeout={140} style={{ transformOrigin: 'right top' }}>
            <Paper ref={submenuRef} elevation={8} sx={{ minWidth: 150 }}>
              <MenuList autoFocusItem={open && focusOnOpen} aria-label={t('nav.appearance')}>
                {OPTIONS.map(({ value, labelKey, Icon }) => {
                  const isCurrent = preference === value;
                  return (
                    <MenuItem
                      key={value}
                      role="menuitemradio"
                      aria-checked={isCurrent}
                      onClick={(e) => {
                        // Keyboard clicks carry no coordinates: use the item itself.
                        const rect = e.currentTarget.getBoundingClientRect();
                        const origin = e.detail
                          ? { x: e.clientX, y: e.clientY }
                          : { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
                        onDone?.();
                        setPreference(value, origin);
                      }}
                    >
                      <ListItemIcon>
                        <Icon fontSize="small" />
                      </ListItemIcon>
                      <Box component="span" sx={{ flex: 1, mr: 1.5 }}>
                        {t(labelKey)}
                      </Box>
                      <CheckIcon fontSize="small" sx={{ visibility: isCurrent ? 'visible' : 'hidden' }} />
                    </MenuItem>
                  );
                })}
              </MenuList>
            </Paper>
          </Grow>
        )}
      </Popper>
    </>
  );
}
