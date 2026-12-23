import { alpha, createTheme } from '@mui/material/styles';

const uiFont =
  '"Hanken Grotesk", system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

/** Serif used for what the user writes (titles and body); the UI itself stays in sans. */
export const readingFont = '"Literata", Charter, "Iowan Old Style", Georgia, serif';

// Day and night versions of the same sky.
const palettes = {
  light: {
    primary: { main: '#27627f', contrastText: '#ffffff' },
    secondary: { main: '#f2a42e', contrastText: '#2b1a00' },
    error: { main: '#b3372b' },
    success: { main: '#2f7a5b' },
    info: { main: '#27627f' },
    background: { default: '#e8f0f4', paper: '#fbfdfe' },
    text: { primary: '#15303d', secondary: '#4a6573', disabled: '#8299a5' },
    divider: '#cddbe3',
  },
  dark: {
    primary: { main: '#8fc6df', contrastText: '#08202c' },
    secondary: { main: '#f5b757', contrastText: '#2b1a00' },
    error: { main: '#f19185', contrastText: '#3b0d08' },
    success: { main: '#83cba9' },
    info: { main: '#8fc6df' },
    background: { default: '#0c1a22', paper: '#13262f' },
    text: { primary: '#e0ebf0', secondary: '#9db4c0', disabled: '#64808e' },
    divider: '#24404d',
  },
};

/**
 * @param {'light' | 'dark'} mode
 */
export function createAppTheme(mode) {
  const palette = palettes[mode];

  return createTheme({
    palette: { mode, ...palette },
    shape: { borderRadius: 12 },
    typography: {
      fontFamily: uiFont,
      h4: { fontFamily: readingFont, fontWeight: 600, letterSpacing: '-0.01em' },
      h5: { fontFamily: readingFont, fontWeight: 600 },
      h6: { fontWeight: 600 },
      button: { fontWeight: 600 },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          ':root': { colorScheme: mode },
          body: { fontFamily: uiFont },
          '::selection': { backgroundColor: alpha(palette.secondary.main, 0.35) },

          // --- View transitions (see utils/viewTransition.js) ---
          '::view-transition-group(*)': {
            animationDuration: '300ms',
            animationTimingFunction: 'cubic-bezier(0.22, 0.8, 0.24, 1)',
          },
          '::view-transition-old(root), ::view-transition-new(root)': {
            animationDuration: '200ms',
          },
          // The card grows into the page: reveal both snapshots from the top, unscaled.
          '::view-transition-old(pj-entry), ::view-transition-new(pj-entry)': {
            height: '100%',
            objectFit: 'none',
            objectPosition: 'top left',
            overflow: 'clip',
          },
          '::view-transition-group(pj-appbar)': { zIndex: 10 },

          // Theme change: the new theme opens as a circle from the point that was pressed.
          'html.pj-theme-switch *': { viewTransitionName: 'none !important' },
          'html.pj-theme-switch::view-transition-old(root)': { animation: 'none' },
          'html.pj-theme-switch::view-transition-new(root)': {
            animation: 'pjReveal 480ms cubic-bezier(0.4, 0, 0.2, 1)',
          },
          '@keyframes pjReveal': {
            from: { clipPath: 'circle(0 at var(--pj-x, 50%) var(--pj-y, 0px))' },
            to: { clipPath: 'circle(var(--pj-r, 150vmax) at var(--pj-x, 50%) var(--pj-y, 0px))' },
          },

          '@keyframes pjRise': {
            from: { opacity: 0, transform: 'translateY(10px)' },
            to: { opacity: 1, transform: 'none' },
          },
          '@keyframes pjFadeIn': { from: { opacity: 0 }, to: { opacity: 1 } },

          '@media (prefers-reduced-motion: reduce)': {
            '*, *::before, *::after': {
              animationDuration: '0.01ms !important',
              animationDelay: '0ms !important',
              animationIterationCount: '1 !important',
              transitionDuration: '0.01ms !important',
            },
          },
        },
      },
      MuiButtonBase: {
        styleOverrides: {
          root: {
            '&.Mui-focusVisible': {
              outline: `2px solid ${palette.primary.main}`,
              outlineOffset: 2,
            },
          },
        },
      },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
          root: { textTransform: 'none', borderRadius: 12, minHeight: 40 },
        },
      },
      MuiMenuItem: { styleOverrides: { root: { minHeight: 44 } } },
      MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiCard: {
        defaultProps: { elevation: 0 },
        styleOverrides: { root: { border: `1px solid ${palette.divider}`, borderRadius: 16 } },
      },
      MuiDialog: { styleOverrides: { paper: { borderRadius: 20 } } },
    },
  });
}

/** Tag chips: dark text on a tint, so they stay readable in both themes. */
export const tagChipSx = {
  color: 'text.primary',
  bgcolor: (t) => alpha(t.palette.secondary.main, t.palette.mode === 'dark' ? 0.2 : 0.22),
  border: 'none',
  fontWeight: 500,
};
