import { expect, it, vi } from 'vitest';
import { PlayerArchiveSchema, resolveEquipment } from '@wwm/game-data';
import { officialEquipmentPanel } from './official-panel';
import { previewOfficialImport } from './official-import';
import { dashboardCatalog } from './official-reference';
import exporter from './official-export.js?raw';

const captured = '2026-12-16T15:00:00Z';
const role = {
  roleName: '合成驗收俠客',
  level: 100,
  kongfuMain: 10102,
  kongMainLevel: 22,
  kongfuSub: 10202,
  passiveSlots: [43, 0, 44, 105999],
  xinfaInfo: { '43': { rank: 3 } },
  battleQs: { '1': 78902 },
  battleQsLevel: { '78902': 6 },
  xiuWeiKungFu: 1234,
  token: 'never-export-test-secret',
  wearEquips: { '1': '123456789012345678', '2': '1020008' },
  wearEquipsDetailed: {
    '1': {
      exVo: {
        suffix: 1,
        baseAttrs: { MIN_W_ATK: 75, MAX_W_ATK: 175 },
        baseAffixes: [{ equipmentDetails: [10122001, 82.4] }, ['999999998', 8]],
      },
    },
    '2': {
      exVo: {
        suffix: 1,
        baseAttrs: { MIN_W_ATK: 75, MAX_W_ATK: 175 },
        baseAffixes: [{ baseAffix: [10123001, 80] }],
      },
    },
    '3': {
      exVo: {
        suffix: 2,
        baseAttrs: { HP_MAX: 6192, W_DEF: 23 },
        baseAffixes: [],
      },
    },
    '10': {
      exVo: { baseAttrs: { MIN_W_ATK: 97 }, suffix: 999, baseAffixes: [] },
    },
  },
};

function parse(data: unknown) {
  let next = 0;
  return previewOfficialImport(
    JSON.stringify(data),
    () => 'official-test-' + next++,
    captured,
  );
}

it('imports official values, IDs and available profile ranks into the normal player archive', () => {
  const result = parse({
    source: 'wwm-dashboard',
    v: 2,
    capturedAt: captured,
    roleInfo: role,
  });
  expect(PlayerArchiveSchema.parse(result.archive)).toBeDefined();
  expect(JSON.stringify(result.archive)).not.toContain(
    'never-export-test-secret',
  );
  expect(result.build.officialProfile).toMatchObject({
    level: 100,
    cultivation: 1234,
    martialArts: [{ officialId: '10102', rank: 22 }, { officialId: '10202' }],
    innerWays: [
      { officialId: '43', rank: 3 },
      null,
      { officialId: '44' },
      { officialId: '105999' },
    ],
    mysticSkills: [{ officialId: '78902', rank: 6 }],
  });
  const main = result.equipment.find(
    (item) => item.officialImport?.slot === 'mainWeapon',
  )!;
  expect(main).toMatchObject({
    creationMethod: 'OFFICIAL_IMPORT',
    definitionId: 'dashboard-mainweapon-100-gold',
    quality: 'gold',
    equipmentLevel: 100,
    setId: 'yudou',
    officialImport: {
      catalogId: '123456789012345678',
      suffixId: '1',
      affixIds: [
        { position: 1, id: '10122001', value: 82.4 },
        { position: 2, id: '999999998', value: 8 },
      ],
    },
  });
  expect(
    result.equipment.find((item) => item.officialImport?.slot === 'head')
      ?.quality,
  ).toBe('purple');
  expect(
    result.equipment.find((item) => item.officialImport?.slot === 'ring')
      ?.equipmentLevel,
  ).toBeUndefined();
  expect(result.warnings.join(' ')).toContain('999999998');
  const resolved = resolveEquipment(main, dashboardCatalog).equipment;
  expect(resolved.effectiveBaseStats?.map(({ value }) => value.value)).toEqual([
    75, 175,
  ]);
  expect(resolved.affixes[0].maximum).toMatchObject({
    status: 'ESTIMATED',
    value: 90.6,
  });
  expect(
    resolveEquipment({ ...main, quality: 'purple' }, dashboardCatalog).equipment
      .effectiveBaseStats?.[0].value.status,
  ).toBe('UNKNOWN');
  expect(
    officialEquipmentPanel(result.equipment, 100).effects[0],
  ).toMatchObject({ pieces: 2 });
  expect(dashboardCatalog.equipment.some((item) => item.loadout)).toBe(false);
});

it('accepts a bare official response and legacy envelope and rejects empty or unsuccessful responses', () => {
  expect(parse({ code: 200, data: role }).equipment).toHaveLength(4);
  expect(
    parse({ source: 'wwm-dashboard', v: 1, ...role }).equipment,
  ).toHaveLength(4);
  expect(() => parse({ code: -1, status: false, data: null })).toThrow(
    '尚未登入',
  );
  expect(() =>
    parse({ source: 'wwm-dashboard', v: 99, roleInfo: role }),
  ).toThrow('無效');
  expect(() => parse({ wearEquipsDetailed: {} })).toThrow('未找到');
});

it('uses the same-tier catalog estimate for numeric rarity with no reported base value', () => {
  const result = parse({
    roleName: '例',
    wearEquipsDetailed: {
      '3': { exVo: { gearTier: 100, star: 4 } },
      '1': {
        exVo: {
          gearTier: 100,
          star: 5,
          baseAttrs: { MAX_W_ATK: 175 },
          baseAffixes: [
            [10122001, 80],
            [290701, 11],
          ],
        },
      },
    },
  });
  const helm = result.equipment.find(({ slotId }) => slotId === 'head');
  expect(helm?.quality).toBe('purple');
  expect(helm?.baseStats[0].value).toMatchObject({
    status: 'ESTIMATED',
    value: 6192,
  });
  expect(
    result.equipment.find(({ slotId }) => slotId === 'weapon')?.affixes.at(-1),
  ).toMatchObject({
    affixId: 'physical-penetration',
    current: { value: 11 },
    maximum: { value: 12.8 },
  });
});

it('runs the exporter only at the official origin and copies an allowlisted response without the token', async () => {
  const run = new Function(
    'location',
    'localStorage',
    'document',
    'fetch',
    'navigator',
    'alert',
    'prompt',
    'return (\n' + exporter.trim().replace(/;$/, '') + '\n);',
  );
  const request = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ code: 200, data: role }),
  });
  const clipboard = vi.fn().mockResolvedValue(undefined);
  const alert = vi.fn();
  const storage = {
    getItem: (key: string) =>
      key === 'h72na_data_token' ? 'session-secret' : null,
  };
  await run(
    { origin: 'https://unrelated.invalid', pathname: '/m/2025h5sjgj/en/' },
    storage,
    {},
    request,
    { clipboard: { writeText: clipboard } },
    alert,
    vi.fn(),
  );
  expect(request).not.toHaveBeenCalled();
  await run(
    {
      origin: 'https://www.wherewindsmeetgame.com',
      pathname: '/m/2025h5sjgj/en/',
    },
    storage,
    {},
    request,
    { clipboard: { writeText: clipboard } },
    alert,
    vi.fn(),
  );
  expect(request).toHaveBeenCalledWith(
    'https://s2.easebar.com/78ae9d90792a3e9b/role/roleInfo',
    expect.objectContaining({
      method: 'GET',
      redirect: 'error',
      headers: { access_token: 'session-secret' },
    }),
  );
  const [json] = clipboard.mock.calls[0];
  expect(json).not.toContain('session-secret');
  expect(json).not.toContain('never-export-test-secret');
  expect(previewOfficialImport(json).equipment).toHaveLength(4);
});
