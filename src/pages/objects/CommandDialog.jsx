import React, { useEffect, useState } from 'react';
import { Box, Dialog, DialogActions, DialogContent, MenuItem, Select, TextField } from '@mui/material';
import SendIcon from '@mui/icons-material/Send';
import { formActionsSx } from './formStyles';
import { CancelButton, DialogHeader, FieldLabel, SubmitButton } from './FormParts';
import {
  COMMAND_TYPES,
  ENGINE_COMMAND_PRESETS,
  SURFACE,
  formatCommandError,
  getFieldSx,
  getSelectSx,
  modalDialogSx,
  showAlertModal,
} from './objectsShared';

const CommandDialog = ({ open, device, primary, primaryDark, onClose, initialData = '' }) => {
  const [commandType, setCommandType] = useState('custom');
  const [commandData, setCommandData] = useState('');
  const [sending, setSending] = useState(false);

  const deviceId = device?.id ?? null;

  useEffect(() => {
    if (!open) return;
    setCommandType('custom');
    setCommandData(initialData || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, deviceId, initialData]);

  const handleClose = (_, reason) => {
    if (reason === 'backdropClick' || reason === 'escapeKeyDown' || sending) return;
    onClose?.();
  };

  const handleSubmit = async (event) => {
    event?.preventDefault();
    if (!device?.id) return;

    const trimmed = commandData.trim();
    if (commandType === 'custom' && !trimmed) {
      showAlertModal('error', 'Required Field', 'Please enter a command to send.', primary);
      return;
    }

    setSending(true);
    try {
      const payload = {
        deviceId: Number(device.id),
        type: commandType,
        attributes: commandType === 'custom' ? { data: trimmed } : {},
      };
      const response = await fetch('/api/commands/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const raw = await response.text().catch(() => '');
        throw new Error(formatCommandError(raw));
      }

      setSending(false);
      onClose?.();
      showAlertModal(
        'success',
        'Command Sent',
        `Command sent to "${device.name || 'unit'}".`,
        primary,
      );
    } catch (error) {
      setSending(false);
      showAlertModal('error', 'Command Failed', formatCommandError(error?.message), primary);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      disableEscapeKeyDown
      fullWidth
      maxWidth="xs"
      sx={modalDialogSx}
    >
      <DialogHeader
        icon={<SendIcon sx={{ color: primary, fontSize: '18px' }} />}
        title={`Send Command${device?.name ? ` — ${device.name}` : ''}`}
        onClose={handleClose}
        disabled={sending}
        sx={{ p: { xs: '10px 12px', sm: '12px 16px' } }}
      />

      <form onSubmit={handleSubmit}>
        <DialogContent
          sx={{
            p: { xs: 1.5, sm: 2.25 },
            display: 'flex',
            flexDirection: 'column',
            gap: 1.5,
            backgroundColor: SURFACE,
          }}
        >
          <Box>
            <FieldLabel mb={0.5}>Command Type</FieldLabel>
            <Select
              fullWidth
              size="small"
              value={commandType}
              onChange={(e) => setCommandType(e.target.value)}
              sx={getSelectSx(primary)}
            >
              {COMMAND_TYPES.map((item) => (
                <MenuItem key={item.key} value={item.key}>
                  {item.label}
                </MenuItem>
              ))}
            </Select>
          </Box>

          {commandType === 'custom' && (
            <>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                {ENGINE_COMMAND_PRESETS.map((preset) => (
                  <Box
                    key={preset.key}
                    component="button"
                    type="button"
                    onClick={() => setCommandData(preset.commandData)}
                    sx={{
                      border: `1px solid ${primary}`,
                      borderRadius: '6px',
                      backgroundColor: 'transparent',
                      color: primary,
                      fontSize: '12px',
                      fontWeight: 500,
                      px: 1,
                      py: 0.4,
                      cursor: 'pointer',
                    }}
                  >
                    {preset.label}
                  </Box>
                ))}
              </Box>

              <Box>
                <FieldLabel mb={0.5}>Command String</FieldLabel>
                <TextField
                  fullWidth
                  size="small"
                  required
                  placeholder="Enter command..."
                  value={commandData}
                  onChange={(e) => setCommandData(e.target.value)}
                  sx={getFieldSx(primary)}
                />
              </Box>
            </>
          )}
        </DialogContent>

        <DialogActions sx={formActionsSx}>
          <CancelButton primary={primary} onClick={handleClose} disabled={sending} />
          <SubmitButton
            primary={primary}
            primaryDark={primaryDark}
            loading={sending}
            sx={{ px: 2.5 }}
          >
            {sending ? 'Sending...' : 'Send'}
          </SubmitButton>
        </DialogActions>
      </form>
    </Dialog>
  );
};

export default CommandDialog;