import { parseLoadoutPlan, exportLoadoutPlan } from './loadout-plans';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { review100 } from './review-100';
import {
  previewGeneratedLoadout,
  loadoutRulesForRelease,
} from './loadout-generation';
import { previewAffixEdits } from './loadout-affixes';
import { decodeLoadoutSnapshot } from './loadout-draft';
import { loadoutFixture } from './loadout-fixture';
import { applyLoadout, openLoadout, undoLoadout } from './loadout-history';

it('revalidates local plan imports against the same position and maximum policy', () => {
  const { blank, context } = setup();
  const { candidate } = previewGeneratedLoadout(blank, context);
  const encode = () =>
    exportLoadoutPlan({
      id: 'local',
      name: '預覽',
      createdAt: context.evaluatedAt,
      snapshot: candidate,
    });
  expect(parseLoadoutPlan(encode(), []).snapshot).toEqual(candidate);
  const line = candidate.slots.ring!.equipment.affixes[1];
  line.effective.value = 999;
  expect(() => parseLoadoutPlan(encode(), [])).toThrow('詞條值');
  line.affixId = 'combat-boost-against-boss-units';
  expect(() => parseLoadoutPlan(encode(), [])).toThrow('詞條位置');
});
it('pins all three local evidence snapshots and the projected 100-tier slot mappings', () => {
  for (const source of review100.sources) {
    const path = source.url.split('/').slice(7).join('/');
    const data = readFileSync(resolve(process.cwd(), '../..', path), 'utf8');
    const digest = createHash('sha256')
      .update(data.replace(/\r?\n/g, '\r\n'))
      .digest('hex');
    expect(digest).toBe(source.rawHash);
  }
  const { blank, context } = setup();
  const { candidate } = previewGeneratedLoadout(blank, context);
  const lines = Object.values(candidate.slots).flatMap(
    (entry) => entry.equipment.affixes,
  );
  expect(
    lines.filter((line) => line.effective.status === 'ESTIMATED'),
  ).toHaveLength(2);
  expect(
    lines.filter((line) => line.effective.status === 'RECORDED'),
  ).toHaveLength(46);
  expect(lines.every((line) => line.effective.value !== null)).toBe(true);
  for (const entry of Object.values(candidate.slots)) {
    const tuning = entry.equipment.affixes.slice(1, 5);
    expect(new Set(tuning.map((line) => line.affixId)).size).toBe(
      tuning.length,
    );
  }
});
function setup() {
  const { blank, context } = loadoutFixture();
  return {
    blank,
    context: {
      ...context,
      release: review100,
      rules: loadoutRulesForRelease(review100),
      allowEstimatedValues: true,
    },
  };
}
it('projects local evidence into ten unverified slots without inventing chest base or an attunement stage', () => {
  const { blank, context } = setup();
  const result = previewGeneratedLoadout(blank, context);
  expect(result.diagnostics.filter((d) => d.severity === 'error')).toEqual([]);
  const entries = Object.values(result.candidate.slots);
  expect(entries.map((e) => e.equipment.affixes.length)).toEqual([
    6, 6, 6, 6, 6, 6, 6, 6, 0, 0,
  ]);
  expect(
    entries.every(
      (e) =>
        e.equipment.validation.status === 'UNVERIFIED' &&
        e.equipment.tuningStage === null,
    ),
  ).toBe(true);
  const { chest, head, mainWeapon, bow, archeryJade } = result.candidate.slots;
  expect(
    chest?.equipment.effectiveBaseStats?.map((b) => b.value.value),
  ).toEqual([null, null]);
  expect(head?.equipment.affixes[5].effective).toMatchObject({
    status: 'ESTIMATED',
    value: 0.07,
  });
  expect(mainWeapon?.equipment.affixes[0].effective.value).toBe(90.6);
  expect(bow?.equipment.setId).toBe(archeryJade?.equipment.setId);
  const applied = applyLoadout(openLoadout(blank), result);
  if (!applied.ok) throw Error(applied.reason);
  expect(
    decodeLoadoutSnapshot(JSON.parse(JSON.stringify(applied.history.current))),
  ).toEqual(applied.history.current);
  expect(undoLoadout(applied.history).current.slots).toEqual({});
});
it('rejects incomplete estimates, foreign release lookalikes, impossible locks and slot violations', () => {
  const { blank, context } = setup();
  expect(loadoutRulesForRelease(structuredClone(review100))).toEqual({});
  expect(
    previewGeneratedLoadout(blank, { ...context, allowEstimatedValues: false })
      .diagnostics.filter((d) => d.severity === 'error')
      .map((d) => d.slot),
  ).toEqual(['head', 'chest']);
  const { candidate } = previewGeneratedLoadout(blank, context);
  for (const [slot, position, affixId] of [
    ['ring', 2, 'combat-boost-against-boss-units'],
    ['head', 2, 'all-martial-arts-boost'],
    ['head', 6, 'physical-penetration'],
    ['bow', 1, 'power'],
    ['mainWeapon', 3, 'max-physical-attack'],
  ] as const) {
    expect(
      previewAffixEdits(
        candidate,
        [{ slot, position, affixId, value: 'MAX' }],
        review100,
        context.evaluatedAt,
      ).complete,
    ).toBe(false);
  }
  const head = candidate.slots.head!;
  head.locked = true;
  head.equipment.affixes[1].effective.value = 999;
  expect(previewGeneratedLoadout(candidate, context).complete).toBe(false);
});
it('preserves draft extension fields and rejects unknown slots without writing a lossy migration', () => {
  const { blank } = setup();
  expect(
    decodeLoadoutSnapshot({ ...blank, futureMetadata: { level: 0 } }),
  ).toMatchObject({ futureMetadata: { level: 0 } });
  expect(() =>
    decodeLoadoutSnapshot({ ...blank, slots: { unknown: {} } }),
  ).toThrow();
});
