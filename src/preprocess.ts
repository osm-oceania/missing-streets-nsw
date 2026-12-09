import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import type { Feature, Geometry, LineString, MultiLineString } from 'geojson';
import {
  getNameCode,
  mergeLineSegments,
  writeJsonL,
} from '@osm-conflation-engine/cli';
import type { RawNswData } from './download.js';
import { nswFile, rawFile } from './const.js';

export interface RoadProperties {
  road_id: string;
  name: string;
}

type Road = Feature<LineString | MultiLineString, RoadProperties>;

const SKIP_SUFFIXES = new Set([
  // we only want streets, not Fire Trails etc.
  'ACCESS',
  'FIRE ROAD',
  'FIRE TRAIL',
  'FIRETRAIL',
  'LOOKOUT',
  'NATIONAL TRAIL',
  'PATH',
  'PATHWAY',
  'POWERLINE ACCESS',
  'TRACK',
  'TRAIL',
  'WALK',
  'WALKWAY',
  'WALKING ROUTE',
  'WALKING TRACK',

  // also exclude features that are usually very long
  // and extremely unlikely to be missing.
  'FREEWAY',
  'HIGHWAY',
  'MOTORWAY',
  'TRANSITWAY',
]);

/**
 * The dataset is fully uppercase, so convert it to title case.
 * This doesn't affect conflation (which is case-insensitive),
 * but it does affect the display in the website, and the
 * suggested tag value when creating/editing through the website.
 */
const toTitleCase = (uppercase: string) =>
  uppercase
    .split(/\s+/)
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(' ');

console.info('Reading roads...');

const roads: Road[] = [];
for await (const line of createInterface({
  input: createReadStream(rawFile),
})) {
  if (!line) continue; // empty line

  const road: Feature<Geometry, RawNswData> = JSON.parse(line);

  if (
    road.geometry?.type !== 'LineString' &&
    road.geometry?.type !== 'MultiLineString'
  ) {
    continue;
  }

  const {
    roadnamebase: basename,
    roadnametype: type,
    roadnamesuffix: suffix,
  } = road.properties;

  if (!basename) continue;
  if (type && SKIP_SUFFIXES.has(type)) continue;

  const name = toTitleCase([basename, type, suffix].filter(Boolean).join(' '));

  const id = `${road.properties.objectid}`;
  roads.push({
    type: 'Feature',
    id,
    geometry: road.geometry,
    properties: { road_id: id, name },
  });
}

// the source data splits each road at every junction
const merged = mergeLineSegments(roads, (road) =>
  getNameCode(road.properties.name),
);

console.info(
  `Saving ${merged.length} roads (from ${roads.length} segments)...`,
);
await writeJsonL(nswFile, merged);
