import { join } from 'node:path';

const dataFolder = join(import.meta.dirname, '../data');
export const rawFile = join(dataFolder, 'nsw-roads-raw.geo.jsonl');
export const nswFile = join(dataFolder, 'nsw-roads.geo.jsonl');
export const outFolder = join(import.meta.dirname, '../out');
