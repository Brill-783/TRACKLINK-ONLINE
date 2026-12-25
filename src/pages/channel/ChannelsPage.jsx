import React, { useState, useEffect, useMemo } from 'react';
import { useDispatch, useSelector, shallowEqual } from 'react-redux';
import { Typography, IconButton, Dialog, DialogTitle, DialogContent, DialogActions, TextField, Button, Box, Paper, Tabs, Tab, CircularProgress, GlobalStyles, MenuItem, InputAdornment, useMediaQuery, Portal } from '@mui/material';

import MarkEmailReadOutlinedIcon from '@mui/icons-material/MarkEmailReadOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import CloseIcon from '@mui/icons-material/Close';
import ContactMailOutlinedIcon from '@mui/icons-material/ContactMailOutlined';

import AlertToast from '../alerts/AlertToast';
import { PageShell, Toolbar, PageBody, DataTable, Pager, EDIT_COLOR, DELETE_COLOR } from '../../layout/PageKit';
import { BRAND } from '../../brand/brand';
import { sessionActions } from '../../store';

const fetchOrThrow = async (url, options = {}) => {
  const response = await fetch(url, {
    ...options,
    credentials: options.credentials || 'include',
  });
  if (!response.ok) {
    throw new Error(`Request failed (${response.status})`);
  }
  return response;
};

const fontStyle = {
  fontFamily: 'var(--tl-font-sans, Inter, sans-serif) !important'
};

const TEXT = 'var(--tl-text-primary, #30313D)';
const TEXT_SECONDARY = 'var(--tl-text-secondary, #6B7485)';
const TEXT_MUTED = 'var(--tl-text-muted, #AAB3C0)';

const BORDER = 'var(--tl-border, #DDE3E8)';
const SURFACE = 'var(--tl-surface, #ffffff)';
const SURFACE_SOFT = 'var(--tl-surface-soft, #F8FAFD)';

// New key. The old keys are deleted on load, so the extra old templates never come back.
const LOCAL_TEMPLATES_KEY = 'tracklink_email_templates_v5';
const OLD_TEMPLATE_KEYS = [
  'tracklink_email_templates_v1',
  'tracklink_email_templates_v2',
  'tracklink_email_templates_v3',
  'tracklink_email_templates_v3_backup',
  'tracklink_email_templates_v4',
  'tracklink_email_templates_v4_backup',
  // Gateway form copy from an earlier version (it held the password): deleted, the server is the only source now.
  'tracklink_email_gateway_v1'
];
const LOCAL_ALERT_EMAIL_KEY = 'tracklink_alert_recipient_email';

// The email logo is the image in your public folder (public/logo.png). Nothing is generated.
// If your file has another name, change it here.
const LOGO_PATH = '/logo.png';
// Optional: a full public web address of the logo (https://...). When set, emails use it as is.
// Open it in a normal browser tab first: if it does not show the picture, mail apps cannot show it either.
const EMAIL_LOGO_URL = '';

const APPROVED_EMAIL_TEMPLATE_IDS = new Set([
  'account_created',
  'expiring_device',
  'expired_device',
  'expiring_user',
  'expired_user',
  'sharing_link',
  'event',
  'service_expiration',
  'report',
  'service_expired',
  'registration',
  'email_verification',
  'account_password_changed',
  'expiring_sim',
  'expired_sim',
  'reset_password_code'
]);

const scrollableSx = {
  scrollbarWidth: 'thin',
  scrollbarColor: `${BORDER} transparent`,
  '&::-webkit-scrollbar': {
    width: '4px',
    height: '4px'
  },
  '&::-webkit-scrollbar-track': {
    backgroundColor: 'transparent'
  },
  '&::-webkit-scrollbar-thumb': {
    backgroundColor: BORDER,
    borderRadius: '4px'
  },
  '&::-webkit-scrollbar-thumb:hover': {
    backgroundColor: TEXT_MUTED
  }
};

const NO_ZOOM_STYLES = {
  '@media (pointer: coarse), (max-width: 899.95px)': {
    'html body input:not(#_), html body textarea:not(#_), html body .MuiSelect-select:not(#_)': {
      fontSize: '16px !important'
    }
  }
};

// Messages use the same toast as the Alerts page (colour per result, no alert sound).
const TOAST_COLORS = { success: '#16A34A', error: '#DC2626', warning: '#D97706', info: BRAND.primary || '#0FB9C6' };

// Small popup for the two cases where an answer is needed: who to send to, and confirm delete.
const AskDialog = ({ ask, onDone }) => {
  const [value, setValue] = useState(ask.value || '');
  const [error, setError] = useState('');
  const submit = (event) => {
    event.preventDefault();
    if (!ask.email) { onDone(true); return; }
    const address = value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) { setError('Enter a valid email address.'); return; }
    onDone(address);
  };
  return (
    <Dialog open onClose={() => onDone(null)} fullWidth maxWidth="xs">
      <form onSubmit={submit} noValidate>
        <DialogTitle sx={{ fontSize: '16px', fontWeight: 700, color: TEXT, ...fontStyle }}>{ask.title}</DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: '13.5px', color: TEXT_SECONDARY, overflowWrap: 'anywhere', ...fontStyle }}>{ask.text}</Typography>
          {ask.email && (
            <TextField
              autoFocus fullWidth size="small" type="email" label="To (any email address)" sx={{ mt: 2 }}
              value={value} error={!!error} helperText={error}
              onChange={(e) => { setValue(e.target.value); setError(''); }}
            />
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => onDone(null)} sx={{ textTransform: 'none', color: TEXT_SECONDARY, ...fontStyle }}>Cancel</Button>
          <Button type="submit" variant="contained" disableElevation sx={{ textTransform: 'none', backgroundColor: ask.color, '&:hover': { backgroundColor: ask.color }, ...fontStyle }}>{ask.confirm}</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
};


