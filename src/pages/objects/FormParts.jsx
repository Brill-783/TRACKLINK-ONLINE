import React from 'react';
import { Box, Button, CircularProgress, IconButton, InputBase, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import SearchIcon from '@mui/icons-material/Search';
import { BORDER, TEXT, TEXT_SECONDARY, deviceLabelSx, scrollableSx } from './objectsShared';

const buttonSx = {
  textTransform: 'none',
  borderRadius: '10px',
  minWidth: 92,
  height: 38,
  fontSize: 13.5,
  fontWeight: 600,
  boxShadow: 'none',
};

export const DialogHeader = ({ icon, title, onClose, disabled, sx }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: '10px', borderBottom: `1px solid ${BORDER}`, p: '14px 18px', ...sx }}>
    {icon}
    <Typography noWrap sx={{ flex: 1, fontSize: 15, fontWeight: 600, lineHeight: 1.2, color: TEXT }}>{title}</Typography>
    <IconButton aria-label="Close" onClick={onClose} disabled={disabled} sx={{ width: 34, height: 34, borderRadius: '9px', border: `1px solid ${BORDER}` }}>
      <CloseIcon sx={{ fontSize: 18 }} />
    </IconButton>
  </Box>
);

export const FieldLabel = ({ children, mb = 1 }) => (
  <Typography sx={{ ...deviceLabelSx, fontSize: 12.5, mb }}>{children}</Typography>
);

export const DeviceField = ({ label, required, primary, ...inputProps }) => (
  <Box component="label" sx={{ display: 'block' }}>
    <Typography sx={{ ...deviceLabelSx, fontSize: 12.5, mb: '5px' }}>
      {label}
      {required && <Box component="span" sx={{ color: '#DC2626' }}> *</Box>}
    </Typography>
    <InputBase
      fullWidth
      {...inputProps}
      sx={{ height: 38, px: '12px', border: `1px solid ${BORDER}`, borderRadius: '9px', fontSize: 12.5, lineHeight: 1.2, '&.Mui-focused': { borderColor: primary } }}
    />
  </Box>
);

export const CancelButton = ({ primary, onClick, disabled, sx }) => (
  <Button type="button" variant="outlined" onClick={onClick} disabled={disabled} sx={{ ...buttonSx, color: primary, borderColor: primary, '&:hover': { borderColor: primary }, ...sx }}>
    Cancel
  </Button>
);

export const SubmitButton = ({ primary, primaryDark, loading, sx, children }) => (
  <Button
    type="submit"
    variant="contained"
    disabled={loading}
    startIcon={loading ? <CircularProgress size={14} color="inherit" /> : null}
    sx={{ ...buttonSx, bgcolor: primary, '&:hover': { bgcolor: primaryDark, boxShadow: 'none' }, ...sx }}
  >
    {children}
  </Button>
);

export const LinkTextButton = ({ onClick, color, children }) => (
  <Box component="button" type="button" onClick={onClick} sx={{ border: 0, p: 0, background: 'transparent', cursor: 'pointer', color, fontSize: 13, fontWeight: 600, fontFamily: 'inherit' }}>
    {children}
  </Box>
);

export const SearchBox = ({ value, onChange, primaryColor }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: '0 1 240px', width: 'min(240px,100%)', height: 34, minHeight: 34, maxHeight: 34, alignSelf: 'flex-start', px: '12px', backgroundColor: '#F8FAFC', border: `1px solid ${BORDER}`, borderRadius: '999px', '&:focus-within': { borderColor: primaryColor } }}>
    <SearchIcon sx={{ fontSize: 16, flexShrink: 0, color: TEXT_SECONDARY }} />
    <InputBase
      fullWidth
      placeholder="Search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
      sx={{ fontSize: 12.5, lineHeight: 1.2, '& input': { padding: 0, height: 20 } }}
    />
  </Box>
);

export const PickerPanel = ({ children, maxHeight = 260, padding = 1 }) => (
  <Box sx={{ maxHeight, overflowY: 'auto', p: padding, border: `1px solid ${BORDER}`, borderRadius: '10px', backgroundColor: '#FFFFFF', ...scrollableSx }}>
    {children}
  </Box>
);

export const TwoColumnGrid = ({ children }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>{children}</Box>
);

export const OptionTile = ({ selected, dashed, primary, height, onClick, children }) => (
  <Box
    onClick={onClick}
    sx={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      minWidth: 0,
      minHeight: height || '34px', backgroundColor: 'transparent',
      px: '2px',
      py: '2px',
      cursor: 'pointer',
      borderRadius: '8px',
      border: 'none',
    }}
  >
    {children}
  </Box>
);
