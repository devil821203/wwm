import type { GameDataRelease } from '@wwm/game-data';
import type { LoadoutSlot } from './loadout-history';
import {
  setGroups,
  type SetGroup,
  type SetSelection,
} from './loadout-set-plan';

const groupLabels: Record<SetGroup, string> = {
  MAIN_HAND_ACCESSORY: '武器與配飾套裝',
  ARMOR: '防具套裝',
  ARCHERY: '弓箭與射玦套裝',
};
type SetChoices = Pick<
  NonNullable<GameDataRelease['equipmentSets']>[number],
  'id' | 'name'
>[];
const groups = Object.keys(setGroups) as SetGroup[];

export function LoadoutSetControls({
  mode,
  onMode,
  canOptimize,
  groupsSelected,
  onGroup,
  mixed,
  onMixed,
  options,
  selected,
  slotLabel,
  single,
  onSingle,
  onBatch,
  onSingleSwap,
}: {
  mode: SetSelection['mode'];
  onMode: (mode: SetSelection['mode']) => void;
  canOptimize: boolean;
  groupsSelected: Partial<Record<SetGroup, string>>;
  onGroup: (group: SetGroup, id: string) => void;
  mixed: boolean;
  onMixed: (mixed: boolean) => void;
  options: (slot: LoadoutSlot) => SetChoices;
  selected: LoadoutSlot;
  slotLabel: string;
  single: string;
  onSingle: (id: string) => void;
  onBatch?: () => void;
  onSingleSwap?: () => void;
}) {
  const choices = options(selected);
  return (
    <>
      <label>
        套裝生成模式
        <select
          aria-label="套裝生成模式"
          value={mode}
          onChange={(event) =>
            onMode(event.target.value as SetSelection['mode'])
          }
        >
          <option value="auto">自動搭配</option>
          <option value="specified">指定套裝</option>
          <option value="preserve">保留套裝</option>
          {canOptimize && <option value="dps">DPS 最佳化</option>}
        </select>
      </label>
      {mode === 'specified' && (
        <label>
          <input
            type="checkbox"
            checked={mixed}
            onChange={(event) => onMixed(event.target.checked)}
          />
          全套採用單件套裝設定
        </label>
      )}
      {mode === 'specified' &&
        groups.map((group) => {
          const slots = setGroups[group];
          const sets = options(slots[0]).filter(({ id }) =>
            slots.every((slot) => options(slot).some((set) => set.id === id)),
          );
          if (!sets.length) return null;
          return (
            <label key={group}>
              {groupLabels[group]}
              <select
                aria-label={groupLabels[group]}
                value={groupsSelected[group] ?? ''}
                onChange={(event) => onGroup(group, event.target.value)}
              >
                <option value="">自動搭配</option>
                {sets.map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          );
        })}
      {mode === 'specified' && onBatch && (
        <button onClick={onBatch}>預覽套裝批次修改</button>
      )}
      {choices.length > 0 && (
        <label>
          單件套裝（{slotLabel}）
          <select
            aria-label={`單件套裝（${slotLabel}）`}
            value={single}
            onChange={(event) => onSingle(event.target.value)}
          >
            <option value="">沿用全套配置</option>
            {choices.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      )}
      {onSingleSwap && <button onClick={onSingleSwap}>預覽單件換套裝</button>}
    </>
  );
}
