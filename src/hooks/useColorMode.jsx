import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CssBaseline, ThemeProvider, useMediaQuery } from '@mui/material';
import { createAppTheme } from '../theme.js';
import { withThemeReveal } from '../utils/viewTransition.js';

/** Also read by the inline script in index.html, to avoid a flash on load. */
const STORAGE_KEY = 'pj.theme';

const ColorModeContext = createContext({ preference: 'system', setPreference: () => {} });

function readPreference() {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored === 'light' || stored === 'dark' ? stored : 'system';
  } catch {
    return 'system';
  }
}

export function ColorModeProvider({ children }) {
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)', { noSsr: true });
  const [preference, setPreferenceState] = useState(readPreference);

  const systemMode = systemDark ? 'dark' : 'light';
  const mode = preference === 'system' ? systemMode : preference;
  const theme = useMemo(() => createAppTheme(mode), [mode]);

  useEffect(() => {
    // index.html paints this before React loads; from here on CssBaseline owns it.
    document.documentElement.style.removeProperty('background');
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme.palette.background.default);
  }, [theme]);

  const setPreference = useCallback(
    (next, origin) => {
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Private mode: the choice lasts for this visit.
      }
      const nextMode = next === 'system' ? systemMode : next;
      if (nextMode === mode) {
        setPreferenceState(next);
        return;
      }
      void withThemeReveal(() => setPreferenceState(next), origin);
    },
    [mode, systemMode],
  );

  const value = useMemo(() => ({ preference, setPreference }), [preference, setPreference]);

  return (
    <ColorModeContext.Provider value={value}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </ColorModeContext.Provider>
  );
}

export function useColorMode() {
  return useContext(ColorModeContext);
}
