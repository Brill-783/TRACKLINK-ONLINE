import React, { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Alert, Box, Button, Checkbox, Collapse, FormControlLabel, IconButton,
  InputAdornment, Paper, Radio, RadioGroup, Switch, TextField, Typography,
} from '@mui/material';
import SettingsIcon from '@mui/icons-material/Settings';
import CloseIcon from '@mui/icons-material/Close';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';

import { sessionActions } from '../../store';
import { BRAND } from '../../brand/brand';
import { IMPERSONATED_USER_KEY } from '../../clients/clientUtils';
import { PageShell, PageBody } from '../../layout/PageKit';

const REFRESH_MS = 10000;
const PRIMARY = BRAND.primary || '#20AAB2';
const TEXT = 'var(--tl-text-primary, #30313D)';
const MUTED = 'var(--tl-text-muted, #8A93A3)';
const BORDER = 'var(--tl-border, #DDE3E8)';
const SURFACE = 'var(--tl-surface, #ffffff)';
const USED = '#FFC107';
const FREE = '#04795B';

const labelSx = { fontSize: 14, fontWeight: 600, color: TEXT, mb: 0.75 };
const fieldSx = { '& .MuiOutlinedInput-root': { borderRadius: '10px', fontSize: 14, fontWeight: 500 } };
const checkSx = { color: BORDER, '&.Mui-checked': { color: PRIMARY } };
const optionSx = { '& .MuiFormControlLabel-label': labelSx, '& .MuiFormControlLabel-label.Mui-disabled': { color: MUTED } };

const formatBytes = (bytes) => {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = bytes > 0 ? Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024))) : 0;
  const value = bytes / 1024 ** i;
  return `${value >= 100 || i === 0 ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
};

const getJson = async (url, options) => {
  const response = await fetch(url, { credentials: 'include', cache: 'no-store', ...options });
  if (!response.ok) {
    const error = new Error(`Request failed (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return response.json();
};

// A custom /api/server/storage endpoint wins if the backend has one. Otherwise use
// Traccar's storageSpace: [free, total, free, total, ...], fullest disk first.
const readStorage = async () => {
  try {
    const data = await getJson('/api/server/storage');
    const total = Number(data?.totalBytes);
    const used = Number(data?.usedBytes);
    if (total > 0 && used >= 0) return { total, used: Math.min(used, total) };
  } catch {
    // Standard Traccar has no such endpoint.
  }
  const server = await getJson('/api/server');
  const [free, total] = server?.storageSpace || [];
  return total > 0 ? { total, used: total - free } : null;
};

const toForm = (server) => {
  const attrs = server?.attributes || {};
  return {
    autoCleanupEnabled: attrs.autoCleanupEnabled !== false,
    cleanupMode: (attrs.cleanupMode || attrs.historyCleanupMode) === 'lastConnection' ? 'lastConnection' : 'serverTime',
    historyRetentionDays: String(attrs.historyRetentionDays ?? attrs.historyDays ?? attrs.retentionDays ?? 365),
    cameraImageDays: String(attrs.cameraImageDays ?? attrs.cameraRetentionDays ?? 30),
    alertsRetentionDays: String(attrs.alertsRetentionDays ?? 30),
    name: server?.name || '',
    siteTitle: attrs.siteTitle || '',
    supportEmail: attrs.supportEmail || '',
    zoom: String(server?.zoom || 12),
    registration: Boolean(server?.registration),
    readonly: Boolean(server?.readonly),
    forceSettings: Boolean(server?.forceSettings),
  };
};

const DaysField = ({ label, value, onChange, disabled }) => (
  <Box>
    <Typography sx={labelSx}>{label}</Typography>
    <TextField
      fullWidth
      size="small"
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value.replace(/[^0-9]/g, '').slice(0, 5))}
      inputProps={{ inputMode: 'numeric', 'aria-label': label }}
      InputProps={{
        endAdornment: value && !disabled ? (
          <InputAdornment position="end">
            <IconButton size="small" aria-label={`Clear ${label}`} onClick={() => onChange('')}>
              <CloseIcon sx={{ fontSize: 16 }} />
            </IconButton>
          </InputAdornment>
        ) : null,
      }}
      sx={fieldSx}
    />
  </Box>
);

