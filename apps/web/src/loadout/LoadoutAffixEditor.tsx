import { review100 } from './review-100';
import { useRef, useState } from 'react';
import type { GameDataRelease } from '@wwm/game-data';
import type { AffixEdit } from './loadout-affixes';
import type { LoadoutEntry, LoadoutSlot } from './loadout-history';

const displayAmount = new Intl.NumberFormat('zh-TW', {
  maximumFractionDigits: 1,
  useGrouping: false,
});
const positionNames = [
  '固定詞',
  '調律 1',
  '調律 2',
  '調律 3',
  '調律 4',
  '定音',
];

export function LoadoutAffixEditor({
  slot,
  entry,
  release,
  revision,
  onlyPosition,
  onEdit,
  onLock,
}: {
  slot: LoadoutSlot;
  entry: LoadoutEntry;
  release?: GameDataRelease;
  revision: number;
  onlyPosition?: number;
  onEdit: (edit: AffixEdit) => void;
  onLock: (position: number, locked: boolean) => void;
}) {
  const composingForm = useRef<HTMLFormElement | null>(null);
  const item = entry.equipment;
  const def =
    release?.version.id === item.gameVersionId
      ? release?.equipment.find(
          (definition) => definition.id === item.definitionId,
        )
      : undefined;
  if (!item.affixes.length) return null;
  return (
    <ol className="loadout-affixes">
      {item.affixes.map((affix, i) => {
        const position = i + 1;
        if (onlyPosition !== undefined && position !== onlyPosition)
          return null;
        const label = item.affixLayout ? positionNames[i] : '詞條 ' + position;
        const allowed =
          def?.loadout?.slot === slot ? def.loadout.positions[i] : undefined;
        const ids = [...new Set([affix.affixId, ...(allowed ?? [])])];
        const locked = entry.lockedPositions.includes(position);
        const disabled = entry.locked || locked || !allowed?.length;
        const value = affix.effective;
        const source =
          'sourceIds' in value
            ? value.sourceIds.join('、')
            : value.status === 'MANUAL_CONFIRMED'
              ? value.confirmation.evidenceIds.join('、')
              : value.reason;
        const name = (id: string) =>
          release?.affixes.find((candidate) => candidate.id === id)?.name ?? id;
        return (
          <li key={position}>
            <form
              key={revision}
              aria-label={label}
              onCompositionStart={(event) => {
                composingForm.current = event.currentTarget;
              }}
              onCompositionEnd={() => {
                composingForm.current = null;
              }}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget))
                  composingForm.current = null;
              }}
              onSubmit={(event) => {
                event.preventDefault();
                if (composingForm.current === event.currentTarget) return;
                const data = new FormData(event.currentTarget);
                const raw = String(data.get('amount') ?? '').trim();
                const max =
                  (event.nativeEvent as SubmitEvent).submitter?.getAttribute(
                    'value',
                  ) === 'max';
                if (!max && !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw)) {
                  const input =
                    event.currentTarget.elements.namedItem('amount');
                  if (input instanceof HTMLInputElement) {
                    input.setCustomValidity('請輸入原始數值');
                    input.reportValidity();
                  }
                  return;
                }
                onEdit({
                  slot,
                  position,
                  affixId: String(data.get('affix')),
                  value: max ? 'MAX' : Number(raw),
                });
              }}
            >
              <strong>{label}</strong>
              <AffixPicker
                initial={affix.affixId}
                options={ids.map((id) => ({ id, name: name(id) }))}
                disabled={disabled}
              />
              <label>
                <span>原始數值</span>
                <input
                  name="amount"
                  inputMode="decimal"
                  disabled={disabled}
                  defaultValue={affix.current.value ?? value.value ?? ''}
                  onInput={(event) => event.currentTarget.setCustomValidity('')}
                />
              </label>
              <button type="submit" disabled={disabled}>
                更新
              </button>
              <button type="submit" value="max" disabled={disabled}>
                MAX
              </button>
              <label>
                <input
                  type="checkbox"
                  disabled={entry.locked}
                  checked={locked}
                  onChange={(event) => onLock(position, event.target.checked)}
                />
                鎖定詞條
              </label>
              <details>
                <summary>
                  生效值{' '}
                  {value.value === null
                    ? '未知'
                    : release?.stats.find(
                          (s) =>
                            s.id ===
                            release.affixes.find((a) => a.id === affix.affixId)
                              ?.statId,
                        )?.unit === 'ratio'
                      ? displayAmount.format(value.value * 100) + '%'
                      : displayAmount.format(value.value)}
                  {item.gameVersionId === review100.version.id &&
                    value.status === 'RECORDED' &&
                    ' · 待審核'}
                  {value.status === 'ESTIMATED' && ' · 預估值'}
                </summary>
                <p>
                  原始精度：{value.value ?? '未知'} · {source} · {value.note} ·{' '}
                  {affix.affixId} · 詞條品質未知 · 上限{' '}
                  {affix.maximum.value ?? '未知'}{' '}
                  {affix.maximum.status === 'ESTIMATED' ? '預估值' : ''}
                </p>
                {value.status === 'ESTIMATED' && (
                  <p>
                    {value.formulaId} · {value.modelVersion} ·{' '}
                    {value.estimatedAt} · {JSON.stringify(value.inputs)}
                  </p>
                )}
              </details>
            </form>
          </li>
        );
      })}
    </ol>
  );
}

function AffixPicker({
  initial,
  options,
  disabled,
}: {
  initial: string;
  options: { id: string; name: string }[];
  disabled: boolean;
}) {
  const [value, setValue] = useState(initial);
  const [query, setQuery] = useState('');
  const needle = query.trim().toLocaleLowerCase();
  const matches = options.filter(
    (option) =>
      option.id === value ||
      !needle ||
      option.name.toLocaleLowerCase().includes(needle) ||
      option.id.includes(needle),
  );
  return (
    <>
      {options.length > 1 && !disabled && (
        <label>
          搜尋詞條
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </label>
      )}
      <label>
        <span>詞條</span>
        <select
          name="affix"
          value={value}
          disabled={disabled}
          onChange={(event) => setValue(event.target.value)}
        >
          {matches.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}
