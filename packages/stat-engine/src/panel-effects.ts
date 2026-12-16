// Callers supply a single version's evidence. No inferred coefficients or fallback
// to a recorded (already equipped) player panel.
type Range = readonly [number, number];
export type PanelEffectInputs = {
  baseHp: number | null;
  hpBonusRatio: number | null;
  armory: 'general' | 'splendor' | null;
  armoryBonus: Range | null;
  arts: readonly { attack: Range | null; penetrationRatio: number | null }[];
};
export function permanentPanelEffects(input: PanelEffectInputs) {
  const { baseHp, hpBonusRatio, armory, armoryBonus, arts } = input;
  const hp =
    baseHp === null || hpBonusRatio === null
      ? null
      : baseHp * (1 + hpBonusRatio);
  const known = armory !== null && armoryBonus !== null;
  const physical = known
    ? armory === 'general'
      ? armoryBonus
      : ([0, 0] as const)
    : null;
  const elemental = known
    ? armory === 'splendor'
      ? armoryBonus
      : ([0, 0] as const)
    : null;
  const fixed =
    arts.length === 2 && arts.every((a) => a.attack !== null)
      ? ([
          arts[0].attack![0] + arts[1].attack![0],
          arts[0].attack![1] + arts[1].attack![1],
        ] as const)
      : null;
  const penetration =
    fixed && arts.every((a) => a.penetrationRatio !== null)
      ? arts.map((a) => fixed[0] * a.penetrationRatio!)
      : null;
  return {
    hp,
    physical,
    elemental,
    fixed,
    penetration,
    estimatedPenetration: penetration
      ? penetration.reduce((x, y) => x + y)
      : null,
  };
}