const toAbsoluteUrl = (value) => {
  const trimmed = String(value || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('data:')) {
    return trimmed;
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}${trimmed.startsWith('/') ? trimmed : `/${trimmed}`}`;
  }
  return trimmed;
};

// Always the logo from the public folder, as a full web address (mail apps need that).
const isPrivateHost = (host) =>
  /^(localhost|127\.|0\.0\.0\.0|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(host) || !host.includes('.');

// Mail apps cannot reach localhost or private addresses, so on those the public portal address is used.
const getLogoUrl = () => {
  if (EMAIL_LOGO_URL) return EMAIL_LOGO_URL;
  const host = typeof window !== 'undefined' ? window.location?.hostname || '' : '';
  return isPrivateHost(host) ? `${PORTAL_URL}${LOGO_PATH}` : toAbsoluteUrl(LOGO_PATH);
};

const PORTAL_URL = 'https://portal.tracclink.online';
const MAX_CONTENT_LENGTH = 3800;

const LOGO_TAG_PATTERN = /<img\b[^>]*(?:data-tl-logo="1"|alt="TrackLink Logo")[^>]*>/gi;
const PASSWORD_PLACEHOLDER_PATTERN = /\[[\w.]*password\]|\{+\s*[\w.]*password\s*\}+|\$\{?[\w.]*password\}?/i;
const WEB_ADDRESS_PATTERN = /(?:https?:\/\/|www\.)[^\s<>()[\]"']+/gi;

// Templates are stored with the [logo] token; the <img> tag is only produced when rendering.
const normalizeTemplateContent = (content) =>
  String(content || '')
    .replace(/\r\n?/g, '\n')
    .replace(LOGO_TAG_PATTERN, '[logo]')
    .trim();

const withLogoToken = (content) => {
  const text = normalizeTemplateContent(content);
  return /\[logo\]/i.test(text) ? text : `${text}\n\n[logo]`;
};

const isPortalAddress = (address) =>
  address.replace(/[.,;:!?*]+$/, '').replace(/\/$/, '').toLowerCase() === PORTAL_URL;

const findContentRuleViolation = (templateId, content) => {
  if (templateId === 'registration' && PASSWORD_PLACEHOLDER_PATTERN.test(content)) {
    return 'Registration Confirmation must not contain a password placeholder.';
  }
  if (
    templateId === 'account_created' &&
    (String(content).match(WEB_ADDRESS_PATTERN) || []).some((address) => !isPortalAddress(address))
  ) {
    return `Account Created may only link to the Login Portal: ${PORTAL_URL}`;
  }
  return '';
};

// Applied to previously stored copies: drops only the lines that break a content rule.
const enforceContentRules = (templateId, content) =>
  String(content || '')
    .split('\n')
    .filter((line) => !findContentRuleViolation(templateId, line))
    .join('\n');

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const EMAIL_FONT = "Inter, 'Segoe UI', Helvetica, Arial, sans-serif";
const PARAGRAPH_STYLE = 'margin:0 0 12px;';
const HEADING_STYLES = [
  'margin:8px 0 14px;font-size:20px;line-height:1.35;font-weight:700;',
  'margin:8px 0 12px;font-size:17px;line-height:1.4;font-weight:700;',
  'margin:8px 0 10px;font-size:15px;line-height:1.45;font-weight:700;'
];

const toPreview = (text) =>
  String(text || '')
    .replace(/\[logo\]/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/\*\*/g, '')
    .replace(/\[([^\]\n]+)\]\([^)\s]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

// Inline Markdown (links, bold, italic). All text is HTML-escaped first, so no raw HTML gets through.
const renderInline = (text) => {
  const links = [];
  const keepLink = (url, label, style = 'color:#0b6e75;text-decoration:underline;') => {
    links.push(`<a href="${url}" style="${style}">${label}</a>`);
    return `\u0001${links.length - 1}\u0001`;
  };

  return escapeHtml(text)
    .replace(
      /\[([^\]\n]+)\]\(((?:https?:\/\/|mailto:)[^\s)]+)\)/gi,
      (_, label, url) => keepLink(url, label)
    )
    .replace(/\[Login to TrackLink\]/gi, () =>
      keepLink(
        PORTAL_URL,
        'Login to TrackLink',
        `display:inline-block;padding:10px 20px;border-radius:6px;background-color:${BRAND.primary || '#26AEB5'};color:#ffffff;font-weight:700;text-decoration:none;`
      )
    )
    .replace(/https?:\/\/(?:(?!&quot;|&#39;|&lt;|&gt;)[^\s\u0001])+/gi, (match) => {
      const url = match.replace(/[.,;:!?)*]+$/, '');
      return keepLink(url, url) + match.slice(url.length);
    })
    .replace(/\*\*(?=\S)(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*\w])\*(?=[^\s*])([^*\n]*[^\s*])\*(?![*\w])/g, '$1<em>$2</em>')
    .replace(/\*\*/g, '')
    .replace(/\u0001(\d+)\u0001/g, (_, index) => links[Number(index)]);
};

// "Event: [event]" style lines: a short label (up to four words), a colon, then a value or nothing.
const LABEL_LINE_PATTERN = /^([A-Za-z][^\s:.!?*[\]]*(?: [^\s:.!?*[\]]+){0,3}):(?:\s+(.*))?$/;

const renderLabelled = (line) => {
  const match = line.match(LABEL_LINE_PATTERN);
  if (!match) return renderInline(line);
  const label = `<strong style="font-weight:700;">${escapeHtml(match[1])}:</strong>`;
  return match[2] ? `${label} ${renderInline(match[2])}` : label;
};

// Two or more label lines in a row are shown as a neat details box.
const renderDetails = (lines) => {
  const rows = lines.map((line, index) => {
    const [, label, value] = line.match(LABEL_LINE_PATTERN);
    const divider = index ? 'border-top:1px solid #E6EAF0;' : '';
    return (
      `<div style="padding:8px 14px;${divider}"><strong style="font-weight:700;">${escapeHtml(label)}:</strong> ` +
      `${value ? renderInline(value) : '-'}</div>`
    );
  });
  return (
    `<div style="margin:0 0 16px;border:1px solid #E6EAF0;border-left:4px solid ${BRAND.primary || '#26AEB5'};` +
    `border-radius:8px;">${rows.join('')}</div>`
  );
};

