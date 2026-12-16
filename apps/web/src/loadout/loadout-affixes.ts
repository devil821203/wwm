import { review100 } from './review-100';
import {
  resolveEquipment,
  type EquipmentInstance,
  type GameDataRelease,
  type ResolvedValue,
} from '@wwm/game-data';
import {
  loadoutSlots,
  type LoadoutPreview,
  type LoadoutSlot,
  type LoadoutSnapshot,
} from './loadout-history';

export type AffixEdit = {
  slot: LoadoutSlot;
  position: number;
  affixId: string;
  value: 'MAX' | number;
};

export type AffixEditIssue = { row: number; message: string };

export function previewAffixEdits(
  snapshot: LoadoutSnapshot,
  edits: readonly AffixEdit[],
  release: GameDataRelease,
  evaluatedAt: string,
  allowEstimated = true,
): LoadoutPreview & { issues: AffixEditIssue[] } {
  const candidate = structuredClone(snapshot);
  const issues: AffixEditIssue[] = [];
  const touched = new Map<LoadoutSlot, number[]>();
  const cells = new Set<string>();
  edits.forEach((edit, index) => {
    const row = index + 1;
    const entry = candidate.slots[edit.slot];
    const position = edit.position - 1;
    const previous = entry?.equipment.affixes[position];
    const cell = edit.slot + ':' + edit.position;
    const fail = (message: string) => issues.push({ row, message });
    if (cells.has(cell)) return fail('同一批次有重複的部位與詞條位置');
    cells.add(cell);
    if (!entry || !previous || !Number.isInteger(edit.position))
      return fail('部位或詞條位置未配置');
    if (entry.locked || entry.lockedPositions.includes(edit.position))
      return fail('部位或詞條已鎖定');

    const item = entry.equipment;
    const def = release.equipment.find(
      (definition) => definition.id === item.definitionId,
    );
    if (
      item.gameVersionId !== release.version.id ||
      def?.loadout?.slot !== edit.slot ||
      (!def.legality?.verified && release !== review100) ||
      !def.loadout.positions[position]?.includes(edit.affixId)
    )
      return fail('缺少同版本位置詞池，或詞條不適用於該位置');

    if (typeof edit.value === 'number' && !Number.isFinite(edit.value))
      return fail('數值必須為有限數字');

    const unknown: ResolvedValue = {
      status: 'UNKNOWN',
      value: null,
      gameVersionId: release.version.id,
      reason: '等待裝備規則解析',
    };
    const manual: ResolvedValue =
      typeof edit.value === 'number'
        ? {
            status: 'MANUAL_CONFIRMED',
            value: edit.value,
            gameVersionId: release.version.id,
            confirmation: {
              origin: 'MANUAL',
              confirmedAt: evaluatedAt,
              evidenceIds: ['loadout-manual-input'],
            },
          }
        : edit.affixId === previous.affixId
          ? previous.current
          : unknown;
    const affix: EquipmentInstance['affixes'][number] = {
      ...(edit.affixId === previous.affixId ? previous : {}),
      affixId: edit.affixId,
      valueMode: edit.value === 'MAX' ? 'MAX' : 'MANUAL',
      maxOnChengYinConfirmed: edit.value === 'MAX',
      current: manual,
      maximum: unknown,
      effective: unknown,
    };
    item.affixes[position] = affix;
    touched.set(edit.slot, [...(touched.get(edit.slot) ?? []), row]);
  });

  for (const [slot, rows] of touched) {
    const entry = candidate.slots[slot]!;
    const random = entry.equipment.affixes
      .slice(1, 5)
      .map((affix) => affix.affixId);
    if (new Set(random).size !== random.length) {
      rows.forEach((row) =>
        issues.push({ row, message: '第 2–5 條調律詞不可重複' }),
      );
      continue;
    }
    const resolved = resolveEquipment(entry.equipment, release, {
      estimatedAt: evaluatedAt,
      onlyExplicit: !allowEstimated || entry.equipment.onlyExplicit,
    }).equipment;
    if (
      resolved.affixes.some(
        (a, i) =>
          a.effective.value === null &&
          snapshot.slots[slot]?.equipment.affixes[i].effective.value !== null,
      )
    ) {
      rows.forEach((row) =>
        issues.push({
          row,
          message: '目前規則無法保留既有值，請檢查預估值設定',
        }),
      );
      continue;
    }
    if (resolved.validation.status === 'INVALID') {
      rows.forEach((row) =>
        issues.push({ row, message: resolved.validation.reasons.join('；') }),
      );
      continue;
    }
    for (const row of rows) {
      if (
        resolved.affixes[edits[row - 1].position - 1].effective.status ===
        'UNKNOWN'
      ) {
        issues.push({ row, message: '查無可用數值或當階滿值' });
      }
    }
    entry.equipment = resolved;
  }
  return {
    baseRevision: snapshot.revision,
    candidate,
    complete: edits.length > 0 && issues.length === 0,
    issues,
  };
}

export function parseAffixTsv(text: string): {
  edits: AffixEdit[];
  issues: AffixEditIssue[];
} {
  const edits: AffixEdit[] = [];
  const issues: AffixEditIssue[] = [];
  const rows = text.replace(/\r\n?/g, '\n').trimEnd().split('\n');
  rows.forEach((line, index) => {
    const columns = line.split('\t').map((field) => field.trim());
    const [slot, rawPosition, affixId, rawValue] = columns;
    const position = Number(rawPosition);
    const value = rawValue?.toUpperCase() === 'MAX' ? 'MAX' : Number(rawValue);
    if (
      columns.length !== 4 ||
      !loadoutSlots.includes(slot as LoadoutSlot) ||
      !Number.isInteger(position) ||
      position < 1 ||
      position > 6 ||
      !affixId ||
      !rawValue ||
      (value !== 'MAX' &&
        (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(rawValue) ||
          !Number.isFinite(value)))
    ) {
      issues.push({
        row: index + 1,
        message: '需要部位 ID、位置 1–6、詞條 ID 和原始數值或 MAX',
      });
    } else {
      edits.push({ slot: slot as LoadoutSlot, position, affixId, value });
    }
  });
  return { edits, issues };
}
