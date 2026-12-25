
import React, { memo, useCallback } from 'react';

const PRIMARY = 'var(--tl-btn-accent, var(--tl-accent, #20AAB2))';
const TEXT = 'var(--tl-text-primary, #202B38)';
const MUTED = 'var(--tl-text-secondary, #64748B)';
const LINE = 'var(--tl-border, #E7EAEE)';
const SURFACE = 'var(--tl-surface, #FFFFFF)';

const WorkspaceRow = ({
  title,
  subtitle,
  selected = false,
  onSelect,
}) => {
  const handleKeyDown = useCallback(
    (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        onSelect?.();
      }
    },
    [onSelect]
  );

  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onClick={onSelect}
      onKeyDown={handleKeyDown}
      style={{
        margin: '0 12px 8px',
        padding: '8px 10px',
        minHeight: 62,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        cursor: 'pointer',
        background: SURFACE,
        border: `1px solid ${selected ? PRIMARY : LINE}`,
        borderRadius: 12,
        boxShadow: 'none',
        fontFamily: 'inherit',
        outline: 'none',
        transition: 'border-color 120ms ease, background-color 120ms ease',
      }}
      onFocus={(event) => {
        event.currentTarget.style.outline = `2px solid ${PRIMARY}`;
        event.currentTarget.style.outlineOffset = '2px';
      }}
      onBlur={(event) => {
        event.currentTarget.style.outline = 'none';
      }}
    >
      <div
        style={{
          fontSize: 14,
          fontWeight: 700,
          color: TEXT,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {title}
      </div>

      {subtitle && (
        <div
          style={{
            fontSize: 12,
            color: MUTED,
            marginTop: 2,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {subtitle}
        </div>
      )}
    </div>
  );
};

export default memo(WorkspaceRow);
