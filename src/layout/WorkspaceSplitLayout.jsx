import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import { useLocation } from 'react-router-dom';

export const PANEL_GAP = 10;
export const STATUS_BAR_EVENT = 'tracklink:statusbar-height';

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
  'tl-split-layout-css-v8',
  `
  .tl-ws {
    position: relative;
    width: 100%;
    height: 100%;
    min-width: 0;
    min-height: 0;
    display: flex;
    overflow: hidden;
    font-family: var(--tl-font-sans, Inter, Arial, sans-serif);
    contain: layout paint;
    box-sizing: border-box;
  }

  .tl-ws-panel {
    position: relative;
    flex: 0 0 var(--w-sm);
    align-self: flex-start;
    height: auto;
    max-height: calc(100% - 20px);
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    overscroll-behavior: contain;
    background: var(--tl-surface, #FFFFFF);
    border: 1px solid var(--tl-border, #D9E1E8);
    border-radius: 12px;
    margin: 10px 0 10px 10px;
    box-shadow: none;
    contain: layout paint;
    pointer-events: auto;
    box-sizing: border-box;
  }

  /* Page content may shrink inside the panel and scroll. */
  .tl-ws-panel > *:not(.tl-ph) {
    min-height: 0 !important;
    overflow-y: auto;
  }

  .tl-ws-map {
    position: relative;
    flex: 1 1 0%;
    min-width: 0;
    min-height: 0;
    height: 100%;
    overflow: hidden;
    margin: 10px;
    border-radius: 12px;
    contain: layout paint;
    box-sizing: border-box;
  }

  .tl-ws-expand {
    position: absolute;
    top: 8px;
    left: 8px;
    z-index: 12;
    width: 34px;
    height: 34px;
    border-radius: 8px;
    background: var(--tl-surface, #FFFFFF);
    color: var(--tl-btn-accent, var(--tl-accent, #20AAB2));
    border: 1px solid var(--tl-border, #D9E1E8);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    padding: 0;
    pointer-events: auto;
  }

  .tl-ws-expand:hover {
    background: var(--tl-surface-soft, #F5F8FA);
  }

  .tl-ws-expand:focus-visible {
    outline: 2px solid var(--tl-btn-accent, var(--tl-accent, #20AAB2));
    outline-offset: 2px;
  }

  @media(min-width: 900px) {
    .tl-ws-panel {
      flex-basis: var(--w-md);
    }
  }

  @media(min-width: 1200px) {
    .tl-ws-panel {
      flex-basis: var(--w-lg);
    }
  }

  @media(min-width: 600px) and (max-width: 899px) {
    .tl-ws-panel {
      margin-bottom: calc(var(--tl-card-h, 0px) + 6px);
      max-height: calc(100% - var(--tl-card-h, 0px) - 16px);
    }
  }

  @media(max-width: 599px) {
    .tl-ws {
      flex-direction: column;
    }

    .tl-ws-panel {
      flex: 0 1 auto;
      width: calc(100% - 12px);
      height: auto;
      max-height: var(--tl-ws-panel-h, 55%);
      margin: 6px;
      border-radius: 10px;
    }

    .tl-ws-map {
      flex: 1 1 0%;
      height: auto;
      min-height: 0;
      margin: 0 6px 6px;
      border-radius: 10px;
    }
  }

  `
);

const DEFAULT_WIDTHS = {
  sm: 285,
  md: 315,
  lg: 335,
};

const safeWidth = (value, fallback) =>
  Math.max(260, Number(value) || fallback);