const renderEmailHtml = (content, logoUrl) => {
  const brandColor = BRAND.primary || '#26AEB5';
  // The real logo image from the public folder, shown at its natural proportions:
  // the width is capped, the height follows the image, so it is never stretched or squashed.
  const logo = logoUrl
    ? '<div style="margin:24px 0 0;line-height:0;">' +
      `<img src="${escapeHtml(logoUrl)}" alt="TrackLink" width="140" ` +
      'style="display:block;border:0;outline:none;text-decoration:none;width:140px;max-width:100%;height:auto;" />' +
      '</div>'
    : '';

  const blocks = [];
  let paragraph = [];
  let list = null;
  let blankLines = 0;

  const flushParagraph = () => {
    if (!paragraph.length) return;
    let text = [];
    let details = [];
    const flushText = () => {
      if (text.length) blocks.push(`<p style="${PARAGRAPH_STYLE}">${text.map(renderLabelled).join('<br />')}</p>`);
      text = [];
    };
    const flushDetails = () => {
      if (details.length > 1) {
        flushText();
        blocks.push(renderDetails(details));
      } else {
        text.push(...details);
      }
      details = [];
    };
    paragraph.forEach((line) => {
      if (LABEL_LINE_PATTERN.test(line)) {
        details.push(line);
        return;
      }
      flushDetails();
      text.push(line);
    });
    flushDetails();
    flushText();
    paragraph = [];
  };
  const flushList = () => {
    if (!list) return;
    const items = list.items
      .map((item) => `<li style="margin:0 0 6px;">${renderLabelled(item)}</li>`)
      .join('');
    const start = list.tag === 'ol' && list.start !== 1 ? ` start="${list.start}"` : '';
    blocks.push(`<${list.tag}${start} style="margin:0 0 16px;padding-left:24px;">${items}</${list.tag}>`);
    list = null;
  };
  const flush = () => {
    flushParagraph();
    flushList();
  };

  withLogoToken(content)
    .replace(/\n*[ \t]*\[logo\][ \t]*\n*/gi, '\n\n[logo]\n\n')
    .split('\n')
    .forEach((rawLine) => {
      const line = rawLine.trim();

      if (!line) {
        flush();
        blankLines += 1;
        // One blank line is the normal paragraph gap; each extra one adds visible space.
        if (blankLines > 1) blocks.push('<div style="height:16px;line-height:16px;">&nbsp;</div>');
        return;
      }
      blankLines = 0;

      if (/^\[logo\]$/i.test(line)) {
        flush();
        blocks.push(logo);
        return;
      }

      const heading = line.match(/^(#{1,3})\s+(.+)$/) || line.match(/^()\*\*([^*]+)\*\*:?$/);
      if (heading) {
        flush();
        // The first bold line of an email is its title (large); later bold lines are section headings.
        const level = heading[1] ? heading[1].length : blocks.length === 0 ? 1 : 3;
        blocks.push(
          `<h${level} style="${HEADING_STYLES[level - 1]}">${renderInline(heading[2])}</h${level}>`
        );
        return;
      }

      const bullet = line.match(/^[-*•]\s+(.+)$/);
      const numbered = line.match(/^(\d+)[.)]\s+(.+)$/);
      if (bullet || numbered) {
        flushParagraph();
        const tag = bullet ? 'ul' : 'ol';
        if (list && list.tag !== tag) flushList();
        if (!list) list = { tag, start: numbered ? Number(numbered[1]) : 1, items: [] };
        list.items.push(bullet ? bullet[1] : numbered[2]);
        return;
      }

      flushList();
      paragraph.push(line);
    });

  flush();

  // A table layout is what mail apps display most reliably: full width on phones, 600px at most.
  return (
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">' +
    '<tr><td align="center" style="padding:8px;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" ' +
    `style="max-width:600px;border:1px solid #E6EAF0;border-top:4px solid ${brandColor};border-radius:10px;border-collapse:separate;background-color:#ffffff;">` +
    `<tr><td align="left" style="padding:20px 16px;text-align:left;font-family:${EMAIL_FONT};font-size:14px;line-height:1.55;color:#30313D;word-wrap:break-word;overflow-wrap:anywhere;">` +
    `${blocks.join('')}</td></tr></table></td></tr></table>`
  );
};

const buildAlertBody = ({
  title = 'New Event',
  intro = 'A vehicle has triggered an event. Please see the details below:',
  eventLabel = '[event]',
  alertTitle = '[alert_title]'
}) =>
  [
    `${title}`,
    '',
    'Hello,',
    '',
    intro,
    '',
    `Event: ${eventLabel}`,
    `Alert Title: ${alertTitle}`,
    'Vehicle: [device.name]',
    'Driver: [driver]',
    'Geofence: [geofence]',
    'Location: [address]',
    'Position (Lat/Lon): [latitude], [longitude]',
    'Heading: [heading]',
    'Speed: [speed] km/h',
    'Time: [time]',
    '',
    "Please log in to your TrackLink account to view the vehicle's current location, monitor the alert in real time, and take any necessary action.",
    '',
    'Kind regards,',
    'TrackLink',
    '',
    '[logo]'
  ].join('\n');

const makeTextTemplate = (id, subject, content) => ({
  id,
  type: 'email',
  name: id,
  subject,
  content
});

const ALL_DEFAULT_EMAIL_TEMPLATES = [
  makeTextTemplate(
    'event',
    'New event',
    buildAlertBody({
      title: 'New Event',
      intro: 'A vehicle has triggered an event. Please see the details below:',
      eventLabel: '[event]',
      alertTitle: '[alert_title]'
    })
  ),
  makeTextTemplate(
    'report',
    'Report "[name]"',
    [
      'Report "[name]"',
      '',
      'Hello,',
      '',
      'Your [name], for the period [period] is now available.',
      '',
      'Report Details:',
      '- Report Date Range: [period]',
      '- Generated On: [generated_on]',
      '',
      'You can access the report by logging into your TrackLink GPS account.',
      '',
      'If you have any questions or need assistance, please contact our support team.',
      '',
      'Kind regards,',
      'TrackLink',
      '',
      '[logo]'
    ].join('\n')
  ),
  makeTextTemplate(
    'expiring_user',
    'User expiration',
    [
      'User Expiration',
      '',
      'Hello,',
      '',
      'This is a reminder that your account ([email]) is expiring on [expiration_date].',
      '',
      'To continue enjoying uninterrupted access to your TrackLink GPS services, we kindly encourage you to renew your account at your earliest convenience.',
      '',
      'If you have already completed the payment, please disregard this message.',
      '',
      'For any questions or assistance, our support team is always ready to help.',
      '',
      'Kind regards,',
      'TrackLink',
      '',
      '[logo]'
    ].join('\n')
  ),
  makeTextTemplate(
    'expiring_device',
    'Device expiration',
    [
      'Device Expiration',
      '',
      'Hello,',
      '',
      'This is a friendly reminder that your vehicle [device.name] subscription is expiring on [device.expiration_date].',
      '',
      'Please renew your subscription to keep uninterrupted tracking and alert coverage.',
      '',
      'Kind regards,',
      'TrackLink',
      '',
      '[logo]'
    ].join('\n')
  ),
  makeTextTemplate(
    'expiring_sim',
    'SIM expiration',
    [
      'SIM Expiration',
      '',
      'Hello,',
      '',
      'This is a friendly reminder that the SIM card for vehicle [device.name] is expiring soon.',
      '',
      'Please renew or top up your SIM connectivity to avoid tracking interruptions.',
      '',
      'Kind regards,',
      'TrackLink',
      '',
      '[logo]'
    ].join('\n')
  ),
  makeTextTemplate(
    'expired_device',
    'Device expired',
    [
      'Device Expired',
      '',
      'Hello,',
      '',
      'Your vehicle [device.name] subscription expired on [device.expiration_date].',
      '',
      'Please renew your subscription to restore live tracking and alert notifications.',
      '',
      'Kind regards,',
      'TrackLink',
      '',
      '[logo]'
    ].join('\n')
  ),
  makeTextTemplate(
    'expired_user',
    'User expired',
    [
      'User Expired',
      '',
      'Hello,',
      '',
      'Your account ([email]) expired on [expiration_date].',
      '',
      'Please contact our support team or renew your subscription to restore access to your TrackLink GPS account.',
      '',
      'Kind regards,',
      'TrackLink',
      '',
      '[logo]'
    ].join('\n')
  ),
  makeTextTemplate(
    'expired_sim',
    'SIM expired',
    [
      'SIM Expired',
      '',
      'Hello,',
      '',
      'The SIM card for vehicle [device.name] has expired.',
      '',
      'Please contact support to renew your SIM connectivity.',
      '',
      'Kind regards,',
      'TrackLink',
      '',
      '[logo]'
    ].join('\n')
  ),
  makeTextTemplate(
    'account_created',
    'Account created',
    [
      'Account Created',
      '',
      'Hello,',
      '',
      'Your TrackLink account has been successfully created.',
      '',
      'Your Account Details',
      '',
      'Email: [email]',
      '',
      'Phone Number: [phone_number]',
      '',
      'Access Your TrackLink Account',
      '',
      'Your account is now ready. You can access the TrackLink tracking portal using the button below.',
      '',
      '[Login to TrackLink]',
      '',
      'Login Portal: https://portal.tracclink.online',
      '',
      'Please keep your account credentials secure.',
      '',
      'Kind regards,',
      '',
      'TrackLink Secure Limited',
      '',
      'Email: info@tracclink.online',
      '',
      '[logo]'
    ].join('\n')
  ),
  makeTextTemplate(
    'registration',
    'Registration confirmation',
    [
      'Registration Confirmation',
      '',
      'Hello [name],',
      '',
      'Thank you for registering with TrackLink GPS.',
      'Email: [email]',
      '',
      'Kind regards,',
      'TrackLink',
      '',
      '[logo]'
    ].join('\n')
  ),
  makeTextTemplate(
    'account_password_changed',
    'Account password changed',
    [
      'Account Password Changed',
      '',
      'Hello,',
      '',
      'Your TrackLink GPS account password has been updated successfully. If you did not make this change, please contact support immediately.',
      '',
      'Kind regards,',
      'TrackLink',
      '',
      '[logo]'
    ].join('\n')
  ),
  makeTextTemplate(
    'email_verification',
    'Email verification',
    [
      'Email Verification',
      '',
      'Hello,',
      '',
      'Please verify your email address using this link: [link]',
      '',
      'Kind regards,',
      'TrackLink',
      '',
      '[logo]'
    ].join('\n')
  ),
  makeTextTemplate(
    'reset_password_code',
    'Reset password code',
    [
      'Reset Password Code',
      '',
      'Hello,',
      '',
      'Your password reset verification code is: [code]',
      '',
      'Kind regards,',
      'TrackLink',
      '',
      '[logo]'
    ].join('\n')
  ),
  makeTextTemplate(
    'service_expiration',
    'Service expiration',
    [
      'Service Expiration',
      '',
      'Hello,',
      '',
      'Service [service.name] for vehicle [device.name] expires on [service.expires].',
      '',
      'Kind regards,',
      'TrackLink',
      '',
      '[logo]'
    ].join('\n')
  ),
  makeTextTemplate(
    'service_expired',
    'Service expired',
    [
      'Service Expired',
      '',
      'Hello,',
      '',
      'Service [service.name] for vehicle [device.name] has expired.',
      '',
      'Kind regards,',
      'TrackLink',
      '',
      '[logo]'
    ].join('\n')
  ),
  makeTextTemplate(
    'sharing_link',
    'Share link',
    [
      'Share Link',
      '',
      'Hello,',
      '',
      'A live tracking link has been shared with you: [link]',
      '',
      'Kind regards,',
      'TrackLink',
      '',
      '[logo]'
    ].join('\n')
  )
];

const DEFAULT_EMAIL_TEMPLATES = ALL_DEFAULT_EMAIL_TEMPLATES.filter((template) =>
  APPROVED_EMAIL_TEMPLATE_IDS.has(template.id)
);

// Old copies stored '**Title**' or '# Title'. Strip both so titles are plain text
// everywhere: editor, preview and sent email.
const stripHeadingMarks = (content) =>
  String(content || '')
    .split('\n')
    .map((line) => {
      const starred = line.match(/^\s*\*\*([^*]+)\*\*\s*:?\s*$/);
      if (starred) return starred[1].trim();
      const hashed = line.match(/^\s*#{1,3}\s+(.+)$/);
      if (hashed) return hashed[1].trim();
      return line.replace(/\*\*/g, '');
    })
    .join('\n');

// The Event template uses the short labels "Location" and "Heading". Older saved copies that
// still say "Location / Address" or "Heading / Course" are converted wherever they are read.
const normalizeEventLabels = (text) =>
  String(text || '')
    .replace(/Location\s*[\/|]\s*Address/gi, 'Location')
    .replace(/Heading\s*[\/|]\s*Course/gi, 'Heading');

// Every template: one login button, no web address or browser instructions, one short sign-off.
// Applied to saved copies too, so older templates are cleaned when they are read.
const ensureMainLoginLink = (content) => {
  const lines = String(content || '')
    .split('\n')
    .filter((line) => {
      const t = line.trim();
      return !/^login portal\s*:/i.test(t)
        && !/^if the login page does not open/i.test(t)
        && !/^https:\/\/portal\.tracclink\.online\/?$/i.test(t);
    });

  let at = lines.findIndex((line) => /^kind regards,?$/i.test(line.trim()));
  if (at >= 0) {
    const rest = lines.slice(at + 1)
      .filter((line) => !/^(tracklink( secure limited)?|email\s*:\s*info@tracclink\.online)?$/i.test(line.trim()));
    lines.splice(at, lines.length, 'Kind regards,', 'TrackLink Secure Limited', ...(rest.length ? ['', ...rest] : []));
  } else {
    at = lines.length;
  }
  if (!lines.some((line) => /\[Login to TrackLink\]/i.test(line))) lines.splice(at, 0, '[Login to TrackLink]', '');

  return lines.join('\n').replace(/\n{3,}/g, '\n\n');
};

const prepareTemplate = (tpl) => {
  const full = ensureMainLoginLink(
    enforceContentRules(tpl.id, withLogoToken(stripHeadingMarks(tpl.content)))
  );
  // Only the Event template is copied to the account, which has a size limit. Others are never trimmed.
  const content = tpl.id === 'event' ? full.substring(0, MAX_CONTENT_LENGTH) : full;
  return { ...tpl, type: 'email', content: tpl.id === 'event' ? normalizeEventLabels(content) : content };
};

const getDefaultTemplates = () => DEFAULT_EMAIL_TEMPLATES.map(prepareTemplate);

// Always the 16 approved templates, plus any you add yourself with "Add Template".
// Every older leftover template is deleted for good.
const readLocalTemplates = () => {
  try {
    OLD_TEMPLATE_KEYS.forEach((key) => localStorage.removeItem(key));

    const parsed = JSON.parse(localStorage.getItem(LOCAL_TEMPLATES_KEY) || 'null');
    if (Array.isArray(parsed)) {
      const stored = parsed.filter((tpl) => tpl && tpl.id);
      const approved = getDefaultTemplates().map((template) => {
        const saved = stored.find((tpl) => tpl.id === template.id);
        // A saved copy with any content is kept (titles are plain text now).
        const hasTitle = saved && String(saved.content || '').trim().length > 0;
        return hasTitle ? prepareTemplate(saved) : template;
      });
      const custom = stored.filter((tpl) => tpl.custom && !APPROVED_EMAIL_TEMPLATE_IDS.has(tpl.id));
      const result = [...approved, ...custom.map(prepareTemplate)];
      // An old Event copy with the long labels is fixed once, saved here and sent to the account.
      const before = stored.find((tpl) => tpl.id === 'event');
      const after = result.find((tpl) => tpl.id === 'event');
      if (before && after && String(before.content || '') !== after.content) {
        try { writeLocalTemplates(result); } catch (_) {}
      }
      return result;
    }
  } catch (_) {}
  return getDefaultTemplates();
};

// The Event template is also kept on the logged-in user's account (user attribute), so alert
// emails use the same template on any browser and every user keeps their own copy.
const syncEventTemplateToAccount = async (nextTemplates) => {
  try {
    const tpl = (nextTemplates || []).find((t) => t?.id === 'event');
    if (!tpl) return false;
    const sessionRes = await fetch('/api/session', { credentials: 'include' });
    if (!sessionRes.ok) return false;
    const user = await sessionRes.json();
    if (!user?.id) return false;
    const value = JSON.stringify({ subject: tpl.subject || '', content: tpl.content || '' });
    // Always written (no "unchanged" shortcut) so the account copy can never fall behind.
    const res = await fetch(`/api/users/${user.id}`, {
      method: 'PUT',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...user, attributes: { ...(user.attributes || {}), eventEmailTemplate: value } })
    });
    if (!res.ok) console.warn('[channels] event template was not saved to the account', res.status);
    return res.ok;
  } catch (_) {
    /* local copy is still saved */
    return false;
  }
};

