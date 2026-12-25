
import React, { memo } from 'react';
import { Box, Typography } from '@mui/material';
import NavigationIcon from '@mui/icons-material/Navigation';

const PRIMARY = 'var(--tl-btn-accent, var(--tl-accent, #20AAB2))';
const TEXT = 'var(--tl-text-primary, #2B3240)';
const MUTED = 'var(--tl-text-secondary, #64748B)';
const SOFT = 'var(--tl-surface-soft, #F5F8FA)';

const WorkspaceEmpty = ({
  title = 'Nothing to display',
  hint,
  icon,
}) => (
  <Box
    sx={{
      flex: 1,
      width: '100%',
      minWidth: 0,
      minHeight: 160,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      px: 3,
      py: 4,
      textAlign: 'center',
      fontFamily: 'var(--tl-font-sans, Inter, Arial, sans-serif)',
    }}
  >
    <Box
      sx={{
        width: 48,
        height: 48,
        borderRadius: '50%',
        backgroundColor: SOFT,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: PRIMARY,
        flexShrink: 0,
      }}
    >
      {icon || <NavigationIcon sx={{ fontSize: 22 }} />}
    </Box>

    <Typography
      sx={{
        mt: 2,
        fontSize: 15,
        fontWeight: 700,
        color: TEXT,
      }}
    >
      {title}
    </Typography>

    {hint && (
      <Typography
        sx={{
          mt: 0.5,
          fontSize: 13,
          color: MUTED,
          lineHeight: 1.5,
          maxWidth: 360,
        }}
      >
        {hint}
      </Typography>
    )}
  </Box>
);

export default memo(WorkspaceEmpty);
