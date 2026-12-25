import React, { useState } from 'react';
import { Box, IconButton, InputAdornment, MenuItem, Switch, TextField, Typography } from '@mui/material';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';

export const FormGrid = ({ children }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, columnGap: 1.75, rowGap: 1.75, minWidth: 0 }}>
    {children}
  </Box>
);

export const FullRow = ({ children }) => <Box sx={{ gridColumn: '1 / -1', minWidth: 0 }}>{children}</Box>;

export const FormSection = ({ title, hint, children }) => (
  <Box
    sx={{
      minWidth: 0,
      p: { xs: 1.5, sm: 1.75 },
      border: 1,
      borderColor: 'divider',
      borderRadius: '12px',
      bgcolor: 'background.paper',
      boxShadow: '0 1px 2px rgba(16, 24, 40, 0.04)',
    }}
  >
    {(title || hint) && (
      <Box sx={{ mb: 1.25 }}>
        {title && (
          <Typography
            sx={{
              fontSize: 11.5,
              fontWeight: 700,
              letterSpacing: '0.06em',
              textTransform: 'uppercase',
              color: 'text.secondary',
              lineHeight: 1.3,
            }}
          >
            {title}
          </Typography>
        )}
        {hint && (
          <Typography sx={{ fontSize: 12, color: 'text.secondary', mt: title ? 0.35 : 0, lineHeight: 1.35 }}>
            {hint}
          </Typography>
        )}
      </Box>
    )}
    {children}
  </Box>
);

const FONT = 'var(--tl-font-sans, Inter, system-ui, sans-serif)';
export const FormInput = ({ onChange, error, slotProps, sx, ...props }) => (
  <TextField
    fullWidth
    size="small"
    {...props}
    error={Boolean(error)}
    helperText={error || props.helperText}
    onChange={(event) => onChange?.(event.target.value)}
    slotProps={{ ...slotProps, inputLabel: { shrink: true, ...slotProps?.inputLabel } }}
    sx={{
      fontFamily: FONT,
      '& .MuiOutlinedInput-root': {
        borderRadius: '10px',
        fontSize: { xs: 16, sm: 14 },
        fontFamily: FONT,
        bgcolor: props.disabled ? 'var(--theme-neutral-100, #F3F5F7)' : 'background.paper',
        '& fieldset': { borderColor: 'divider' },
        '&.Mui-disabled': { bgcolor: 'var(--theme-neutral-100, #F3F5F7)' },
        '&:hover fieldset': { borderColor: 'text.secondary' },
        '&.Mui-focused fieldset': { borderColor: 'var(--tl-btn-accent, var(--tl-accent, #20aab2))' },
      },
      '& .MuiOutlinedInput-input': {
        py: 1,
        fontSize: { xs: 16, sm: 14 },
      },
      '& .MuiInputLabel-root': { fontSize: 13.5, fontWeight: 500, fontFamily: FONT },
      '& .MuiInputLabel-root.Mui-focused': { color: 'var(--tl-btn-accent, var(--tl-accent, #20aab2))' },
      '& .MuiFormHelperText-root': { mx: 0.25, mt: 0.5, fontSize: 12 },
      ...sx,
    }}
  />
);

export const FormSelect = ({ options = [], ...props }) => (
  <FormInput select {...props}>
    {options.map((option) => {
      const value = typeof option === 'object' ? option.value : option;
      const label = typeof option === 'object' ? option.label : String(option);
      return (
        <MenuItem key={String(value)} value={value} dense>
          {label}
        </MenuItem>
      );
    })}
  </FormInput>
);

export const PasswordField = (props) => {
  const [visible, setVisible] = useState(false);

  return (
    <FormInput
      {...props}
      type={visible ? 'text' : 'password'}
      autoComplete="new-password"
      slotProps={{
        ...props.slotProps,
        input: {
          ...props.slotProps?.input,
          endAdornment: (
            <InputAdornment position="end">
              <IconButton size="small" edge="end" onClick={() => setVisible((v) => !v)} aria-label={visible ? 'Hide password' : 'Show password'}>
                {visible ? <VisibilityOffIcon fontSize="small" /> : <VisibilityIcon fontSize="small" />}
              </IconButton>
            </InputAdornment>
          ),
        },
      }}
    />
  );
};

export const DateField = (props) => <FormInput {...props} type="date" />;

export const ToggleRow = ({ title, description, checked, onChange }) => (
  <Box
    component="label"
    sx={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 1.5,
      px: 1.5,
      py: 1,
      minWidth: 0,
      border: 1,
      borderColor: checked ? 'var(--tl-btn-accent, var(--tl-accent, #20aab2))' : 'divider',
      bgcolor: checked ? 'color-mix(in srgb, var(--tl-btn-accent, var(--tl-accent, #20aab2)) 6%, #FFFFFF)' : 'background.paper',
      borderRadius: '10px',
      cursor: 'pointer',
      transition: 'border-color 120ms ease, background-color 120ms ease',
    }}
  >
    <Box sx={{ minWidth: 0 }}>
      <Typography sx={{ fontSize: 13.5, fontWeight: 600, lineHeight: 1.3, fontFamily: FONT }}>{title}</Typography>
      {description && <Typography sx={{ fontSize: 12, color: 'text.secondary', lineHeight: 1.35, mt: 0.2 }}>{description}</Typography>}
    </Box>
    <Switch size="small" checked={Boolean(checked)} onChange={(event) => onChange?.(event.target.checked)} sx={{ flexShrink: 0, '& .Mui-checked': { color: 'var(--tl-btn-accent, var(--tl-accent, #20aab2))' }, '& .Mui-checked + .MuiSwitch-track': { backgroundColor: 'var(--tl-btn-accent, var(--tl-accent, #20aab2))' } }} />
  </Box>
);