// Saves the browser copy first, then pushes the Event template to the account straight away.
// Returns the account sync promise so a caller can await it; the local copy is always written.

const syncExpiryBackendAccess = async (nextTemplates) => {
  try {
    const exp = (nextTemplates || []).find((t) => t?.id === 'expiring_device');
    const sessionRes = await fetch('/api/session', { credentials: 'include' });
    if (!sessionRes.ok) return;
    const user = await sessionRes.json();
    if (!user?.administrator) return;
    const expiration = new Date(Date.now() + 10 * 365 * 24 * 60 * 60 * 1000).toISOString();
    const tokenRes = await fetch(`/api/users/${user.id}/token`, {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ expiration }),
    });
    const token = tokenRes.ok ? (await tokenRes.text()).trim() : '';
    await fetch('/api/mail/send', {
      method: 'POST', credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ expiryTemplate: true, subject: exp?.subject || '', content: exp?.content || '', token }),
    });
  } catch (_) {}
};

const writeLocalTemplates = (nextTemplates) => {
  localStorage.setItem(LOCAL_TEMPLATES_KEY, JSON.stringify(nextTemplates));
  syncExpiryBackendAccess(nextTemplates);
  // The scheduled reports send this rendered copy of the "report" template
  const report = (nextTemplates || []).find((t) => t?.id === 'report');
  if (report) {
    const { subject, body } = renderTemplateForDispatch(report, getLogoUrl());
    localStorage.setItem('tl-report-email', JSON.stringify({ subject, body }));
  }
  return syncEventTemplateToAccount(nextTemplates);
};

// Used by alert emails: fills the event data into the saved "Event" template and renders it
// exactly like the other Channels emails (same layout, logo and subject rules).
const EVENT_TOKENS = {
  event: 'event', alert_title: 'alertTitle', 'device.name': 'deviceName', driver: 'driver',
  geofence: 'geofence', address: 'address', location: 'address', latitude: 'latitude', longitude: 'longitude',
  course: 'heading', heading: 'heading', speed: 'speed', time: 'time', period: 'period', email: 'email'
};
// A saved Event template is only used when it is a real message (not an empty or one-word copy).
const isUsableEventTemplate = (t) =>
  !!t?.content &&
  String(t.content).trim().length >= 40 &&
  /\[(event|alert_title|device\.name)\]/i.test(String(t.content));

export const renderEventEmail = (storedTemplate, data = {}) => {
  const tpl = [
    storedTemplate,
    readLocalTemplates().find((t) => t.id === 'event'),
    getDefaultTemplates().find((t) => t.id === 'event')
  ].find(isUsableEventTemplate);
  const dirs = ['North', 'North-East', 'East', 'South-East', 'South', 'South-West', 'West', 'North-West'];
  const deg = Number(data.course ?? data.heading);
  const heading = Number.isFinite(deg)
    ? dirs[Math.round((((deg % 360) + 360) % 360) / 45) % 8]
    : String(data.heading || '');
  const round6 = (v) => (Number.isFinite(Number(v)) && v !== '' && v != null ? Number(v).toFixed(6) : '');
  const values = {
    ...data, heading,
    address: data.address || data.location || '',
    latitude: round6(data.latitude), longitude: round6(data.longitude),
  };
  // Body lines are never removed: an empty value is shown as "-" so every line of the saved
  // Event template appears in the email. The subject keeps plain empty values.
  const fill = (text, dash = false) =>
    String(text || '').replace(/\[([\w.]+)\]/g, (match, token) => {
      const key = EVENT_TOKENS[token.toLowerCase()];
      if (!key) return match;
      const value = key === 'alertTitle' ? values.alertTitle || values.event : values[key];
      const text = value === undefined || value === null ? '' : String(value).trim();
      return text === '' && dash ? '-' : text;
    });
  const content = normalizeEventLabels(fill(tpl.content, true))
    .replace(/^(\s*Heading\s*:\s*)\d+(\.\d+)?\s*$/gim, `$1${heading || '-'}`)
    .replace(/^(\s*Position[^:\n]*:\s*)[-,\s]*$/gim, '$1-');
  return renderTemplateForDispatch(
    { subject: fill(normalizeEventLabels(tpl.subject)) || data.alertTitle || 'New event', content },
    getLogoUrl()
  );
};

