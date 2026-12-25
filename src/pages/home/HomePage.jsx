import React, { memo, useCallback, useMemo, useState, useDeferredValue, useTransition } from 'react';
import { Box, useMediaQuery } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import HomeBackgroundMap from './HomeBackgroundMap';
import { FleetStatusPanel } from './HomePanels';
import UnitsTableSection from './UnitsTableSection';
import RecentEvents from './RecentEvents';
import MobileUnits from './MobileUnits';
import { nearestKnownAddress } from '../../map/address/googleAddress';
import { useHomeDevices } from './useHomeDevices';
import { FONT, GAP, PAGE_PX, STATUS_COLORS } from './homeStyles';

export const DashboardShell = memo(({ children }) => children ?? null);

const FILTER_OPTIONS = [
  { key: 'all', label: 'All' },
  { key: 'moving', label: 'Moving' },
  { key: 'parked', label: 'Parked' },
  { key: 'offline', label: 'Offline' },
  { key: 'expired', label: 'Expired' },
];

const HomePage = ({ onSelectUnit, selectedDeviceId }) => {
  const navigate = useNavigate();
  const isPhone = useMediaQuery((theme) => theme.breakpoints.down('sm'), { noSsr: true });
  const {
    userDevices,
    positionsMap,
    statusById,
    todayMetersById,
    yesterdayMetersById,
    fleet,
  } = useHomeDevices();

  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [fleetCollapsed, setFleetCollapsed] = useState(false);
  const [unitsCollapsed, setUnitsCollapsed] = useState(false);
  const [, startTransition] = useTransition();
  const deferredSearch = useDeferredValue(searchQuery);

  const segments = useMemo(
    () => [
      { key: 'moving', label: 'Moving', value: fleet.moving, color: STATUS_COLORS.moving.main },
      { key: 'parked', label: 'Parked', value: fleet.parked, color: STATUS_COLORS.parked.main },
      { key: 'expired', label: 'Expired', value: fleet.expired, color: STATUS_COLORS.expired.main },
      { key: 'offline', label: 'Offline', value: fleet.offline, color: STATUS_COLORS.offline.main },
    ],
    [fleet],
  );

  const filteredDevices = useMemo(() => {
    const q = deferredSearch.trim().toLowerCase();
    return userDevices.filter((d) => {
      const raw = String(statusById[d.id] || 'Offline').toLowerCase();
      const norm = raw === 'stopped' ? 'parked' : raw;
      if (statusFilter !== 'all' && norm !== statusFilter) return false;
      if (!q) return true;
      const pos = positionsMap[d.id];
      return (
        String(d.name || '').toLowerCase().includes(q) ||
        String(d.uniqueId || '').toLowerCase().includes(q) ||
        String(pos?.address || '').toLowerCase().includes(q) ||
        nearestKnownAddress(pos?.latitude, pos?.longitude, 80).toLowerCase().includes(q)
      );
    });
  }, [userDevices, statusById, positionsMap, statusFilter, deferredSearch]);

  const handleToggleSegment = useCallback(
    (k) => {
      startTransition(() => setStatusFilter((p) => (p === k ? 'all' : k)));
    },
    [],
  );

  const handleLocateUnit = useCallback(
    (id) => {
      if (typeof onSelectUnit === 'function') onSelectUnit(id);
      else navigate(`/objects?deviceId=${encodeURIComponent(id)}`);
    },
    [onSelectUnit, navigate],
  );

  const t = useCallback((_k, fb, vars) => {
    if (!vars || typeof fb !== 'string') return fb;
    return Object.entries(vars).reduce(
      (a, [k, v]) => a.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v)),
      fb,
    );
  }, []);

  return (
    <Box
      sx={{
        position: 'relative',
        width: '100%',
        height: '100%',
        minHeight: 0,
        overflow: 'hidden',
        bgcolor: '#E2E8F0',
        fontFamily: FONT,
      }}
    >
      {!isPhone && <HomeBackgroundMap />}
      <Box
        sx={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          height: '100%',
          minHeight: 0,
          px: PAGE_PX,
          py: PAGE_PX,
          pt: { xs: '6px', sm: 1.5 },
          pb: { xs: '8px', md: '12px' },
          display: 'flex',
          flexDirection: 'column',
          gap: isPhone ? '6px' : GAP,
          // Phones scroll the whole page; larger screens keep the map clickable.
          pointerEvents: isPhone ? 'auto' : 'none',
          overflowX: 'hidden',
          overflowY: isPhone ? 'auto' : 'hidden',
        }}
      >
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: '1fr 1fr', lg: '1.05fr 1fr' },
            gap: GAP,
            flexShrink: 0,
            minHeight: 0,
            height: { xs: 'auto', md: 232 },
          }}
        >
          <FleetStatusPanel
            title="Fleet Status Distribution"
            segments={segments}
            total={fleet.total}
            selectedKey={statusFilter === 'all' ? null : statusFilter}
            onSelect={handleToggleSegment}
            collapsed={fleetCollapsed}
            onToggleCollapse={() => setFleetCollapsed((c) => !c)}
          />
          {!isPhone && <RecentEvents devices={userDevices} onLocate={handleLocateUnit} />}
        </Box>

        {isPhone ? (
          <>
            <MobileUnits
              devices={filteredDevices}
              total={userDevices.length}
              positionsMap={positionsMap}
              statusById={statusById}
              todayMetersById={todayMetersById}
              yesterdayMetersById={yesterdayMetersById}
              onLocate={handleLocateUnit}
              search={searchQuery}
              onSearch={setSearchQuery}
              filter={statusFilter}
              onFilter={setStatusFilter}
              options={FILTER_OPTIONS}
            />
            <RecentEvents devices={userDevices} onLocate={handleLocateUnit} />
          </>
        ) : (
          <Box
            sx={{
              flex: '1 1 auto',
              minHeight: 0,
              minWidth: 0,
              display: 'flex',
              flexDirection: 'column',
              pointerEvents: 'none',
            }}
          >
            <UnitsTableSection
              collapsed={unitsCollapsed}
              onToggleCollapse={() => setUnitsCollapsed((c) => !c)}
              filteredDevices={filteredDevices}
              userDevicesCount={userDevices.length}
              positionsMap={positionsMap}
              statusById={statusById}
              todayMetersById={todayMetersById}
              yesterdayMetersById={yesterdayMetersById}
              onLocate={handleLocateUnit}
              t={t}
              selectedDeviceId={selectedDeviceId}
              searchQuery={searchQuery}
              onSearchChange={(e) => setSearchQuery(e.target.value)}
              onClearSearch={() => setSearchQuery('')}
              statusFilter={statusFilter}
              onStatusFilterChange={(e) =>
                startTransition(() => setStatusFilter(e.target.value))
              }
              filterChips={FILTER_OPTIONS}
              activeFilterLabel="All"
            />
          </Box>
        )}
      </Box>
    </Box>
  );
};

export default memo(HomePage);