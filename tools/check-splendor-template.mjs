import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

function readJson(url) {
  return JSON.parse(readFileSync(url, 'utf8'));
}

function verifyExternal(template, file) {
  const source = readJson(new URL(template.reference, file));
  assert.equal(source.format, 'WWM_COMMUNITY_ROTATION_CANDIDATE');
  assert.equal(source.path, 'bellstrike_splendor');
  assert.equal(source.status, 'ESTIMATED');
  assert.equal(source.source.commit, template.sourceCommit);
  assert.ok(Number.isFinite(source.baseline) && source.baseline >= 0);
  assert.ok(Number.isFinite(source.durationSeconds) && source.durationSeconds > 0);
  for (const action of source.rotation) {
    assert.ok(Number.isSafeInteger(action.count) && action.count > 0, action.name);
    assert.ok(Object.hasOwn(source.skills, action.name), action.name);
    const skill = source.skills[action.name];
    for (const field of ['outerRatio', 'fixed', 'eleRatio']) {
      assert.ok(Number.isFinite(skill[field]), `${action.name}: ${field}`);
    }
  }
  const results = {
    durationSeconds: source.durationSeconds,
    actionRows: source.rotation.length,
    skillRows: Object.keys(source.skills).length,
    referenceTotalDamage: source.baseline,
    referenceDps: source.baseline / source.durationSeconds,
  };
  assert.deepEqual(results, template.expected);
  return { status: 'ESTIMATED', label: '包含預估資料', ...results };
}

function summarize(observation, missing, durationSeconds) {
  const { samples } = observation;
  assert.ok(Array.isArray(samples));
  assert.ok(samples.every((value) => Number.isSafeInteger(value) && value >= 0));
  if (!samples.length) missing.push('samples');
  if (missing.length) return { status: 'UNKNOWN', missing };
  const mean = samples.reduce((total, value) => total + value / samples.length, 0);
  return {
    status: 'OBSERVATION_ONLY',
    sampleCount: samples.length,
    meanDamage: mean,
    ...(durationSeconds === undefined ? {} : { observedDps: mean / durationSeconds }),
  };
}

function isFilled(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function verifyPlayer(template, file) {
  const archive = readJson(new URL(template.panelEvidence, file));
  assert.equal(archive.format, 'WWM_PLAYER_ARCHIVE');
  assert.equal(archive.characters.length, 1);
  assert.equal(archive.builds.length, 1);
  const [build] = archive.builds;
  assert.equal(archive.characters[0].pathId, 'bellstrike_splendor');
  assert.equal(build.characterId, archive.characters[0].id);
  assert.ok(build.recordedPanel.length > 0);
  assert.ok(build.recordedPanel.every((entry) => Number.isFinite(entry.value)));
  const { context, singleSkill, rotation } = template;
  assert.equal(rotation.durationSeconds, 60);
  const missing = ['gameBuild', 'server', 'enemy', 'equipment', 'innerWays', 'conditions']
    .filter((field) => !isFilled(context[field]));
  if (context.sameConfigurationConfirmed !== true) missing.push('sameConfigurationConfirmed');
  return {
    panelEntries: build.recordedPanel.length,
    singleSkill: summarize(singleSkill, [
      ...missing,
      ...['skill', 'variant', 'evidence'].filter((field) => !isFilled(singleSkill[field])),
    ]),
    rotation: summarize(rotation, [
      ...missing,
      ...['sequence', 'evidence'].filter((field) => !isFilled(rotation[field])),
    ], rotation.durationSeconds),
  };
}

export function checkTemplate(file) {
  const template = readJson(file);
  assert.equal(template.schemaVersion, 1);
  switch (template.kind) {
    case 'EXTERNAL_REFERENCE':
      return verifyExternal(template, file);
    case 'PLAYER_OBSERVATION':
      return verifyPlayer(template, file);
    default:
      throw new Error('Unknown template kind');
  }
}

const input = process.argv[1] && pathToFileURL(resolve(process.argv[1])).href;
if (input === import.meta.url) {
  assert.equal(process.argv.length, 3, 'Provide one template JSON file');
  console.log(JSON.stringify(checkTemplate(pathToFileURL(resolve(process.argv[2]))), null, 2));
}
