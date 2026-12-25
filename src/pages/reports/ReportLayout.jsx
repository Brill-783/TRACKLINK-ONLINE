import React, { useEffect, useMemo, useState } from 'react';
import { Box, Button, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import AssessmentIcon from '@mui/icons-material/Assessment';
import FileDownloadIcon from '@mui/icons-material/FileDownload';
import PrintIcon from '@mui/icons-material/Print';
import FormDialog from '../../forms/FormDialog';
import { FormGrid, FormInput, FormSelect, FullRow } from '../../forms/FormFields';
import { reportFormat } from './format';
import { buildDocument, openDocument, themeAccent } from './reportDocument';

export { reportFormat };

const ACCENT = 'var(--tl-btn-accent, var(--tl-accent, #00bfda))';
const BORDER = '1px solid #E2E8F0';

const toInput = (date) => new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export default function ReportLayout({ title, endpoint, columns, summary = [], needsDevice = true, kind = 'plain' }) {
  const [devices, setDevices] = useState([]);
  const [form, setForm] = useState(() => ({ deviceId: '', from: toInput(new Date(Date.now() - 86400000)), to: toInput(new Date()) }));
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState([]);
  const [generated, setGenerated] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [perPage, setPerPage] = useState(20);

  useEffect(() => {
    if (!needsDevice) return;
    fetch('/api/devices', { headers: { Accept: 'application/json' } })
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((d) => {
        setDevices(d);
        if (d[0]) setForm((f) => ({ ...f, deviceId: d[0].id }));
      })
      .catch(() => setError('Vehicles could not be loaded'));
  }, [needsDevice]);

  const deviceName = useMemo(() => Object.fromEntries(devices.map((d) => [d.id, d.name])), [devices]);
  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  const submit = async () => {
    if (needsDevice && !form.deviceId) return setError('Select a vehicle');
    if (!form.from || !form.to || form.from >= form.to) return setError('From must be before To');
    setLoading(true);
    setError('');
    try {
      const q = new URLSearchParams({ from: new Date(form.from).toISOString(), to: new Date(form.to).toISOString() });
      if (needsDevice) q.append('deviceId', form.deviceId);
      const res = await fetch(`${endpoint}?${q}`, { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('Report could not be loaded. Please try again.');
      setRows(await res.json());
      setGenerated(true);
      setPage(0);
      setOpen(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const printReport = () => {
    const win = window.open('', '_blank');
    if (!win) return window.alert('Allow pop-ups to print the report');
    const vehicle = deviceName[form.deviceId] || 'All records';
    const cols = columns.filter((c) => c.label !== 'Vehicle');
    const keys = cols.map((c, i) => c.key || String(i));
    const groups = [{ name: vehicle, info: `${rows.length} records`, raw: rows, body: rows.map((r) => cols.map((c) => c.value(r, deviceName))) }];
    openDocument(
      win,
      buildDocument({
        title,
        subtitle: vehicle,
        period: `${new Date(form.from).toLocaleString('en-GB')} to ${new Date(form.to).toLocaleString('en-GB')}`,
        head: cols.map((c) => c.label),
        keys,
        groups,
        kind,
        accent: themeAccent(),
      }),
      true
    );
  };

  const exportCsv = () => {
    const cell = (v) => `"${String(v ?? '').replace(/^[=+\-@](?=\D)/, "'$&").replace(/"/g, '""')}"`;
    const lines = [columns.map((c) => c.label), ...rows.map((r) => columns.map((c) => c.value(r, deviceName)))];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([`\uFEFF${lines.map((l) => l.map(cell).join(',')).join('\r\n')}`], { type: 'text/csv;charset=utf-8' }));
    a.download = `${title.replace(/\s+/g, '-')}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <Box sx={{ bgcolor: '#FFFFFF', minHeight: '100%', minWidth: 0 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1, px: 2, minHeight: 56, py: 1, borderBottom: BORDER }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <AssessmentIcon sx={{ color: ACCENT, fontSize: 20 }} />
          <Typography component="h1" sx={{ fontSize: 16, fontWeight: 700, color: '#0F172A' }}>
            {title}
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          <Button variant="outlined" startIcon={<PrintIcon />} onClick={printReport} disabled={!rows.length} sx={{ textTransform: 'none', borderRadius: '8px', borderColor: '#CBD5E1', color: '#334155' }}>
            Print / PDF
          </Button>
          <Button variant="outlined" startIcon={<FileDownloadIcon />} onClick={exportCsv} disabled={!rows.length} sx={{ textTransform: 'none', borderRadius: '8px', borderColor: '#CBD5E1', color: '#334155' }}>
            Export CSV
          </Button>
          <Button startIcon={<AddIcon />} onClick={() => { setError(''); setOpen(true); }} sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '8px', px: 2, bgcolor: ACCENT, color: '#FFFFFF', '&:hover': { bgcolor: ACCENT, filter: 'brightness(0.94)' } }}>
            New report
          </Button>
        </Box>
      </Box>

      {summary.length > 0 && rows.length > 0 && (
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 1.5, p: 2, bgcolor: '#F8FAFC', borderBottom: BORDER }}>
          {summary.map((s) => (
            <Box key={s.label} sx={{ p: 1.5, bgcolor: '#FFFFFF', border: BORDER, borderTop: `3px solid ${ACCENT}`, borderRadius: '10px' }}>
              <Typography sx={{ fontSize: 11, fontWeight: 600, color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.04em' }}>{s.label}</Typography>
              <Typography sx={{ fontSize: 19, fontWeight: 700, color: '#0F172A', mt: 0.25 }}>{s.value(rows)}</Typography>
            </Box>
          ))}
        </Box>
      )}

      <TableContainer>
        <Table size="small" sx={{ '& td, & th': { whiteSpace: 'nowrap', py: 1.1, fontSize: 13 } }}>
          <TableHead>
            <TableRow sx={{ bgcolor: '#F8FAFC' }}>
              {columns.map((c) => (
                <TableCell key={c.label} sx={{ fontWeight: 600, color: '#334155' }}>
                  {c.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.slice(page * perPage, (page + 1) * perPage).map((r, i) => (
              <TableRow key={i} hover>
                {columns.map((c) => (
                  <TableCell key={c.label}>{c.value(r, deviceName)}</TableCell>
                ))}
              </TableRow>
            ))}
            {!rows.length && (
              <TableRow>
                <TableCell colSpan={columns.length} align="center" sx={{ color: '#64748B', height: 110 }}>
                  {generated ? 'No data for this period' : 'Click "New report" to select a period and load records'}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      <TablePagination
        component="div"
        count={rows.length}
        page={page}
        rowsPerPage={perPage}
        rowsPerPageOptions={[10, 20, 50]}
        onPageChange={(_, p) => setPage(p)}
        onRowsPerPageChange={(e) => {
          setPerPage(Number(e.target.value));
          setPage(0);
        }}
      />

      <FormDialog open={open} title={title} onClose={() => setOpen(false)} onSubmit={submit} submitting={loading} submitLabel="Generate" error={error}>
        <FormGrid>
          {needsDevice && (
            <FullRow>
              <FormSelect label="Vehicle" value={form.deviceId} onChange={set('deviceId')} options={devices.map((d) => ({ value: d.id, label: d.name }))} />
            </FullRow>
          )}
          <FormInput type="datetime-local" label="From" value={form.from} onChange={set('from')} />
          <FormInput type="datetime-local" label="To" value={form.to} onChange={set('to')} />
        </FormGrid>
      </FormDialog>
    </Box>
  );
}