import { csvToRecords, recordsToCsv } from '../../lib/codecs';
import type { FormatId } from '../types';

interface GeoFeature {
  type: 'Feature';
  properties: Record<string, unknown>;
  geometry:
    | { type: 'Point'; coordinates: [number, number] }
    | { type: 'LineString'; coordinates: [number, number][] }
    | { type: 'Polygon'; coordinates: [number, number][][] };
}

interface GeoFeatureCollection {
  type: 'FeatureCollection';
  features: GeoFeature[];
}

function parseCoordString(str: string): [number, number][] {
  return str
    .trim()
    .split(/\s+/)
    .map((pair) => {
      const [lon, lat] = pair.split(',').map(Number);
      return [lon, lat] as [number, number];
    })
    .filter(([lon, lat]) => Number.isFinite(lon) && Number.isFinite(lat));
}

export function toGeoJson(text: string, from: 'geojson' | 'kml' | 'gpx' | 'csv'): GeoFeatureCollection {
  if (from === 'geojson') {
    const parsed = JSON.parse(text) as GeoFeatureCollection | GeoFeature;
    if (parsed.type === 'FeatureCollection') return parsed;
    if (parsed.type === 'Feature') return { type: 'FeatureCollection', features: [parsed] };
    throw new Error('GeoJSON must be Feature or FeatureCollection.');
  }

  if (from === 'csv') {
    const recs = csvToRecords(text);
    const features: GeoFeature[] = [];
    for (const r of recs) {
      const lat = Number(r.lat ?? r.latitude ?? r.LAT ?? r.y);
      const lon = Number(r.lon ?? r.lng ?? r.longitude ?? r.LON ?? r.x);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
      const props: Record<string, unknown> = { ...r };
      delete props.lat;
      delete props.lon;
      features.push({
        type: 'Feature',
        properties: props,
        geometry: { type: 'Point', coordinates: [lon, lat] },
      });
    }
    return { type: 'FeatureCollection', features };
  }

  const doc = new DOMParser().parseFromString(text, 'application/xml');
  const features: GeoFeature[] = [];

  if (from === 'kml') {
    const placemarks = Array.from(doc.querySelectorAll('Placemark'));
    for (const pm of placemarks) {
      const name = pm.querySelector('name')?.textContent?.trim() || '';
      const desc = pm.querySelector('description')?.textContent?.trim() || '';
      const props: Record<string, unknown> = {};
      if (name) props.name = name;
      if (desc) props.description = desc;

      const ptCoords = pm.querySelector('Point > coordinates')?.textContent;
      const lineCoords = pm.querySelector('LineString > coordinates')?.textContent;
      const polyCoords = pm.querySelector('Polygon coordinates')?.textContent;

      if (ptCoords) {
        const coords = parseCoordString(ptCoords);
        if (coords[0]) features.push({ type: 'Feature', properties: props, geometry: { type: 'Point', coordinates: coords[0] } });
      } else if (lineCoords) {
        const coords = parseCoordString(lineCoords);
        if (coords.length) features.push({ type: 'Feature', properties: props, geometry: { type: 'LineString', coordinates: coords } });
      } else if (polyCoords) {
        const coords = parseCoordString(polyCoords);
        if (coords.length) features.push({ type: 'Feature', properties: props, geometry: { type: 'Polygon', coordinates: [coords] } });
      }
    }
    return { type: 'FeatureCollection', features };
  }

  // GPX
  for (const wpt of Array.from(doc.querySelectorAll('wpt'))) {
    const lat = Number(wpt.getAttribute('lat'));
    const lon = Number(wpt.getAttribute('lon'));
    const name = wpt.querySelector('name')?.textContent?.trim() || '';
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      features.push({
        type: 'Feature',
        properties: name ? { name } : {},
        geometry: { type: 'Point', coordinates: [lon, lat] },
      });
    }
  }
  for (const trk of Array.from(doc.querySelectorAll('trk'))) {
    const name = trk.querySelector('name')?.textContent?.trim() || '';
    const pts = Array.from(trk.querySelectorAll('trkpt'))
      .map((pt) => [Number(pt.getAttribute('lon')), Number(pt.getAttribute('lat'))] as [number, number])
      .filter(([lon, lat]) => Number.isFinite(lon) && Number.isFinite(lat));
    if (pts.length) {
      features.push({
        type: 'Feature',
        properties: name ? { name } : {},
        geometry: { type: 'LineString', coordinates: pts },
      });
    }
  }
  return { type: 'FeatureCollection', features };
}

