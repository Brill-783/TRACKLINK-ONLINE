import { useState } from 'react';
import { Box, Checkbox, IconButton, Menu, MenuItem, Typography } from '@mui/material';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import FolderCopyOutlinedIcon from '@mui/icons-material/FolderCopyOutlined';
import WorkspacePanelHeader from '../../layout/WorkspacePanelHeader';
import WorkspaceEmpty from '../../layout/WorkspaceEmpty';

const check = { p: 0.5, '&.Mui-checked, &.MuiCheckbox-indeterminate': { color: 'var(--theme-primary)' } };

const GeofenceSidebar = ({
  geofences, loading, hidden, setShown, onFocus, onAdd, onEdit, onDelete, onTable, onClose
}) => {
  const [search, setSearch] = useState('');
  const [closed, setClosed] = useState({});
  const [menu, setMenu] = useState(null);

  const list = geofences.filter((g) => String(g.name || '').toLowerCase().includes(search.trim().toLowerCase()));
  const groups = {};
  list.forEach((g) => (groups[g.attributes?.group || 'Ungrouped'] ||= []).push(g));
  const names = Object.keys(groups).sort();
  const openMenu = (items) => (event) => setMenu({ anchor: event.currentTarget, items });
  const allClosed = names.every((name) => closed[name]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <WorkspacePanelHeader
        title="Geofencing"
        onBack={onClose}
        search={search}
        onSearchChange={setSearch}
        onMenu={onTable}
        onAdd={onAdd}
        addLabel="Add geofence"
        onMore={openMenu([
          ['Show all', () => setShown(geofences, true)],
          ['Hide all', () => setShown(geofences, false)]
        ])}
      />
      <Box sx={{ px: 1.5, pb: 0.5 }}>
        <IconButton
          aria-label="Open or close all groups"
          onClick={() => setClosed(Object.fromEntries(names.map((n) => [n, !allClosed])))}
          sx={{ color: 'var(--theme-primary)' }}
        >
          <FolderCopyOutlinedIcon fontSize="small" />
        </IconButton>
      </Box>

      <Box sx={{ flex: 1, minHeight: 0, overflowY: 'auto', px: 1.25, pb: 1 }}>
        {!loading && !list.length && <WorkspaceEmpty title="No geofences found." hint="Tap + to add one." />}
        {names.map((name) => {
          const items = groups[name];
          const count = items.filter((g) => !hidden.has(g.id)).length;
          return (
            <Box key={name} sx={{ border: `1px solid var(--tl-border)`, borderRadius: '12px', mb: 1.25 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, p: 0.75, borderBottom: closed[name] ? 0 : `1px solid var(--tl-border)` }}>
                <IconButton size="small" aria-label="Toggle group" onClick={() => setClosed({ ...closed, [name]: !closed[name] })}>
                  {closed[name] ? <ChevronRightIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
                </IconButton>
                <Checkbox
                  size="small"
                  sx={check}
                  checked={count === items.length}
                  indeterminate={count > 0 && count < items.length}
                  onChange={(e) => setShown(items, e.target.checked)}
                />
                <Typography noWrap sx={{ fontSize: 12.5, fontWeight: 600 }}>{name}</Typography>
                <Box sx={{ px: 1, borderRadius: 1, bgcolor: 'var(--theme-neutral-100)', fontSize: 11 }}>{items.length}</Box>
                <IconButton
                  size="small"
                  aria-label="Group options"
                  sx={{ ml: 'auto' }}
                  onClick={openMenu([
                    ['Show group', () => setShown(items, true)],
                    ['Hide group', () => setShown(items, false)]
                  ])}
                >
                  <MoreVertIcon fontSize="small" />
                </IconButton>
              </Box>
              {!closed[name] && items.map((g) => (
                <Box key={g.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.5, py: 0.5 }}>
                  <Checkbox size="small" sx={check} checked={!hidden.has(g.id)} onChange={(e) => setShown([g], e.target.checked)} />
                  <Typography noWrap onClick={() => onFocus(g)} sx={{ flex: 1, fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}>
                    {g.name}
                  </Typography>
                  <IconButton size="small" aria-label="Geofence options" onClick={openMenu([['Edit', () => onEdit(g)], ['Delete', () => onDelete(g)]])}>
                    <MoreVertIcon sx={{ fontSize: 16 }} />
                  </IconButton>
                </Box>
              ))}
            </Box>
          );
        })}
      </Box>

      <Menu anchorEl={menu?.anchor} open={Boolean(menu)} onClose={() => setMenu(null)}>
        {menu?.items.map(([label, action]) => (
          <MenuItem key={label} dense onClick={() => { setMenu(null); action(); }}>{label}</MenuItem>
        ))}
      </Menu>
    </Box>
  );
};

export default GeofenceSidebar;
