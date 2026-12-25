import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  CircularProgress,
  IconButton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import RefreshIcon from '@mui/icons-material/Refresh';
import DnsOutlinedIcon from '@mui/icons-material/DnsOutlined';

import { BRAND } from '../../brand/brand';
import { Toast, useToast } from '../../forms';
import { COLORS, fontStyle, scrollableSx } from './portTheme';
import { matchesQuery, sortPorts } from './portUtils';
import { PortCard, PortRow, SortIcon } from './PortComponents';
import PortFormDialog from './PortFormDialog';
import usePorts from './usePorts';
import { PageShell, Toolbar } from '../../layout/PageKit';

const PRIMARY = BRAND.primary;
const INITIAL_VISIBLE_COUNT = 40;

const COLUMNS = [
  { label: 'Active', key: 'active', width: 130 },
  { label: 'Port', key: 'port', width: 140 },
  { label: 'Name', key: 'name' },
  { label: 'Extra', key: 'extra', width: 140 },
];
const COLUMN_COUNT = COLUMNS.length + 1;

const headerCellSx = {
  py: '10px',
  px: '12px',
  fontSize: 12,
  fontWeight: 600,
  color: COLORS.text,
  whiteSpace: 'nowrap',
  userSelect: 'none',
  backgroundColor: COLORS.surface,
  borderBottom: `1px solid ${COLORS.border}`,
  ...fontStyle,
};

const LoadingState = () => (
  <Box sx={{ py: 4, textAlign: 'center', color: COLORS.textSecondary }}>
    <CircularProgress size={19} sx={{ color: PRIMARY, mb: 1 }} />
    <Typography sx={{ fontSize: 12 }}>Loading ports...</Typography>
  </Box>
);

const EmptyState = ({ failed, searching }) => (
  <Typography
    sx={{ py: 4, textAlign: 'center', fontSize: 12, color: COLORS.textSecondary, ...fontStyle }}
  >
    {failed
      ? 'Port list is not available right now.'
      : searching
        ? 'No matching ports found.'
        : 'No ports configured yet.'}
  </Typography>
);

const ErrorBanner = ({ message, onRetry, loading }) => (
  <Box
    role="alert"
    sx={{
      flexShrink: 0,
      p: 1.5,
      fontSize: 12,
      color: COLORS.errorText,
      backgroundColor: COLORS.errorBg,
      border: `1px solid ${COLORS.errorBorder}`,
      borderRadius: '8px',
      ...fontStyle,
    }}
  >
    {message}
    <Box>
      <Button
        size="small"
        onClick={onRetry}
        disabled={loading}
        sx={{ mt: 0.5, ml: -1, textTransform: 'none', color: PRIMARY }}
      >
        Try again
      </Button>
    </Box>
  </Box>
);

