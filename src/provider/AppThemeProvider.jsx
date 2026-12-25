import React from 'react';
import { CssBaseline, ThemeProvider } from '@mui/material';
import theme from '../brand/theme';

const AppThemeProvider = ({ children }) => {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
};

export default AppThemeProvider;