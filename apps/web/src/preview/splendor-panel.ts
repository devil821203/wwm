import character from '../../../../data/staging/external-comparison-2026-11-27/character.json';
import equipment from '../../../../data/staging/external-comparison-2026-11-27/equipment.json';
import innerWays from '../../../../data/staging/external-comparison-2026-11-27/inner-ways.json';

export const splendorGear = equipment.items.filter(
  (item) => !item.weaponType || ['Sword', 'Spear'].includes(item.weaponType),
);
export const splendorHearts = ['易水歌', '無名心法', '千山法'] as const;
export const panelSources = [
  { module: '人物', ...character.sources[0] },
  { module: '裝備', ...equipment.sources[0] },
  { module: '心法', ...innerWays.sources[0] },
];

const gearLabels: Record<string, string> = {
  'Min Physical Attack': '最小外功攻击',
  'Max Physical Attack': '最大外功攻击',
  'Max HP': '氣血最大值',
  'Physical Defense': '外功防禦',
};
const heartLabels: Record<string, string> = {
  minPhysicalAttack: '最小外功攻击',
  maxPhysicalAttack: '最大外功攻击',
  minBellstrikeAttack: '最小鳴金攻擊',
  maxBellstrikeAttack: '最大鳴金攻擊',
};

export function generateReferencePanel(
  tier: number,
  rarity: string,
  weapon: 'Sword' | 'Spear',
  hearts: readonly string[],
) {
  const gear = splendorGear.filter(
    (item) =>
      item.baseFields['Gear Tier'] === tier &&
      item.rarity === rarity &&
      (!item.weaponType || item.weaponType === weapon),
  );
  // Source rows are alternatives. Pick at most one candidate per slot.
  const outfit = [...new Set(gear.map((item) => item.slot))].map((slot) =>
    gear.find((item) => item.slot === slot)!,
  );
  const selectedHearts = innerWays.selectedConditionValues.filter(
    (entry) =>
      entry.tier === 2 && entry.soloLevel === 18 && hearts.includes(entry.name),
  );
  const panel = new Map<
    string,
    { base?: number; equipment?: number; innerWays?: number }
  >();
  for (const [label, value] of Object.entries(
    character.communityBaseline.stats,
  ))
    panel.set(label, { base: value });

  for (const item of outfit) {
    for (const [field, value] of Object.entries(item.baseFields)) {
      const label = gearLabels[field];
      if (!label || typeof value !== 'number') continue;
      const row = panel.get(label) ?? {};
      row.equipment = (row.equipment ?? 0) + value;
      panel.set(label, row);
    }
  }
  for (const heart of selectedHearts) {
    for (const [field, value] of Object.entries(heart.stats)) {
      const label = heartLabels[field];
      if (!label || typeof value !== 'number') continue;
      const row = panel.get(label) ?? {};
      row.innerWays = (row.innerWays ?? 0) + value;
      panel.set(label, row);
    }
  }
  return {
    outfit,
    selectedHearts,
    rows: Array.from(panel, ([label, parts]) => ({
      label,
      ...parts,
      unit: character.communityBaseline.percentStatNames.includes(label)
        ? '%'
        : '',
      subtotal:
        parts.base === undefined
          ? null
          : parts.base + (parts.equipment ?? 0) + (parts.innerWays ?? 0),
    })),
  };
}
