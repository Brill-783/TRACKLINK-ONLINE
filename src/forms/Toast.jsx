import React, { useCallback, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Alert, Snackbar } from '@mui/material';

export const useToast = () => {
  const [toast, setToast] = useState(null);
  const notify = useCallback(
    (message, severity = 'success') => setToast({ message, severity, id: Date.now() + Math.random() }),
    [],
  );
  const closeToast = useCallback(() => setToast(null), []);
  return { toast, notify, closeToast };
};

const COLORS = { success: '#20AAB2', info: '#0FB9C6', warning: '#D97706', error: '#DC2626' };

export const Toast = ({ toast, onClose, duration = 3500 }) => {
  const lastRef = useRef(null);
  if (toast) lastRef.current = toast;
  const shown = toast || lastRef.current;
  const severity = shown?.severity || 'success';
  return createPortal(
    <Snackbar
      key={toast?.id || 'idle'}
      open={Boolean(toast)}
      autoHideDuration={duration}
      onClose={(_, reason) => reason !== 'clickaway' && onClose?.()}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      sx={{ zIndex: 9999, bottom: { xs: 'calc(16px + env(safe-area-inset-bottom))', sm: 24 }, px: { xs: 1.5, sm: 0 } }}
    >
      <Alert
        severity={severity}
        variant="filled"
        onClose={onClose}
        sx={{
          alignItems: 'center', width: '100%', maxWidth: 420, py: 0.25,
          fontSize: 13.5, fontWeight: 600, color: '#FFFFFF',
          bgcolor: COLORS[severity] || COLORS.success,
          borderRadius: '12px', boxShadow: '0 10px 28px rgba(16,24,40,.24)',
          '& .MuiAlert-icon': { color: '#FFFFFF' },
          '& .MuiAlert-action .MuiIconButton-root': { color: '#FFFFFF' },
          '& .MuiAlert-message': { py: 0.75, overflowWrap: 'anywhere' },
        }}
      >
        {shown?.message}
      </Alert>
    </Snackbar>,
    document.body,
  );
};
export default Toast;