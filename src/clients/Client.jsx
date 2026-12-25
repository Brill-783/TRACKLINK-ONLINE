import React, { memo, useRef } from 'react';
import {
  Box, Checkbox, IconButton, ListItemIcon, ListItemText, Menu, MenuItem, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TableSortLabel, Typography,
} from '@mui/material';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import LoginIcon from '@mui/icons-material/Login';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import CloseIcon from '@mui/icons-material/Close';
import ViewColumnOutlinedIcon from '@mui/icons-material/ViewColumnOutlined';
import CheckIcon from '@mui/icons-material/Check';
import { formatDateTime, formatExpiration, getGroup, getStatus, resolveLastLoginDate } from './clientUtils';
import { getCapabilities } from './clientPolicy';

const firstLetter = (user) => String(user.name || user.email || '?').trim().charAt(0).toUpperCase();

const STATUS_STYLES = {
  success: {
    bgcolor: '#28a745',
    border: '#28a745',
    color: '#ffffff',
  },
  warning: {
    bgcolor: '#f59f00',
    border: '#f59f00',
    color: '#ffffff',
  },
  error: {
    bgcolor: '#dc3545',
    border: '#dc3545',
    color: '#ffffff',
  },
};

export const StatusChip = memo(({ user }) => {
  const { label, color } = getStatus(user);
  const style = STATUS_STYLES[color] || STATUS_STYLES.success;

  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: 22,
        px: 1.125,
        borderRadius: '4px',
        border: '1px solid',
        borderColor: style.border,
        bgcolor: style.bgcolor,
        color: style.color,
        fontSize: 11.5,
        fontWeight: 600,
        lineHeight: 1,
        letterSpacing: '0.01em',
        whiteSpace: 'nowrap',
        userSelect: 'none',
      }}
    >
      {label}
    </Box>
  );
});

/** Round initial. On phones, tapping it selects the client (shows a check mark). */
const UserAvatar = ({ user, size = 34, selected = false, onClick }) => (
  <Box
    component={onClick ? 'button' : 'span'}
    type={onClick ? 'button' : undefined}
    onClick={onClick}
    aria-label={onClick ? `Select ${user.email}` : undefined}
    aria-pressed={onClick ? selected : undefined}
    sx={(theme) => ({
      width: size,
      height: size,
      flexShrink: 0,
      p: 0,
      border: 0,
      borderRadius: '50%',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: 'inherit',
      fontSize: size * 0.4,
      fontWeight: 700,
      cursor: onClick ? 'pointer' : 'default',
      color: selected ? 'primary.contrastText' : 'primary.main',
      bgcolor: selected ? 'primary.main' : `${theme.palette.primary.main}24`,
      transition: 'background-color 120ms ease',
    })}
  >
    {selected ? <CheckIcon sx={{ fontSize: size * 0.55 }} /> : firstLetter(user)}
  </Box>
);

/** The ⋮ button. The menu itself is rendered once by the page (see ClientMenu). */
const MoreButton = ({ user, onMenu }) => (
  <IconButton
    size="small"
    aria-label={`Actions for ${user.name || user.email}`}
    aria-haspopup="menu"
    onClick={(e) => onMenu(e.currentTarget, user)}
    sx={{ color: 'text.secondary' }}
  >
    <MoreVertIcon fontSize="small" />
  </IconButton>
);

