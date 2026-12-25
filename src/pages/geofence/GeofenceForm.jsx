import { Box, Button, IconButton, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import FenceIcon from '@mui/icons-material/Fence';
import { FormInput, FormSelect } from '../../forms/FormFields';

export const DEFAULT_ZONE_COLOR = '#7d7d7d';

const ACCENT = 'var(--tl-btn-accent, var(--tl-accent, #20aab2))';
const BORDER = '#E2E8F0';
const INK = '#202B38';
const field = {
  '& .MuiOutlinedInput-root': { minHeight: 42, fontSize: 13.5 },
  '& .MuiOutlinedInput-input': { fontSize: 13.5 },
};
const button = { textTransform: 'none', fontWeight: 600, fontSize: 14, height: 42, minWidth: 100, borderRadius: '10px' };
const solid = { bgcolor: ACCENT, color: '#fff', '&:hover': { bgcolor: ACCENT, filter: 'brightness(0.94)' }, '&.Mui-disabled': { bgcolor: ACCENT, color: '#fff', opacity: 0.55 } };

const Field = ({ label, children }) => (
  <Box sx={{ minWidth: 0 }}>
    <Typography sx={{ fontSize: 13, fontWeight: 700, color: INK, mb: 0.75 }}>{label}</Typography>
    {children}
  </Box>
);

const placeholder = (text) => <Box component="span" sx={{ color: '#94A3B8' }}>{text}</Box>;

const GeofenceForm = ({ form, change, devices, groups, saving, onCancel, onSave, onAddGroup }) => {
  const groupOptions = [...new Set([...groups, form.group].filter(Boolean))];
  const deviceNames = new Map(devices.map((d) => [Number(d.id), d.name]));

  return (
    <Box sx={{ height: '100%', overflowY: 'auto', bgcolor: '#fff' }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1.75, borderBottom: `1px solid ${BORDER}` }}>
        <IconButton aria-label="Back" onClick={onCancel} sx={{ width: 38, height: 38, border: `1px solid ${BORDER}`, borderRadius: '10px', color: INK }}>
          <ChevronLeftIcon />
        </IconButton>
        <FenceIcon sx={{ fontSize: 20, color: ACCENT }} />
        <Typography sx={{ fontSize: 17, fontWeight: 600, color: INK }}>Geofencing</Typography>
      </Box>

      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.25, p: 1.75 }}>
        <Field label="Name">
          <FormInput sx={field} placeholder="Insert name..." value={form.name} onChange={(name) => change({ name })} />
        </Field>

        <Field label="Type">
          <FormSelect
            sx={field}
            value={form.type}
            onChange={(type) => type !== form.type && change({ type, area: null, session: form.session + 1 })}
            options={[{ value: 'polygon', label: 'Polygon' }, { value: 'circle', label: 'Circle' }]}
          />
        </Field>

        <Field label="Device">
          <FormSelect
            sx={field}
            value={form.deviceIds}
            onChange={(deviceIds) => change({ deviceIds, devicesChanged: true })}
            slotProps={{
              select: {
                multiple: true,
                displayEmpty: true,
                renderValue: (ids) => (ids.length ? ids.map((id) => deviceNames.get(id) || id).join(', ') : placeholder('Select device...')),
              },
            }}
            options={devices.map((d) => ({ value: Number(d.id), label: d.name }))}
          />
        </Field>

        <Field label="Group">
          <Box sx={{ display: 'flex', gap: 1.25 }}>
            <FormSelect
              sx={field}
              value={form.group}
              onChange={(group) => change({ group })}
              slotProps={{ select: { displayEmpty: true, renderValue: (group) => group || placeholder('Select group...') } }}
              options={[{ value: '', label: 'Ungrouped' }, ...groupOptions.map((g) => ({ value: g, label: g }))]}
            />
            <Button aria-label="Add group" disableElevation onClick={onAddGroup} sx={{ ...button, ...solid, minWidth: 64 }}>
              <AddIcon />
            </Button>
          </Box>
        </Field>

        <Field label="Background color">
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 1.5, height: 42, border: `1px solid ${BORDER}`, borderRadius: '10px' }}>
            <Box component="label" sx={{ display: 'flex', alignItems: 'center', gap: 3, flex: 1, cursor: 'pointer', fontSize: 13.5, fontWeight: 600, color: INK }}>
              <Box sx={{ width: 24, height: 24, borderRadius: '50%', bgcolor: form.color, position: 'relative' }}>
                <input type="color" aria-label="Background color" value={form.color} onChange={(e) => change({ color: e.target.value })} style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', cursor: 'pointer' }} />
              </Box>
              {form.color}
            </Box>
            <IconButton size="small" aria-label="Reset color" onClick={() => change({ color: DEFAULT_ZONE_COLOR })}>
              <CloseIcon sx={{ fontSize: 16 }} />
            </IconButton>
          </Box>
        </Field>

        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1.25 }}>
          <Button variant="outlined" onClick={onCancel} disabled={saving} sx={{ ...button, color: ACCENT, borderColor: ACCENT }}>Cancel</Button>
          <Button disableElevation onClick={onSave} disabled={saving || form.loading || !form.area || !form.name.trim()} sx={{ ...button, ...solid }}>
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </Box>
      </Box>
    </Box>
  );
};

export default GeofenceForm;
