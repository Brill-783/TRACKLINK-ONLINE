import React, { useEffect, useMemo, useState } from 'react';
import { Box, Button, Checkbox, IconButton, InputBase, MenuItem, Select, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import NotificationsIcon from '@mui/icons-material/Notifications';
import SearchIcon from '@mui/icons-material/Search';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowRightIcon from '@mui/icons-material/KeyboardArrowRight';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { FormDialog } from '../../forms';
import { playSound } from './AlertToast';

const ACCENT = '#0FB9C6';
const ACCENT_SOFT = '#E6F7F8';
const BORDER = '#E7EAEE';
const INK = '#202B38';
const MUTED = '#64748B';
const SOFT = '#F5F8FA';
const TABS = [
  { key: 0, label: 'Devices' },
  { key: 1, label: 'Type' },
  { key: 2, label: 'Geofencing' },
  { key: 3, label: 'Notifications' },
];
const TYPES = ['Overspeed','Stop duration','Offline duration','Move duration','Ignition duration','Idle duration','Ignition ON/OFF','Start of movement','Geofence In','Geofence Out','Geofence In/Out','Device offline','Low battery','Fuel (Fill/Theft)','SOS'];
const GROUPS_PER_PAGE = 10;
const scrollSx = {
  scrollbarWidth: 'thin',
  scrollbarColor: '#94A3B8 #F1F5F9',
  '&::-webkit-scrollbar': { width: '6px' },
  '&::-webkit-scrollbar-track': { background: '#F1F5F9', borderRadius: '999px' },
  '&::-webkit-scrollbar-thumb': { background: '#94A3B8', borderRadius: '999px' },
  '&::-webkit-scrollbar-thumb:hover': { background: '#64748B' },
};
const Label = ({ children }) => (
  <Typography sx={{ fontSize: 12.5, fontWeight: 600, color: INK, mb: '5px' }}>{children}</Typography>
);
const Hint = ({ children }) => (
  <Typography sx={{ fontSize: 11.5, color: MUTED, mt: '5px', lineHeight: 1.45 }}>{children}</Typography>
);
const checkSx = { p: '3px', color: '#CBD5E1', '&.Mui-checked': { color: ACCENT } };
const fieldSx = {
  display: 'flex', alignItems: 'center', gap: '8px', height: 36, px: '10px',
  bgcolor: SOFT, border: `1px solid ${BORDER}`, borderRadius: '9px',
  '&:focus-within': { borderColor: ACCENT },
};
const SearchBox = ({ value, onChange, placeholder = 'Search', sx }) => (
  <Box sx={{ ...fieldSx, height: 34, px: '11px', borderRadius: '20px', ...sx }}>
    <SearchIcon sx={{ fontSize: 16, color: MUTED }} />
    <InputBase value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} sx={{ flex: 1, fontSize: 12.5 }} />
  </Box>
);
const ToggleInput = ({ enabled, onToggle, value, onChange, placeholder, type = 'text' }) => (
  <Box sx={fieldSx}>
    <Checkbox size="small" checked={enabled} onChange={(e) => onToggle(e.target.checked)} sx={checkSx} />
    <InputBase type={type} disabled={!enabled} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} sx={{ flex: 1, fontSize: 12.5, fontWeight: 600, color: INK }} />
  </Box>
);
const ToggleSelect = ({ enabled, onToggle, value, onChange, options, onClear }) => (
  <Box sx={fieldSx}>
    <Checkbox size="small" checked={enabled} onChange={(e) => onToggle(e.target.checked)} sx={checkSx} />
    <Select variant="standard" disableUnderline disabled={!enabled} displayEmpty value={value} onChange={(e) => onChange(e.target.value)} IconComponent={() => null}
      sx={{ flex: 1, minWidth: 0, fontSize: 12.5, fontWeight: 600, color: INK, '& .MuiSelect-select': { py: 0 } }}>
      {options.map(([v, l]) => <MenuItem key={v} value={v} sx={{ fontSize: 12.5 }}>{l}</MenuItem>)}
    </Select>
    {enabled && (
      <IconButton size="small" onClick={onClear} aria-label="Clear" sx={{ p: '2px', color: MUTED }}>
        <CloseIcon sx={{ fontSize: 14 }} />
      </IconButton>
    )}
  </Box>
);
const Radio = ({ on }) => (
  <Box sx={{ width: 16, height: 16, borderRadius: '50%', boxSizing: 'border-box', flexShrink: 0, border: `1.5px solid ${on ? ACCENT : '#CBD5E1'}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    {on && <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: ACCENT }} />}
  </Box>
);
const splitEmails = (text) => String(text || '').split(/[;,]/).map((s) => s.trim()).filter(Boolean);
// Recipients saved on a rule, whether they came back as `email` text or an `emails` array.
const initialEmail = (rule) => rule?.email || (Array.isArray(rule?.emails) ? rule.emails.join(';') : '');

const AlertFormDialog = ({ open, onClose, onSave, devices = [], geofences = [], initial }) => {
  const [tab, setTab] = useState(0);
  const [name, setName] = useState(initial?.name || '');
  const [type, setType] = useState(initial?.type || '');
  const [speed, setSpeed] = useState(initial?.speed || '80');
  const [typeSearch, setTypeSearch] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(() => new Set(initial?.deviceIds || []));
  const [zone, setZone] = useState(initial?.zone || '');
  const [geoSearch, setGeoSearch] = useState('');
  const [selectedGeo, setSelectedGeo] = useState(() => new Set(initial?.geofenceIds || []));
  const [collapsed, setCollapsed] = useState({});
  const [geoPage, setGeoPage] = useState(1);
  const [colorOn, setColorOn] = useState(!!initial?.notificationColor);
  const [color, setColor] = useState(initial?.notificationColor || '#0FB9C6');
  const [ignoreOn, setIgnoreOn] = useState(!!initial?.ignoreRepeatMinutes);
  const [ignoreRepeat, setIgnoreRepeat] = useState(initial?.ignoreRepeatMinutes || '');
  const [soundOn, setSoundOn] = useState(initial ? !!initial.sound : true);
  const [sound, setSound] = useState(initial?.sound || 'hint');
  const [popupOn, setPopupOn] = useState(initial ? !!initial.popupSeconds : true);
  const [popupSeconds, setPopupSeconds] = useState(initial?.popupSeconds || '10 s');
  const [push, setPush] = useState(initial?.notify?.push ?? true);
  const [emailOn, setEmailOn] = useState(!!initialEmail(initial));
  const [email, setEmail] = useState(initialEmail(initial));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [fetched, setFetched] = useState({ devices: [], geofences: [], groups: [] });

  useEffect(() => {
    if (!open) return;
    const i = initial;
    setTab(0); setError(''); setSaving(false);
    setName(i?.name || ''); setType(i?.type || ''); setSpeed(String(i?.speed || '80'));
    setSelected(new Set(i?.deviceIds || [])); setZone(i?.zone || '');
    setSelectedGeo(new Set(i?.geofenceIds || []));
    setColorOn(!!i?.notificationColor); setColor(i?.notificationColor || '#0FB9C6');
    setIgnoreOn(!!i?.ignoreRepeatMinutes); setIgnoreRepeat(i?.ignoreRepeatMinutes || '');
    setSoundOn(i ? !!i.sound : true); setSound(i?.sound || 'hint');
    setPopupOn(i ? !!i.popupSeconds : true); setPopupSeconds(i?.popupSeconds || '10 s');
    setPush(i?.notify?.push ?? true); setEmailOn(!!initialEmail(i)); setEmail(initialEmail(i));
  }, [open, initial?.id, initial?.alertGroupId]);

  useEffect(() => {
    if (!open) return;
    const load = async (url, key) => {
      try {
        const res = await fetch(url, { credentials: 'include' });
        if (res.ok) {
          const data = await res.json();
          setFetched((c) => ({ ...c, [key]: Array.isArray(data) ? data : [] }));
        }
      } catch (_) {}
    };
    if (!devices.length) load('/api/devices', 'devices');
    if (!geofences.length) load('/api/geofences', 'geofences');
    load('/api/groups', 'groups');
  }, [open, devices.length, geofences.length]);

  const allDevices = devices.length ? devices : fetched.devices;
  const allGeofences = geofences.length ? geofences : fetched.geofences;
  const filteredDevices = useMemo(() => {
    const q = search.toLowerCase();
    return allDevices.filter((d) => [d.name, d.uniqueId, d.id].some((v) => String(v || '').toLowerCase().includes(q)));
  }, [allDevices, search]);
  const filteredTypes = useMemo(() => TYPES.filter((t) => t.toLowerCase().includes(typeSearch.toLowerCase())), [typeSearch]);
  const groupedZones = useMemo(() => {
    const q = geoSearch.toLowerCase();
    const groupName = new Map(fetched.groups.map((g) => [g.id, g.name]));
    const buckets = new Map();
    allGeofences.filter((g) => String(g.name || g.id).toLowerCase().includes(q)).forEach((g) => {
      const gid = g.groupId || 0;
      if (!buckets.has(gid)) buckets.set(gid, []);
      buckets.get(gid).push(g);
    });
    return [...buckets.entries()].sort(([a], [b]) => (a === 0 ? -1 : b === 0 ? 1 : 0))
      .map(([gid, items]) => ({ key: gid, title: gid === 0 ? 'Ungrouped' : groupName.get(gid) || '', items }));
  }, [allGeofences, fetched.groups, geoSearch]);
  const pageCount = Math.max(1, Math.ceil(groupedZones.length / GROUPS_PER_PAGE));
  const page = Math.min(geoPage, pageCount);
  const pagedGroups = groupedZones.slice((page - 1) * GROUPS_PER_PAGE, page * GROUPS_PER_PAGE);
  const toggleIn = (setFn, id) => setFn((cur) => { const next = new Set(cur); if (next.has(id)) next.delete(id); else next.add(id); return next; });
  const setMany = (setFn, ids, on) => setFn((cur) => { const next = new Set(cur); ids.forEach((id) => (on ? next.add(id) : next.delete(id))); return next; });
  const allZoneIds = groupedZones.flatMap((g) => g.items.map((i) => i.id));

  const handleSave = async () => {
    if (saving) return;
    const title = name.trim() || type || 'Alert';
    if (!type) { setError('Select an alert type in the Type tab.'); setTab(1); return; }
    const emails = emailOn ? splitEmails(email) : [];
    const bad = emails.find((e) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
    if (bad) { setError(`"${bad}" is not a valid email address.`); setTab(3); return; }
    setError(''); setSaving(true);
    try {
      await onSave?.({
        ...(initial?.id ? { id: initial.id } : {}),
        name: title, alertTitle: title, title, type, speed: Number(speed),
        deviceIds: [...selected], geofenceIds: [...selectedGeo], zone,
        notificationColor: colorOn ? color : null,
        ignoreRepeatMinutes: ignoreOn ? ignoreRepeat : '',
        sound: soundOn ? sound : '', popupSeconds: popupOn ? popupSeconds : '',
        notify: { push, email: emails.length > 0, sms: false },
        email: emails.join(';'), emails, emailTemplateId: 'event',
        active: initial?.active ?? true,
      });
      onClose?.();
    } catch (err) {
      setError(err?.message || 'Could not save the alert.');
    } finally { setSaving(false); }
  };

  const linkBtn = { textTransform: 'none', color: ACCENT, fontWeight: 600, fontSize: 12.5, minWidth: 0, px: '8px', py: '2px', '&:hover': { bgcolor: ACCENT_SOFT } };
  const panelSx = { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', border: `1px solid ${BORDER}`, borderRadius: '10px', p: '10px' };
  const gridSx = { flex: 1, minHeight: 0, overflowY: 'auto', display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }, alignContent: 'start', columnGap: '16px', pr: '5px', ...scrollSx };
  const toolbar = (searchValue, onSearch, onAll, onNone, extra) => (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', mb: '9px' }}>
      <SearchBox value={searchValue} onChange={onSearch} sx={{ width: 240, maxWidth: '100%' }} />
      <Button type="button" sx={linkBtn} onClick={onAll}>Select all</Button>
      <Box sx={{ width: '1px', height: 16, bgcolor: BORDER }} />
      <Button type="button" sx={linkBtn} onClick={onNone}>Deselect All</Button>
      {extra}
    </Box>
  );

  return (
    <FormDialog open={open} title="Alert" icon={<NotificationsIcon sx={{ fontSize: 18 }} />} onClose={onClose} onSubmit={handleSave} submitting={saving} submitLabel="Save" tabs={TABS} tab={tab} onTab={setTab} error={error}>
      {tab === 0 && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: '12px', flex: 1, minHeight: 0 }}>
          <Box>
            <Label>Name</Label>
            <Box sx={{ ...fieldSx, bgcolor: '#FFFFFF', px: '12px', height: 38 }}>
              <InputBase fullWidth value={name} onChange={(e) => setName(e.target.value)} placeholder="Insert name..." sx={{ fontSize: 12.5 }} />
            </Box>
            <Hint>This name is the alert title shown in the list, the popup and the email.</Hint>
          </Box>
          <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
            <Label>Devices</Label>
            <Box sx={panelSx}>
              {toolbar(search, setSearch, () => setMany(setSelected, filteredDevices.map((d) => d.id), true), () => setSelected(new Set()),
                <Typography sx={{ ml: 'auto', fontSize: 11.5, fontWeight: 600, color: MUTED }}>{selected.size} selected</Typography>)}
              <Box sx={{ ...gridSx, overflowY: 'scroll', scrollbarGutter: 'stable' }}>
                {filteredDevices.length ? filteredDevices.map((d) => (
                  <Box key={d.id} sx={{ display: 'flex', alignItems: 'center', gap: '7px', py: '4px', minWidth: 0 }}>
                    <Checkbox size="small" checked={selected.has(d.id)} onChange={() => toggleIn(setSelected, d.id)} sx={checkSx} />
                    <Typography noWrap sx={{ fontSize: 12.5, fontWeight: 500, color: INK }}>{d.name || d.uniqueId || `Device ${d.id}`}</Typography>
                  </Box>
                )) : (
                  <Typography sx={{ gridColumn: '1 / -1', p: '10px', fontSize: 12, color: MUTED }}>{search ? 'No matching devices found.' : 'No devices available.'}</Typography>
                )}
              </Box>
            </Box>
          </Box>
        </Box>
      )}

      {tab === 1 && (
        <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <Label>Type</Label>
          <Box sx={panelSx}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: '8px', mb: '9px' }}>
              <SearchBox value={typeSearch} onChange={setTypeSearch} sx={{ width: 240, maxWidth: '100%' }} />
              <Typography noWrap sx={{ ml: 'auto', fontSize: 11.5, fontWeight: 600, color: ACCENT }}>{type || 'None selected'}</Typography>
            </Box>
            <Box sx={gridSx}>
              {filteredTypes.length ? filteredTypes.map((t) => (
                <Box key={t} onClick={() => setType(t)} sx={{ display: 'flex', alignItems: 'center', gap: '8px', py: '7px', px: '7px', minWidth: 0, cursor: 'pointer', borderRadius: '7px', '&:hover': { bgcolor: '#F0FAFB' } }}>
                  <Radio on={type === t} />
                  <Typography noWrap sx={{ fontSize: 12.5, fontWeight: 600, color: type === t ? ACCENT : INK }}>{t}</Typography>
                </Box>
              )) : (
                <Typography sx={{ gridColumn: '1 / -1', p: '10px', fontSize: 12, color: MUTED }}>No matching alert types.</Typography>
              )}
            </Box>
            {type === 'Overspeed' && (
              <Box sx={{ mt: '9px', pt: '9px', borderTop: `1px solid ${BORDER}`, display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Typography sx={{ fontSize: 12, fontWeight: 600, color: INK, whiteSpace: 'nowrap' }}>Speed limit (kph)</Typography>
                <Box sx={{ ...fieldSx, flex: 1, maxWidth: 140, height: 33, px: '10px' }}>
                  <InputBase fullWidth type="number" value={speed} onChange={(e) => setSpeed(e.target.value)} sx={{ fontSize: 12.5, fontWeight: 600 }} />
                </Box>
              </Box>
            )}
          </Box>
        </Box>
      )}

      {tab === 2 && (
        <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
          <Box sx={{ display: 'flex', gap: '18px', mb: '11px' }}>
            {[['in', 'Zone in'], ['out', 'Zone out']].map(([v, l]) => (
              <Box key={v} onClick={() => setZone(zone === v ? '' : v)} sx={{ display: 'flex', alignItems: 'center', gap: '7px', cursor: 'pointer' }}>
                <Radio on={zone === v} />
                <Typography sx={{ fontSize: 12.5, fontWeight: 600, color: INK }}>{l}</Typography>
              </Box>
            ))}
          </Box>
          <Label>Zones</Label>
          <Box sx={panelSx}>
            {toolbar(geoSearch, (v) => { setGeoSearch(v); setGeoPage(1); }, () => setMany(setSelectedGeo, allZoneIds, true), () => setSelectedGeo(new Set()))}
            <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px', pr: '5px', ...scrollSx }}>
              {pagedGroups.length ? pagedGroups.map((g) => {
                const ids = g.items.map((i) => i.id);
                const allOn = ids.every((id) => selectedGeo.has(id));
                const someOn = ids.some((id) => selectedGeo.has(id));
                const isCollapsed = !!collapsed[g.key];
                return (
                  <Box key={g.key} sx={{ border: `1px solid ${BORDER}`, borderRadius: '9px', overflow: 'hidden', flexShrink: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: '5px', px: '8px', height: 36, borderBottom: isCollapsed ? 'none' : `1px solid ${BORDER}` }}>
                      <IconButton size="small" onClick={() => setCollapsed((c) => ({ ...c, [g.key]: !c[g.key] }))} sx={{ p: '2px', color: INK }}>
                        {isCollapsed ? <KeyboardArrowRightIcon sx={{ fontSize: 17 }} /> : <KeyboardArrowDownIcon sx={{ fontSize: 17 }} />}
                      </IconButton>
                      <Checkbox size="small" checked={allOn} indeterminate={!allOn && someOn} onChange={(e) => setMany(setSelectedGeo, ids, e.target.checked)} sx={checkSx} />
                      <Typography sx={{ fontSize: 12.5, fontWeight: 600, color: INK }}>{g.title}</Typography>
                    </Box>
                    {!isCollapsed && (
                      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' }, columnGap: '16px', p: '6px 10px' }}>
                        {g.items.map((z) => (
                          <Box key={z.id} sx={{ display: 'flex', alignItems: 'center', gap: '7px', py: '4px', minWidth: 0 }}>
                            <Checkbox size="small" checked={selectedGeo.has(z.id)} onChange={() => toggleIn(setSelectedGeo, z.id)} sx={checkSx} />
                            <Typography noWrap sx={{ fontSize: 12.5, fontWeight: 500, color: INK }}>{z.name || z.id}</Typography>
                          </Box>
                        ))}
                      </Box>
                    )}
                  </Box>
                );
              }) : <Typography sx={{ p: '10px', fontSize: 12, color: MUTED }}>No zones found.</Typography>}
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '8px', mt: '8px' }}>
              <IconButton size="small" disabled={page <= 1} onClick={() => setGeoPage(page - 1)} sx={{ color: MUTED, p: '3px' }}><ChevronLeftIcon sx={{ fontSize: 16 }} /></IconButton>
              <Box sx={{ minWidth: 25, height: 25, px: '5px', border: `1px solid ${BORDER}`, borderRadius: '7px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, color: INK }}>{page}</Box>
              <IconButton size="small" disabled={page >= pageCount} onClick={() => setGeoPage(page + 1)} sx={{ color: MUTED, p: '3px' }}><ChevronRightIcon sx={{ fontSize: 16 }} /></IconButton>
            </Box>
          </Box>
        </Box>
      )}

      {tab === 3 && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: '11px', width: '100%' }}>
          <Box>
            <Label>Color</Label>
            <Box sx={fieldSx}>
              <Checkbox size="small" checked={colorOn} onChange={(e) => setColorOn(e.target.checked)} sx={checkSx} />
              <Box component="label" sx={{ width: 18, height: 18, borderRadius: '50%', bgcolor: color, cursor: 'pointer', position: 'relative', overflow: 'hidden', flexShrink: 0 }}>
                <input type="color" value={color} onChange={(e) => { setColor(e.target.value); setColorOn(true); }} style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} />
              </Box>
              <Typography sx={{ ml: '8px', fontSize: 12.5, fontWeight: 600, color: INK }}>{color}</Typography>
            </Box>
          </Box>
          <Box>
            <Label>Ignore notifications if repeated in minutes</Label>
            <ToggleInput enabled={ignoreOn} onToggle={setIgnoreOn} type="number" value={ignoreRepeat} onChange={setIgnoreRepeat} placeholder="Insert ignore notifications if repeated in minutes..." />
          </Box>
          <Box>
            <Label>Sound notification</Label>
            <ToggleSelect enabled={soundOn} onToggle={setSoundOn} value={sound} onChange={(v) => { setSound(v); playSound(v); }} options={[['hint', 'hint'], ['alarm', 'alarm'], ['beep', 'beep']]} onClear={() => setSoundOn(false)} />
          </Box>
          <Box>
            <Label>Popup notification</Label>
            <ToggleSelect enabled={popupOn} onToggle={setPopupOn} value={popupSeconds} onChange={setPopupSeconds} options={[['5 s', '5 s'], ['10 s', '10 s']]} onClear={() => setPopupOn(false)} />
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
            <Checkbox size="small" checked={push} onChange={(e) => setPush(e.target.checked)} sx={checkSx} />
            <Typography sx={{ fontSize: 12.5, fontWeight: 600, color: INK }}>App Push notification</Typography>
          </Box>
          <Box>
            <Label>Email notification</Label>
            <ToggleInput enabled={emailOn} onToggle={setEmailOn} value={email} onChange={setEmail} placeholder="Insert email notification..." />
            <Hint>For multiple emails separate them via semicolon ex.: user@example.com;user1@example.com</Hint>
          </Box>
        </Box>
      )}
    </FormDialog>
  );
};

export default AlertFormDialog;
export { AlertFormDialog };