const Bar = ({ percent, color, background, label }) => (
  <Box sx={{ position: 'relative', height: 20, borderRadius: '5px', overflow: 'hidden', backgroundColor: background }}>
    <Box
      sx={{
        position: 'absolute', inset: 0, width: `${percent}%`, backgroundColor: color, transition: 'width .6s ease',
        backgroundImage: 'linear-gradient(45deg, rgba(255,255,255,.18) 25%, transparent 25%, transparent 50%, rgba(255,255,255,.18) 50%, rgba(255,255,255,.18) 75%, transparent 75%)',
        backgroundSize: '22px 22px',
      }}
    />
    <Typography sx={{ position: 'relative', textAlign: 'center', fontSize: 12, fontWeight: 700, lineHeight: '20px', color: TEXT }}>{label}</Typography>
  </Box>
);

const Legend = ({ color, label }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
    <Box sx={{ width: 12, height: 12, borderRadius: '50%', backgroundColor: color }} />
    <Typography sx={{ fontSize: 13.5, fontWeight: 600, color: TEXT }}>{label}</Typography>
  </Box>
);

const StorageMeter = () => {
  const [storage, setStorage] = useState(null);
  const [message, setMessage] = useState('Reading server storage...');
  const [updatedAt, setUpdatedAt] = useState(null);

  useEffect(() => {
    let active = true;
    let timer;
    const tick = async () => {
      if (!document.hidden) {
        try {
          const next = await readStorage();
          if (!active) return;
          setStorage(next);
          setUpdatedAt(new Date());
          setMessage(next ? '' : 'The server did not report storage. Only administrators can see it.');
        } catch (error) {
          if (!active) return;
          setMessage(`Could not read storage. ${error.message}`);
        }
      }
      if (active) timer = setTimeout(tick, REFRESH_MS);
    };
    tick();
    return () => { active = false; clearTimeout(timer); };
  }, []);

  const percent = storage ? (storage.used / storage.total) * 100 : 0;

  return (
    <Box>
      <Typography sx={labelSx}>Server disk usage</Typography>
      {storage ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
          <Bar percent={0} background="#E9ECEF" label={`${formatBytes(storage.total)} total`} />
          <Bar percent={percent} color={USED} background={FREE + '40'} label={`${formatBytes(storage.used)} used (${percent.toFixed(1)}%)`} />
          <Box sx={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 2.5 }}>
            <Legend color={USED} label="Data usage" />
            <Legend color={FREE} label={`Free space: ${formatBytes(storage.total - storage.used)}`} />
          </Box>
        </Box>
      ) : null}
      <Typography sx={{ mt: 0.75, fontSize: 11.5, color: MUTED, textAlign: 'center' }}>
        {message || `Live: updated ${updatedAt.toLocaleTimeString()}`}
      </Typography>
    </Box>
  );
};

