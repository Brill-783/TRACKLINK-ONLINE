
import React from 'react';
import {
  Box,
  Button,
  InputBase,
  MenuItem,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';

import AddIcon from '@mui/icons-material/Add';
import SearchIcon from '@mui/icons-material/Search';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import FacebookIcon from '@mui/icons-material/Facebook';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';

const PRIMARY = 'var(--tl-btn-accent, var(--tl-accent, #20AAB2))';
const TEXT = 'var(--tl-text-primary, #2B3240)';
const MUTED = 'var(--tl-text-secondary, #6B7485)';
const LINE = 'var(--tl-border, #E3E7EC)';
const SOFT = 'var(--tl-surface-soft, #F2F4F7)';
const SURFACE = 'var(--tl-surface, #FFFFFF)';

const font = {
  fontFamily: 'var(--tl-font-sans, Inter, Arial, sans-serif)',
};

const side = {
  xs: '12px',
  sm: '18px',
};

export function PageShell({
  icon: Icon,
  title,
  subtitle,
  action,
  footer,
  children,
}) {
  return (
    <Box
      sx={{
        height: '100%',
        width: '100%',
        minWidth: 0,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: SURFACE,
        boxSizing: 'border-box',
        overflow: 'hidden',
        ...font,
      }}
    >
      <Box
        sx={{
          flexShrink: 0,
          minHeight: 54,
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          px: side,
          py: '6px',
          boxSizing: 'border-box',
          borderBottom: `1px solid ${LINE}`,
          backgroundColor: SURFACE,
        }}
      >
        {Icon && (
          <Icon
            sx={{
              fontSize: 19,
              color: PRIMARY,
              flexShrink: 0,
            }}
          />
        )}

        <Box sx={{ minWidth: 0 }}>
          <Typography
            component="h1"
            noWrap
            sx={{
              fontSize: '15px',
              lineHeight: 1.25,
              fontWeight: 600,
              color: TEXT,
              ...font,
            }}
          >
            {title}
          </Typography>

          {subtitle && (
            <Typography
              noWrap
              sx={{
                fontSize: '12px',
                lineHeight: 1.25,
                color: MUTED,
                ...font,
              }}
            >
              {subtitle}
            </Typography>
          )}
        </Box>

        {action && (
          <Box
            sx={{
              ml: 'auto',
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              gap: 1,
            }}
          >
            {action}
          </Box>
        )}
      </Box>

      {children}
      {footer}
    </Box>
  );
}

export function Toolbar({
  search,
  onSearch,
  placeholder = 'Search',
  onAdd,
  addLabel = 'Add',
  children,
}) {
  return (
    <Box
      sx={{
        flexShrink: 0,
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 1,
        px: side,
        py: '10px',
        boxSizing: 'border-box',
        borderBottom: `1px solid ${LINE}`,
        backgroundColor: SURFACE,
      }}
    >
      {onSearch && (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            flex: {
              xs: '1 1 160px',
              sm: '0 1 280px',
            },
            minWidth: 0,
            height: 36,
            px: 1.75,
            boxSizing: 'border-box',
            borderRadius: '999px',
            backgroundColor: SOFT,
            border: `1px solid ${LINE}`,
            '&:focus-within': {
              borderColor: PRIMARY,
            },
          }}
        >
          <SearchIcon
            sx={{
              fontSize: 17,
              color: MUTED,
              mr: 1,
              flexShrink: 0,
            }}
          />

          <InputBase
            value={search ?? ''}
            onChange={(event) => onSearch(event.target.value)}
            placeholder={placeholder}
            inputProps={{
              'aria-label': placeholder,
            }}
            sx={{
              flex: 1,
              minWidth: 0,
              fontSize: {
                xs: 16,
                sm: 13,
              },
              color: TEXT,
              ...font,
            }}
          />
        </Box>
      )}

      {children}

      <Box sx={{ flex: 1 }} />

      {onAdd && (
        <Button
          type="button"
          onClick={onAdd}
          aria-label={addLabel}
          title={addLabel}
          sx={{
            flexShrink: 0,
            minWidth: 0,
            width: 56,
            height: 38,
            borderRadius: '8px',
            backgroundColor: PRIMARY,
            color: '#FFFFFF',
            '&:hover': {
              backgroundColor: PRIMARY,
              opacity: 0.9,
            },
          }}
        >
          <AddIcon />
        </Button>
      )}
    </Box>
  );
}

