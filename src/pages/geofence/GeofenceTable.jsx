import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Box, Button, Checkbox, IconButton, InputBase, Menu, MenuItem, Select, Typography } from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import SearchIcon from '@mui/icons-material/Search';
import UploadIcon from '@mui/icons-material/Upload';
import DownloadIcon from '@mui/icons-material/Download';
import MoreVertRoundedIcon from '@mui/icons-material/MoreVertRounded';
import FenceIcon from '@mui/icons-material/Fence';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { typeOf } from './geo';

const ACCENT = 'var(--tl-btn-accent, var(--tl-accent, #20aab2))';
const BORDER = '#E7EAEE';
const INK = '#202B38';
const COLUMNS = '48px 130px minmax(180px, 1.4fr) minmax(120px, 1fr) 90px 44px';
const check = { p: '4px', color: '#CBD5E1', '&.Mui-checked, &.MuiCheckbox-indeterminate': { color: ACCENT } };
const pill = { height: 38, minWidth: 150, borderRadius: '20px', fontSize: 13, '& .MuiOutlinedInput-notchedOutline': { borderColor: BORDER } };
const action = { width: 44, height: 36, borderRadius: '10px', border: `1px solid ${BORDER}`, color: ACCENT };
const head = { fontSize: 13, fontWeight: 600, color: '#334155' };
const cell = { fontSize: 13.5, color: INK };
const row = { display: 'grid', gridTemplateColumns: COLUMNS, alignItems: 'center', px: '20px', minWidth: 640 };

