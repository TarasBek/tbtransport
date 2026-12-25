/* 🗺 Map tiles: TomTom when there is a key, otherwise OpenStreetMap. Used by every Leaflet map. */
import * as L from 'leaflet';

const TOMTOM_MAX_ZOOM = 22;
const OSM_MAX_ZOOM = 19;

export function tiles(tomtomKey: string): L.TileLayer {
  return tomtomKey
    ? L.tileLayer(
        'https://api.tomtom.com/map/1/tile/basic/main/{z}/{x}/{y}.png?key=' +
          encodeURIComponent(tomtomKey),
        { maxZoom: TOMTOM_MAX_ZOOM, attribution: '© TomTom' },
      )
    : L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: OSM_MAX_ZOOM,
        attribution: '© OpenStreetMap',
      });
}
