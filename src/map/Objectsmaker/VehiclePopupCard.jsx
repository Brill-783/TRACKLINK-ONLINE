import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSelector } from 'react-redux';
import { getLastPacketMs } from '../../pages/objects/deviceStatus';
import { useStopInfo } from '../../pages/objects/liveUnits';
import { getDeviceName } from '../../pages/objects/deviceName';
import { useUnitAddress } from '../address/useUnitAddress';
import './vehiclePopup.css';

const pad2 = (n) => String(n).padStart(2, '0');
const formatDdMmYyyyTime = (value) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return (
    `${pad2(date.getDate())}-${pad2(date.getMonth() + 1)}-${date.getFullYear()} ` +
    `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`
  );
};

const getLastUpdateValue = (position, device) =>
  device?.lastUpdate ||
  position?.serverTime ||
  position?.deviceTime ||
  position?.fixTime ||
  position?.timestamp ||
  null;

const formatSpeed = (position) => {
  const raw = position?.speed;
  if (raw == null || raw === '') return '-';
  const speedKnots = Number(raw);
  if (!Number.isFinite(speedKnots)) return '-';
  const speedKmh = speedKnots * 1.852;
  return `${Math.round(speedKmh)} km/h`;
};

const getAttributeValue = (position, keys) => {
  const attrs = position?.attributes || {};
  for (const key of keys) {
    const value = attrs[key] ?? position?.[key];
    if (value !== undefined && value !== null && value !== '') {
      return value;
    }
  }
  return null;
};

const formatVoltage = (raw) => {
  if (raw === null || raw === undefined || raw === '') return '-';
  let value;
  let unit = '';
  if (typeof raw === 'string') {
    const text = raw.trim().toLowerCase();
    const match = text.match(/^(-?\d+(?:\.\d+)?)\s*(mv|millivolts?|v|volts?)?$/);
    if (!match) return '-';
    value = Number(match[1]);
    unit = match[2] || '';
  } else {
    value = Number(raw);
  }
  if (!Number.isFinite(value) || value <= 0) return '-';
  if (unit === 'mv' || unit.startsWith('millivolt')) {
    value /= 1000;
  } else if (!unit && value > 100 && value <= 100000) {
    value /= 1000;
  }
  if (value <= 0 || value > 100) return '-';
  return `${value.toFixed(2)} V`;
};

const getMainPower = (position) => {
  const raw = getAttributeValue(position, [
    'power', 'powerVoltage', 'externalPower', 'externalVoltage', 'vehiclePower', 'inputVoltage',
  ]);
  return formatVoltage(raw);
};

const getDeviceBattery = (position) => {
  const raw = getAttributeValue(position, [
    'batteryVoltage', 'deviceBatteryVoltage', 'internalBatteryVoltage', 'backupBatteryVoltage', 'battery',
  ]);
  return formatVoltage(raw);
};

const formatDriver = (position, device) => {
  const attrs = position?.attributes || {};
  const driver =
    attrs.driverName || attrs.driver ||
    position?.driverName || position?.driver ||
    device?.driverName || device?.driver || '';
  return String(driver || '').trim() || '-';
};

const formatProtocol = (position, device) => {
  const protocol = position?.protocol || device?.protocol || '';
  return String(protocol || '').trim() || '-';
};

const isAdminUser = (user) => {
  if (!user) return false;
  if (user.administrator === true || user.admin === true || user.isAdmin === true || user.superAdmin === true) return true;
  const role = String(user.role || user.userRole || user.type || '').toLowerCase();
  return role === 'admin' || role === 'administrator' || role === 'superadmin';
};

