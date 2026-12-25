
import React, { useMemo } from 'react';
import { ThemeProvider, CssBaseline, createTheme } from '@mui/material';
import { CacheProvider } from '@emotion/react';
import createCache from '@emotion/cache';
import { prefixer } from 'stylis';
import rtlPlugin from 'stylis-plugin-rtl';
import { useSelector } from 'react-redux';

const BRAND = {
  name: 'TrackLink',
  primary: '#20AAB2',
  secondary: '#3B3F45',
  background: '#F5F8FA',
  surface: '#FFFFFF',
  textPrimary: '#202B38',
  textSecondary: '#64748B',
};

const defaultTheme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: BRAND.primary,
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: BRAND.secondary,
      contrastText: '#FFFFFF',
    },
    background: {
      default: BRAND.background,
      paper: BRAND.surface,
    },
    text: {
      primary: BRAND.textPrimary,
      secondary: BRAND.textSecondary,
    },
  },
  typography: {
    fontFamily: 'Inter, Roboto, Arial, sans-serif',
  },
  shape: {
    borderRadius: 8,
  },
});

// Let Emotion use its built-in prefixer for LTR.
// Keep the RTL transformation for right-to-left languages.
const cache = {
  ltr: createCache({
    key: 'muiltr',
    prepend: true,
  }),
  rtl: createCache({
    key: 'muirtl',
    prepend: true,
    stylisPlugins: [prefixer, rtlPlugin],
  }),
};

const RTL_LANGS = /^(ar|he|fa)/i;

const AppThemeProvider = ({ children }) => {
  const userLang = useSelector(
    (state) => state.session?.user?.attributes?.language || ''
  );

  const direction = RTL_LANGS.test(userLang) ? 'rtl' : 'ltr';
  const themeInstance = useMemo(() => defaultTheme, []);

  return (
    <CacheProvider value={cache[direction] || cache.ltr}>
      <ThemeProvider theme={themeInstance}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </CacheProvider>
  );
};

export { BRAND };
export default AppThemeProvider;
