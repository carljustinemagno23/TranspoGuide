import L from 'leaflet';
import type { TransportationType } from '../../types/database';

/**
 * Distinct marker definitions for every transportation category. The map only
 * renders the categories returned by `getSupportedTransportModes`, but the
 * styles exist for all six dataset categories so the legend stays consistent.
 */
export const MODE_COLORS: Record<TransportationType['icon_key'], string> = {
  jeepney: '#b45309',
  bus: '#0f766e',
  tricycle: '#4d7c0f',
  van: '#6d28d9',
  taxi: '#be123c',
  ferry: '#0369a1',
};

const GLYPHS: Record<TransportationType['icon_key'], string> = {
  jeepney:
    '<path d="M4 16V8a2 2 0 0 1 2-2h9l4 4v6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 13h15" stroke="currentColor" stroke-width="1.7"/><circle cx="7.5" cy="17" r="1.6" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="16.5" cy="17" r="1.6" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M15 6v4h4" fill="none" stroke="currentColor" stroke-width="1.4"/>',
  bus:
    '<rect x="4" y="4.5" width="16" height="13" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M4 11h16M8 4.5v6.5M16 4.5v6.5" stroke="currentColor" stroke-width="1.5"/><circle cx="8" cy="18.5" r="1.6" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="16" cy="18.5" r="1.6" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  tricycle:
    '<circle cx="7" cy="17" r="3" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="18" cy="17" r="3" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M6 14 9 8h5l2 4M10 8l4 6h4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 14h5" stroke="currentColor" stroke-width="1.5"/>',
  van:
    '<path d="M3.5 16V9.5a2 2 0 0 1 2-2h9l5 5V16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M3.5 12.5h16M14 7.5v5" stroke="currentColor" stroke-width="1.5"/><circle cx="7.5" cy="17.5" r="1.6" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="16.5" cy="17.5" r="1.6" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  taxi:
    '<path d="M4 16.5V11l2-4h10l2 4v5.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 12h14M9 7V5h4v2" stroke="currentColor" stroke-width="1.5"/><circle cx="7.5" cy="18" r="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="16.5" cy="18" r="1.5" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  ferry:
    '<path d="M4 15.5h16l-2 4H6l-2-4Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M7 15.5V9h10v6.5M10 9V6h4v3M12 3.5V6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M2.5 21c1.5-1 3-1 4.5 0s3 1 4.5 0 3-1 4.5 0 3 1 4.5 0" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>',
};

export function modeColor(
  iconKey: TransportationType['icon_key']
): string {
  return MODE_COLORS[iconKey] ?? MODE_COLORS.bus;
}

/** Dataset text is trusted, but labels are still escaped before HTML injection. */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function markerHtml(
  iconKey: TransportationType['icon_key'],
  options: { selected?: boolean; approximate?: boolean; pending?: boolean }
): string {
  const color = modeColor(iconKey);
  const classes = [
    'antique-map-marker',
    options.selected ? 'antique-map-marker--selected' : '',
    options.approximate ? 'antique-map-marker--approximate' : '',
    options.pending ? 'antique-map-marker--pending' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return `<span class="${classes}" style="--marker-color:${color}">
    <svg viewBox="0 0 24 24" aria-hidden="true">${GLYPHS[iconKey]}</svg>
  </span>`;
}

export function createTransportMarkerIcon(
  iconKey: TransportationType['icon_key'],
  options: {
    selected?: boolean;
    approximate?: boolean;
    pending?: boolean;
    label: string;
  }
): L.DivIcon {
  return L.divIcon({
    className: 'antique-map-marker-wrapper',
    html: markerHtml(iconKey, options),
    iconSize: [36, 44],
    iconAnchor: [18, 42],
    tooltipAnchor: [0, -38],
  });
}

export function createMunicipalityMarkerIcon(options: {
  selected?: boolean;
  label: string;
}): L.DivIcon {
  const classes = [
    'antique-map-marker antique-map-marker--municipality',
    options.selected ? 'antique-map-marker--selected' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return L.divIcon({
    className: 'antique-map-marker-wrapper',
    html: `<span class="${classes}"><span class="antique-map-marker-dot"></span></span>`,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    tooltipAnchor: [0, -10],
  });
}

export function createEndpointMarkerIcon(options: {
  label: string;
  role: 'origin' | 'transfer' | 'destination';
  title: string;
}): L.DivIcon {
  const text =
    options.role === 'origin'
      ? 'A'
      : options.role === 'transfer'
        ? 'T'
        : 'B';
  return L.divIcon({
    className: 'antique-map-marker-wrapper',
    html: `<span class="antique-map-endpoint antique-map-endpoint--${options.role}" title="${escapeHtml(options.title)}">
      <span>${text}</span><small>${escapeHtml(options.label)}</small>
    </span>`,
    iconSize: [150, 34],
    iconAnchor: [14, 34],
    tooltipAnchor: [0, -30],
  });
}

export function createLandmarkMarkerIcon(label: string): L.DivIcon {
  return L.divIcon({
    className: 'antique-map-marker-wrapper',
    html: `<span class="antique-map-landmark"><span aria-hidden="true"></span><small>${escapeHtml(label)}</small></span>`,
    iconSize: [170, 28],
    iconAnchor: [10, 28],
    tooltipAnchor: [0, -24],
  });
}