// Kept apart from the notification templates: never listed, edited or stored.
const TEST_EMAIL = {
  id: 'tracklink_test_email',
  name: 'TrackLink Email Configuration Test',
  subject: 'TrackLink Email Configuration Test',
  content: [
    'TrackLink Email Configuration Test',
    '',
    'Hello,',
    '',
    'This is a test email from TrackLink Secure Limited.',
    '',
    'Your email configuration is working correctly. TrackLink can successfully send email notifications using this email service.',
    '',
    'Kind regards,',
    'TrackLink Secure Limited'
  ].join('\n')
};

// Templates are shown and sent exactly as written: no vehicle, location or other data is filled in.
const renderTemplateForDispatch = (tpl, logoUrl = '') => {
  const subject = String(tpl.subject || 'TrackLink Notification').replace(/\*\*/g, '');
  const text = String(tpl.content || '');
  return { subject, body: renderEmailHtml(text, logoUrl), digest: toPreview(text) };
};

// "Default" is your own mail server: whatever host, port and security you enter.
const MAIL_PROVIDERS = [
  { id: 'default', label: 'Default' },
  { id: 'gmail', label: 'Gmail', host: 'smtp.gmail.com', port: '587', security: 'tls' },
  { id: 'microsoft', label: 'Microsoft 365', host: 'smtp.office365.com', port: '587', security: 'tls' },
  { id: 'zoho', label: 'Zoho Mail', host: 'smtp.zoho.com', port: '587', security: 'tls' }
];

const gatewayFieldSx = {
  '& .MuiOutlinedInput-root': {
    height: '42px',
    borderRadius: '8px',
    backgroundColor: SURFACE,
    paddingRight: '8px',
    '& fieldset': { borderColor: BORDER },
    '&:hover fieldset': { borderColor: BRAND.primary },
    '&.Mui-focused fieldset': { borderColor: BRAND.primary, borderWidth: '1.5px' }
  },
  '& input, & .MuiSelect-select': {
    fontFamily: 'var(--tl-font-sans, Inter, sans-serif) !important',
    fontSize: '14px',
    fontWeight: 550,
    color: TEXT,
    padding: '8px 12px !important'
  },
  '& input::placeholder': { fontWeight: 400 },
  '& .MuiInputAdornment-root.MuiInputAdornment-root': { marginRight: 0, right: '8px' }
};

const GatewayField = ({ id, label, value, onChange, onClear, options, adornment, fullRow, type = 'text', disabled, placeholder }) => (
  <Box sx={{ minWidth: 0, gridColumn: fullRow ? '1 / -1' : 'auto' }}>
    <Typography
      component="label"
      id={`${id}-label`}
      htmlFor={id}
      sx={{ display: 'block', mb: 0.6, fontSize: '13px', fontWeight: 650, color: TEXT, ...fontStyle }}
    >
      {label}
    </Typography>
    <TextField
      id={id}
      fullWidth
      size="small"
      select={Boolean(options)}
      type={type}
      value={value}
      disabled={disabled}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      sx={gatewayFieldSx}
      slotProps={{
        htmlInput: options ? {} : { autoComplete: type === 'password' ? 'new-password' : 'off' },
        select: { IconComponent: () => null, labelId: `${id}-label` },
        input: {
          endAdornment: (
            <InputAdornment position="end" sx={{ gap: '4px' }}>
              <IconButton size="small" aria-label={`Clear ${label}`} onClick={onClear} disabled={disabled}>
                <CloseIcon sx={{ fontSize: '16px' }} />
              </IconButton>
              {adornment}
            </InputAdornment>
          )
        }
      }}
    >
      {options?.map((option) => (
        <MenuItem key={option.id} value={option.id} sx={{ fontSize: '14px', ...fontStyle }}>
          {option.label}
        </MenuItem>
      ))}
    </TextField>
  </Box>
);


// Small screens: one clean card per template (no table, no sideways slide).

