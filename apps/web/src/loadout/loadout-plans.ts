import { resolveEquipment, type GameDataRelease } from '@wwm/game-data';
import { review100 } from './review-100';
import { decodeLoadoutSnapshot } from './loadout-draft';
import type { LoadoutSnapshot } from './loadout-history';

const plansKey = 'wwm.loadout-plans';

export type NamedLoadout = {
  id: string;
  name: string;
  createdAt: string;
  snapshot: LoadoutSnapshot;
};

type PlanStorage = Pick<Storage, 'getItem' | 'setItem'>;

function decodePlan(input: unknown): NamedLoadout {
  if (
    !input ||
    typeof input !== 'object' ||
    !('id' in input) ||
    !('name' in input) ||
    !('createdAt' in input) ||
    !('snapshot' in input) ||
    typeof input.id !== 'string' ||
    !input.id ||
    typeof input.name !== 'string' ||
    !input.name.trim() ||
    input.name.length > 80 ||
    typeof input.createdAt !== 'string' ||
    !Number.isFinite(Date.parse(input.createdAt))
  ) {
    throw new Error('方案名稱或格式無法辨識');
  }
  return {
    ...input,
    id: input.id,
    name: input.name,
    createdAt: input.createdAt,
    snapshot: decodeLoadoutSnapshot(input.snapshot),
  };
}

export function readLoadoutPlans(storage: PlanStorage): NamedLoadout[] {
  const raw = storage.getItem(plansKey);
  if (raw === null) return [];
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) throw new Error('方案列表格式無法辨識');
  const plans = parsed.map(decodePlan);
  if (new Set(plans.map((plan) => plan.id)).size !== plans.length) {
    throw new Error('方案列表有重複 ID');
  }
  return plans;
}

export function saveLoadoutPlan(
  storage: PlanStorage,
  plan: NamedLoadout,
): NamedLoadout[] {
  const plans = readLoadoutPlans(storage);
  const checked = decodePlan(plan);
  if (plans.some((entry) => entry.id === checked.id))
    throw new Error('已有同一份方案');
  const next = [...plans, checked];
  storage.setItem(plansKey, JSON.stringify(next));
  return next;
}

export function exportLoadoutPlan(plan: NamedLoadout): string {
  return JSON.stringify(
    { format: 'WWM_LOADOUT_PLAN', schemaVersion: 1, plan },
    null,
    2,
  );
}

export function parseLoadoutPlan(
  text: string,
  releases?: readonly GameDataRelease[],
): NamedLoadout {
  const value: unknown = JSON.parse(text);
  if (
    !value ||
    typeof value !== 'object' ||
    !('format' in value) ||
    !('schemaVersion' in value) ||
    !('plan' in value) ||
    value.format !== 'WWM_LOADOUT_PLAN' ||
    value.schemaVersion !== 1
  ) {
    throw new Error('方案檔案格式或版本無法辨識');
  }
  const plan = decodePlan(value.plan);
  const { slots, dataVersion } = plan.snapshot;
  const release = [review100, ...(releases ?? [])].find(
    (r) => r.version.id === dataVersion,
  );
  const ids = new Set<string>();
  for (const [slot, entry] of Object.entries(slots)) {
    const item = entry.equipment;
    if (ids.has(item.id)) throw new Error('方案重複引用同一件裝備');
    ids.add(item.id);
    // Legacy unversioned items can still be preserved without treating them as verified.
    if (
      !item.affixLayout &&
      item.gameVersionId !== review100.version.id &&
      !release?.equipment.some((d) => d.id === item.definitionId && d.loadout)
    )
      continue;
    if (!releases && !release && item.gameVersionId !== review100.version.id)
      continue;
    if (!release || item.gameVersionId !== release.version.id)
      throw new Error('請先匯入方案對應的版本資料');
    const def = release.equipment.find((d) => d.id === item.definitionId);
    const tuning = item.affixes.slice(1, 5);
    if (
      !def?.loadout ||
      def.loadout.slot !== slot ||
      def.slotId !== item.slotId ||
      def.tierId !== item.tierId ||
      def.quality !== item.quality ||
      def.setId !== item.setId ||
      def.loadout.tuningStage !== item.tuningStage ||
      item.equipmentLevel !== def.loadout.equipmentLevel ||
      item.affixes.length !== def.loadout.positions.length ||
      item.affixes.some(
        (a, i) => !def.loadout!.positions[i].includes(a.affixId),
      ) ||
      new Set(tuning.map((a) => a.affixId)).size !== tuning.length
    )
      throw new Error(slot + ' 的部位、套裝或詞條位置不合法');
    const resolved = resolveEquipment(item, release, {
      estimatedAt: plan.createdAt,
    }).equipment;
    const rebaseLegacyEvidence =
      release.equipmentEvidence &&
      item.generation?.algorithmVersion === 'loadout-generation-v1';
    if (
      resolved.validation.status === 'INVALID' ||
      (!rebaseLegacyEvidence &&
        resolved.affixes.some(
          (a, i) =>
            a.effective.value !== item.affixes[i].effective.value ||
            a.effective.status !== item.affixes[i].effective.status,
        ))
    )
      throw new Error(slot + ' 的詞條值與版本規則不符');
    if (release.equipmentEvidence) entry.equipment = resolved;
  }
  if (
    slots.bow &&
    slots.archeryJade &&
    slots.bow.equipment.setId !== slots.archeryJade.equipment.setId
  )
    throw new Error('弓箭與射玦必須同套');
  return plan;
}
