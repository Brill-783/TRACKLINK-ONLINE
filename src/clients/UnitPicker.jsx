import React, { useMemo, useState } from 'react';
import { Box, Button, Checkbox, Collapse, IconButton, InputAdornment, TextField, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import SearchIcon from '@mui/icons-material/Search';
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined';

/** Pick units, grouped by their real group name (Group list comes from useClientsData). */
const UnitPicker = ({ groups, selected, onChange }) => {
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState({});
  const chosen = useMemo(() => new Set(selected), [selected]);
  const query = search.trim().toLowerCase();

  const visible = groups
    .map((group) => {
      if (!query || group.name.toLowerCase().includes(query)) return group;
      return { ...group, devices: group.devices.filter((d) => String(d.name || `Device #${d.id}`).toLowerCase().includes(query)) };
    })
    .filter((group) => group.devices.length);
  const visibleIds = visible.flatMap((group) => group.devices.map((d) => d.id));

  const set = (ids, on) => {
    const next = new Set(selected);
    ids.forEach((id) => (on ? next.add(id) : next.delete(id)));
    onChange([...next]);
  };

  return (
    <Box sx={{ border: 1, borderColor: 'divider', borderRadius: '10px', overflow: 'hidden' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1, borderBottom: 1, borderColor: 'divider' }}>
        <TextField
          size="small"
          placeholder="Search units or groups"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{ flex: 1, minWidth: 0, '& .MuiOutlinedInput-root': { borderRadius: '8px', fontSize: 13.5 } }}
          slotProps={{
            htmlInput: { 'aria-label': 'Search units' },
            input: { startAdornment: <InputAdornment position="start"><SearchIcon sx={{ fontSize: 18 }} /></InputAdornment> },
          }}
        />
        <Button size="small" onClick={() => set(visibleIds, true)} sx={{ textTransform: 'none', minWidth: 0, fontWeight: 600 }}>All</Button>
        <Button size="small" color="inherit" onClick={() => set(visibleIds, false)} sx={{ textTransform: 'none', minWidth: 0, fontWeight: 600 }}>None</Button>
      </Box>

      <Typography sx={{ px: 1.5, py: 0.5, fontSize: 12, color: 'text.secondary', borderBottom: 1, borderColor: 'divider' }}>
        {chosen.size} unit{chosen.size === 1 ? '' : 's'} selected
      </Typography>

      <Box sx={{ maxHeight: { xs: 240, sm: 260 }, overflowY: 'auto', overscrollBehavior: 'contain' }}>
        {visible.map((group, index) => {
          const ids = group.devices.map((d) => d.id);
          const count = ids.filter((id) => chosen.has(id)).length;
          const expanded = Boolean(query) || Boolean(open[group.key]);
          const name = group.name === 'UNGROUPED' ? 'Ungrouped' : group.name;

          return (
            <Box key={group.key} sx={{ borderBottom: index === visible.length - 1 ? 0 : 1, borderColor: 'divider' }}>
              <Box
                sx={(theme) => ({
                  display: 'flex',
                  alignItems: 'center',
                  gap: 0.25,
                  px: 0.5,
                  bgcolor: count > 0 ? alpha(theme.palette.primary.main, 0.05) : 'transparent',
                })}
              >
                <IconButton size="small" aria-label={`${expanded ? 'Collapse' : 'Expand'} ${name}`} onClick={() => setOpen((o) => ({ ...o, [group.key]: !o[group.key] }))}>
                  {expanded ? <KeyboardArrowDownIcon fontSize="small" /> : <ChevronRightIcon fontSize="small" />}
                </IconButton>
                <Checkbox
                  size="small"
                  checked={count === ids.length}
                  indeterminate={count > 0 && count < ids.length}
                  onChange={() => set(ids, count !== ids.length)}
                  slotProps={{ input: { 'aria-label': `Select all units in ${name}` } }}
                />
                <FolderOutlinedIcon sx={{ fontSize: 17, color: 'text.secondary', mr: 0.5 }} />
                <Typography noWrap title={name} sx={{ flex: 1, minWidth: 0, fontSize: 13.5, fontWeight: 600 }}>{name}</Typography>
                <Typography sx={{ fontSize: 12, color: 'text.secondary', pr: 1.25, fontVariantNumeric: 'tabular-nums' }}>{count}/{ids.length}</Typography>
              </Box>

              <Collapse in={expanded} unmountOnExit>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, pl: 5.5, pr: 1, pb: 0.5 }}>
                  {group.devices.map((unit) => (
                    <Box component="label" key={unit.id} sx={{ display: 'flex', alignItems: 'center', minWidth: 0, cursor: 'pointer' }}>
                      <Checkbox size="small" checked={chosen.has(unit.id)} onChange={() => set([unit.id], !chosen.has(unit.id))} />
                      <Typography noWrap title={unit.name} sx={{ fontSize: 13 }}>{unit.name || `Device #${unit.id}`}</Typography>
                    </Box>
                  ))}
                </Box>
              </Collapse>
            </Box>
          );
        })}
        {!visible.length && <Typography sx={{ p: 2.5, textAlign: 'center', fontSize: 13, color: 'text.secondary' }}>No units found</Typography>}
      </Box>
    </Box>
  );
};

export default UnitPicker;