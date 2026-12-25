import { createTheme } from '@mui/material/styles';
import { BRAND, FONT_FAMILY, FONT_WEIGHT, GREY } from './brand';

const theme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: BRAND.primary,
      light: '#4DBDC4',
      dark: BRAND.primaryDark,
      contrastText: BRAND.buttonText,
    },
    secondary: { main: BRAND.secondary },
    success: { main: '#00AD5C', dark: '#2F7657', light: '#6AD09D' },
    warning: { main: '#FBBC55', dark: '#945300', light: '#FDE57E' },
    error: { main: '#DF1B41', dark: '#9D2828', light: '#EB5E5E' },
    info: { main: '#0570DE', dark: '#003D98', light: '#378DE5' },
    background: {
      default: BRAND.shell,
      paper: BRAND.surface,
    },
    text: {
      primary: BRAND.ink,
      secondary: BRAND.textSecondary,
      disabled: BRAND.textMuted,
    },
    divider: BRAND.border,
    grey: GREY,
  },
  typography: {
    fontFamily: FONT_FAMILY,
    fontWeightRegular: FONT_WEIGHT.regular,
    fontWeightMedium: FONT_WEIGHT.medium,
    fontWeightSemiBold: FONT_WEIGHT.semibold,
    fontWeightBold: FONT_WEIGHT.bold,
  },
  shape: {
    borderRadius: 10,
  },
});

export default theme;