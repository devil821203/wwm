import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, rmdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { checkTemplate } from './check-splendor-template.mjs';

const directory = new URL('../data/staging/splendor-templates/', import.meta.url);
const external = new URL('external.json', directory);
const player = new URL('player.json', directory);

test('external snapshot matches the pinned reference', () => {
  const result = checkTemplate(external);
  assert.equal(result.status, 'ESTIMATED');
  assert.equal(result.referenceDps, 4033171.88 / 55);
});

test('player panel without samples produces no DPS', () => {
  const result = checkTemplate(player);
  assert.equal(result.panelEntries, 34);
  assert.equal(result.singleSkill.status, 'UNKNOWN');
  assert.ok(result.rotation.missing.includes('samples'));
  assert.equal(result.rotation.observedDps, undefined);
});

test('player samples use only confirmed observations and retain zero', (t) => {
  const temp = mkdtempSync(join(tmpdir(), 'wwm-splendor-'));
  const file = pathToFileURL(join(temp, 'player.json'));
  t.after(() => {
    rmSync(file);
    rmdirSync(temp);
  });
  const template = JSON.parse(readFileSync(player, 'utf8'));
  template.panelEvidence = new URL(template.panelEvidence, player).href;
  for (const key of Object.keys(template.context)) template.context[key] = '測試';
  template.singleSkill = { skill: '測試', variant: '測試', evidence: '測試', samples: [0, 10] };
  template.rotation = { ...template.rotation, sequence: '測試', evidence: '測試', samples: [0, 120] };
  writeFileSync(file, JSON.stringify(template));
  assert.equal(checkTemplate(file).rotation.status, 'UNKNOWN');

  template.context.sameConfigurationConfirmed = true;
  writeFileSync(file, JSON.stringify(template));
  const result = checkTemplate(file);
  assert.equal(result.singleSkill.meanDamage, 5);
  assert.equal(result.rotation.observedDps, 1);
  assert.equal(result.rotation.sampleCount, 2);

  template.rotation.samples = [-1];
  writeFileSync(file, JSON.stringify(template));
  assert.throws(() => checkTemplate(file));
});
