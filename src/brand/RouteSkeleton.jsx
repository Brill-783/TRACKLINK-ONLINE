import React from 'react';
import { Box } from '@mui/material';
import { BRAND } from './brand';
import { Bone } from './TrackLinkLoader';

/*
 * Skeleton for one page, shown inside the content area (the sidebar stays visible).
 * Four shapes, one for each kind of page, so it looks like the page that is opening.
 */

const WORKSPACE = new Set(['/objects', '/alerts', '/history', '/geofences', '/map', '/vehicles']);
const HOME = new Set(['/home']);
const FORM = new Set(['/server', '/ports', '/channels', '/languages', '/language', '/commands', '/preferences', '/account', '/settings', '/profile']);

// '/history?x=1' and '/geofences/12' both match on their first segment.
const firstSegment = (path) => `/${String(path).toLowerCase().split(/[?#]/)[0].split('/').filter(Boolean)[0] || ''}`;

const card = {
  bgcolor: '#FFFFFF',
  border: `1px solid ${BRAND.border}`,
  borderRadius: '12px',
};

const WorkspaceShape = () => (
  <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, height: '100%', p: { xs: '6px', sm: '10px' }, gap: { xs: '6px', sm: '10px' }, boxSizing: 'border-box' }}>
    <Box sx={{ ...card, flexShrink: 0, overflow: 'hidden', width: { xs: '100%', sm: 260, md: 290, lg: 310 }, height: { xs: '42dvh', sm: 'auto' } }}>
      <Box sx={{ p: '12px 14px 10px', borderBottom: `1px solid ${BRAND.borderLight}` }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Bone w={22} h={22} r={11} />
          <Bone w="38%" h={16} />
        </Box>
        <Bone w="calc(100% - 46px)" h={34} r={24} sx={{ mt: '10px' }} />
      </Box>
      <Box sx={{ p: '8px 12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {Array.from({ length: 8 }).map((_, i) => (
          <Box key={i} sx={{ minHeight: 62, p: '10px', border: `1px solid ${BRAND.borderLight}`, borderRadius: '12px', display: 'flex', flexDirection: 'column', gap: '7px', justifyContent: 'center' }}>
            <Bone w={`${[46, 58, 40, 52][i % 4]}%`} h={10} />
            <Bone w={`${[72, 64, 78, 60][i % 4]}%`} h={12} />
          </Box>
        ))}
      </Box>
    </Box>
    <Box sx={{ flex: 1, minWidth: 0, minHeight: 0, borderRadius: '12px', bgcolor: '#EEF2F4' }} />
  </Box>
);

const HomeShape = () => (
  <Box sx={{ p: { xs: 1.5, sm: 2.5 }, display: 'flex', flexDirection: 'column', gap: 2, height: '100%', overflow: 'hidden', boxSizing: 'border-box' }}>
    <Bone w={180} h={24} />
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
      {Array.from({ length: 4 }).map((_, i) => (
        <Box key={i} sx={{ ...card, p: 2, display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <Bone w="45%" h={11} />
          <Bone w="35%" h={26} />
        </Box>
      ))}
    </Box>
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', flex: 1, minHeight: 0 }}>
      <Box sx={{ ...card, p: 2, display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <Bone w="30%" h={14} />
        <Bone w="100%" h="100%" r={10} sx={{ flex: 1 }} />
      </Box>
      <Box sx={{ ...card, p: 2, display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <Bone w="30%" h={14} />
        {Array.from({ length: 6 }).map((_, i) => (
          <Bone key={i} w="100%" h={34} r={8} />
        ))}
      </Box>
    </Box>
  </Box>
);

const FormShape = () => (
  <Box sx={{ p: { xs: 1.5, sm: 3 }, height: '100%', overflow: 'hidden', boxSizing: 'border-box' }}>
    <Box sx={{ maxWidth: 760, mx: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Bone w={200} h={24} />
      {[0, 1, 2].map((c) => (
        <Box key={c} sx={{ ...card, p: 2.5, display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <Bone w="30%" h={14} />
          {[0, 1].map((r) => (
            <Box key={r} sx={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <Bone w="22%" h={10} />
              <Bone w="100%" h={38} r={8} />
            </Box>
          ))}
        </Box>
      ))}
    </Box>
  </Box>
);

const TableShape = () => (
  <Box sx={{ p: { xs: 1.5, sm: 2.5 }, display: 'flex', flexDirection: 'column', gap: 2, height: '100%', overflow: 'hidden', boxSizing: 'border-box' }}>
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
      <Bone w={170} h={24} />
      <Bone w={96} h={36} r={10} />
    </Box>
    <Box sx={{ display: 'flex', gap: 1.5 }}>
      <Bone w="min(320px, 60%)" h={36} r={24} />
      <Bone w={36} h={36} r={10} />
    </Box>
    <Box sx={{ ...card, flex: 1, minHeight: 0, overflow: 'hidden' }}>
      <Box sx={{ display: 'flex', gap: 2, p: '14px 16px', borderBottom: `1px solid ${BRAND.borderLight}` }}>
        {[22, 26, 18, 16].map((w, i) => (
          <Bone key={i} w={`${w}%`} h={11} />
        ))}
      </Box>
      {Array.from({ length: 11 }).map((_, i) => (
        <Box key={i} sx={{ display: 'flex', gap: 2, alignItems: 'center', p: '14px 16px', borderBottom: `1px solid ${BRAND.borderLight}` }}>
          {[22, 26, 18, 16].map((w, j) => (
            <Bone key={j} w={`${w - (i + j) % 3 * 3}%`} h={12} />
          ))}
        </Box>
      ))}
    </Box>
  </Box>
);

const RouteSkeleton = ({ path = '' }) => {
  const key = firstSegment(path);
  let Shape = TableShape;
  if (WORKSPACE.has(key)) Shape = WorkspaceShape;
  else if (HOME.has(key)) Shape = HomeShape;
  else if (FORM.has(key)) Shape = FormShape;

  return (
    <Box role="status" aria-busy="true" aria-label="Loading" sx={{ width: '100%', height: '100%', bgcolor: BRAND.shell }}>
      <Shape />
    </Box>
  );
};

export default RouteSkeleton;
