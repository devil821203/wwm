import { expect, it } from 'vitest';
import {
  PlayerArchiveSchema,
  GameDataReleaseSchema,
  resolveEquipment,
} from '@wwm/game-data';
import archive from '../../../../data/staging/equipment-affixes/100-pve-development-v1.json';
import panelArchive from '../../../../data/staging/equipment-affixes/100-equipment-panel-development-v2.json';
import { emptyEquipment } from './editor-model';

it('covers each of the ten supported weapons and all six other main equipment positions at both qualities', () => {
  const [release] = PlayerArchiveSchema.parse(panelArchive).dataReleases;
  expect(release.equipment).toHaveLength(32);
  for (const slot of new Set(release.equipment.map((entry) => entry.slotId))) {
    const rows = release.equipment.filter((entry) => entry.slotId === slot);
    expect(rows.map((row) => row.quality).sort()).toEqual(['gold', 'purple']);
    for (const row of rows) {
      expect(row.baseStats.every((stat) => stat.value.value != null)).toBe(
        true,
      );
      expect(row.affixPositions?.fixed.length).toBeGreaterThan(0);
      expect(row.affixPositions?.random.length).toBeGreaterThan(0);
      expect(row.affixPositions?.attunement.length).toBeGreaterThan(0);
    }
  }
});

it('imports the development package with source boundaries and all 60 local event mappings', () => {
  const [release] = PlayerArchiveSchema.parse(archive).dataReleases;
  expect(release.equipmentDevelopment).toMatchObject({
    targetBuild: '1.0.334.64785',
    verifiedBuild: null,
    pve: 'DEVELOPMENT_ONLY',
    pvp: 'DATA_ONLY',
  });
  expect(
    GameDataReleaseSchema.safeParse({ ...release, purpose: 'GAME_DATA' })
      .success,
  ).toBe(false);
  expect(release.skills).toHaveLength(60);
  expect(
    release.skills.every(
      (skill) =>
        skill.equipmentEventIds?.length === 1 &&
        !skill.formulaId &&
        !skill.hits.length,
    ),
  ).toBe(true);
  expect(
    release.equipmentSets?.filter((set) => set.group === 'ARCHERY'),
  ).toHaveLength(3);
  const odd = release.affixes.find((entry) => entry.name === '全奇術增傷')!;
  const cap = release.affixCaps.find((entry) => entry.affixId === odd.id);
  expect(cap).toMatchObject({
    maximum: { value: 11.4, status: 'ESTIMATED' },
    minimum: { value: 6.8, status: 'ESTIMATED' },
  });
  expect(cap?.chengYinModel).toBeUndefined();
});

it('allows known manual or estimated ordinary affixes without marking automatic generation legal', () => {
  const [release] = PlayerArchiveSchema.parse(archive).dataReleases;
  const gameVersionId = release.version.id;
  const definition = release.equipment.find(
    (entry) => entry.id === 'tier-100-sword-gold',
  )!;
  const id = release.affixes.find((entry) => entry.name === '最大外功攻擊')!.id;
  const unknown = {
    status: 'UNKNOWN' as const,
    value: null,
    reason: 'test',
    gameVersionId,
  };
  const item = {
    ...emptyEquipment(),
    gameVersionId,
    slotId: definition.slotId,
    quality: definition.quality,
    tierId: definition.tierId,
    definitionId: definition.id,
    tuningStage: 3,
    isChengYin: true,
    affixes: [
      {
        affixId: id,
        current: unknown,
        effective: unknown,
        maximum: unknown,
        valueMode: 'CHENG_YIN' as const,
      },
    ],
  };
  const estimate = resolveEquipment(item, release);
  expect(
    estimate.equipment.effectiveBaseStats?.map((entry) => entry.value.value),
  ).toEqual([75, 175]);
  expect(estimate.equipment.affixes[0].effective.value).toBeCloseTo(85.164);
  expect(estimate.equipment.affixes[0].effective.status).toBe('ESTIMATED');
  expect(estimate.canApplyLegalMaximum).toBe(false);
  expect(estimate.canSimulateKnownValues).toBe(true);
  expect(
    resolveEquipment(item, release, {
      onlyExplicit: true,
      estimatedAt: archive.exportedAt,
    }).equipment.affixes[0].effective.value,
  ).toBeNull();
  const manual = {
    ...item,
    affixes: [
      {
        ...item.affixes[0],
        current: {
          status: 'MANUAL_CONFIRMED' as const,
          value: 85.2,
          gameVersionId,
          confirmation: {
            origin: 'SCREENSHOT' as const,
            confirmedAt: archive.exportedAt,
            evidenceIds: ['player-photo'],
          },
        },
      },
    ],
  };
  expect(
    resolveEquipment(manual, release).equipment.affixes[0].effective.value,
  ).toBe(85.2);
});