export function fromGeoJson(fc: GeoFeatureCollection, to: 'geojson' | 'kml' | 'gpx' | 'csv'): string {
  if (to === 'geojson') return JSON.stringify(fc, null, 2);

  if (to === 'csv') {
    const rows: Record<string, unknown>[] = [];
    for (const f of fc.features) {
      if (f.geometry.type === 'Point') {
        rows.push({ ...f.properties, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] });
      } else if (f.geometry.type === 'LineString') {
        f.geometry.coordinates.forEach(([lon, lat], idx) => {
          rows.push({ ...f.properties, point_index: idx, lon, lat });
        });
      }
    }
    return recordsToCsv(rows);
  }

  const esc = (s: unknown) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  if (to === 'kml') {
    const placemarks = fc.features
      .map((f) => {
        const name = f.properties?.name ? `<name>${esc(f.properties.name)}</name>` : '';
        let geom = '';
        if (f.geometry.type === 'Point') {
          geom = `<Point><coordinates>${f.geometry.coordinates[0]},${f.geometry.coordinates[1]},0</coordinates></Point>`;
        } else if (f.geometry.type === 'LineString') {
          const str = f.geometry.coordinates.map(([x, y]) => `${x},${y},0`).join(' ');
          geom = `<LineString><coordinates>${str}</coordinates></LineString>`;
        } else {
          const str = f.geometry.coordinates[0].map(([x, y]) => `${x},${y},0`).join(' ');
          geom = `<Polygon><outerBoundaryIs><LinearRing><coordinates>${str}</coordinates></LinearRing></outerBoundaryIs></Polygon>`;
        }
        return `<Placemark>${name}${geom}</Placemark>`;
      })
      .join('\n  ');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2">\n<Document>\n  ${placemarks}\n</Document>\n</kml>`;
  }

  // GPX
  const wpts: string[] = [];
  const trks: string[] = [];
  for (const f of fc.features) {
    const nameTag = f.properties?.name ? `<name>${esc(f.properties.name)}</name>` : '';
    if (f.geometry.type === 'Point') {
      wpts.push(`<wpt lat="${f.geometry.coordinates[1]}" lon="${f.geometry.coordinates[0]}">${nameTag}</wpt>`);
    } else if (f.geometry.type === 'LineString') {
      const pts = f.geometry.coordinates
        .map(([lon, lat]) => `<trkpt lat="${lat}" lon="${lon}" />`)
        .join('');
      trks.push(`<trk>${nameTag}<trkseg>${pts}</trkseg></trk>`);
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Converter">\n${wpts.join('\n')}\n${trks.join('\n')}\n</gpx>`;
}

export async function convertGeoBlob(input: Blob, from: FormatId, to: FormatId): Promise<Blob> {
  if (
    (from !== 'geojson' && from !== 'kml' && from !== 'gpx' && from !== 'csv') ||
    (to !== 'geojson' && to !== 'kml' && to !== 'gpx' && to !== 'csv')
  ) {
    throw new Error(`Unsupported geo conversion ${from} -> ${to}`);
  }
  const text = await input.text();
  const fc = toGeoJson(text, from);
  const out = fromGeoJson(fc, to);
  const mime =
    to === 'geojson'
      ? 'application/geo+json;charset=utf-8'
      : to === 'csv'
        ? 'text/csv;charset=utf-8'
        : 'application/xml;charset=utf-8';
  return new Blob([out], { type: mime });
}
