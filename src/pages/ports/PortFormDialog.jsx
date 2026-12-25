import React, { useEffect, useMemo, useState } from 'react';
import { Box, Checkbox, FormControlLabel, IconButton, Typography } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';

import { BRAND } from '../../brand/brand';
import { FormDialog, FormInput } from '../../forms';
import { COLORS, fontStyle } from './portTheme';
import { EMPTY_CHILD, EMPTY_EXTRA, digitsOnly, buildPayload } from './portUtils';

const PRIMARY = BRAND.primary;

const labelSx = { fontSize: 13, fontWeight: 600, color: COLORS.text, mb: 1, ...fontStyle };

const checkboxLabel = (label, checked, onChange) => (
  <FormControlLabel
    control={
      <Checkbox
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        sx={{ p: 0, mr: 1, color: PRIMARY, '&.Mui-checked': { color: PRIMARY } }}
      />
    }
    label={label}
    sx={{
      ml: 0,
      '& .MuiFormControlLabel-label': {
        fontSize: 13,
        fontWeight: 500,
        color: COLORS.text,
        ...fontStyle,
      },
    }}
  />
);

const emptyForm = () => ({
  name: '',
  port: '',
  active: true,
  extraRows: [{ ...EMPTY_EXTRA }],
  childRows: [{ ...EMPTY_CHILD }],
  allowInvalid: false,
});

const formFromItem = (item) => ({
  name: item.name || '',
  port: item.port ? String(item.port) : '',
  active: item.active !== false,
  extraRows: item.extra?.length ? item.extra.map((e) => ({ ...e })) : [{ ...EMPTY_EXTRA }],
  childRows: item.childPorts?.length
    ? item.childPorts.map((c) => ({ name: c.name, port: String(c.port) }))
    : [{ ...EMPTY_CHILD }],
  allowInvalid: Boolean(item.allowInvalidCoordinates),
});

const RowGroup = ({ rows, fields, onChange, onAdd, onRemove }) => (
  <Box
    sx={{
      display: 'flex',
      flexDirection: 'column',
      gap: 1,
      p: 1,
      mb: 2,
      border: `1px solid ${COLORS.border}`,
      borderRadius: '10px',
    }}
  >
    {rows.map((row, index) => (
      <Box key={index} sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
        {fields.map((field) => (
          <Box key={field.key} sx={{ flex: 1, minWidth: 0 }}>
            <FormInput
              value={row[field.key]}
              onChange={(value) =>
                onChange(index, { [field.key]: field.numeric ? digitsOnly(value) : value })
              }
              placeholder={field.placeholder}
              inputProps={field.numeric ? { inputMode: 'numeric' } : undefined}
            />
          </Box>
        ))}

        <Box sx={{ display: 'flex', width: 64, justifyContent: 'flex-end' }}>
          {rows.length > 1 && (
            <IconButton
              size="small"
              aria-label="Remove row"
              onClick={() => onRemove(index)}
              sx={{ color: COLORS.textMuted }}
            >
              <CloseIcon sx={{ fontSize: 17 }} />
            </IconButton>
          )}

          {index === rows.length - 1 && (
            <IconButton size="small" aria-label="Add row" onClick={onAdd} sx={{ color: PRIMARY }}>
              <AddIcon sx={{ fontSize: 20 }} />
            </IconButton>
          )}
        </Box>
      </Box>
    ))}
  </Box>
);

export default function PortFormDialog({ open, item, existingPorts, saving, onClose, onSave }) {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const isEditing = Boolean(item);

  useEffect(() => {
    if (!open) return;
    setForm(item ? formFromItem(item) : emptyForm());
    setError('');
  }, [open, item]);

  const others = useMemo(
    () => (existingPorts || []).filter((p) => String(p.id) !== String(item?.id)),
    [existingPorts, item?.id]
  );

  const setField = (key, transform = (v) => v) => (value) => {
    setForm((current) => ({ ...current, [key]: transform(value) }));
    setError('');
  };

  const rowsEditor = (listKey, empty) => ({
    onChange: (index, patch) =>
      setForm((current) => ({
        ...current,
        [listKey]: current[listKey].map((row, i) => (i === index ? { ...row, ...patch } : row)),
      })),
    onAdd: () =>
      setForm((current) => ({ ...current, [listKey]: [...current[listKey], { ...empty }] })),
    onRemove: (index) =>
      setForm((current) => ({
        ...current,
        [listKey]: current[listKey].filter((_, i) => i !== index),
      })),
  });

  const handleSubmit = async () => {
    const result = buildPayload(form, others);

    if (result.error) {
      setError(result.error);
      return;
    }

    try {
      await onSave(result.payload);
    } catch (err) {
      setError(err?.message || 'Could not save port.');
    }
  };

  return (
    <FormDialog
      open={open}
      title="Port"
      onClose={onClose}
      onSubmit={handleSubmit}
      submitting={saving}
      maxWidth="sm"
      transitionDuration={0}
    >
      <Box sx={{ mb: 2 }}>{checkboxLabel('Active', form.active, setField('active'))}</Box>

      <Typography sx={labelSx}>Name</Typography>
      <FormInput
        value={form.name}
        onChange={setField('name')}
        placeholder="e.g. gl100"
        disabled={isEditing}
        inputProps={{ readOnly: isEditing }}
        sx={{ mb: 2, ...(isEditing && { backgroundColor: COLORS.surfaceMuted }) }}
      />

      <Typography sx={labelSx}>Port</Typography>
      <FormInput
        value={form.port}
        onChange={setField('port', digitsOnly)}
        placeholder="e.g. 6003"
        inputProps={{ inputMode: 'numeric' }}
        sx={{ mb: 2 }}
      />

      <Typography sx={labelSx}>Extra</Typography>
      <RowGroup
        rows={form.extraRows}
        fields={[
          { key: 'key', placeholder: 'Name' },
          { key: 'value', placeholder: 'Value' },
        ]}
        {...rowsEditor('extraRows', EMPTY_EXTRA)}
      />

      <Typography sx={labelSx}>Child ports</Typography>
      <RowGroup
        rows={form.childRows}
        fields={[
          { key: 'name', placeholder: 'Child port name' },
          { key: 'port', placeholder: 'Port number', numeric: true },
        ]}
        {...rowsEditor('childRows', EMPTY_CHILD)}
      />

      {checkboxLabel('Allow invalid coordinates', form.allowInvalid, setField('allowInvalid'))}

      {error && (
        <Box
          role="alert"
          sx={{
            mt: 2,
            p: 1.25,
            borderRadius: '7px',
            backgroundColor: '#FFF1F1',
            color: COLORS.errorText,
            fontSize: 12,
            ...fontStyle,
          }}
        >
          {error}
        </Box>
      )}
    </FormDialog>
  );
}