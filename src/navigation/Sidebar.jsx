import React, { memo, useCallback } from 'react';
import { Box, Divider, IconButton, Tooltip } from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import PersonIcon from '@mui/icons-material/Person';
import LanguageIcon from '@mui/icons-material/Language';
import LogoutIcon from '@mui/icons-material/Logout';
import { useSelector, shallowEqual } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { BRAND } from '../brand';
import { useLocalization, useHeaderLogo } from '../languages';
import NavigationMenu from './NavigationMenu';
import { isAdminUser } from './useNavigationData';
import {
  LOGO_SRC,
  FONT,
  FONT_SIZE,
  TEXT,
  TEXT_SECONDARY,
  ICON_COLOR,
  DIVIDER,
  HOVER_BG,
  FOOTER_ROW,
  ICON_COLUMN,
  HEADER_HEIGHT,
  SIDEBAR_WIDTH,
  SIDEBAR_WIDTH_COLLAPSED,
  FOCUS_RING,
  TOOLTIP_SLOT_PROPS,
} from './navigationStyles';

const UkFlag = () => (
  <svg
    width="22"
    height="16"
    viewBox="0 0 60 40"
    aria-hidden="true"
    style={{ borderRadius: 2, flexShrink: 0, display: 'block' }}
  >
    <rect width="60" height="40" fill="#012169" />
    <path d="M0 0L60 40M60 0L0 40" stroke="#fff" strokeWidth="8" />
    <path d="M0 0L60 40M60 0L0 40" stroke="#C8102E" strokeWidth="3" />
    <path d="M30 0V40M0 20H60" stroke="#fff" strokeWidth="13" />
    <path d="M30 0V40M0 20H60" stroke="#C8102E" strokeWidth="8" />
  </svg>
);

