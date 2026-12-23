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

/** How long the pointer may rest inside the safe area before the submenu closes. */
const SAFE_AREA_REST_MS = 350;

function isInTriangle(p, a, b, c) {
  const side = (p1, p2) => (p.x - p2.x) * (p1.y - p2.y) - (p1.x - p2.x) * (p.y - p2.y);
  const d1 = side(a, b);
  const d2 = side(b, c);
  const d3 = side(c, a);
  return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0));
}

/**
 * "Appearance" entry with a submenu that opens on hover, tap or arrow key.
 *
 * While the pointer travels diagonally towards the submenu it crosses other
 * items; the triangle between the pointer's last position on this item and the
 * near edge of the submenu is treated as safe, so the submenu stays open.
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
        const nearX = rect.left > from.x ? rect.left : rect.right;
        const isSafe = isInTriangle(
          point,
          from,
          { x: nearX, y: rect.top - 8 },
          { x: nearX, y: rect.bottom + 8 },
        );
        if (isSafe) {
          restTimer = globalThis.setTimeout(close, SAFE_AREA_REST_MS);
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
