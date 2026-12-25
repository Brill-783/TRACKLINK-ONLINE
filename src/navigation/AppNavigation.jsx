import React, { useState, useEffect, useCallback } from 'react';
import { Box, Drawer, useMediaQuery } from '@mui/material';
import { Outlet, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { sessionActions } from '../store';
import { ConfirmDialog } from '../forms';
import { isImpersonating, returnToAdmin } from '../clients/clientSession';
import { clearSessionStorage } from '../clients/clientUtils';
import Sidebar from './Sidebar';
import {
  FONT,
  PHONE_RAIL_WIDTH,
  DRAWER_WIDTH,
} from './navigationStyles';

const COLLAPSED_KEY = 'tl-sidebar-collapsed';

const readChoice = () => {
  try {
    const value = window.localStorage.getItem(COLLAPSED_KEY);
    return value === null ? null : value === '1';
  } catch {
    return null;
  }
};

const writeChoice = (value) => {
  try {
    window.localStorage.setItem(COLLAPSED_KEY, value ? '1' : '0');
  } catch {}
};

const AppNavigation = ({ onLogout, clientCount = null }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user = useSelector((state) => state.session?.user);
  const [logoutConfirm, setLogoutConfirm] = useState(null);

  const desktop = useMediaQuery('(min-width: 900px)', { noSsr: true });
  const wide = useMediaQuery('(min-width: 1180px)', { noSsr: true });

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [choice, setChoice] = useState(readChoice);

  const collapsed = desktop ? choice ?? !wide : true;

  const handleToggleCollapse = useCallback(() => {
    const next = !collapsed;
    setChoice(next);
    writeChoice(next);
  }, [collapsed]);

  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  const handleNavigate = useCallback(
    (path) => {
      if (path) {
        navigate(path);
      }
      if (drawerOpen) {
        setDrawerOpen(false);
      }
    },
    [drawerOpen, navigate],
  );

  useEffect(() => {
    if (desktop) setDrawerOpen(false);
  }, [desktop]);

  const signOut = useCallback(async () => {
    clearSessionStorage();

    if (typeof onLogout === 'function') {
      onLogout();
      return;
    }

    try {
      await fetch('/api/session', {
        method: 'DELETE',
        credentials: 'include',
      });
    } catch {}

    clearSessionStorage();
    if (typeof sessionActions?.clearSession === 'function') {
      dispatch(sessionActions.clearSession());
    }
    navigate('/login', { replace: true });
  }, [dispatch, navigate, onLogout]);

  const handleLogout = useCallback(() => {
    setDrawerOpen(false);

    if (isImpersonating()) {
      setLogoutConfirm({
        centered: true,
        title: 'Logout',
        message: 'Are you sure you want to log out?',
        detail: user?.email || user?.name || '',
        confirmLabel: 'Logout',
        secondaryLabel: 'Switch account',
        cancelLabel: 'Cancel',
        tone: 'info',
        onSecondary: async () => {
          try {
            await returnToAdmin();
            window.location.assign('/');
          } catch {
            await signOut();
          }
        },
        onConfirm: signOut,
      });
      return;
    }

    setLogoutConfirm({
      centered: true,
      title: 'Logout',
      message: 'Are you sure you want to log out?',
      confirmLabel: 'Logout',
      cancelLabel: 'Cancel',
      tone: 'info',
      onConfirm: signOut,
    });
  }, [signOut, user]);

  return (
    <Box
      id="app-navigation-shell"
      sx={{
        position: 'fixed',
        inset: 0,
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'stretch',
        width: '100vw',
        height: '100dvh',
        overflow: 'hidden',
        bgcolor: 'transparent',
        p: 0,
        gap: 0,
        borderRadius: 0,
        border: 'none',
        boxShadow: 'none',
        fontFamily: FONT,
        outline: 'none',
        '& button:focus, & button:focus-visible, & a:focus, & a:focus-visible, & [role="button"]:focus, & [role="button"]:focus-visible': {
          outline: 'none !important',
          boxShadow: 'none !important',
        },
      }}
    >
      <Box
        component="nav"
        aria-label="Primary application navigation"
        sx={{
          flexShrink: 0,
          height: '100%',
          display: 'flex',
          borderRadius: 0,
          border: 'none',
          boxShadow: 'none',
          overflow: 'hidden',
          zIndex: 6,
        }}
      >
        <Sidebar
          collapsed={collapsed}
          width={desktop ? undefined : PHONE_RAIL_WIDTH}
          onToggleCollapse={desktop ? handleToggleCollapse : openDrawer}
          onNavigate={handleNavigate}
          onLogout={handleLogout}
          clientCount={clientCount}
        />
      </Box>

      {!desktop && drawerOpen && (
        <Drawer
          open={drawerOpen}
          onClose={closeDrawer}
          transitionDuration={0}
          sx={{ zIndex: 1400 }}
          slotProps={{
            paper: {
              sx: {
                width: DRAWER_WIDTH,
                fontFamily: FONT,
                bgcolor: 'var(--tl-sidebar, #ffffff)',
                borderRight: 'none',
                border: 'none',
                outline: 'none',
                boxShadow: 'none',
              },
            },
          }}
        >
          <Sidebar
            width="100%"
            onToggleCollapse={closeDrawer}
            onNavigate={handleNavigate}
            onLogout={handleLogout}
            clientCount={clientCount}
          />
        </Drawer>
      )}

      <ConfirmDialog request={logoutConfirm} onClose={() => setLogoutConfirm(null)} />

      <Box
        component="main"
        sx={{
          flex: 1,
          minWidth: 0,
          minHeight: 0,
          height: '100%',
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 0,
          border: 'none',
          boxShadow: 'none',
          overflow: 'hidden',
        }}
      >
        <Outlet />
      </Box>
    </Box>
  );
};

export default AppNavigation;
