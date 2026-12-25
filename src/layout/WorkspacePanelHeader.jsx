
import React, { memo } from 'react';

import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import SearchIcon from '@mui/icons-material/Search';
import FilterAltIcon from '@mui/icons-material/FilterAlt';
import MenuIcon from '@mui/icons-material/Menu';
import AddIcon from '@mui/icons-material/Add';

const PRIMARY = 'var(--tl-btn-accent, var(--tl-accent, #20AAB2))';
const TEXT = 'var(--tl-text-primary, #202B38)';
const MUTED = 'var(--tl-text-secondary, #64748B)';
const LINE = 'var(--tl-border, #E7EAEE)';
const SOFT = 'var(--tl-surface-soft, #F5F8FA)';
const SURFACE = 'var(--tl-surface, #FFFFFF)';

const injectStyle = (id, css) => {
  if (
    typeof document === 'undefined' ||
    document.getElementById(id)
  ) {
    return;
  }

  const element = document.createElement('style');
  element.id = id;
  element.textContent = css;
  document.head.appendChild(element);
};

injectStyle(
  'tl-panel-header-css-v5',
  `
  .tl-ph {
    padding: 12px 14px 10px;
    flex: none;
    background: var(--tl-surface, #FFFFFF);
    font-family: var(--tl-font-sans, Inter, Arial, sans-serif);
  }

  .tl-ph-row {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .tl-ph-btn {
    width: 36px;
    height: 36px;
    flex: none;
    border: 1px solid var(--tl-border, #E7EAEE);
    border-radius: 10px;
    background: var(--tl-surface, #FFFFFF);
    color: var(--tl-text-secondary, #64748B);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    padding: 0;
  }

  .tl-ph-btn:hover {
    background: var(--tl-surface-soft, #F5F8FA);
  }

  .tl-ph-btn:focus-visible,
  .tl-ph-add:focus-visible,
  .tl-ph-filter:focus-visible {
    outline: 2px solid var(--tl-btn-accent, var(--tl-accent, #20AAB2));
    outline-offset: 2px;
  }

  .tl-ph-title {
    flex: 1;
    min-width: 0;
    font-size: 16px;
    font-weight: 600;
    color: var(--tl-text-primary, #202B38);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .tl-ph-search {
    flex: 1 1 auto;
    width: auto;
    min-width: 0;
    height: 36px;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 0 8px 0 12px;
    box-sizing: border-box;
    border: 1px solid var(--tl-border, #E7EAEE);
    border-radius: 24px;
    background: var(--tl-surface-soft, #F5F8FA);
  }

  .tl-ph-search:focus-within {
    border-color: var(--tl-btn-accent, var(--tl-accent, #20AAB2));
  }

  .tl-ph-search input {
    flex: 1;
    min-width: 0;
    border: 0;
    outline: 0;
    background: transparent;
    font: inherit;
    font-size: 13px;
    color: var(--tl-text-primary, #202B38);
  }

  .tl-ph-add {
    width: 48px;
    height: 36px;
    flex: none;
    border: 0;
    border-radius: 10px;
    background: var(--tl-btn-accent, var(--tl-accent, #20AAB2));
    color: #FFFFFF;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    padding: 0;
  }

  .tl-ph-add:hover {
    opacity: .9;
  }

  .tl-ph-filter {
    border: 0;
    background: transparent;
    display: flex;
    align-items: center;
    padding: 4px;
    cursor: pointer;
  }

  @media(max-width: 420px) {
    .tl-ph {
      padding: 10px 10px 8px;
    }

    .tl-ph-row {
      gap: 7px;
    }
  }
  `
);

const WorkspacePanelHeader = ({
  title,
  icon,
  onBack,
  backLabel = 'Collapse panel',
  onMore,
  search,
  onSearchChange,
  onFilter,
  filterActive = false,
  filterLabel = 'Filter',
  onMenu,
  onAdd,
  addLabel = 'Add',
}) => (
  <div className="tl-ph">
    <div className="tl-ph-row">
      {onBack && (
        <button
          type="button"
          className="tl-ph-btn"
          onClick={onBack}
          aria-label={backLabel}
        >
          <ChevronLeftIcon sx={{ fontSize: 24 }} />
        </button>
      )}

      {icon && (
        <span
          style={{
            color: PRIMARY,
            display: 'flex',
            flexShrink: 0,
          }}
        >
          {icon}
        </span>
      )}

      <span className="tl-ph-title">
        {title}
      </span>

      {onMore && (
        <button
          type="button"
          className="tl-ph-btn"
          onClick={onMore}
          aria-label="More"
        >
          <MoreVertIcon sx={{ fontSize: 20 }} />
        </button>
      )}
    </div>

    {(onSearchChange || onMenu || onAdd) && (
      <div
        className="tl-ph-row"
        style={{
          gap: 8,
          marginTop: 10,
        }}
      >
        {onSearchChange && (
          <label className="tl-ph-search">
            <SearchIcon
              sx={{
                fontSize: 18,
                color: MUTED,
                flexShrink: 0,
              }}
            />

            <input
              value={search ?? ''}
              onChange={(event) =>
                onSearchChange(event.target.value)
              }
              placeholder="Search"
              aria-label="Search"
            />

            {onFilter && (
              <button
                type="button"
                className="tl-ph-filter"
                onClick={onFilter}
                aria-label={filterLabel}
                aria-pressed={filterActive}
                style={{
                  color: filterActive ? PRIMARY : MUTED,
                }}
              >
                <FilterAltIcon sx={{ fontSize: 20 }} />
              </button>
            )}
          </label>
        )}

        {onMenu && (
          <button
            type="button"
            className="tl-ph-btn"
            onClick={onMenu}
            aria-label="Menu"
            style={{
              width: 48,
              height: 36,
              color: PRIMARY,
            }}
          >
            <MenuIcon sx={{ fontSize: 20 }} />
          </button>
        )}

        {onAdd && (
          <button
            type="button"
            className="tl-ph-add"
            onClick={onAdd}
            aria-label={addLabel}
            title={addLabel}
          >
            <AddIcon sx={{ fontSize: 24 }} />
          </button>
        )}
      </div>
    )}
  </div>
);

export default memo(WorkspacePanelHeader);