const WorkspaceSplitLayout = ({
  id = 'split-workspace',
  panelId = 'workspace-sidebar-panel',
  panelLabel = 'Side panel',
  panelWidth = DEFAULT_WIDTHS,
  collapsed: collapsedProp,
  defaultCollapsed = false,
  onToggleCollapse,
  onExpandPanel,
  expandLabel = 'Open panel',
  expandIcon,
  panel: panelProp,
  sidebar,
  mapPane,
  children,
}) => {
  const { pathname } = useLocation();

  const src = panelProp ?? sidebar;
  const controlled = collapsedProp !== undefined;

  const [innerCollapsed, setInnerCollapsed] =
    useState(defaultCollapsed);

  const [sbh, setSbh] = useState(0);

  const collapsed = controlled
    ? collapsedProp
    : innerCollapsed;

  const lastPath = useRef(pathname);

  useEffect(() => {
    if (lastPath.current === pathname) return;

    lastPath.current = pathname;

    if (!controlled) {
      setInnerCollapsed(false);
    }
  }, [pathname, controlled]);

  const collapse = useCallback(() => {
    onToggleCollapse?.(true);

    if (!controlled) {
      setInnerCollapsed(true);
    }
  }, [onToggleCollapse, controlled]);

  const expand = useCallback(() => {
    onExpandPanel?.();
    onToggleCollapse?.(false);

    if (!controlled) {
      setInnerCollapsed(false);
    }
  }, [onExpandPanel, onToggleCollapse, controlled]);

  const onHeightChange = useCallback((height) => {
    const next = Math.max(0, Number(height) || 0);

    setSbh((previous) =>
      previous === next ? previous : next
    );
  }, []);

  const lastSbh = useRef(0);

  useEffect(() => {
    if (lastSbh.current === sbh) return;

    lastSbh.current = sbh;

    window.dispatchEvent(
      new CustomEvent(STATUS_BAR_EVENT, {
        detail: {
          height: sbh,
        },
      })
    );
  }, [sbh]);

  const rootRef = useRef(null);
  const panelRef = useRef(null);
  const panelShown = Boolean(src) && !collapsed;

  /* When the panel ends above the status card, let the card use the full width. */
  useEffect(() => {
    const host = rootRef.current;
    if (!host) return undefined;

    const root = document.documentElement;
    const panel = panelRef.current;
    let frame = 0;

    const update = () => {
      const cardHeight =
        parseFloat(getComputedStyle(root).getPropertyValue('--tl-card-h')) || 0;
      const free = panel
        ? host.clientHeight - panel.offsetTop - panel.offsetHeight
        : host.clientHeight;

      if (window.innerWidth >= 900 && free >= cardHeight) {
        root.style.setProperty('--tl-card-left', '0px');
      } else {
        root.style.removeProperty('--tl-card-left');
      }
    };

    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };

    schedule();

    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
    observer?.observe(host);
    if (panel) observer?.observe(panel);
    window.addEventListener(STATUS_BAR_EVENT, schedule);

    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener(STATUS_BAR_EVENT, schedule);
      root.style.removeProperty('--tl-card-left');
    };
  }, [panelShown]);

  const hasMap = Boolean(mapPane);

  const wSm = panelWidth?.sm;
  const wMd = panelWidth?.md;
  const wLg = panelWidth?.lg;

  const style = useMemo(
    () => ({
      '--w-sm': `${safeWidth(wSm, DEFAULT_WIDTHS.sm)}px`,
      '--w-md': `${safeWidth(
        wMd ?? wSm,
        DEFAULT_WIDTHS.md
      )}px`,
      '--w-lg': `${safeWidth(
        wLg ?? wMd ?? wSm,
        DEFAULT_WIDTHS.lg
      )}px`,
      '--tl-status-bar-h': sbh
        ? `${sbh}px`
        : 'var(--tl-card-h, 0px)',
      pointerEvents: hasMap ? 'auto' : 'none',
    }),
    [wSm, wMd, wLg, sbh, hasMap]
  );

  if (!src && !mapPane) {
    return (
      <div
        id={id}
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          overflow: 'hidden',
        }}
      >
        {children}
      </div>
    );
  }

  const panelNode =
    typeof src === 'function'
      ? src({
          collapse,
          expand,
          collapsed,
        })
      : src;

  return (
    <div
      ref={rootRef}
      id={id}
      data-workspace-route={pathname}
      className="tl-ws"
      style={style}
    >
      {src && !collapsed && (
        <aside
          ref={panelRef}
          id={panelId}
          aria-label={panelLabel}
          className="tl-ws-panel"
        >
          {panelNode}
        </aside>
      )}

      <main
        id="workspace-map-pane"
        className="tl-ws-map"
        style={{
          pointerEvents: hasMap ? 'auto' : 'none',
        }}
      >
        {collapsed && src && (
          <button
            type="button"
            aria-label={expandLabel}
            onClick={expand}
            className="tl-ws-expand"
          >
            {expandIcon || (
              <ChevronRightIcon sx={{ fontSize: 18 }} />
            )}
          </button>
        )}

        {typeof mapPane === 'function'
          ? mapPane({
              statusBarHeight: sbh,
              onHeightChange,
              collapsed,
            })
          : mapPane || children}
      </main>
    </div>
  );
};

export default memo(WorkspaceSplitLayout);