/** Login as / Edit / Delete, shared by the table and the phone cards. What is enabled comes from clientPolicy. */
export const ClientMenu = memo(({ menu, currentUser, onClose, onLogin, onEdit, onDelete }) => {
  // keep the last client while the menu fades out, so items do not flicker
  const lastRef = useRef(null);
  if (menu) lastRef.current = menu;
  const shown = menu || lastRef.current;
  const user = shown?.user;
  const caps = user ? getCapabilities(currentUser, user) : null;

  const run = (action) => () => {
    const target = user;
    onClose?.();
    if (target) action?.(target);
  };

  const label = {
    '& .MuiListItemText-primary': { fontSize: 13.5, fontWeight: 500 },
    '& .MuiListItemText-secondary': { fontSize: 11.5 },
  };

  return (
    <Menu
      anchorEl={shown?.anchor}
      open={Boolean(menu)}
      onClose={onClose}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      slotProps={{
        paper: {
          sx: {
            minWidth: 200,
            borderRadius: '10px',
            mt: 0.5,
            boxShadow: '0 10px 28px rgba(16, 24, 40, 0.16)',
          },
        },
      }}
    >
      <MenuItem dense disabled={!caps?.canLogin} onClick={run(onLogin)} sx={{ py: 1 }}>
        <ListItemIcon><LoginIcon fontSize="small" /></ListItemIcon>
        <ListItemText primary="Login as user" secondary={caps?.reasons.login || undefined} sx={label} />
      </MenuItem>
      <MenuItem dense disabled={!caps?.canEdit} onClick={run(onEdit)} sx={{ py: 1 }}>
        <ListItemIcon><EditOutlinedIcon fontSize="small" /></ListItemIcon>
        <ListItemText primary="Edit" secondary={caps?.reasons.edit || undefined} sx={label} />
      </MenuItem>
      <MenuItem dense disabled={!caps?.canDelete} onClick={run(onDelete)} sx={{ py: 1, color: caps?.canDelete ? 'error.main' : undefined }}>
        <ListItemIcon sx={{ color: 'inherit' }}><CloseIcon fontSize="small" /></ListItemIcon>
        <ListItemText primary="Delete" secondary={caps?.reasons.delete || undefined} sx={label} />
      </MenuItem>
    </Menu>
  );
});

/* ---------------------------------- phone / narrow: cards ---------------------------------- */

export const ClientCards = memo(({ users, context, selected, onSelect, onMenu, onEdit }) => (
  <Box
    sx={{
      display: 'grid',
      gridTemplateColumns: { xs: '1fr', sm: 'repeat(auto-fill, minmax(340px, 1fr))' },
      gap: 1,
      p: { xs: 1, sm: 1.5 },
      alignContent: 'start',
    }}
  >
    {users.map((user) => {
      const isSelected = selected.has(user.id);
      const units = context.devices[user.id]?.length ?? 0;
      const expires = user.expirationTime ? formatExpiration(user).split(' ')[0] : null;
      const lastLoginDate = resolveLastLoginDate(user.id, context);
      const lastLoginText = lastLoginDate ? formatDateTime(lastLoginDate) : '-';

      return (
        <Box
          key={user.id}
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.25,
            p: 1.25,
            minWidth: 0,
            border: 1,
            borderColor: isSelected ? 'primary.main' : 'divider',
            borderRadius: '10px',
            bgcolor: 'background.paper',
            transition: 'border-color 120ms ease',
          }}
        >
          <UserAvatar user={user} selected={isSelected} onClick={() => onSelect?.(user.id)} />

          <Box sx={{ flex: 1, minWidth: 0 }} onDoubleClick={() => onEdit?.(user)}>
            <Typography noWrap sx={{ fontSize: 14, fontWeight: 600, lineHeight: 1.3 }}>
              {user.name || user.email}
            </Typography>
            {user.name && (
              <Typography noWrap sx={{ fontSize: 12.5, color: 'text.secondary', lineHeight: 1.3 }}>
                {user.email}
              </Typography>
            )}
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 1, rowGap: 0.5, mt: 0.75 }}>
              <StatusChip user={user} />
              <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>
                {getGroup(user)} · {units} unit{units === 1 ? '' : 's'}
                {expires ? ` · exp. ${expires}` : ''}
              </Typography>
            </Box>
            <Typography
              noWrap
              sx={{
                fontSize: 11.5,
                color: 'text.secondary',
                lineHeight: 1.35,
                mt: 0.5,
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              Last login: {lastLoginText}
            </Typography>
          </Box>

          <MoreButton user={user} onMenu={onMenu} />
        </Box>
      );
    })}
  </Box>
));

