import React, { useEffect, useState } from 'react';
import { Alert, Box } from '@mui/material';
import { DateField, FormDialog, FormGrid, FormInput, FormSection, FullRow, PasswordField, ToggleRow } from '../forms';
import UnitPicker from './UnitPicker';
import { SEND_EMAIL_LABEL, toDateInput } from './clientUtils';
import { validateClient } from './saveClient';

const ClientForm = ({ user, users, unitGroups, userUnits, submitting, error = '', fieldErrors, canAssignAdmin = false, onClose, onSave }) => {
  const [form, setForm] = useState(() => ({
    name: user?.name || '',
    email: user?.email || '',
    password: '',
    confirm: '',
    expiration: toDateInput(user?.expirationTime),
    unitIds: userUnits.map((d) => d.id),
    admin: Boolean(user?.administrator),
    disabled: Boolean(user?.disabled),
    sendEmail: false,
  }));
  const [errors, setErrors] = useState({});

  // Problems the server found (for example an email that is already registered) show under their field.
  useEffect(() => {
    if (fieldErrors && Object.keys(fieldErrors).length) setErrors((current) => ({ ...current, ...fieldErrors }));
  }, [fieldErrors]);

  const set = (key) => (value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const submit = () => {
    if (submitting) return;
    const found = validateClient(form, user, users);
    setErrors(found);
    if (!Object.keys(found).length) onSave(form);
  };

  return (
    <FormDialog
      open
      title={user ? 'Edit client' : 'Register client'}
      subtitle={user ? user.email : 'Create a new login for your customer'}
      submitLabel={user ? 'Save changes' : 'Create client'}
      onClose={onClose}
      onSubmit={submit}
      submitting={submitting}
    >
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
        {error && (
          <Alert severity="error" role="alert" sx={{ borderRadius: '10px', fontSize: 13 }}>
            {error}
          </Alert>
        )}

        <FormSection title="Account">
          <FormGrid>
            <FormInput label="Name" required={!user} value={form.name} onChange={set('name')} error={errors.name} />
            <FormInput label="Email" type="email" required value={form.email} onChange={set('email')} error={errors.email} />
            <PasswordField label="Password" required={!user} placeholder={user ? 'Leave blank to keep' : ''} value={form.password} onChange={set('password')} error={errors.password} />
            <PasswordField label="Confirm password" required={!user} value={form.confirm} onChange={set('confirm')} error={errors.confirm} />
            <FullRow>
              <DateField label="Expiration date" value={form.expiration} onChange={set('expiration')} helperText={errors.expiration || 'Leave empty for unlimited'} />
            </FullRow>
          </FormGrid>
        </FormSection>

        <FormSection title="Access">
          <FormGrid>
            {canAssignAdmin && (
              <ToggleRow title="Administrator" description="Full system access" checked={form.admin} onChange={set('admin')} />
            )}
            <ToggleRow title="Disabled" description="Blocks this login" checked={form.disabled} onChange={set('disabled')} />
          </FormGrid>
        </FormSection>

        <FormSection title="Units" hint={form.admin ? undefined : 'Choose which units this client can see.'}>
          {form.admin ? (
            <Box sx={{ border: 1, borderColor: 'divider', borderRadius: '10px', p: 1.5, fontSize: 13, color: 'text.secondary' }}>
              Administrators are linked to all units.
            </Box>
          ) : (
            <UnitPicker groups={unitGroups} selected={form.unitIds} onChange={set('unitIds')} />
          )}
        </FormSection>

        {!user && (
          <ToggleRow title={SEND_EMAIL_LABEL} description="Sends the login details after saving" checked={form.sendEmail} onChange={set('sendEmail')} />
        )}
      </Box>
    </FormDialog>
  );
};

export default ClientForm;