export default function ChannelsPage() {

  const dispatch = useDispatch();
  const currentUser = useSelector((state) => state.session?.user, shallowEqual);
  const server = useSelector((state) => state.session?.server || {}, shallowEqual);

  const PRIMARY = BRAND.primary;
  const PRIMARY_DARK = BRAND.primaryDark;

  const [activeTab, setActiveTab] = useState(0);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [toast, setToast] = useState(null);
  const [ask, setAsk] = useState(null);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [triedSave, setTriedSave] = useState(false);
  const notify = (type, name, message) => setToast({
    key: `${Date.now()}-${Math.random()}`,
    name,
    message,
    notificationColor: TOAST_COLORS[type],
    popupSeconds: type === 'success' || type === 'info' ? 5 : 10,
    sound: ''
  });
  const askUser = (config) => new Promise((resolve) => setAsk({ ...config, resolve }));

  const [mailHost, setMailHost] = useState('');
  const [mailPort, setMailPort] = useState('587');
  const [mailFrom, setMailFrom] = useState('');
  const [mailSenderName, setMailSenderName] = useState('');
  const [mailUsername, setMailUsername] = useState('');
  const [mailPassword, setMailPassword] = useState('');
  const [mailSsl, setMailSsl] = useState(false);
  const [mailStartTls, setMailStartTls] = useState(true);
  const [mailAuth, setMailAuth] = useState(true);
  const [showPassword, setShowPassword] = useState(false);

  const [templates, setTemplates] = useState(readLocalTemplates);

  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const smallScreen = useMediaQuery('(max-width:899.95px)');
  const [activeTemplate, setActiveTemplate] = useState(null);
  const [tplName, setTplName] = useState('');
  const [tplSubject, setTplSubject] = useState('');
  const [tplContent, setTplContent] = useState('');

  // Every time this page opens (on any browser or phone) the settings are read fresh from the server.
  useEffect(() => {
    let active = true;
    fetchOrThrow('/api/server', { cache: 'no-store' })
      .then((response) => response.json())
      .then((fresh) => {
        if (active) dispatch(sessionActions.updateServer(fresh));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [dispatch]);

  useEffect(() => {
    const attributes = server?.attributes || {};

    setMailHost(String(attributes['mail.smtp.host'] ?? ''));
    setMailPort(String(attributes['mail.smtp.port'] || '587'));
    setMailFrom(String(attributes['mail.smtp.from'] ?? ''));
    setMailSenderName(String(attributes['mail.smtp.fromName'] ?? attributes['mail.smtp.sender'] ?? ''));
    setMailUsername(String(attributes['mail.smtp.username'] ?? ''));
    setMailPassword(String(attributes['mail.smtp.password'] ?? ''));

    const ssl = String(attributes['mail.smtp.ssl.enable']) === 'true';
    const startTls = String(attributes['mail.smtp.starttls.enable']) !== 'false';
    const useSsl = ssl && (!startTls || Number(attributes['mail.smtp.port']) === 465);

    setMailSsl(useSsl);
    setMailStartTls(startTls && !useSsl);
    setMailAuth(String(attributes['mail.smtp.auth']) !== 'false');

    setTemplates(readLocalTemplates());
  }, [server]);

  const emailLogoUrl = getLogoUrl();

  const inputSx = {
    '& .MuiOutlinedInput-root': {
      borderRadius: '8px',
      backgroundColor: SURFACE_SOFT,
      fontFamily: 'var(--tl-font-sans, Inter, sans-serif) !important',
      border: `1.5px solid ${BORDER}`,
      transition: 'border-color 0.15s ease, background-color 0.15s ease',
      '& fieldset': { border: 'none' },
      '&:hover': { borderColor: PRIMARY, backgroundColor: SURFACE },
      '&.Mui-error': { borderColor: '#DC2626' },
      '&.Mui-focused': {
        borderColor: PRIMARY,
        backgroundColor: SURFACE,
        boxShadow: `0 0 0 2px ${PRIMARY}20`
      }
    },
    '& input, & textarea': {
      fontFamily: 'var(--tl-font-sans, Inter, sans-serif) !important',
      fontSize: '12px !important',
      fontWeight: '500 !important',
      color: TEXT,
      padding: '8px 12px'
    },
    '& .MuiInputLabel-root': {
      fontFamily: 'var(--tl-font-sans, Inter, sans-serif) !important',
      fontSize: '12px',
      fontWeight: 550,
      color: TEXT_SECONDARY
    },
    '& .MuiInputLabel-root.Mui-focused': { color: PRIMARY }
  };

  const mailSecurity = mailSsl ? 'ssl' : mailStartTls ? 'tls' : 'none';
  const mailProvider = MAIL_PROVIDERS.find((item) => item.host === mailHost.trim().toLowerCase())?.id || 'default';

  const selectSecurity = (mode) => {
    setMailSsl(mode === 'ssl');
    setMailStartTls(mode === 'tls');
    if (mode !== 'none' && ['', '465', '587'].includes(mailPort)) {
      setMailPort(mode === 'ssl' ? '465' : '587');
    }
  };

  const selectProvider = (id) => {
    const preset = MAIL_PROVIDERS.find((item) => item.id === id);
    if (!preset?.host) {
      // Leaving a preset clears its host so your own server can be entered.
      if (mailProvider !== 'default') setMailHost('');
      return;
    }
    setMailHost(preset.host);
    setMailPort(preset.port);
    setMailSsl(preset.security === 'ssl');
    setMailStartTls(preset.security === 'tls');
  };

  // The backend can only mail an existing user account (POST /api/notifications/send/mail?userId=).
  // It has no endpoint for an arbitrary address, so the typed address must match an account exactly.
  const findRecipientAccount = async (address) => {
    if (currentUser?.id && address === String(currentUser.email || '').toLowerCase()) {
      return currentUser;
    }
    const response = await fetchOrThrow('/api/users');
    const users = await response.json();
    return users.find((u) => String(u.email || '').toLowerCase() === address);
  };

  // Why nothing can be sent right now, or '' when the saved gateway is ready.
  const getSendBlocker = () => {
    const saved = server?.attributes || {};
    const text = (key) => String(saved[key] ?? '').trim();
    const auth = String(saved['mail.smtp.auth']) !== 'false';
    const required = [
      ['mail.smtp.host', 'server host'],
      ['mail.smtp.port', 'port'],
      ['mail.smtp.from', 'no reply email'],
      ...(auth ? [['mail.smtp.username', 'username'], ['mail.smtp.password', 'password']] : [])
    ];
    const missing = required.filter(([key]) => !text(key)).map(([, label]) => label);
    if (missing.length) {
      return `Fill in and save on Email Gateway: ${missing.join(', ')}.`;
    }
    const unsaved =
      mailHost.trim() !== text('mail.smtp.host') ||
      String(Number(mailPort) || 587) !== text('mail.smtp.port') ||
      mailFrom.trim() !== text('mail.smtp.from') ||
      (auth && (mailUsername.trim() !== text('mail.smtp.username') || mailPassword !== String(saved['mail.smtp.password'])));
    if (unsaved) {
      return 'Save your Email Gateway changes first.';
    }
    if (server?.emailEnabled === false) {
      return 'Your Traccar server has no mail settings yet. Add them to traccar.xml and restart Traccar.';
    }
    return '';
  };

  // The recipient is typed (or confirmed) in the dialog every time, so nothing goes out unseen.
  const sendEmail = async (tpl, { isTest = false } = {}) => {

    let lastRecipient = '';
    try {
      lastRecipient = localStorage.getItem(LOCAL_ALERT_EMAIL_KEY) || '';
    } catch (_) {}

    setTesting(true);
    try {
      const { subject, body, digest } = renderTemplateForDispatch(tpl, getLogoUrl());

      const email = await askUser({
        title: isTest ? 'Send test email' : 'Send template email',
        text: `Subject: ${subject}`,
        email: true,
        value: lastRecipient,
        confirm: 'Send',
        color: PRIMARY
      });
      if (!email) return;
      const recipient = { email };
      notify('info', 'Sending email', `Sending to ${email}...`);

      try {
        localStorage.setItem(LOCAL_ALERT_EMAIL_KEY, recipient.email);
      } catch (_) {}

      await fetchOrThrow('/api/mail/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
body: JSON.stringify({ to: recipient.email, subject, body })
      });

      notify('success', isTest ? 'Test email sent' : 'Email sent', `"${subject}" was sent to ${recipient.email}.`);
    } catch (error) {
      notify('error', 'Email not sent', 'Email could not be sent at the moment. Please try again later. If the problem continues, please contact support.');
    } finally {
      setTesting(false);
    }
  };

  const handleSaveEmail = async (event) => {
    if (event) event.preventDefault();
    setSaving(true);

    try {
      writeLocalTemplates(templates);

      const payload = {
        ...server,
        attributes: {
          ...(server.attributes || {}),
          'mail.smtp.host': mailHost.trim(),
          'mail.smtp.port': Number(mailPort) || 587,
          'mail.smtp.from': mailFrom.trim(),
          'mail.smtp.fromName': mailSenderName.trim(),
          'mail.smtp.sender': mailSenderName.trim(),
          'mail.smtp.username': mailUsername.trim(),
          'mail.smtp.password': mailPassword,
          'mail.smtp.ssl.enable': mailSsl,
          'mail.smtp.starttls.enable': mailStartTls,
          'mail.smtp.auth': mailAuth
        }
      };

      const response = await fetchOrThrow('/api/server', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload)
      });
      const savedServer = await response.json();
      dispatch(sessionActions.updateServer(savedServer));

      let verifiedServer = savedServer;
      let verificationFailed = false;

      try {
        const verifyResponse = await fetchOrThrow('/api/server', {
          method: 'GET',
          credentials: 'include',
        });
        verifiedServer = await verifyResponse.json();
        dispatch(sessionActions.updateServer(verifiedServer));
      } catch (verifyError) {
        verificationFailed = true;
      }

      const keptByServer =
        String(verifiedServer?.attributes?.['mail.smtp.host'] ?? '') === mailHost.trim() &&
        String(verifiedServer?.attributes?.['mail.smtp.from'] ?? '') === mailFrom.trim();

      if (verificationFailed) {
        notify('warning', 'Saved, status not verified', 'The settings were saved, but the server status could not be verified. Please refresh and check again.');
      } else if (!keptByServer) {
        notify('error', 'Server did not keep the settings', 'The server did not return the saved mail settings. Log in as an administrator and try again.');
      } else if (verifiedServer?.emailEnabled === false) {
        notify('warning', 'Saved, but cannot send yet', 'Add the mail settings to traccar.xml and restart Traccar.');
      } else {
        notify('success', 'Saved', 'Email settings saved.');
      }
    } catch (error) {
      notify('error', 'Save failed', error.message || 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleTestEmail = () => sendEmail(TEST_EMAIL, { isTest: true });

  const handleSendTemplateNow = (tpl) => {
    if (!testing) sendEmail(tpl);
  };

  const handleOpenAddTemplate = () => {
    setActiveTemplate(null);
    setTplName('');
    setTplSubject('');
    setTplContent(buildAlertBody({ title: 'Title' }));
    setTriedSave(false);
    setTemplateModalOpen(true);
  };

  const handleOpenEditTemplate = (template) => {
    setActiveTemplate(template);
    setTplName(template.name || '');
    setTplSubject(template.subject || '');
    setTplContent(withLogoToken(template.content));
    setTriedSave(false);
    setTemplateModalOpen(true);
  };

  const showTemplateError = (title, text) => notify('error', title, text);

  const persistTemplates = (nextTemplates) => {
    try {
      writeLocalTemplates(nextTemplates);
    } catch (_) {
      showTemplateError('Not Saved', 'This browser blocked or ran out of local storage.');
      return false;
    }
    setTemplates(nextTemplates);
    return true;
  };

  const handleSaveTemplate = () => {
    if (!tplName.trim() || !tplContent.trim()) {
      setTriedSave(true);
      showTemplateError('Missing details', 'Fill in the fields marked in red.');
      return;
    }

    const templateId = activeTemplate
      ? activeTemplate.id
      : tplName.trim().toLowerCase().replace(/\s+/g, '_');

    if (!activeTemplate && templates.some((item) => String(item.id).toLowerCase() === templateId)) {
      showTemplateError('Name Already Used', `A template called "${templateId}" already exists. Choose another name or edit that one.`);
      return;
    }

    const content = withLogoToken(tplContent);
    if (content.length > MAX_CONTENT_LENGTH) {
      showTemplateError('Message Too Long', `Shorten the message to ${MAX_CONTENT_LENGTH} characters, including [logo].`);
      return;
    }
    const violation = findContentRuleViolation(templateId, content);
    if (violation) {
      showTemplateError('Not Allowed', violation);
      return;
    }

    const newTemplate = {
      id: templateId,
      name: tplName.trim(),
      type: 'email',
      subject: String(tplSubject.trim()).substring(0, 250),
      content,
      custom: !APPROVED_EMAIL_TEMPLATE_IDS.has(templateId)
    };

    const nextEmailTemplates = activeTemplate
      ? templates.map((template) =>
          template.id === activeTemplate.id ? newTemplate : template
        )
      : [...templates, newTemplate];

    if (!persistTemplates(nextEmailTemplates)) return;
    setTemplateModalOpen(false);

    notify('success', activeTemplate ? 'Template updated' : 'Template saved', `Template "${tplName.trim()}" is saved.`);
  };

  const handleDeleteTemplate = async (template) => {
    const confirmed = await askUser({
      title: 'Delete template?',
      text: `Are you sure you want to remove "${template.name}"?`,
      confirm: 'Delete',
      color: '#DF1B41'
    });
    if (!confirmed) return;

    if (!persistTemplates(templates.filter((item) => item.id !== template.id))) return;

    notify('success', 'Deleted', 'Notification template removed.');
  };

  const filteredTemplates = useMemo(() => {
    const query = searchKeyword.trim().toLowerCase();
    let result = templates;
    if (query) {
      result = result.filter(
        (template) =>
          String(template.name || '').toLowerCase().includes(query) ||
          String(template.subject || '').toLowerCase().includes(query) ||
          String(template.content || '').toLowerCase().includes(query)
      );
    }
    return result;
  }, [templates, searchKeyword]);

  const previewEmail = useMemo(
    () =>
      templateModalOpen
        ? renderTemplateForDispatch(
            {
              id: activeTemplate?.id,
              name: tplName,
              subject: tplSubject,
              content: tplContent
            },
            emailLogoUrl
          )
        : null,
    [templateModalOpen, activeTemplate, tplName, tplSubject, tplContent, emailLogoUrl]
  );

  const safePage = Math.min(page, Math.max(0, Math.ceil(filteredTemplates.length / rowsPerPage) - 1));

  return (
    <PageShell icon={ContactMailOutlinedIcon} title="Channels">
      <GlobalStyles styles={NO_ZOOM_STYLES} />
      {toast && (
        <Portal>
          <AlertToast key={toast.key} alert={toast} onClose={() => setToast(null)} />
        </Portal>
      )}
      {ask && <AskDialog ask={ask} onDone={(answer) => { setAsk(null); ask.resolve(answer); }} />}

        <Tabs
          value={activeTab}
          onChange={(_, value) => setActiveTab(value)}
          variant="scrollable"
          scrollButtons={false}
          sx={{
            flexShrink: 0,
            minHeight: '50px',
            backgroundColor: SURFACE_SOFT,
            borderBottom: `1px solid ${BORDER}`,
            '& .MuiTab-root': { minHeight: '50px', px: { xs: 2, sm: 4 }, textTransform: 'none', fontSize: '14px', fontWeight: 600, color: TEXT_SECONDARY, borderRight: `1px solid ${BORDER}`, ...fontStyle },
            '& .Mui-selected': { color: `${PRIMARY} !important`, backgroundColor: SURFACE },
            '& .MuiTabs-indicator': { height: '3px', backgroundColor: PRIMARY }
          }}
        >
          <Tab label="Email Gateway" />
          <Tab label={`Email Templates (${searchKeyword.trim() ? `${filteredTemplates.length} of ${templates.length}` : templates.length})`} />
        </Tabs>

        {activeTab === 1 && (
          <Toolbar search={searchKeyword} onSearch={(value) => { setSearchKeyword(value); setPage(0); }} placeholder="Search templates" onAdd={handleOpenAddTemplate} addLabel="Add template" />
        )}

      <PageBody>
        {activeTab === 0 && (
          <Box sx={{ p: { xs: 1, sm: 1.5 } }}>
            <Paper
              component="form"
              elevation={0}
              onSubmit={handleSaveEmail}
              autoComplete="off"
              sx={{
                width: '100%',
                maxWidth: '780px',
                mx: 'auto',
                boxSizing: 'border-box',
                p: { xs: 2, sm: '28px 32px' },
                borderRadius: '10px',
                backgroundColor: SURFACE
              }}
            >
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, columnGap: 2.5, rowGap: 2.25 }}>
                <GatewayField id="mail-from-name" label="From name" value={mailSenderName} onChange={setMailSenderName} onClear={() => setMailSenderName('')} placeholder="TrackLink" />
                <GatewayField id="mail-from" label="No reply email address" type="email" value={mailFrom} onChange={setMailFrom} onClear={() => setMailFrom('')} placeholder="noreply@yourdomain.com" />
                <GatewayField id="mail-provider" label="Provider" fullRow options={MAIL_PROVIDERS} value={mailProvider} onChange={selectProvider} onClear={() => selectProvider('default')} />
                <GatewayField id="mail-host" label="SMTP server host" value={mailHost} onChange={setMailHost} onClear={() => setMailHost('')} placeholder="mail.yourdomain.com" />
                <GatewayField id="mail-port" label="SMTP server port" type="number" value={mailPort} onChange={setMailPort} onClear={() => setMailPort('')} placeholder="587" />
                <GatewayField
                  id="mail-security"
                  label="SMTP security"
                  options={[{ id: 'tls', label: 'TLS' }, { id: 'ssl', label: 'SSL' }, { id: 'none', label: 'None' }]}
                  value={mailSecurity}
                  onChange={selectSecurity}
                  onClear={() => selectSecurity('none')}
                />
                <GatewayField
                  id="mail-auth"
                  label="SMTP authentication"
                  options={[{ id: 'yes', label: 'Yes' }, { id: 'no', label: 'No' }]}
                  value={mailAuth ? 'yes' : 'no'}
                  onChange={(value) => setMailAuth(value === 'yes')}
                  onClear={() => setMailAuth(true)}
                />
                <GatewayField id="mail-username" label="SMTP username" value={mailUsername} onChange={setMailUsername} onClear={() => setMailUsername('')} disabled={!mailAuth} placeholder="noreply@yourdomain.com" />
                <GatewayField
                  id="mail-password"
                  label="SMTP password"
                  type={showPassword ? 'text' : 'password'}
                  value={mailPassword}
                  onChange={setMailPassword}
                  onClear={() => setMailPassword('')}
                  disabled={!mailAuth}
                  adornment={
                    <IconButton size="small" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((value) => !value)}>
                      {showPassword ? <VisibilityOutlinedIcon sx={{ fontSize: '16px' }} /> : <VisibilityOffOutlinedIcon sx={{ fontSize: '16px' }} />}
                    </IconButton>
                  }
                />
              </Box>

              <Box sx={{ mt: 3.5, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1.5, flexWrap: 'wrap' }}>
                <Button
                  variant="outlined"
                  disabled={testing}
                  startIcon={testing ? <CircularProgress size={14} color="inherit" /> : null}
                  onClick={handleTestEmail}
                  sx={{ height: '40px', px: 3, borderRadius: '8px', borderColor: PRIMARY, color: PRIMARY, textTransform: 'none', fontSize: '14px', fontWeight: 650, ...fontStyle, '&:hover': { borderColor: PRIMARY_DARK, backgroundColor: `${PRIMARY}10` } }}
                >
                  Test email
                </Button>
                <Button
                  type="submit"
                  variant="contained"
                  disableElevation
                  disabled={saving}
                  startIcon={saving ? <CircularProgress size={14} color="inherit" /> : null}
                  sx={{ height: '40px', px: 4, borderRadius: '8px', backgroundColor: PRIMARY, color: '#ffffff', textTransform: 'none', fontSize: '14px', fontWeight: 650, ...fontStyle, '&:hover': { backgroundColor: PRIMARY_DARK } }}
                >
                  {saving ? 'Saving...' : 'Save'}
                </Button>
              </Box>
            </Paper>
          </Box>
        )}

        {activeTab === 1 && (
          <>
            <DataTable
              columns={[
                { label: 'Name', render: (item) => item.name },
                { label: 'Title', hideOnSmall: true, render: (item) => item.subject || '-' }
              ]}
              sub={(item) => item.subject}
              rows={filteredTemplates.slice(safePage * rowsPerPage, (safePage + 1) * rowsPerPage)}
              empty="No email notification templates configured."
              actions={(item) => [
                ['Send', PRIMARY, handleSendTemplateNow],
                ['Edit', EDIT_COLOR, handleOpenEditTemplate],
                ...(APPROVED_EMAIL_TEMPLATE_IDS.has(item.id) ? [] : [['Delete', DELETE_COLOR, handleDeleteTemplate]])
              ]}
            />
            <Pager page={safePage} setPage={setPage} rowsPerPage={rowsPerPage} setRowsPerPage={setRowsPerPage} total={filteredTemplates.length} />
          </>
        )}
      </PageBody>

      <Dialog
        open={templateModalOpen}
        onClose={(_, reason) => {
          if (reason === 'backdropClick' || reason === 'escapeKeyDown') return;
          setTemplateModalOpen(false);
        }}
        disableEscapeKeyDown
        maxWidth="lg"
        fullWidth
        fullScreen={smallScreen}
        slotProps={{
          paper: {
            sx: {
              borderRadius: '14px',
              overflow: 'hidden',
              backgroundColor: SURFACE,
              boxShadow: '0 20px 40px rgba(15, 23, 42, 0.15)',
              border: `1.5px solid ${BORDER}`,
              m: smallScreen ? 0 : 3,
              width: smallScreen ? '100%' : 'calc(100% - 48px)',
              height: smallScreen ? '100%' : 'min(820px, calc(100% - 48px))',
              maxHeight: smallScreen ? '100%' : 'calc(100% - 48px)',
              ...(smallScreen && { borderRadius: 0, border: 'none' }),
              ...fontStyle
            }
          }
        }}
      >
        <DialogTitle sx={{ margin: 0, padding: '14px 18px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: SURFACE, borderBottom: `1.5px solid ${BORDER}`, ...fontStyle }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <MarkEmailReadOutlinedIcon sx={{ color: PRIMARY, fontSize: '18px' }} />
            <Typography sx={{ fontWeight: '650 !important', fontSize: '14px !important', color: TEXT, ...fontStyle }}>
              {activeTemplate ? 'Edit Event / System Email Template' : 'Add Event Email Template'}
            </Typography>
          </Box>
          <IconButton onClick={() => setTemplateModalOpen(false)} size="small" sx={{ color: TEXT_SECONDARY, p: '4px' }}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>

        <DialogContent
          sx={{
            padding: { xs: '16px !important', sm: '20px 24px !important' },
            display: 'grid',
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' },
            gridTemplateRows: { md: 'minmax(0, 1fr)' },
            gridAutoRows: 'max-content',
            alignContent: 'start',
            gap: 3,
            minHeight: 0,
            overflowY: { xs: 'auto', md: 'hidden' },
            backgroundColor: SURFACE,
            ...scrollableSx,
            ...fontStyle
          }}
        >
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0, minHeight: 0, overflowY: { md: 'auto' }, pr: { md: 0.5 }, ...scrollableSx }}>
            <Box>
              <Typography sx={{ fontWeight: '650 !important', fontSize: '12px', color: TEXT_SECONDARY, mb: 0.6, ...fontStyle }}>
                Template Identifier Name (e.g. account_created, expiring_device, report, expiring_user)
              </Typography>
              <TextField size="small" fullWidth value={tplName} error={triedSave && !tplName.trim()} helperText={triedSave && !tplName.trim() ? 'Enter a template name.' : ''} onChange={(e) => setTplName(e.target.value)} placeholder="account_created" slotProps={{ htmlInput: { 'aria-label': 'Template name' } }} sx={inputSx} />
            </Box>

            <Box>
              <Typography sx={{ fontWeight: '650 !important', fontSize: '12px', color: TEXT_SECONDARY, mb: 0.6, ...fontStyle }}>
                Subject Line (Max 250 characters)
              </Typography>
              <TextField size="small" fullWidth value={tplSubject} onChange={(e) => setTplSubject(e.target.value)} placeholder="Example: Account created" slotProps={{ htmlInput: { maxLength: 250, 'aria-label': 'Subject line' } }} sx={inputSx} />
            </Box>

            <Box>
              <Typography sx={{ fontWeight: '650 !important', fontSize: '12px', color: TEXT_SECONDARY, mb: 0.6, ...fontStyle }}>
                Message Body
              </Typography>
              <TextField size="small" fullWidth multiline minRows={12} maxRows={20} value={tplContent} error={triedSave && !tplContent.trim()} helperText={triedSave && !tplContent.trim() ? 'Enter the message.' : ''} onChange={(e) => setTplContent(e.target.value)} slotProps={{ htmlInput: { maxLength: MAX_CONTENT_LENGTH, 'aria-label': 'Message body' } }} sx={{ ...inputSx, '& textarea': { ...inputSx['& input, & textarea'], padding: '4px 0', lineHeight: 1.7 } }} />
              <Typography sx={{ mt: 0.6, fontSize: '10.5px', lineHeight: 1.6, color: TEXT_SECONDARY, overflowWrap: 'anywhere', ...fontStyle }}>
                - list · [event] [alert_title] [device.name] [driver] [geofence] [address] [latitude] [longitude] [course] [speed] [time] [period] [email] [expiration_date] [logo]
              </Typography>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: { xs: '480px', md: 0 } }}>
            <Typography sx={{ fontWeight: '650 !important', fontSize: '12px', color: TEXT_SECONDARY, mb: 0.6, ...fontStyle }}>
              Live Preview
            </Typography>
            <Box sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', border: `1.5px solid ${BORDER}`, borderRadius: '8px', overflow: 'hidden', backgroundColor: '#ffffff' }}>
              <Box sx={{ px: 3, py: 1.5, borderBottom: `1.5px solid ${BORDER}`, backgroundColor: SURFACE_SOFT }}>
                <Typography sx={{ fontSize: '13px', fontWeight: 650, color: TEXT, overflowWrap: 'anywhere', ...fontStyle }}>
                  {previewEmail?.subject}
                </Typography>
              </Box>
              <iframe
                title="Email preview"
                sandbox="allow-popups"
                srcDoc={`<!doctype html><html><head><meta charset="utf-8"><base target="_blank"></head><body style="margin:0;">${previewEmail?.body || ''}</body></html>`}
                style={{ flex: 1, width: '100%', border: 0, backgroundColor: '#ffffff' }}
              />
            </Box>
          </Box>
        </DialogContent>

        <DialogActions sx={{ padding: '12px 18px', backgroundColor: SURFACE, borderTop: `1.5px solid ${BORDER}`, gap: 1 }}>
          <Button
            onClick={() => setTemplateModalOpen(false)}
            variant="outlined"
            sx={{
              borderRadius: '8px',
              color: TEXT_SECONDARY,
              borderColor: BORDER,
              textTransform: 'none',
              fontWeight: 650,
              fontSize: '12px',
              height: '32px',
              px: 2,
              ...fontStyle,
              '&:hover': { borderColor: TEXT_MUTED, backgroundColor: SURFACE_SOFT }
            }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSaveTemplate}
            variant="contained"
            disableElevation
            sx={{
              borderRadius: '8px',
              backgroundColor: PRIMARY,
              color: '#ffffff',
              textTransform: 'none',
              fontWeight: 650,
              fontSize: '12px',
              height: '32px',
              px: 2.5,
              boxShadow: 'none',
              ...fontStyle,
              '&:hover': { backgroundColor: PRIMARY_DARK }
            }}
          >
            {activeTemplate ? 'Update Template' : 'Save Template'}
          </Button>
        </DialogActions>
      </Dialog>
    </PageShell>
  );
}