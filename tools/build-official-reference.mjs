import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Normalize the fixed public snapshot. No network access or player data.
const args = process.argv.slice(2);
const snapshot =
  args.find((arg) => arg !== '--check') ?? '.tools/official-research';
const outputPath =
  'data/staging/equipment-affixes/global-dashboard-reference.json';
const commit = 'da834d559da773ae8112a1978e5b7216a27dceb6';
const files = {};
function read(path) {
  const bytes = readFileSync(join(snapshot, path));
  files[path] = createHash('sha256').update(bytes).digest('hex');
  return path.endsWith('.json') ? JSON.parse(bytes) : undefined;
}
const gear = read('data/gear.json').gear;
const stats = read('data/stat.json');
const attunements = read('data/attunement.json');
const ids = read('data/official/affix-map.json');
const { baseAttributeKeys } = read('data/official/import-map.json');
const profile = read('data/official/profile-map.json');
for (const path of [
  'LICENSE',
  'src/officialGearBookmarklet.ts',
  'src/officialGearImport.ts',
  'src/application/uidLoadout.ts',
  'doc/gear-data.md',
  'doc/system-architecture.md',
])
  read(path);

const affixes = {};
for (const [id, key] of Object.entries(ids)) {
  if (key.startsWith('pvpAttunement')) continue;
  (affixes[key] ??= []).push(Number(id));
}
const tiers = Object.keys(stats);
const bases = Object.fromEntries(
  [
    'sword',
    'spear',
    'disc',
    'pendant',
    'helmet',
    'chestpiece',
    'greaves',
    'bracer',
  ].map((type) => [
    type,
    Object.fromEntries(tiers.map((tier) => [tier, gear[type].baseStats[tier]])),
  ]),
);
const names = (entries) =>
  Object.fromEntries(
    Object.entries(entries).map(([id, item]) => [id, item.name]),
  );
const output = {
  commit,
  files,
  baseAttributeKeys,
  bases,
  affixes,
  caps: stats,
  attunements: Object.fromEntries(
    Object.entries(attunements).map(([key, row]) => [
      key,
      {
        name: row.name,
        ratio: row.percentage === true,
        armor: row.tags.includes('Armor'),
      },
    ]),
  ),
  martialArts: names(profile.martialArts),
  innerWays: names(profile.innerWays),
};
const normalized = JSON.stringify(output, null, 2) + '\n';
if (args.includes('--check')) {
  if (
    JSON.stringify(JSON.parse(readFileSync(outputPath, 'utf8')), null, 2) +
      '\n' !==
    normalized
  )
    throw Error('Official reference differs from the fixed source snapshot.');
} else {
  writeFileSync(outputPath, normalized);
}
