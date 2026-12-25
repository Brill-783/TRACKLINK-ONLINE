import React from 'react';
import { Box } from '@mui/material';
import { useUnitAddress } from '../../map/address/useUnitAddress';

const UnitAddress = ({ position }) => {
  const { address } = useUnitAddress(position);
  return (
    <Box
      component="span"
      title={address}
      sx={{
        display: 'block',
        fontSize: 12,
        lineHeight: 1.32,
        color: '#1E293B',
        whiteSpace: 'normal',
        overflowWrap: 'break-word',
      }}
    >
      {address || (position ? 'Locating location…' : '-')}
    </Box>
  );
};

export default UnitAddress;