export default function ServerPage() {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.session?.user);
  const canEdit = Boolean(user?.administrator || user?.admin || user?.id === 1)
    && !window.localStorage.getItem(IMPERSONATED_USER_KEY);

  const [form, setForm] = useState(null);
  const [showMore, setShowMore] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState(null);

  const load = useCallback(async () => {
    try {
      setForm(toForm(await getJson('/api/server')));
      setStatus(null);
    } catch (error) {
      setStatus({ type: 'error', text: `Could not load settings. ${error.message}` });
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const values = form || toForm(null);
  const disabled = !form || !canEdit || saving;
  const set = (field) => (value) => setForm((previous) => ({ ...previous, [field]: value }));

  const handleSave = async (event) => {
    event.preventDefault();
    if (disabled) return;

    const days = ['historyRetentionDays', 'cameraImageDays', 'alertsRetentionDays'];
    if (days.some((field) => !(Number(form[field]) >= 1))) {
      setStatus({ type: 'error', text: 'Each "days to keep" value must be 1 or more.' });
      return;
    }

    setSaving(true);
    setStatus(null);
    try {
      // PUT replaces the whole server record, so merge into a fresh copy.
      const current = await getJson('/api/server');
      const payload = {
        ...current,
        name: form.name.trim(),
        zoom: Math.min(20, Math.max(1, Number(form.zoom) || 12)),
        registration: form.registration,
        readonly: form.readonly,
        forceSettings: form.forceSettings,
        attributes: {
          ...current.attributes,
          siteTitle: form.siteTitle.trim(),
          supportEmail: form.supportEmail.trim(),
          autoCleanupEnabled: form.autoCleanupEnabled,
          cleanupMode: form.cleanupMode,
          historyCleanupMode: form.cleanupMode,
          historyRetentionDays: Number(form.historyRetentionDays),
          cameraImageDays: Number(form.cameraImageDays),
          alertsRetentionDays: Number(form.alertsRetentionDays),
        },
      };
      const updated = await getJson('/api/server', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (sessionActions.updateServer) dispatch(sessionActions.updateServer(updated));
      if (updated.attributes?.siteTitle) document.title = updated.attributes.siteTitle;
      setForm(toForm(updated));
      setStatus({ type: 'success', text: 'Settings saved.' });
    } catch (error) {
      setStatus({ type: 'error', text: `Could not save settings. ${error.message}` });
    } finally {
      setSaving(false);
    }
  };

  const textField = (field, label, type = 'text') => (
    <Box>
      <Typography sx={labelSx}>{label}</Typography>
      <TextField fullWidth size="small" type={type} value={values[field]} disabled={disabled} onChange={(e) => set(field)(e.target.value)} inputProps={{ 'aria-label': label }} sx={fieldSx} />
    </Box>
  );
  const toggle = (field, label) => (
    <FormControlLabel
      control={<Switch size="small" checked={values[field]} disabled={disabled} onChange={(e) => set(field)(e.target.checked)} />}
      label={label}
      sx={{ ml: 0, gap: 1, ...optionSx }}
    />
  );

  return (
    <PageShell icon={SettingsIcon} title="Server storage">
      <PageBody>
        <Paper
          component="form"
          onSubmit={handleSave}
          elevation={0}
          sx={{ maxWidth: 900, mx: 'auto', p: { xs: 2, sm: '28px 18px' }, backgroundColor: SURFACE, display: 'flex', flexDirection: 'column', gap: 2.5 }}
        >
          {status && (
            <Alert severity={status.type} onClose={() => setStatus(null)} action={!form ? <Button size="small" onClick={load}>Retry</Button> : undefined}>
              {status.text}
            </Alert>
          )}

          <Box>
            <FormControlLabel
              control={<Checkbox checked={values.autoCleanupEnabled} disabled={disabled} onChange={(e) => set('autoCleanupEnabled')(e.target.checked)} sx={checkSx} />}
              label="Automatic history cleanup"
              sx={optionSx}
            />
            <Typography sx={{ fontSize: 11.5, color: MUTED }}>
              These are saved preferences. Traccar does not delete old data on its own; a cleanup job on the server is needed.
            </Typography>
          </Box>

          <RadioGroup row value={values.cleanupMode} onChange={(e) => set('cleanupMode')(e.target.value)}>
            <FormControlLabel value="serverTime" disabled={disabled} control={<Radio sx={checkSx} />} label="Server time" sx={optionSx} />
            <FormControlLabel value="lastConnection" disabled={disabled} control={<Radio sx={checkSx} />} label="Last connection" sx={optionSx} />
          </RadioGroup>

          <DaysField label="Days to keep" value={values.historyRetentionDays} onChange={set('historyRetentionDays')} disabled={disabled} />

          <StorageMeter />

          <Box sx={{ borderTop: `1px solid ${BORDER}`, pt: 2.5 }}>
            <DaysField label="Days to keep device camera's images" value={values.cameraImageDays} onChange={set('cameraImageDays')} disabled={disabled} />
          </Box>

          <Box>
            <Button
              onClick={() => setShowMore((open) => !open)}
              endIcon={<ExpandMoreIcon sx={{ transform: showMore ? 'rotate(180deg)' : 'none' }} />}
              sx={{ px: 0, textTransform: 'none', fontWeight: 600, color: MUTED }}
            >
              More settings
            </Button>
            <Collapse in={showMore}>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, pt: 1 }}>
                <DaysField label="Days to keep alerts" value={values.alertsRetentionDays} onChange={set('alertsRetentionDays')} disabled={disabled} />
                {textField('name', 'Server name')}
                {textField('siteTitle', 'Portal title')}
                {textField('supportEmail', 'Support email', 'email')}
                {textField('zoom', 'Default map zoom', 'number')}
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                  {toggle('registration', 'Allow user registration')}
                  {toggle('readonly', 'Readonly mode')}
                  {toggle('forceSettings', 'Force server settings')}
                </Box>
              </Box>
            </Collapse>
          </Box>

          <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 2 }}>
            {!canEdit && <Typography sx={{ fontSize: 12, color: MUTED }}>Only an administrator can change these settings.</Typography>}
            <Button type="submit" variant="contained" disableElevation disabled={disabled} sx={{ px: 3, py: 1, borderRadius: '10px', textTransform: 'none', fontWeight: 700, backgroundColor: PRIMARY }}>
              {saving ? 'Saving...' : 'Save'}
            </Button>
          </Box>
        </Paper>
      </PageBody>
    </PageShell>
  );
}