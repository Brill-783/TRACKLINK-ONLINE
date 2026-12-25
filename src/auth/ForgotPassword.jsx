import React, { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  IconButton,
  InputAdornment,
  Link,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import LoginLayout, {
  INK,
  MUTED,
  RESET_LOADER_MS,
  buttonSx,
  fieldSx,
  labelSx,
  u,
} from './LoginLayout';

const stripQuotes = (value) => value.replace(/^"+|"+$/g, '');

const ForgotPassword = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('passwordReset') || searchParams.get('token');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState(null);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;

    const cleanEmail = stripQuotes(email).trim();
    setStatus(null);
    setSubmitting(true);

    try {
      const endpoint = token ? '/api/password/update' : '/api/password/reset';
      const params = new URLSearchParams();
      if (token) {
        params.append('token', token);
        params.append('password', password);
      } else {
        params.append('email', cleanEmail);
      }

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
        credentials: 'include',
      });

      if (response.ok) {
        setStatus({
          severity: 'success',
          text: token
            ? 'Password updated. You can now sign in.'
            : 'If that email matches an account, reset instructions have been sent.',
        });
      } else {
        setStatus({
          severity: 'error',
          text: 'Could not process the request. Please check your details.',
        });
      }
    } catch {
      setStatus({
        severity: 'error',
        text: 'Unable to reach the TrackLink system. Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <LoginLayout loadingMs={RESET_LOADER_MS}>
      <Box component="form" onSubmit={handleSubmit} noValidate>
        <Stack spacing={2.5}>
          <Link
            component={RouterLink}
            to="/login"
            underline="none"
            sx={{
              display: 'inline-flex',
              alignSelf: 'flex-start',
              alignItems: 'center',
              gap: 1,
              fontSize: u(17, 15),
              fontWeight: 600,
              color: INK,
            }}
          >
            <ArrowBackIcon sx={{ fontSize: u(22, 18) }} />
            <span>{token ? 'Set New Password' : 'Reset Password'}</span>
          </Link>

          {status && (
            <Alert severity={status.severity} sx={{ py: 0.5, fontSize: '0.9rem', borderRadius: '12px' }}>
              {status.text}
            </Alert>
          )}

          {!token ? (
            <Box>
              <Typography component="label" htmlFor="forgot-email" sx={labelSx}>
                Email
              </Typography>
              <TextField
                id="forgot-email"
                name="email"
                type="email"
                required
                fullWidth
                disabled={submitting}
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(stripQuotes(e.target.value));
                  setStatus(null);
                }}
                sx={fieldSx}
              />
            </Box>
          ) : (
            <Box>
              <Typography component="label" htmlFor="forgot-new-password" sx={labelSx}>
                New Password
              </Typography>
              <TextField
                id="forgot-new-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                fullWidth
                disabled={submitting}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setStatus(null);
                }}
                sx={fieldSx}
                slotProps={{
                  input: {
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton
                          type="button"
                          edge="end"
                          disabled={submitting}
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          sx={{ color: MUTED, mr: 0.5 }}
                        >
                          {showPassword ? (
                            <VisibilityOff sx={{ fontSize: u(22, 18) }} />
                          ) : (
                            <Visibility sx={{ fontSize: u(22, 18) }} />
                          )}
                        </IconButton>
                      </InputAdornment>
                    ),
                  },
                }}
              />
            </Box>
          )}

          <Button
            type="submit"
            variant="contained"
            fullWidth
            disableElevation
            disabled={submitting || (!token && !email.trim()) || (token && password.length < 6)}
            sx={buttonSx}
          >
            {submitting ? (
              <CircularProgress size={24} sx={{ color: '#ffffff' }} />
            ) : token ? (
              'Save password'
            ) : (
              'Send reset link'
            )}
          </Button>
        </Stack>
      </Box>
    </LoginLayout>
  );
};

export default ForgotPassword;