const GeofenceTable = ({ area, geofences, hidden, setShown, onBack, onAdd, onEdit, onDelete, onDeleteMany, onImport, onFocus }) => {
  const fileInput = useRef(null);
  const [rect, setRect] = useState(null);
  const [search, setSearch] = useState('');
  const [type, setType] = useState('');
  const [picked, setPicked] = useState(() => new Set());
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const [menu, setMenu] = useState(null);

  useLayoutEffect(() => {
    const measure = () => {
      const r = area.current?.getBoundingClientRect();
      if (r) setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (area.current) observer.observe(area.current);
    window.addEventListener('resize', measure);
    return () => { observer.disconnect(); window.removeEventListener('resize', measure); };
  }, [area]);

  const list = geofences.filter((g) => (!type || typeOf(g.area) === type) && String(g.name || '').toLowerCase().includes(search.trim().toLowerCase()));
  const pages = Math.max(1, Math.ceil(list.length / perPage));
  const current = Math.min(page, pages);
  const rows = list.slice((current - 1) * perPage, current * perPage);
  const selected = list.filter((g) => picked.has(g.id));
  const allPicked = rows.length > 0 && rows.every((g) => picked.has(g.id));

  const toggle = (items, on) => {
    const next = new Set(picked);
    items.forEach((g) => (on ? next.add(g.id) : next.delete(g.id)));
    setPicked(next);
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(selected.length ? selected : list, null, 2)], { type: 'application/json' }));
    Object.assign(document.createElement('a'), { href: url, download: 'geofences.json' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (!rect) return null;

  return createPortal(
    <Box sx={{ position: 'fixed', ...rect, zIndex: 1290, bgcolor: '#FFFFFF', display: 'flex', flexDirection: 'column', overflow: 'hidden', fontFamily: 'var(--tl-font-sans, Inter, sans-serif)' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: '20px', py: '14px', borderBottom: `1px solid ${BORDER}` }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <FenceIcon sx={{ color: ACCENT, fontSize: 20 }} />
          <Typography onClick={onBack} sx={{ fontSize: 16, fontWeight: 600, color: ACCENT, cursor: 'pointer' }}>Geofences</Typography>
          <Typography sx={{ fontSize: 15, color: '#94A3B8' }}>/</Typography>
          <Typography sx={{ fontSize: 16, fontWeight: 600, color: INK }}>List</Typography>
        </Box>
        <Button size="small" onClick={onBack} sx={{ textTransform: 'none', fontSize: 12.5, fontWeight: 600, color: ACCENT }}>Back to geofences</Button>
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', px: '20px', py: '14px' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: '8px', px: '14px', height: 38, width: 240, maxWidth: '100%', border: `1px solid ${BORDER}`, borderRadius: '20px' }}>
          <SearchIcon sx={{ fontSize: 18, color: '#94A3B8' }} />
          <InputBase value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search" sx={{ flex: 1, fontSize: 13.5 }} />
        </Box>
        <Select size="small" displayEmpty value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} sx={pill}>
          <MenuItem value="" sx={{ fontSize: 13 }}>All types</MenuItem>
          <MenuItem value="polygon" sx={{ fontSize: 13 }}>Polygon</MenuItem>
          <MenuItem value="circle" sx={{ fontSize: 13 }}>Circle</MenuItem>
        </Select>
        {selected.length > 0 && (
          <>
            <Button size="small" onClick={() => setShown(selected, true)}>Show</Button>
            <Button size="small" onClick={() => setShown(selected, false)}>Hide</Button>
            <Button size="small" color="error" onClick={() => onDeleteMany(selected)}>Delete ({selected.length})</Button>
          </>
        )}
        <IconButton aria-label="Add geofence" onClick={onAdd} sx={{ ...action, ml: 'auto', border: 0, bgcolor: ACCENT, color: '#fff', '&:hover': { bgcolor: ACCENT } }}><AddRoundedIcon sx={{ fontSize: 20 }} /></IconButton>
        <IconButton aria-label="Import" onClick={() => fileInput.current.click()} sx={action}><UploadIcon sx={{ fontSize: 18 }} /></IconButton>
        <IconButton aria-label="Export" onClick={download} disabled={!list.length} sx={action}><DownloadIcon sx={{ fontSize: 18 }} /></IconButton>
        <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={(e) => { const file = e.target.files[0]; e.target.value = ''; if (file) onImport(file); }} />
      </Box>

      <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto', borderTop: `1px solid ${BORDER}` }}>
        <Box sx={{ ...row, py: '10px', borderBottom: `1px solid ${BORDER}`, position: 'sticky', top: 0, bgcolor: '#fff', zIndex: 1 }}>
          <Checkbox size="small" sx={check} checked={allPicked} indeterminate={!allPicked && rows.some((g) => picked.has(g.id))} onChange={(e) => toggle(rows, e.target.checked)} />
          {['Visible', 'Name', 'Type', 'Color'].map((label) => <Typography key={label} sx={head}>{label}</Typography>)}
        </Box>
        {rows.map((g) => {
          const on = !hidden.has(g.id);
          return (
            <Box key={g.id} sx={{ ...row, py: '9px', borderBottom: '1px solid #F1F5F9', '&:hover': { bgcolor: '#F5F8FA' } }}>
              <Checkbox size="small" sx={check} checked={picked.has(g.id)} onChange={(e) => toggle([g], e.target.checked)} />
              <Box>
                <Box component="button" type="button" title={on ? 'Hide on map' : 'Show on map'} onClick={() => setShown([g], !on)} sx={{ border: 0, cursor: 'pointer', px: '10px', py: '3px', borderRadius: '6px', fontSize: 12, fontWeight: 600, bgcolor: on ? '#16A34A' : '#DC2626', color: '#fff' }}>
                  {on ? 'Active' : 'Inactive'}
                </Box>
              </Box>
              <Typography noWrap onClick={() => onFocus(g)} sx={{ ...cell, cursor: 'pointer', '&:hover': { color: ACCENT } }}>{g.name}</Typography>
              <Typography noWrap sx={cell}>{typeOf(g.area)}</Typography>
              <Box sx={{ width: 11, height: 11, borderRadius: '50%', bgcolor: g.attributes?.color || ACCENT }} />
              <IconButton size="small" aria-label="Geofence options" onClick={(e) => setMenu({ anchor: e.currentTarget, g })}><MoreVertRoundedIcon sx={{ fontSize: 18 }} /></IconButton>
            </Box>
          );
        })}
        {!rows.length && <Typography sx={{ py: 8, textAlign: 'center', fontSize: 13, color: '#64748B' }}>No geofences found.</Typography>}
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '14px', px: '20px', py: '12px', borderTop: `1px solid ${BORDER}` }}>
        <Typography sx={{ fontSize: 13, color: '#475569' }}>Rows per page</Typography>
        <Select size="small" value={perPage} onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1); }} sx={{ height: 32, borderRadius: '8px', fontSize: 13 }}>
          {[10, 20, 50, 100].map((n) => <MenuItem key={n} value={n} sx={{ fontSize: 13 }}>{n}</MenuItem>)}
        </Select>
        <Typography sx={{ fontSize: 13, color: '#475569' }}>of {list.length}</Typography>
        <IconButton size="small" disabled={current <= 1} onClick={() => setPage(current - 1)}><ChevronLeftIcon sx={{ fontSize: 18 }} /></IconButton>
        <Typography sx={{ fontSize: 13, fontWeight: 700 }}>{current}</Typography>
        <IconButton size="small" disabled={current >= pages} onClick={() => setPage(current + 1)}><ChevronRightIcon sx={{ fontSize: 18 }} /></IconButton>
      </Box>

      <Menu anchorEl={menu?.anchor} open={Boolean(menu)} onClose={() => setMenu(null)}>
        <MenuItem sx={{ fontSize: 13 }} onClick={() => { setMenu(null); onEdit(menu.g); }}>Edit</MenuItem>
        <MenuItem sx={{ fontSize: 13, color: '#DC2626' }} onClick={() => { setMenu(null); onDelete(menu.g); }}>Delete</MenuItem>
      </Menu>
    </Box>,
    document.body,
  );
};

export default GeofenceTable;