export function PageTabs({
  tabs = [],
  value,
  onChange,
}) {
  return (
    <Box
      sx={{
        flexShrink: 0,
        display: 'flex',
        gap: '4px',
        px: side,
        pt: '8px',
        overflowX: 'auto',
        overflowY: 'hidden',
        boxSizing: 'border-box',
        borderBottom: `1px solid ${LINE}`,
        backgroundColor: SURFACE,
        scrollbarWidth: 'none',
        '&::-webkit-scrollbar': {
          display: 'none',
        },
      }}
    >
      {tabs.map((tab) => {
        const active = tab.value === value;

        return (
          <Button
            key={tab.value}
            type="button"
            onClick={() => onChange?.(tab.value)}
            sx={{
              flexShrink: 0,
              minWidth: 0,
              px: '12px',
              py: '7px',
              borderRadius: '8px 8px 0 0',
              fontSize: 13,
              fontWeight: active ? 600 : 500,
              textTransform: 'none',
              whiteSpace: 'nowrap',
              color: active ? PRIMARY : MUTED,
              borderBottom: `2px solid ${
                active ? PRIMARY : 'transparent'
              }`,
              ...font,
            }}
          >
            {tab.label}
          </Button>
        );
      })}
    </Box>
  );
}

export function DataTable({
  columns = [],
  rows = [],
  rowKey = (row) => row?.id,
  sub,
  actions,
  actionsHeader,
  onRowClick,
  isSelected,
  loading = false,
  empty = 'No records found',
}) {
  const safeColumns = Array.isArray(columns) ? columns : [];
  const safeRows = Array.isArray(rows) ? rows : [];

  const cell = {
    px: side,
    borderBottom: `1px solid ${LINE}`,
    fontSize: 13,
    color: TEXT,
    overflowWrap: 'anywhere',
    ...font,
  };

  const hide = (column) =>
    column?.hideOnSmall
      ? {
          display: {
            xs: 'none',
            md: 'table-cell',
          },
        }
      : null;

  return (
    <Box
      sx={{
        width: '100%',
        minWidth: 0,
        overflowX: 'auto',
        overflowY: 'auto',
        flex: 1,
      }}
    >
      <Table
        stickyHeader
        size="small"
        sx={{
          minWidth: {
            xs: 0,
            md: 560,
          },
        }}
      >
        <TableHead>
          <TableRow>
            {safeColumns.map((column) => (
              <TableCell
                key={column.key || column.label}
                sx={{
                  ...cell,
                  ...hide(column),
                  py: '8px',
                  fontWeight: 600,
                  backgroundColor: SURFACE,
                  whiteSpace: 'nowrap',
                }}
              >
                {column.label}
              </TableCell>
            ))}

            {actions && (
              <TableCell
                align="right"
                sx={{
                  ...cell,
                  width: '1%',
                  backgroundColor: SURFACE,
                  whiteSpace: 'nowrap',
                }}
              >
                {actionsHeader}
              </TableCell>
            )}
          </TableRow>
        </TableHead>

        <TableBody>
          {loading || safeRows.length === 0 ? (
            <TableRow>
              <TableCell
                colSpan={safeColumns.length + (actions ? 1 : 0)}
                align="center"
                sx={{
                  ...cell,
                  py: 4,
                  color: MUTED,
                }}
              >
                {loading ? 'Loading...' : empty}
              </TableCell>
            </TableRow>
          ) : (
            safeRows.map((row, rowIndex) => (
              <TableRow
                key={rowKey(row) ?? rowIndex}
                hover
                selected={isSelected?.(row) || false}
                onClick={
                  onRowClick
                    ? () => onRowClick(row)
                    : undefined
                }
                sx={
                  onRowClick
                    ? { cursor: 'pointer' }
                    : undefined
                }
              >
                {safeColumns.map((column, index) => (
                  <TableCell
                    key={column.key || column.label}
                    sx={{
                      ...cell,
                      ...hide(column),
                      py: '7px',
                    }}
                  >
                    {column.render
                      ? column.render(row)
                      : null}

                    {index === 0 && sub && (
                      <Box
                        sx={{
                          display: {
                            xs: 'block',
                            md: 'none',
                          },
                          fontSize: 12,
                          color: MUTED,
                        }}
                      >
                        {sub(row)}
                      </Box>
                    )}
                  </TableCell>
                ))}

                {actions && (
                  <TableCell
                    align="right"
                    sx={{
                      ...cell,
                      py: '3px',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {(actions(row) || []).map(
                      ([label, color, onClick]) => (
                        <Button
                          key={label}
                          type="button"
                          size="small"
                          onClick={(event) => {
                            event.stopPropagation();
                            onClick?.(row);
                          }}
                          sx={{
                            minWidth: 0,
                            px: {
                              xs: 0.75,
                              sm: 1.25,
                            },
                            fontSize: 13,
                            fontWeight: 600,
                            textTransform: 'none',
                            color: color || PRIMARY,
                            ...font,
                          }}
                        >
                          {label}
                        </Button>
                      )
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </Box>
  );
}

export function PageFooter({
  left,
  children,
}) {
  return (
    <Box
      sx={{
        flexShrink: 0,
        minHeight: 48,
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 1,
        px: side,
        py: '8px',
        boxSizing: 'border-box',
        borderTop: `1px solid ${LINE}`,
        backgroundColor: SURFACE,
        fontSize: 13,
        color: MUTED,
        paddingBottom: 'calc(8px + env(safe-area-inset-bottom, 0px))',
        ...font,
      }}
    >
      {left && (
        <Box
          sx={{
            minWidth: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {left}
        </Box>
      )}

      <Box sx={{ flex: 1 }} />

      {children}
    </Box>
  );
}

export function BrandFooter({
  isAdmin = false,
  serverAddress,
  children,
}) {
  const host =
    serverAddress ||
    (typeof window !== 'undefined'
      ? window.location.hostname
      : '');

  const iconSx = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: 28,
    height: 28,
    borderRadius: '8px',
    border: `1px solid ${LINE}`,
    color: PRIMARY,
    textDecoration: 'none',
    flexShrink: 0,
  };

  return (
    <PageFooter
      left={
        isAdmin ? (
          <span>
            Server:{' '}
            <strong style={{ color: TEXT }}>
              {host}
            </strong>
          </span>
        ) : (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <span>TrackLink Your Trusted GPS Partner.</span>

            <a
              href="https://web.facebook.com/TrackLink.Secure.Limited"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="TrackLink on Facebook"
              title="Facebook"
              style={iconSx}
            >
              <FacebookIcon sx={{ fontSize: 17 }} />
            </a>

            <a
              href="https://wa.me/260573155118"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="TrackLink on WhatsApp"
              title="WhatsApp"
              style={iconSx}
            >
              <WhatsAppIcon sx={{ fontSize: 17 }} />
            </a>
          </span>
        )
      }
    >
      {children}
    </PageFooter>
  );
}

export function Pager({
  page = 0,
  setPage,
  rowsPerPage = 10,
  setRowsPerPage,
  total = 0,
}) {
  const safeRowsPerPage = Math.max(
    1,
    Number(rowsPerPage) || 10
  );

  const safeTotal = Math.max(
    0,
    Number(total) || 0
  );

  const safePage = Math.min(
    Math.max(0, Number(page) || 0),
    Math.max(0, Math.ceil(safeTotal / safeRowsPerPage) - 1)
  );

  const last = Math.max(
    0,
    Math.ceil(safeTotal / safeRowsPerPage) - 1
  );

  const from =
    safeTotal === 0
      ? 0
      : safePage * safeRowsPerPage + 1;

  const to = Math.min(
    safeTotal,
    (safePage + 1) * safeRowsPerPage
  );

  const arrow = {
    minWidth: 30,
    height: 28,
    color: MUTED,
  };

  return (
    <Box
      sx={{
        flexShrink: 0,
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 1,
        px: side,
        py: '8px',
        boxSizing: 'border-box',
        borderTop: `1px solid ${LINE}`,
        backgroundColor: SURFACE,
        fontSize: 13,
        color: TEXT,
        paddingBottom: 'calc(8px + env(safe-area-inset-bottom, 0px))',
        ...font,
      }}
    >
      <span style={{ color: MUTED }}>
        {from}–{to} of {safeTotal}
      </span>

      <Box sx={{ flex: 1 }} />

      <span>Rows per page</span>

      <Select
        size="small"
        value={safeRowsPerPage}
        onChange={(event) => {
          setRowsPerPage?.(Number(event.target.value));
          setPage?.(0);
        }}
        inputProps={{
          'aria-label': 'Rows per page',
        }}
        sx={{
          height: 30,
          fontSize: 13,
          borderRadius: '10px',
          '& fieldset': {
            borderColor: LINE,
          },
          ...font,
        }}
      >
        {[10, 20, 50, 100].map((number) => (
          <MenuItem
            key={number}
            value={number}
            sx={{
              fontSize: 13,
              ...font,
            }}
          >
            {number}
          </MenuItem>
        ))}
      </Select>

      <Button
        type="button"
        aria-label="Previous page"
        disabled={safePage <= 0}
        onClick={() => setPage?.(safePage - 1)}
        sx={arrow}
      >
        <ChevronLeftIcon fontSize="small" />
      </Button>

      <Box
        sx={{
          minWidth: 28,
          height: 28,
          display: 'grid',
          placeItems: 'center',
          border: `1px solid ${LINE}`,
          borderRadius: '8px',
        }}
      >
        {safePage + 1}
      </Box>

      <Button
        type="button"
        aria-label="Next page"
        disabled={safePage >= last}
        onClick={() => setPage?.(safePage + 1)}
        sx={arrow}
      >
        <ChevronRightIcon fontSize="small" />
      </Button>
    </Box>
  );
}

export function PageBody({
  children,
  padded = false,
}) {
  return (
    <Box
      sx={{
        flex: '1 1 auto',
        minHeight: 0,
        minWidth: 0,
        overflow: 'auto',
        boxSizing: 'border-box',
        ...(padded
          ? {
              px: side,
              py: '14px',
            }
          : null),
        ...font,
      }}
    >
      {children}
    </Box>
  );
}

export const EDIT_COLOR = '#15803D';
export const DELETE_COLOR = '#DC2626';