const IconSlot = ({ children, collapsed = false }) => (
  <Box
    sx={{
      width: collapsed ? '100%' : ICON_COLUMN,
      flexShrink: 0,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    {children}
  </Box>
);

const fadeSx = (collapsed) => ({
  display: collapsed ? 'none' : 'block',
  flex: collapsed ? '0 0 0px' : 1,
  width: collapsed ? 0 : 'auto',
  minWidth: 0,
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
});

const Sidebar = ({
  collapsed = false,
  onToggleCollapse,
  onNavigate,
  onLogout,
  clientCount = null,
  width: widthProp,
}) => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { languages, language, t } = useLocalization();
  const headerLogo = useHeaderLogo() || LOGO_SRC;

  const user = useSelector((state) => state.session?.user, shallowEqual);
  const server =
    useSelector((state) => state.session?.server, shallowEqual) || {};
  const serverAttrs = server.attributes || {};

  const isAdmin = isAdminUser(user);

  const accountEmail = user?.email || user?.login || 'user@system.com';
  const activeLangCode = user?.attributes?.language || language || 'en';
  const languageName =
    languages?.[activeLangCode]?.name ||
    serverAttrs.language ||
    'English';
  const isEnglish = /^en/i.test(activeLangCode);

  const sidebarBg =
    serverAttrs.sidebarColor || BRAND.sidebar || 'var(--tl-sidebar, #ffffff)';
  const headerBg = serverAttrs.headerColor || BRAND.header || sidebarBg;

  const width =
    widthProp ?? (collapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH);

  const handleOpenLanguages = useCallback(() => {
    if (onNavigate) {
      onNavigate('/languages');
    } else {
      navigate('/languages');
    }
  }, [onNavigate, navigate]);

  const footerButtonSx = {
    width: '100%',
    height: FOOTER_ROW,
    display: 'flex',
    alignItems: 'center',
    p: 0,
    pr: collapsed ? 0 : 1,
    justifyContent: collapsed ? 'center' : 'flex-start',
    mb: '3px',
    border: 0,
    borderRadius: '8px',
    cursor: 'pointer',
    overflow: 'hidden',
    bgcolor: 'transparent',
    color: TEXT,
    fontFamily: FONT,
    fontSize: FONT_SIZE,
    fontWeight: 600,
    textAlign: 'left',
    transition: 'none',
    '&:hover': { bgcolor: HOVER_BG },
    '&:focus-visible': FOCUS_RING,
  };

  const toggleTitle = collapsed
    ? t('tlNavExpand', 'Expand navigation')
    : t('tlNavCollapse', 'Collapse navigation');

  return (
    <Box
      component="aside"
      sx={{
        width,
        minWidth: width,
        height: '100%',
        flexShrink: 0,
        display: 'flex',
        flexDirection: 'column',
        bgcolor: sidebarBg,
        borderRight: 'none',
        pt: 'env(safe-area-inset-top, 0px)',
        boxSizing: 'border-box',
        overflow: 'hidden',
        fontFamily: FONT,
      }}
    >
      <Box
        sx={{
          position: 'relative',
          height: { xs: `calc(${HEADER_HEIGHT} + 12px)`, sm: HEADER_HEIGHT },
          minHeight: { xs: `calc(${HEADER_HEIGHT} + 12px)`, sm: HEADER_HEIGHT },
          display: 'flex',
          alignItems: { xs: 'flex-end', sm: 'center' },
          justifyContent: 'space-between',
          pl: 1.75,
          pr: collapsed ? 0 : 1.5,
          pb: { xs: '6px', sm: 0 },
          bgcolor: headerBg,
          borderBottom: `1px solid ${DIVIDER}`,
          overflow: 'hidden',
        }}
      >
        <Box
          component="img"
          src={headerLogo}
          alt="TrackLink"
          sx={{
            height: 26,
            width: 'auto',
            maxWidth: 160,
            objectFit: 'contain',
            flexShrink: 0,
            display: collapsed ? 'none' : 'block',
          }}
        />

        {onToggleCollapse && (
          <Tooltip
            title={toggleTitle}
            placement="right"
            arrow
            slotProps={TOOLTIP_SLOT_PROPS}
          >
            <IconButton
              size="small"
              onClick={onToggleCollapse}
              aria-label={toggleTitle}
              aria-expanded={!collapsed}
              sx={{
                width: 32,
                height: 32,
                mt: { xs: 1.25, sm: 0 },
                flexShrink: 0,
                position: collapsed ? 'absolute' : 'static',
                left: collapsed ? '50%' : 'auto',
                transform: collapsed ? 'translateX(-50%)' : 'none',
                borderRadius: '8px',
                border: 'none',
                bgcolor: 'transparent',
                color: ICON_COLOR,
                transition: 'none',
                '&:hover': { bgcolor: HOVER_BG },
              }}
            >
              {collapsed ? (
                <MenuIcon sx={{ fontSize: 22 }} />
              ) : (
                <ChevronLeftIcon sx={{ fontSize: 22 }} />
              )}
            </IconButton>
          </Tooltip>
        )}
      </Box>

      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          pt: 1.25,
          overflowY: 'auto',
          overflowX: 'hidden',
          scrollbarWidth: collapsed ? 'none' : 'thin',
          scrollbarColor: '#C3CCD6 transparent',
          '&::-webkit-scrollbar': collapsed ? { display: 'none' } : { width: '6px' },
          '&::-webkit-scrollbar-track': { background: 'transparent' },
          '&::-webkit-scrollbar-thumb': {
            backgroundColor: '#C3CCD6',
            borderRadius: '6px',
          },
          '&::-webkit-scrollbar-thumb:hover': { backgroundColor: '#A9B4C1' },
        }}
      >
        <NavigationMenu
          collapsed={collapsed}
          isAdmin={isAdmin}
          clientId={user?.id ?? null}
          clientCount={clientCount}
          onNavigate={onNavigate}
        />
      </Box>

      <Divider sx={{ borderColor: DIVIDER }} />

      <Box
        sx={{
          px: collapsed ? '4px' : 1.25,
          pt: 1,
          pb: 'max(6px, env(safe-area-inset-bottom))',
          bgcolor: sidebarBg,
        }}
      >
        <Tooltip
          title={collapsed ? accountEmail : ''}
          placement="right"
          arrow
          slotProps={TOOLTIP_SLOT_PROPS}
        >
          <Box
            sx={{
              height: 'clamp(38px, 5.4vh, 46px)',
              mb: '4px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: collapsed ? 'center' : 'flex-start',
              overflow: 'hidden',
            }}
          >
            <IconSlot collapsed={collapsed}>
              <PersonIcon sx={{ fontSize: 20, color: ICON_COLOR }} />
            </IconSlot>
            <Box sx={{ ...fadeSx(collapsed) }}>
              <Box
                sx={{
                  fontFamily: FONT,
                  fontSize: '13.5px',
                  fontWeight: 600,
                  color: TEXT,
                  lineHeight: 1.2,
                }}
              >
                {t('tlNavAccount', 'Account')}
              </Box>
              <Box
                title={accountEmail}
                sx={{
                  fontFamily: FONT,
                  fontSize: '12px',
                  color: TEXT_SECONDARY,
                  lineHeight: 1.25,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {accountEmail}
              </Box>
            </Box>
          </Box>
        </Tooltip>

        <Tooltip
          title={collapsed ? languageName : ''}
          placement="right"
          arrow
          slotProps={TOOLTIP_SLOT_PROPS}
        >
          <Box
            component="button"
            type="button"
            aria-label={`${t('tlNavLanguages', 'Languages')}: ${languageName}`}
            onClick={handleOpenLanguages}
            sx={{
              ...footerButtonSx,
              bgcolor: pathname === '/languages' ? HOVER_BG : 'transparent',
            }}
          >
            <IconSlot collapsed={collapsed}>
              {isEnglish ? (
                <UkFlag />
              ) : (
                <LanguageIcon sx={{ fontSize: 20, color: ICON_COLOR }} />
              )}
            </IconSlot>
            <Box component="span" sx={{ ...fadeSx(collapsed) }}>
              {languageName}
            </Box>
          </Box>
        </Tooltip>

        {onLogout && (
          <Tooltip
            title={collapsed ? t('tlNavLogout', 'Logout') : ''}
            placement="right"
            arrow
            slotProps={TOOLTIP_SLOT_PROPS}
          >
            <Box
              component="button"
              type="button"
              aria-label={t('tlNavLogout', 'Logout')}
              onClick={onLogout}
              sx={footerButtonSx}
            >
              <IconSlot collapsed={collapsed}>
                <LogoutIcon sx={{ fontSize: 20, color: ICON_COLOR }} />
              </IconSlot>
              <Box component="span" sx={{ ...fadeSx(collapsed) }}>
                {t('tlNavLogout', 'Logout')}
              </Box>
            </Box>
          </Tooltip>
        )}
      </Box>
    </Box>
  );
};

export default memo(Sidebar);