export default function VehiclePopupCard({ map, position, device, marker, onClose }) {
  const currentUser = useSelector((state) => state.session?.user ?? state.user ?? null);
  const showProtocol = isAdminUser(currentUser);

  const [expanded, setExpanded] = useState(false);
  const [hostEl, setHostEl] = useState(null);
  const coordRef = useRef({ lat: NaN, lng: NaN });

  const unit = device || { id: position?.deviceId };
  const stop = useStopInfo(unit, position, 1000);

  const reportedLat = Number(position?.latitude ?? position?.lat);
  const reportedLng = Number(position?.longitude ?? position?.lng);
  const hasCoords =
    Number.isFinite(reportedLat) &&
    Number.isFinite(reportedLng) &&
    Math.abs(reportedLat) <= 90 &&
    Math.abs(reportedLng) <= 180 &&
    !(reportedLat === 0 && reportedLng === 0);

  if (hasCoords) {
    coordRef.current = { lat: reportedLat, lng: reportedLng };
  }

  const { address: unitAddress } = useUnitAddress(position);
  const addressText = unitAddress || 'Locating location…';

  useEffect(() => {
    const gMaps = window.google?.maps;
    if (!map || !hasCoords || !gMaps?.OverlayView) {
      setHostEl(null);
      return undefined;
    }
    const el = document.createElement('div');
    el.className = 'tl-map-popup-overlay';
    const stopNativeEvent = (ev) => ev.stopPropagation();
    el.addEventListener('mousedown', stopNativeEvent);
    el.addEventListener('pointerdown', stopNativeEvent);
    el.addEventListener('click', stopNativeEvent);
    el.addEventListener('dblclick', stopNativeEvent);
    el.addEventListener('wheel', stopNativeEvent, { passive: true });

    class PopupOverlayView extends gMaps.OverlayView {
      onAdd() {
        const panes = this.getPanes();
        (panes?.overlayMouseTarget || panes?.floatPane)?.appendChild(el);
      }
      draw() {
        const projection = this.getProjection();
        const activeMarkerLatLng = marker?.getLatLng?.();
        const curLat = Number(activeMarkerLatLng?.lat ?? coordRef.current.lat);
        const curLng = Number(activeMarkerLatLng?.lng ?? coordRef.current.lng);
        if (!projection || !Number.isFinite(curLat) || !Number.isFinite(curLng)) return;
        const point = projection.fromLatLngToDivPixel(new gMaps.LatLng(curLat, curLng));
        if (!point) return;
        const px = Math.round(point.x);
        const py = Math.round(point.y);
        if (el.__px !== px || el.__py !== py) {
          el.__px = px;
          el.__py = py;
          el.style.transform = `translate3d(${px}px, ${py}px, 0)`;
        }
      }
      onRemove() {
        el.remove();
      }
    }

    const overlay = new PopupOverlayView();
    overlay.setMap(map);
    el.__overlay = overlay;
    setHostEl(el);
    const unsubscribe = marker?.subscribe?.((nextLat, nextLng) => {
      if (Number.isFinite(nextLat) && Number.isFinite(nextLng)) {
        coordRef.current = { lat: nextLat, lng: nextLng };
      }
      overlay.draw();
    });
    return () => {
      unsubscribe?.();
      el.removeEventListener('mousedown', stopNativeEvent);
      el.removeEventListener('pointerdown', stopNativeEvent);
      el.removeEventListener('click', stopNativeEvent);
      el.removeEventListener('dblclick', stopNativeEvent);
      el.removeEventListener('wheel', stopNativeEvent);
      el.__overlay = null;
      setHostEl(null);
      try {
        overlay.setMap(null);
      } catch {}
      try {
        el.remove();
      } catch {}
    };
  }, [map, hasCoords, marker]);

  useEffect(() => {
    if (!hostEl || !hasCoords) return;
    hostEl.__overlay?.draw?.();
  }, [hostEl, hasCoords, reportedLat, reportedLng]);

  if (!position || !hasCoords || !hostEl) return null;

  const stopDur = stop.verb === 'Parked for' ? stop.label : '0s';
  const name = getDeviceName(device, position);
  const lastUpdateRaw = getLastPacketMs(device, position) || getLastUpdateValue(position, device);

  const speedText = formatSpeed(position);
  const mainPowerText = getMainPower(position);
  const deviceBatteryText = getDeviceBattery(position);
  const sats = position.satellites ?? position.attributes?.sat ?? position.attributes?.satellites;
  const satsText = sats != null && sats !== '' ? String(sats) : '-';
  const driverText = formatDriver(position, device);
  const protocolText = formatProtocol(position, device);
  const expires = device?.expirationTime ? formatDdMmYyyyTime(device.expirationTime) : '-';

  const stopSynthetic = (e) => e.stopPropagation();
  const openGoogleMaps = (e) => {
    e?.stopPropagation?.();
    if (!hasCoords) return;
    window.open(`https://www.google.com/maps?q=${reportedLat},${reportedLng}`, '_blank', 'noopener,noreferrer');
  };

  const displayName = name.length > 24 ? `${name.substring(0, 24)}...` : name;

  return createPortal(
    <div
      className="tl-map-popup-anchor"
      onClick={stopSynthetic}
      onDoubleClick={stopSynthetic}
      onMouseDown={stopSynthetic}
      onPointerDown={stopSynthetic}
      onDragStart={(e) => e.preventDefault()}
    >
      <div className="tl-map-popup-card">
        <div className="tl-map-popup-header">
          <div className="tl-map-popup-title-wrap" title={name}>
            <svg className="tl-map-popup-icon" viewBox="0 0 24 24" fill="currentColor">
              <path d="M21 3L3 10.53v.98l6.84 2.65L12.48 21h.98L21 3z" />
            </svg>
            <span>{displayName}</span>
          </div>
          <div className="tl-map-popup-actions">
            <button type="button" className="tl-map-popup-action-btn tl-map-popup-kebab" title="Menu" aria-label="Menu" onClick={stopSynthetic}>
              <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                <circle cx="12" cy="5" r="1.7" />
                <circle cx="12" cy="12" r="1.7" />
                <circle cx="12" cy="19" r="1.7" />
              </svg>
            </button>
            <button
              type="button"
              className={`tl-map-popup-action-btn tl-map-popup-list-btn ${expanded ? 'active' : ''}`}
              title="Toggle details"
              aria-label="Toggle details"
              onClick={(e) => {
                e.stopPropagation();
                setExpanded((prev) => !prev);
              }}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
                <line x1="4" y1="6" x2="20" y2="6" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="18" x2="20" y2="18" />
              </svg>
            </button>
            <button type="button" className="tl-map-popup-close" aria-label="Close popup" onClick={(e) => { e.stopPropagation(); onClose?.(); }}>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                <line x1="6" y1="6" x2="18" y2="18" />
                <line x1="18" y1="6" x2="6" y2="18" />
              </svg>
            </button>
          </div>
        </div>

        <div className="tl-map-popup-body">
          <div className="tl-map-popup-row">
            <span className="tl-map-popup-label">Address</span>
            <div className="tl-map-popup-value-cell">
              <span className="tl-map-popup-value tl-map-popup-address-text" title={addressText}>
                {addressText === 'Locating location…' ? <span className="tl-address-spinner" aria-label="Locating location" /> : (() => {
                  const addr = String(addressText || '');
                  const cut = addr.lastIndexOf(' ');
                  if (cut <= 0) return <>{addr}<button type="button" className="tl-map-popup-eye-btn" title="View on Google Maps" aria-label="View on Google Maps" onClick={openGoogleMaps}>
                                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                              </button></>;
                  return <>{addr.slice(0, cut + 1)}<span style={{ whiteSpace: 'nowrap' }}>{addr.slice(cut + 1)}<button type="button" className="tl-map-popup-eye-btn" title="View on Google Maps" aria-label="View on Google Maps" onClick={openGoogleMaps}>
                                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                              </button></span></>;
                })()}
              </span>
            </div>
          </div>

          <div className="tl-map-popup-row">
            <span className="tl-map-popup-label">Time</span>
            <span className="tl-map-popup-value">{formatDdMmYyyyTime(lastUpdateRaw)}</span>
          </div>

          <div className="tl-map-popup-row">
            <span className="tl-map-popup-label">Stop duration</span>
            <span className="tl-map-popup-value">{stopDur}</span>
          </div>

          <div className="tl-map-popup-row">
            <span className="tl-map-popup-label">Main power</span>
            <span className="tl-map-popup-value">{mainPowerText}</span>
          </div>

          {expanded && (
            <>
              <div className="tl-map-popup-row">
                <span className="tl-map-popup-label">Device battery</span>
                <span className="tl-map-popup-value">{deviceBatteryText}</span>
              </div>
              <div className="tl-map-popup-row">
                <span className="tl-map-popup-label">Speed</span>
                <span className="tl-map-popup-value">{speedText}</span>
              </div>
              <div className="tl-map-popup-row">
                <span className="tl-map-popup-label">Satellites</span>
                <span className="tl-map-popup-value">{satsText}</span>
              </div>
              <div className="tl-map-popup-row">
                <span className="tl-map-popup-label">Driver</span>
                <span className="tl-map-popup-value">{driverText}</span>
              </div>
              {showProtocol && (
                <div className="tl-map-popup-row">
                  <span className="tl-map-popup-label">Protocol</span>
                  <span className="tl-map-popup-value">{protocolText}</span>
                </div>
              )}
              <div className="tl-map-popup-row">
                <span className="tl-map-popup-label">Expiration</span>
                <span className="tl-map-popup-value">{expires}</span>
              </div>
            </>
          )}

          <button
            type="button"
            className="tl-map-popup-more-btn"
            aria-label="More details"
            onClick={(e) => {
              e.stopPropagation();
              setExpanded((prev) => !prev);
            }}
          >
            &bull;&bull;&bull;
          </button>
        </div>
      </div>
      <div className="tl-map-popup-pointer" />
    </div>,
    hostEl,
  );
}
