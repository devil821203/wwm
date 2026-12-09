import { describe, expect, it } from 'vitest';
import { solo19Observations as evidence } from '@wwm/game-data';
import {
  resolveSolo19Judgment,
  resolveSolo19Permanent,
  solo19ArmoryBonus,
} from './solo19.js';

const judgment = {
  accuracy: 1.072,
  crit: 0.629,
  affinity: 0.2853,
  directCrit: 0,
  directAffinity: 0.023,
  grazeConversion: 0,
};
const base = {
  kind: 'independent-components',
  metalMax: 337.6,
  stoneMin: 0,
  momentum: 243,
  strength: 289,
  agility: 205,
} as const;

describe('international solo 19', () => {
  it('matches all four transcribed rates and preserves the internal sum', () => {
    const result = resolveSolo19Judgment(judgment)!;
    const sample = evidence.panelSample;
    const values = [
      result.critical,
      result.affinity,
      result.graze,
      result.normal,
    ];
    [
      sample.finalCrit,
      sample.finalAffinity,
      sample.finalGraze,
      sample.finalNormal,
    ].forEach((expected, index) => {
      expect(Math.abs(values[index] * 100 - expected)).toBeLessThan(0.02);
    });
    expect(values.reduce((sum, n) => sum + n, 0)).toBeCloseTo(1, 14);
    expect(result.model.status).toBe('ESTIMATED');
  });

  it('does not invent outcomes outside the model domain', () => {
    expect(resolveSolo19Judgment({ ...judgment, accuracy: 0.6 })).toBeNull();
    expect(
      resolveSolo19Judgment({
        ...judgment,
        crit: 4,
        affinity: 4,
        directCrit: 0.2,
      }),
    ).toBeNull();
    expect(resolveSolo19Judgment({ ...judgment, affinity: NaN })).toBeNull();
  });

  it('preserves equal list displays and distinct detailed rolls', () => {
    const samples = evidence.affixSamples;
    expect(
      samples.slice(0, 2).map(({ detail, list }) => [detail, list]),
    ).toEqual([
      [84.08, 84.1],
      [84.13, 84.1],
    ]);
    expect(samples.find(({ detail }) => detail === 53.75)?.list).toBe(53.7);
    expect(samples.find(({ detail }) => detail === 41.55)?.list).toBe(41.5);
  });

  it.each(['general', 'metal', 'stone', 'silk'] as const)(
    'applies only the %s attack and one HP bonus',
    (mode) => {
      const result = resolveSolo19Permanent({
        base,
        armory: mode,
        talents: [],
        innerWays: [],
      })!;
      const bonus = solo19ArmoryBonus(mode);
      expect(result.observed).toEqual({
        [bonus.stat + 'Min']: 148,
        [bonus.stat + 'Max']: 297,
        hp: 29383,
      });
    },
  );

  it('calculates both stone talents from the same unrounded snapshot and caps them separately', () => {
    const talents = [
      { name: '十方破陣', rank: 10 },
      { name: '嗟夫刀法', rank: 12 },
    ] as const;
    const first = resolveSolo19Permanent({
      base,
      talents: [...talents],
      innerWays: [],
    })!;
    const reversed = resolveSolo19Permanent({
      base,
      talents: [...talents].reverse(),
      innerWays: [],
    })!;
    expect(first.observed).toMatchObject({ stoneMin: 139, stoneMax: 278 });
    expect(first.observed).toEqual(reversed.observed);
    expect(first.estimates.map(({ value }) => value!.toFixed(1))).toEqual([
      '9.3',
      '9.3',
    ]);
    expect(
      first.estimates.reduce((sum, row) => sum + row.value!, 0).toFixed(1),
    ).toBe('18.7');
    expect(
      resolveSolo19Permanent({
        base: { ...base, stoneMin: 148 },
        talents: [...talents],
        innerWays: [],
      })!.estimates.map(({ value }) => value),
    ).toEqual([197 * 0.0672, 268 * 0.0672]);
  });

  it('limits 千山法 to its selected rank and accounts for direct and indirect bonuses separately', () => {
    const result = resolveSolo19Permanent({
      base,
      talents: [{ name: '無名劍法', rank: 14 }],
      innerWays: [{ name: '千山法', rank: 6 }],
    })!;
    expect(result.observed).toEqual({
      metalMin: 121.4,
      metalMax: 242.8,
      metalPen: 6,
    });
    expect(result.estimates[0].value!.toFixed(1)).toBe('19.5');
    expect(result.conditional).toEqual(['千山法']);
  });

  it('declines observed totals and preserves unknown ranks and inputs', () => {
    expect(
      resolveSolo19Permanent({
        base: { kind: 'observed-panel' },
        talents: [],
        innerWays: [],
      }),
    ).toBeNull();
    const result = resolveSolo19Permanent({
      base: { ...base, stoneMin: null },
      talents: [
        { name: '十方破陣', rank: 10 },
        { name: '嗟夫刀法', rank: 11 },
      ],
      innerWays: [],
    })!;
    expect(result.estimates[0].value).toBeNull();
    expect(result.unresolved).toContain('嗟夫刀法:重數');
  });
});