/* ---------------------------------- desktop: table ---------------------------------- */

const headCellSx = {
  py: 1,
  bgcolor: 'background.paper',
  color: 'text.secondary',
  fontSize: 12,
  fontWeight: 600,
  letterSpacing: '0.02em',
  whiteSpace: 'nowrap',
  borderBottom: 1,
  borderColor: 'divider',
};

export const ClientTable = memo(({ users, columns, context, selected, onSelect, onSelectAll, sort, onSort, onColumns, onMore, onMenu, onEdit }) => {
  const count = users.filter((u) => selected.has(u.id)).length;

  return (
    <TableContainer sx={{ height: '100%', overscrollBehavior: 'contain' }}>
      <Table stickyHeader size="small" sx={{ minWidth: 640, '& td': { fontSize: 13.5, borderColor: 'divider' } }}>
        <TableHead>
          <TableRow>
            <TableCell padding="checkbox" sx={headCellSx}>
              <Checkbox size="small" checked={users.length > 0 && count === users.length} indeterminate={count > 0 && count < users.length} onChange={onSelectAll} slotProps={{ input: { 'aria-label': 'Select all' } }} />
            </TableCell>
            {columns.map((column) => (
              <TableCell key={column.key} sx={headCellSx} sortDirection={sort.key === column.key ? sort.direction : false}>
                <TableSortLabel active={sort.key === column.key} direction={sort.key === column.key ? sort.direction : 'asc'} onClick={() => onSort?.(column.key)}>
                  {column.label}
                </TableSortLabel>
              </TableCell>
            ))}
            <TableCell align="right" sx={{ ...headCellSx, position: 'sticky', right: 0, zIndex: 3, width: 56 }}>
              <IconButton size="small" aria-label="Choose columns" title="Choose columns" onClick={(e) => onColumns?.(e.currentTarget)}>
                <ViewColumnOutlinedIcon fontSize="small" />
              </IconButton>
            </TableCell>
          </TableRow>
        </TableHead>

        <TableBody>
          {users.map((user) => {
            const isSelected = selected.has(user.id);
            const deviceList = context.devices[user.id];

            return (
              <TableRow
                key={user.id}
                hover
                selected={isSelected}
                onDoubleClick={() => onEdit?.(user)}
                sx={{ '&:last-of-type td': { borderBottom: 0 } }}
              >
                <TableCell padding="checkbox">
                  <Checkbox size="small" checked={isSelected} onChange={() => onSelect?.(user.id)} slotProps={{ input: { 'aria-label': `Select ${user.email}` } }} />
                </TableCell>

                {columns.map((column) => {
                  let content;
                  if (column.key === 'active') {
                    content = <StatusChip user={user} />;
                  } else if (column.key === 'devices' && deviceList?.length) {
                    content = (
                      <Box
                        component="button"
                        type="button"
                        onClick={(e) => onMore?.(e.currentTarget, deviceList)}
                        sx={{ border: 0, background: 'none', p: 0, font: 'inherit', fontWeight: 600, color: 'primary.main', cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 3 }}
                      >
                        {deviceList.length}
                      </Box>
                    );
                  } else if (column.key === 'email') {
                    content = (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
                        <UserAvatar user={user} size={28} />
                        <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: 500 }}>{user.email}</Box>
                      </Box>
                    );
                  } else {
                    content = column.text(user, context);
                  }

                  return (
                    <TableCell key={column.key} sx={{ maxWidth: 300, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontVariantNumeric: 'tabular-nums' }}>
                      {content}
                    </TableCell>
                  );
                })}

                <TableCell align="right" sx={{ position: 'sticky', right: 0, bgcolor: 'background.paper', p: 0.5 }}>
                  <MoreButton user={user} onMenu={onMenu} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
});
