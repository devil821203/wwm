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

export function parseLoadoutPlan(text: string): NamedLoadout {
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
  return decodePlan(value.plan);
}
