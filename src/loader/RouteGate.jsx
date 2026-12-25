
import React, { Suspense } from 'react';
import { Box } from '@mui/material';

const RouteGate = ({ children }) => (
  <Box
    sx={{
      position: 'relative',
      display: 'flex',
      flex: 1,
      flexDirection: 'column',
      minWidth: 0,
      minHeight: 0,
      width: '100%',
      height: '100%',
      overflow: 'hidden',
    }}
  >
    <Suspense fallback={null}>
      {children}
    </Suspense>
  </Box>
);

export default React.memo(RouteGate);
