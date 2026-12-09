import { type Config, getNameCode, run } from '@osm-conflation-engine/cli';
import type { LineString, MultiLineString } from 'geojson';
import { nswFile, outFolder } from './const.js';
import type { RoadProperties } from './preprocess.js';

export const NAME_KEYS = [
  'name',
  'alt_name',
  'old_name',
  'official_name',
  'not:name',
];

const config: Config = {
  $schema:
    'https://unpkg.com/@osm-conflation-engine/cli/dist/config.schema.json',
  metadata: {
    project_id: 'AU-NSW-streets',
    name: 'New South Wales Missing Streets',
    description: 'Road Names from the NSW Government',
    region: 'AU-NSW',
    wiki_page:
      'https://portal.spatial.nsw.gov.au/portal/home/webmap/viewer.html?useExisting=1&layers=66fabd8c23074ecc85883e0086419adc',
    license_waiver_url:
      'https://osm.wiki/Contributors#New_South_Wales_Spatial_Services',
    image_url:
      'https://upload.wikimedia.org/wikipedia/commons/8/81/Mundi_Mundi_-_panoramio.jpg',
    default_imagery: 'NSW_LPI_BaseMap',
  },
  source_data: {
    type: 'file',
    file: nswFile,
  },
  osm_data: {
    source: {
      type: 'pbf',
      // the dataset also covers ACT and Jervis Bay, not just NSW.
      // So we can't use a state-level extract.
      pbf_url:
        'https://osm-internal.download.geofabrik.de/australia-oceania/australia-latest-internal.osm.pbf',
      pbf_filter: [
        'highway+name',
        'highway+alt_name',
        'highway+old_name',
        'highway+not:name',
      ],
    },
    tags_to_keep: ['check_date', ...NAME_KEYS],
  },
  merge: {
    osm_key: null, // because we're not matching based on a ref:* tag
    dataset_column: 'road_id',
  },
  output: {
    folder: outFolder,
  },
};

await run<LineString | MultiLineString, RoadProperties>(
  config,
  {
    getLocalKeyForOsm(osmFeature) {
      if (osmFeature.id.startsWith('n')) return []; // skip nodes

      return NAME_KEYS.flatMap(
        (key) => osmFeature.tags[key]?.split(';') || [],
      ).map(getNameCode);
    },
    getLocalKeyForSource(road) {
      return getNameCode(road.properties.name);
    },
    mergeOneToOne: () => undefined,
    create({ source, osmCandidates }) {
      return {
        selection: osmCandidates[0]?.id,
        diff: {
          tags: { name: source.properties.name },
          geometry: source.geometry,
        },
      };
    },
  },
  {
    use_cache: true,
  },
);
