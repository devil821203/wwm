import { it, expect } from 'vitest';
import {
  permanentPanelEffects,
  type PanelEffectInputs,
} from './panel-effects.js';
// Acceptance inputs from wwm-ui-v2/TESTS.md. They are not a published player profile.
const input: PanelEffectInputs = {
  baseHp: 184260,
  hpBonusRatio: 0.2,
  armory: 'general',
  armoryBonus: [148, 297],
  arts: [
    { attack: [59, 118], penetrationRatio: 0.0672 },
    { attack: [80, 160], penetrationRatio: 0.0672 },
  ],
};
it('P01 / P02 assigns the armory once and applies HP proportionally', () => {
  const a = permanentPanelEffects(input),
    b = permanentPanelEffects({ ...input, armory: 'splendor' });
  expect(b.physical!.map((n, i) => n - a.physical![i])).toEqual([-148, -297]);
  expect(b.elemental!.map((n, i) => n - a.elemental![i])).toEqual([148, 297]);
  expect(a.hp).toBe(221112);
  expect(b.hp).toBe(a.hp);
  expect(permanentPanelEffects({ ...input, baseHp: 1000 }).hp).toBe(1200);
});
it('P03 / P04 uses the shared minimum separately and ignores the held weapon', () => {
  const a = permanentPanelEffects(input);
  expect(a.fixed).toEqual([139, 278]);
  expect(a.penetration).toEqual([139 * 0.0672, 139 * 0.0672]);
  expect(a.estimatedPenetration?.toFixed(1)).toBe('18.7');
  expect(
    permanentPanelEffects({ ...input, arts: [...input.arts].reverse() }),
  ).toEqual(a);
});
it('keeps unknown bases, missing conversions and unselected armory unknown', () => {
  expect(
    permanentPanelEffects({
      ...input,
      hpBonusRatio: null,
      armory: null,
      arts: [input.arts[0], { attack: [80, 160], penetrationRatio: null }],
    }),
  ).toMatchObject({
    physical: null,
    elemental: null,
    hp: null,
    estimatedPenetration: null,
  });
});
