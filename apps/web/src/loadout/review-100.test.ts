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
import {
  estimateObservedLoadout,
  observedEquipmentTotals,
  optimizeObservedSets,
} from './observed-loadout-panel';
import {
  activeLoadoutSets,
  equippedSetAssignments,
  previewSetChanges,
} from './loadout-sets';
import { defaultTrainingTheory } from './loadout-training';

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
it('pins source snapshots and preserves estimated caps alongside recorded data', () => {
  for (const source of review100.sources) {
    const path = source.url.split('/').slice(7).join('/');
    const data = readFileSync(resolve(process.cwd(), '../..', path), 'utf8');
    const snapshots = [
      data.replace(/\r?\n/g, '\r\n'),
      data.replace(/\r\n/g, '\n'),
    ];
    expect(
      snapshots.map((snapshot) =>
        createHash('sha256').update(snapshot).digest('hex'),
      ),
    ).toContain(source.rawHash);
  }
  const { blank, context } = setup();
  const { candidate } = previewGeneratedLoadout(blank, context);
  const lines = Object.values(candidate.slots).flatMap(
    (entry) => entry.equipment.affixes,
  );
  expect(lines).toHaveLength(48);
  expect(lines.some((line) => line.effective.status === 'ESTIMATED')).toBe(
    true,
  );
  expect(lines.some((line) => line.effective.status === 'RECORDED')).toBe(true);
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
it('generates ten slots and uses confirmed gold chest values without inventing an attunement stage', () => {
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
  ).toEqual([13758, 25]);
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
it('allows partial position rules only when the data version supplies the evidence scope', () => {
  const { blank, context } = setup();
  expect(
    loadoutRulesForRelease({ ...review100, equipmentEvidence: undefined }),
  ).toEqual({});
  expect(
    previewGeneratedLoadout(blank, { ...context, allowEstimatedValues: false })
      .diagnostics.filter((d) => d.severity === 'error')
      .map((d) => d.slot),
  ).toEqual(expect.arrayContaining(['head', 'chest']));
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

it('applies captured static set effects and estimates a complete configuration from the dated panel', () => {
  const { blank, context } = setup();
  const { candidate } = previewGeneratedLoadout(blank, context);
  const totals = observedEquipmentTotals(candidate);
  expect(
    totals.get('precision-rate')?.list.filter((c) => c.id.startsWith('set-')),
  ).toEqual([
    expect.objectContaining({
      label: '飲羽 2 件',
      value: expect.objectContaining({ value: 0.047, status: 'RECORDED' }),
    }),
  ]);
  expect(totals.get('physical-defense')?.value).toBe(170);
  const result = estimateObservedLoadout(candidate, totals);
  expect(result?.panel.氣血最大值).toBe(180922);
  expect(result?.dps).toBeGreaterThan(0);
  const alternate = previewSetChanges(
    candidate,
    ['bow'],
    'jingxian',
    review100,
    context.evaluatedAt,
  );
  expect(alternate.complete).toBe(true);
  expect(
    observedEquipmentTotals(alternate.candidate)
      .get('critical-rate')
      ?.list.filter((entry) => entry.id.startsWith('set-')),
  ).toEqual([
    expect.objectContaining({
      label: '驚弦 2 件',
      value: expect.objectContaining({ value: 0.052 }),
    }),
  ]);
  delete candidate.slots.archeryJade;
  expect(
    observedEquipmentTotals(candidate)
      .get('precision-rate')
      ?.list.some((c) => c.id.startsWith('set-')),
  ).toBe(false);
  delete candidate.slots.head;
  expect(
    estimateObservedLoadout(candidate, observedEquipmentTotals(candidate)),
  ).toBeUndefined();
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

it('generates a new 100 gold 玉斗 spear from an empty or existing 撼天 slot, without inheriting the source', () => {
  const { blank, context } = setup();
  const generate = (snapshot: typeof blank, setId: string) =>
    previewGeneratedLoadout(snapshot, {
      ...context,
      targetSlots: ['offWeapon'],
      setSelection: { mode: 'specified', assignments: { offWeapon: setId } },
    });
  const source = generate(blank, 'hantian').candidate;
  for (const snapshot of [blank, source]) {
    const result = generate(snapshot, 'yudou');
    expect(result.complete).toBe(true);
    expect(result.candidate.slots.offWeapon?.equipment).toMatchObject({
      name: '槍・玉斗',
      setId: 'yudou',
      equipmentLevel: 100,
      quality: 'gold',
      creationMethod: 'GENERATED',
    });
    expect(result.candidate.slots.offWeapon?.equipment.id).not.toBe(
      source.slots.offWeapon?.equipment.id,
    );
  }
  expect(generate(blank, 'yixiang').complete).toBe(false);
  expect(source.slots.offWeapon?.equipment.setId).toBe('hantian');
  expect(
    previewGeneratedLoadout(source, context).candidate.slots.offWeapon
      ?.equipment.setId,
  ).toBe('yudou');
  expect(
    previewGeneratedLoadout(source, {
      ...context,
      setSelection: { mode: 'preserve' },
    }).candidate.slots.offWeapon?.equipment.setId,
  ).toBe('hantian');
  source.slots.offWeapon!.setLocked = true;
  expect(generate(source, 'yudou').candidate.slots.offWeapon).toEqual(
    source.slots.offWeapon,
  );
});

it('shares versioned set effects, counts exact thresholds, and updates the panel after a batch swap', () => {
  const { blank, context } = setup();
  const generated = previewGeneratedLoadout(blank, {
    ...context,
    setSelection: {
      mode: 'specified',
      assignments: {
        mainWeapon: 'yudou',
        offWeapon: 'yudou',
        ring: 'yudou',
        pendant: 'yudou',
      },
    },
  });
  const slots = ['mainWeapon', 'offWeapon', 'ring', 'pendant'] as const;
  const effects = (candidate: typeof blank) =>
    activeLoadoutSets(
      equippedSetAssignments(candidate, review100),
      review100,
      100,
    ).find(({ set }) => set.id === 'yudou');
  expect(generated.complete).toBe(true);
  const { candidate } = generated;
  for (const slot of slots) {
    const item = candidate.slots[slot]?.equipment;
    expect(
      review100.equipment.find(({ id }) => id === item?.definitionId)?.setId,
    ).toBe('yudou');
  }
  const shared = review100.equipmentSets!.find((set) => set.id === 'yudou');
  expect(effects(candidate)?.set).toBe(shared);
  expect(effects(candidate)).toMatchObject({
    pieces: 4,
    bonuses: [{ pieces: 2 }],
    fourPiece: {
      durationSeconds: 12,
      cooldownSeconds: 12,
      trigger: expect.stringContaining('武學技釋放'),
    },
  });
  const split = previewSetChanges(
    candidate,
    ['ring', 'pendant'],
    'hantian',
    review100,
    context.evaluatedAt,
  );
  expect(split.complete).toBe(true);
  expect(effects(split.candidate)).toMatchObject({
    pieces: 2,
    bonuses: [{ pieces: 2 }],
    fourPiece: undefined,
  });
  expect(
    effects({
      ...split.candidate,
      slots: { ...split.candidate.slots, offWeapon: undefined },
    })?.bonuses,
  ).toEqual([]);
  const before = observedEquipmentTotals(candidate);
  const after = observedEquipmentTotals(split.candidate);
  expect(
    after.get('min-physical-attack')!.value! -
      (before.get('min-physical-attack')?.value ?? 0),
  ).toBe(91);
  expect(estimateObservedLoadout(split.candidate, after)!.dps).not.toBe(
    estimateObservedLoadout(candidate, before)!.dps,
  );
  const rain = review100.equipmentSets!.find(({ name }) => name === '時雨')!;
  const rainThree = previewSetChanges(
    candidate,
    ['mainWeapon', 'ring', 'pendant'],
    rain.id,
    review100,
    context.evaluatedAt,
  );
  const rainFour = previewSetChanges(
    candidate,
    slots,
    rain.id,
    review100,
    context.evaluatedAt,
  );
  expect(rainThree.complete && rainFour.complete).toBe(true);
  const three = observedEquipmentTotals(rainThree.candidate);
  const four = observedEquipmentTotals(rainFour.candidate);
  expect(three.has('critical-damage-multiplier')).toBe(false);
  expect(four.get('critical-damage-multiplier')?.value).toBe(0.1);
  expect(
    estimateObservedLoadout(rainFour.candidate, four)!.dps,
  ).toBeGreaterThan(estimateObservedLoadout(rainThree.candidate, three)!.dps!);
  const bow = candidate.slots.bow!;
  bow.setLocked = true;
  expect(
    previewGeneratedLoadout(candidate, {
      ...context,
      targetSlots: ['archeryJade'],
      setSelection: {
        mode: 'specified',
        assignments: { archeryJade: 'jingxian' },
      },
    }).candidate.slots.archeryJade?.equipment.setId,
  ).toBe(bow.equipment.setId);
});

it('ranks legal mixed sets by the supported boss DPS and honors the locked set', () => {
  const { blank, context } = setup();
  const auto = previewGeneratedLoadout(blank, context).candidate;
  const scenario = structuredClone(defaultTrainingTheory);
  scenario.martialArts[0].name = '嗟夫刀法';
  const matching = previewGeneratedLoadout(
    { ...blank, training: scenario },
    context,
  );
  expect(matching.candidate.slots.offWeapon?.equipment.setId).toBe(
    review100.equipmentSets!.find(({ name }) => name === '斷獄')?.id,
  );
  expect(
    estimateObservedLoadout(
      matching.candidate,
      observedEquipmentTotals(matching.candidate),
    ),
  ).toBeUndefined();
  auto.slots.offWeapon!.setLocked = true;
  const best = previewGeneratedLoadout(auto, {
    ...context,
    setSelection: { mode: 'dps' },
    optimizeSets: optimizeObservedSets,
  });
  const dps = (candidate: typeof blank) =>
    estimateObservedLoadout(candidate, observedEquipmentTotals(candidate))
      ?.dps ?? 0;
  expect(best.complete).toBe(true);
  expect(best.candidate.slots.offWeapon).toEqual(auto.slots.offWeapon);
  expect(dps(best.candidate)).toBeGreaterThan(dps(auto));
  expect(
    new Set(
      ['mainWeapon', 'offWeapon', 'ring', 'pendant'].map(
        (slot) =>
          best.candidate.slots[slot as keyof typeof auto.slots]?.equipment
            .setId,
      ),
    ).size,
  ).toBeGreaterThan(1);
});
