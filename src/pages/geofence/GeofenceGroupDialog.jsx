import { useState } from 'react';
import { Box, Button, Checkbox, FormControlLabel, IconButton } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import FormDialog from '../../forms/FormDialog';
import { FormInput } from '../../forms/FormFields';

const check = { '&.Mui-checked, &.MuiCheckbox-indeterminate': { color: 'var(--theme-primary)' } };

const GeofenceGroupDialog = ({ geofences, saving, onClose, onSave }) => {
  const [title, setTitle] = useState('');
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState(() => new Set());
  const [closed, setClosed] = useState({});

  const list = geofences.filter((g) => String(g.name || '').toLowerCase().includes(search.trim().toLowerCase()));
  const groups = {};
  list.forEach((g) => (groups[g.attributes?.group || 'Ungrouped'] ||= []).push(g));

  const pick = (items, on) => {
    const next = new Set(picked);
    items.forEach((g) => (on ? next.add(g.id) : next.delete(g.id)));
    setPicked(next);
  };

  return (
    <FormDialog
      open
      title="Geofencing"
      onClose={onClose}
      onSubmit={() => onSave(title.trim(), geofences.filter((g) => picked.has(g.id)))}
      submitting={saving}
      submitDisabled={!title.trim()}
    >
        <Box sx={{ fontSize: 13, fontWeight: 700, mb: 0.75 }}>Title</Box>
        <Box><FormInput placeholder="Insert title..." value={title} onChange={setTitle} /></Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, my: 1.5 }}>
          <Box sx={{ width: 300, maxWidth: '100%' }} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}><FormInput placeholder="Search" value={search} onChange={setSearch} /></Box>
          <Button onClick={() => pick(list, true)}>Select all</Button>
          <Button onClick={() => setPicked(new Set())}>Deselect all</Button>
        </Box>
        <Box>
          {!list.length && <Box sx={{ p: 2, textAlign: 'center', opacity: 0.6 }}>No geofences found.</Box>}
          {Object.keys(groups).sort().map((name) => {
            const items = groups[name];
            const count = items.filter((g) => picked.has(g.id)).length;
            return (
              <Box key={name} sx={{ border: '1px solid var(--tl-border)', borderRadius: '10px', mb: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', p: 0.75, borderBottom: closed[name] ? 0 : '1px solid var(--tl-border)' }}>
                  <IconButton size="small" aria-label="Toggle group" onClick={() => setClosed({ ...closed, [name]: !closed[name] })}>
                    {closed[name] ? <ChevronRightIcon fontSize="small" /> : <ExpandMoreIcon fontSize="small" />}
                  </IconButton>
                  <FormControlLabel sx={{ '& .MuiFormControlLabel-label': { fontSize: 13 } }} label={name} control={<Checkbox size="small" sx={check} checked={count === items.length} indeterminate={count > 0 && count < items.length} onChange={(e) => pick(items, e.target.checked)} />} />
                </Box>
                {!closed[name] && (
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, px: 3, py: 0.5 }}>
                    {items.map((g) => <FormControlLabel sx={{ '& .MuiFormControlLabel-label': { fontSize: 13 } }} key={g.id} label={g.name} control={<Checkbox size="small" sx={check} checked={picked.has(g.id)} onChange={(e) => pick([g], e.target.checked)} />} />)}
                  </Box>
                )}
              </Box>
            );
          })}
        </Box>
    </FormDialog>
  );
};

export default GeofenceGroupDialog;
