import React, { useEffect, useRef, useState } from 'react';
import {
  Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography,
} from '@mui/material';

export default function ClientConfirm({ request, onClose }) {
  const lastRef = useRef(request);
  if (request) lastRef.current = request;
  const view = request || lastRef.current;

  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const aliveRef = useRef(true);

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
    };
  }, []);

  useEffect(() => {
    setTyped('');
    setError('');
    setBusy(false);
  }, [request]);

  const phrase = view?.phrase ? String(view.phrase).trim().toLowerCase() : '';
  const phraseOk = !phrase || typed.trim().toLowerCase() === phrase;

  const confirm = async () => {
    if (busy || !phraseOk || !view?.onConfirm) return;
    setBusy(true);
    setError('');
    try {
      await view.onConfirm();
      onClose?.();
    } catch (failure) {
      if (aliveRef.current) setError(failure?.message || 'Something went wrong. Please try again.');
    } finally {
      if (aliveRef.current) setBusy(false);
    }
  };

  const close = () => {
    if (!busy) onClose?.();
  };

  return (
    <Dialog
      open={Boolean(request)}
      onClose={close}
      maxWidth="xs"
      fullWidth
      slotProps={{ paper: { sx: { borderRadius: '14px' } } }}
    >
      <DialogTitle sx={{ fontSize: 17, fontWeight: 700, pb: 0.5 }}>{view?.title}</DialogTitle>
      <DialogContent sx={{ pt: 1 }}>
        {view?.message && (
          <Typography sx={{ fontSize: 14, color: 'text.secondary', whiteSpace: 'pre-line' }}>{view.message}</Typography>
        )}

        {phrase && (
          <Box sx={{ mt: 2 }}>
            <Typography sx={{ fontSize: 12.5, color: 'text.secondary', mb: 0.75 }}>
              Type <strong>{view.phrase}</strong> to confirm
            </Typography>
            <TextField
              fullWidth
              size="small"
              value={typed}
              disabled={busy}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  confirm();
                }
              }}
              autoComplete="off"
              spellCheck={false}
              slotProps={{ htmlInput: { 'aria-label': `Type ${view.phrase} to confirm` } }}
            />
          </Box>
        )}

        {error && (
          <Alert severity="error" role="alert" sx={{ mt: 2, borderRadius: '10px', fontSize: 13 }}>
            {error}
          </Alert>
        )}
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <Button onClick={close} disabled={busy} color="inherit" sx={{ textTransform: 'none', fontWeight: 600 }}>
          Cancel
        </Button>
        <Button
          onClick={confirm}
          disabled={busy || !phraseOk}
          variant="contained"
          disableElevation
          color={view?.danger ? 'error' : 'primary'}
          startIcon={busy ? <CircularProgress size={16} color="inherit" /> : null}
          sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '10px' }}
        >
          {view?.confirmLabel || 'Confirm'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
