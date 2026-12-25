import React from 'react';
import { Box, Typography } from '@mui/material';
import { BRAND, FONT_FAMILY } from './brand';

const TrackLinkLogo = ({ height = 34, src = '/logo.png', sx }) => {
  return (
    <Box
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 1.25,
        height,
        userSelect: 'none',
        ...sx,
      }}
    >
      <Box
        component="img"
        src={src}
        onError={(e) => { e.currentTarget.style.display = 'none'; }}
        alt="TrackLink"
        sx={{
          height: '100%',
          width: 'auto',
          display: 'block',
        }}
      />
      <Typography
        component="span"
        sx={{
          fontFamily: FONT_FAMILY,
          fontSize: Math.round(Number(height) * 0.56),
          fontWeight: 700,
          lineHeight: 1,
          letterSpacing: '-0.02em',
          color: BRAND.logoText,
          '& span': {
            color: BRAND.primary,
          },
        }}
      >
        Track<span>Link</span>
      </Typography>
    </Box>
  );
};

export default TrackLinkLogo;