export default function PortsPage() {
  const { toast, notify, closeToast } = useToast();
  const { ports, loading, error, unavailable, reload, save } = usePorts();

  const [query, setQuery] = useState('');
  const [sort, setSort] = useState({ key: 'port', dir: 'asc' });
  const [dialog, setDialog] = useState({ open: false, item: null });
  const [saving, setSaving] = useState(false);
  const [renderLimit, setRenderLimit] = useState(INITIAL_VISIBLE_COUNT);

  const trimmedQuery = query.trim().toLowerCase();

  const visiblePorts = useMemo(() => {
    const filtered = trimmedQuery
      ? ports.filter((item) => matchesQuery(item, trimmedQuery))
      : ports;
    if (sort.key === 'port' && sort.dir === 'asc') {
      return filtered;
    }
    return sortPorts(filtered, sort.key, sort.dir);
  }, [ports, trimmedQuery, sort]);

  useEffect(() => {
    if (trimmedQuery || sort.key !== 'port' || sort.dir !== 'asc') {
      setRenderLimit(visiblePorts.length);
      return undefined;
    }
    if (renderLimit >= visiblePorts.length) return undefined;

    const timer = window.setTimeout(() => {
      setRenderLimit(visiblePorts.length);
    }, 16);

    return () => window.clearTimeout(timer);
  }, [trimmedQuery, sort.key, sort.dir, renderLimit, visiblePorts.length]);

  const renderedPorts = useMemo(() => {
    if (trimmedQuery || sort.key !== 'port' || sort.dir !== 'asc') {
      return visiblePorts;
    }
    return visiblePorts.slice(0, renderLimit);
  }, [trimmedQuery, sort.key, sort.dir, visiblePorts, renderLimit]);

  const toggleSort = useCallback(
    (key) =>
      setSort((current) =>
        current.key === key
          ? { key, dir: current.dir === 'asc' ? 'desc' : 'asc' }
          : { key, dir: 'asc' }
      ),
    []
  );

  const openDialog = useCallback((item = null) => {
    setDialog({ open: true, item });
  }, []);

  const closeDialog = useCallback(() => {
    setDialog((current) => ({ ...current, open: false }));
  }, []);

  const handleSave = useCallback(
    async (payload) => {
      const isEditing = Boolean(dialog.item);
      const targetId = dialog.item?.id;
      setSaving(true);
      setDialog({ open: false, item: null });

      try {
        await save(payload, targetId);
        notify(isEditing ? 'Port updated.' : 'Port added.');
      } catch {
        notify('Could not save port.');
      } finally {
        setSaving(false);
      }
    },
    [dialog.item, save, notify]
  );

  const renderEmpty = () => (
    <EmptyState failed={Boolean(error)} searching={Boolean(trimmedQuery)} />
  );

  return (
    <PageShell icon={DnsOutlinedIcon} title="Tracking Ports">
      <Toolbar search={query} onSearch={setQuery} placeholder="Search" addLabel="Add port" onAdd={unavailable ? undefined : () => openDialog()}>
        <IconButton aria-label="Refresh ports" onClick={() => reload({ showLoader: true })} disabled={loading} sx={{ width: 36, height: 36, color: PRIMARY, border: `1px solid ${COLORS.border}`, borderRadius: '10px' }}>
          {loading ? <CircularProgress size={15} /> : <RefreshIcon sx={{ fontSize: 18 }} />}
        </IconButton>
      </Toolbar>

      {/* Content */}
      <Box
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 0,
          boxSizing: 'border-box',
        }}
      >
        {error && (
          <ErrorBanner
            message={error}
            onRetry={() => reload({ showLoader: true })}
            loading={loading}
          />
        )}

        {/* Mobile cards */}
        <Box
          sx={{
            display: { xs: 'flex', sm: 'none' },
            flexDirection: 'column',
            gap: 0.75,
            p: 1,
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            ...scrollableSx,
          }}
        >
          {loading ? (
            <LoadingState />
          ) : renderedPorts.length ? (
            renderedPorts.map((item) => (
              <PortCard key={item.id} item={item} onEdit={openDialog} />
            ))
          ) : (
            renderEmpty()
          )}
        </Box>

        {/* Desktop table */}
        <Box
          sx={{
            display: { xs: 'none', sm: 'flex' },
            flexDirection: 'column',
            flex: 1,
            minHeight: 0,
            overflow: 'hidden',
            backgroundColor: COLORS.surface,
          }}
        >
          <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto', ...scrollableSx }}>
            <Table size="small" stickyHeader sx={{ minWidth: 640 }}>
              <TableHead>
                <TableRow>
                  {COLUMNS.map(({ label, key, width }) => (
                    <TableCell
                      key={key}
                      onClick={() => toggleSort(key)}
                      sx={{ ...headerCellSx, width, cursor: 'pointer' }}
                    >
                      <SortIcon active={sort.key === key} dir={sort.dir} />
                      {label}
                    </TableCell>
                  ))}
                  <TableCell sx={{ ...headerCellSx, width: 56 }} />
                </TableRow>
              </TableHead>

              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={COLUMN_COUNT} sx={{ border: 0 }}>
                      <LoadingState />
                    </TableCell>
                  </TableRow>
                ) : renderedPorts.length ? (
                  renderedPorts.map((item) => (
                    <PortRow key={item.id} item={item} onEdit={openDialog} />
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={COLUMN_COUNT} sx={{ border: 0 }}>
                      {renderEmpty()}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Box>
        </Box>
      </Box>

      <PortFormDialog
        open={dialog.open}
        item={dialog.item}
        existingPorts={ports}
        saving={saving}
        onClose={closeDialog}
        onSave={handleSave}
      />

      <Toast toast={toast} onClose={closeToast} />
    </PageShell>
  );
}