import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  IconButton,
  InputAdornment,
  Link,
  Stack,
  TextField,
  Typography,
} from '@mui/material';

import CloseIcon from '@mui/icons-material/Close';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';

import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';

import { sessionActions } from '../store';

import LoginLayout, {
  ACCENT,
  INK,
  LINK,
  LOGIN_LOADER_MS,
  MUTED,
  buttonSx,
  fieldSx,
  labelSx,
  u,
} from './LoginLayout';

const stripQuotes = (value) => value.replace(/^"+|"+$/g, '');

const readEmail = () => {
  try {
    return stripQuotes(
      window.localStorage.getItem('loginEmail') || '',
    ).trim();
  } catch {
    return '';
  }
};

const LoginPage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const redirectTimerRef = useRef(null);

  const [email, setEmail] = useState(readEmail);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');

  const [codeEnabled, setCodeEnabled] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return window.localStorage.getItem('loginRememberMe') !== 'false';
    } catch {
      return false;
    }
  });

  const [submitting, setSubmitting] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [failed, setFailed] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, []);

  const completeLogin = (userData, cleanEmail) => {
    if (
      !userData ||
      typeof userData !== 'object' ||
      !userData.id
    ) {
      setFailed(true);
      setErrorMessage('The system returned an invalid response. Please try again.');
      setSubmitting(false);
      return;
    }

    dispatch(sessionActions.updateUser(userData));

    if (sessionActions.setInitialized) {
      dispatch(sessionActions.setInitialized(true));
    }

    try {
      window.localStorage.setItem(
        'loginRememberMe',
        String(rememberMe),
      );

      if (rememberMe) {
        window.localStorage.setItem('loginEmail', cleanEmail);
      } else {
        window.localStorage.removeItem('loginEmail');
      }
    } catch {
      // Authentication remains valid if local storage is unavailable.
    }

    setSubmitting(false);
    setRedirecting(true);

    redirectTimerRef.current = window.setTimeout(() => {
      navigate('/home', { replace: true });
    }, LOGIN_LOADER_MS);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (submitting || redirecting) return;

    const cleanEmail = stripQuotes(email).trim();

    setFailed(false);
    setErrorMessage('');
    setSubmitting(true);

    try {
      const params = new URLSearchParams();

      params.append('email', cleanEmail);
      params.append('password', password);

      if (codeEnabled) {
        params.append('code', code.trim());
      }

      const response = await fetch('/api/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
        credentials: 'include',
      });

      if (
        response.status === 401 &&
        response.headers.get('WWW-Authenticate') === 'TOTP'
      ) {
        setCodeEnabled(true);
        setCode('');
        setSubmitting(false);
        return;
      }

      if (response.status === 401) {
        setFailed(true);
        setErrorMessage(
          'Incorrect email, password or authenticator code.',
        );
        setPassword('');
        setCode('');
        setSubmitting(false);
        return;
      }

      if (response.status === 403) {
        setFailed(true);
        setErrorMessage(
          'Access denied. Please contact your administrator.',
        );
        setSubmitting(false);
        return;
      }

      if (!response.ok) {
        setFailed(true);
        setErrorMessage(
          response.status >= 500
            ? 'The TrackLink system is temporarily unavailable. Please try again.'
            : 'Unable to sign in. Please check your account details.',
        );
        setSubmitting(false);
        return;
      }

      const userData = await response.json();

      completeLogin(userData, cleanEmail);
    } catch {
      setFailed(true);
      setErrorMessage(
        'Cannot reach the TrackLink system. Please check your connection and try again.',
      );
      setSubmitting(false);
    }
  };

  if (redirecting) {
    return <LoginLayout loadingScreen />;
  }

  return (
    <LoginLayout>
      <Box component="form" onSubmit={handleSubmit} noValidate>
        <Stack spacing={2.5}>
          {errorMessage && (
            <Alert
              severity="error"
              sx={{
                py: 0.5,
                fontSize: '0.9rem',
                borderRadius: '12px',
              }}
            >
              {errorMessage}
            </Alert>
          )}

          <Box>
            <Typography
              component="label"
              htmlFor="login-email"
              sx={labelSx}
            >
              Email
            </Typography>

            <TextField
              id="login-email"
              name="email"
              type="email"
              required
              fullWidth
              disabled={submitting || redirecting}
              error={failed}
              value={email}
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              onChange={(event) => {
                setEmail(stripQuotes(event.target.value));
                setFailed(false);
                setErrorMessage('');
              }}
              sx={fieldSx}
              slotProps={{
                input: {
                  endAdornment:
                    email && !submitting && !redirecting ? (
                      <InputAdornment position="end">
                        <IconButton
                          type="button"
                          edge="end"
                          onClick={() => setEmail('')}
                          aria-label="Clear email"
                          sx={{ color: MUTED, mr: 0.5 }}
                        >
                          <CloseIcon sx={{ fontSize: u(22, 18) }} />
                        </IconButton>
                      </InputAdornment>
                    ) : null,
                },
              }}
            />
          </Box>

          <Box>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                mb: 1.5,
              }}
            >
              <Typography
                component="label"
                htmlFor="login-password"
                sx={{ ...labelSx, mb: 0 }}
              >
                Password
              </Typography>

              <Link
                component={RouterLink}
                to="/forgot-password"
                underline="hover"
                sx={{
                  fontSize: u(15, 13),
                  fontWeight: 600,
                  color: LINK,
                }}
              >
                Forgot password?
              </Link>
            </Box>

            <TextField
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              required
              fullWidth
              disabled={submitting || redirecting}
              error={failed}
              value={password}
              autoComplete="current-password"
              onChange={(event) => {
                setPassword(event.target.value);
                setFailed(false);
                setErrorMessage('');
              }}
              sx={fieldSx}
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        type="button"
                        edge="end"
                        disabled={submitting || redirecting}
                        onClick={() =>
                          setShowPassword((previous) => !previous)
                        }
                        aria-label={
                          showPassword ? 'Hide password' : 'Show password'
                        }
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

          {codeEnabled && (
            <Box>
              <Typography
                component="label"
                htmlFor="login-code"
                sx={labelSx}
              >
                Authenticator code
              </Typography>

              <TextField
                id="login-code"
                name="code"
                required
                fullWidth
                disabled={submitting || redirecting}
                error={failed}
                value={code}
                placeholder="Enter your 6-digit code"
                autoComplete="one-time-code"
                onChange={(event) =>
                  setCode(
                    event.target.value.replace(/\D/g, '').slice(0, 6),
                  )
                }
                sx={fieldSx}
                slotProps={{
                  htmlInput: {
                    inputMode: 'numeric',
                    maxLength: 6,
                  },
                }}
              />
            </Box>
          )}

          <FormControlLabel
            control={
              <Checkbox
                checked={rememberMe}
                disabled={submitting || redirecting}
                onChange={(event) =>
                  setRememberMe(event.target.checked)
                }
                sx={{
                  p: 0.5,
                  mr: 0.75,
                  color: '#C5CAD3',
                  '&.Mui-checked': { color: ACCENT },
                  '& .MuiSvgIcon-root': {
                    fontSize: u(26, 22),
                  },
                }}
              />
            }
            label="Remember me"
            sx={{
              m: 0,
              alignSelf: 'flex-start',
              '& .MuiFormControlLabel-label': {
                fontSize: u(16, 14),
                fontWeight: 500,
                color: INK,
              },
            }}
          />

          <Button
            type="submit"
            variant="contained"
            fullWidth
            disableElevation
            disabled={
              submitting ||
              redirecting ||
              !email.trim() ||
              !password ||
              (codeEnabled && code.length !== 6)
            }
            sx={buttonSx}
          >
            {submitting ? (
              <CircularProgress
                size={24}
                sx={{ color: '#ffffff' }}
              />
            ) : codeEnabled ? (
              'Verify and continue'
            ) : (
              'Continue'
            )}
          </Button>
        </Stack>
      </Box>
    </LoginLayout>
  );
};

export default LoginPage;