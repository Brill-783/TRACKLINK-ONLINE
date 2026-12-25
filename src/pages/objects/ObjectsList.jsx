import React, { memo } from 'react';
import DeviceRow from './DeviceRow';

const CHEVRON_PATH = 'M16.59 8.59 12 13.17 7.41 8.59 6 10l6 6 6-6z';
const MORE_PATH =
  'M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z';

const CSS = `
.tlo-group,.tlo-group *{box-sizing:border-box}
.tlo-group{margin-bottom:6px;border:1px solid #E2E8F0;border-radius:8px;background:#FFFFFF;overflow:hidden}
.tlo-ghead{display:flex;align-items:center;gap:7px;min-height:38px;padding:0 6px 0 9px;cursor:pointer;user-select:none;background:#FFFFFF;-webkit-tap-highlight-color:transparent}
.tlo-ghead:hover{background:#F8FAFC}
.tlo-ghead:focus-visible{outline:2px solid #00ADB5;outline-offset:-2px}
.tlo-chev{width:17px;height:17px;flex:none;fill:#334155;transition:transform 120ms ease}
.tlo-chev.closed{transform:rotate(-90deg)}
.tlo-gname{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:12.5px;font-weight:700;letter-spacing:.2px;color:#0F172A;text-transform:uppercase}
.tlo-badge{min-width:22px;height:19px;padding:0 5px;border-radius:5px;background:#F1F5F9;color:#475569;font-size:11.5px;font-weight:600;display:flex;align-items:center;justify-content:center;flex:none}
.tlo-grow{flex:1}
.tlo-iconbtn{border:0;background:transparent;padding:3px;border-radius:6px;display:flex;color:#64748B;cursor:pointer;flex:none}
.tlo-iconbtn:hover{background:#F1F5F9;color:#0F172A}
.tlo-iconbtn:disabled{visibility:hidden}
.tlo-iconbtn svg{width:17px;height:17px;fill:currentColor}
.tlo-body{border-top:1px solid #E2E8F0;padding:5px 5px 1px;background:#FFFFFF}
.tlo-row{display:flex;align-items:center;gap:8px;height:50px;padding:0 4px 0 8px;margin-bottom:4px;border:1px solid #E2E8F0;border-radius:7px;background:#FFFFFF;cursor:pointer;-webkit-tap-highlight-color:transparent}
.tlo-row:hover{background:#F8FAFC}
.tlo-row.sel{border-color:#00ADB5;background:#FFFFFF}
.tlo-row:focus-visible{outline:2px solid #00ADB5;outline-offset:-2px}
.tlo-ico{width:28px;height:28px;flex:none;border-radius:7px;display:flex;align-items:center;justify-content:center;color:#334155;background:#F8FAFC;border:1px solid #E2E8F0}
.tlo-ico svg{width:15px;height:15px;fill:currentColor}
.tlo-info{flex:1;min-width:0}
.tlo-name{font-size:13.5px;font-weight:600;line-height:1.2;color:#0F172A;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tlo-sub{font-size:11px;line-height:1.25;color:#64748B;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tlo-right{display:flex;align-items:center;gap:5px;flex:none}
.tlo-speed{font-size:11.5px;font-weight:600;color:#334155;white-space:nowrap}
.tlo-dot{width:7px;height:7px;border-radius:50%;background:var(--c);flex:none}
.tlo-row .tlo-iconbtn svg{width:16px;height:16px}
`;

if (typeof document !== 'undefined' && !document.getElementById('tlo-list-css')) {
  const el = document.createElement('style');
  el.id = 'tlo-list-css';
  el.textContent = CSS;
  document.head.appendChild(el);
}

const ObjectsList = ({ groups, positions, statusInfo, selectedId, onToggleGroup, onSelect, onActions, onGroupMenu }) => {
  const selectedKey = selectedId == null ? null : String(selectedId);
  return (
    <>
      {(groups || []).map((group) => {
        const toggle = () => onToggleGroup?.(group.key, !group.open);
        return (
          <div className="tlo-group" key={group.key}>
            <div
              className="tlo-ghead"
              role="button"
              tabIndex={0}
              aria-expanded={group.open}
              onClick={toggle}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  toggle();
                }
              }}
            >
              <svg className={group.open ? 'tlo-chev' : 'tlo-chev closed'} viewBox="0 0 24 24" aria-hidden="true">
                <path d={CHEVRON_PATH} />
              </svg>
              <span className="tlo-gname" title={group.name}>{group.name}</span>
              <span className="tlo-badge">{group.count}</span>
              <span className="tlo-grow" />
              <button
                type="button"
                className="tlo-iconbtn"
                aria-label={`Edit or delete ${group.name}`}
                title="Edit or delete group"
                disabled={group.id == null}
                onClick={(e) => {
                  e.stopPropagation();
                  onGroupMenu?.(group, e.currentTarget);
                }}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d={MORE_PATH} /></svg>
              </button>
            </div>

            {group.open && group.items.length > 0 && (
              <div className="tlo-body">
                {group.items.map((d) => (
                  <DeviceRow
                    key={d.id}
                    device={d}
                    position={positions?.[d.id]}
                    liveInfo={statusInfo?.[d.id]}
                    selected={selectedKey === String(d.id)}
                    onSelect={onSelect}
                    onActions={onActions}
                  />
                ))}
              </div>
            )}
          </div>
        );
      })}
    </>
  );
};

export default memo(ObjectsList);