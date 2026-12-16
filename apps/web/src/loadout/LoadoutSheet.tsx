import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { loadoutSlots, type LoadoutSlot } from './loadout-history';

type Cell = { row: number; column: number };
export type AffixCell = { slot: LoadoutSlot; position: number };
type Props = {
  selected: LoadoutSlot;
  onSelect: (slot: LoadoutSlot) => void;
  onPaste: (text: string) => void;
  labels: Record<LoadoutSlot, string>;
  renderEquipment: (slot: LoadoutSlot) => ReactNode;
  renderAffix: (slot: LoadoutSlot, position: number) => ReactNode;
  availableActions: (cells: AffixCell[]) => {
    copy: boolean;
    max: boolean;
    set: boolean;
  };
  onCopy: (cells: AffixCell[]) => void;
  onMax: (cells: AffixCell[]) => void;
  sets: (cells: AffixCell[]) => { id: string; name: string }[];
  onSet: (cells: AffixCell[], setId: string) => void;
};

const columns = ['固定詞', '調律 1', '調律 2', '調律 3', '調律 4', '定音'];
const arrows: Record<string, Cell> = {
  ArrowUp: { row: -1, column: 0 },
  ArrowDown: { row: 1, column: 0 },
  ArrowLeft: { row: 0, column: -1 },
  ArrowRight: { row: 0, column: 1 },
};

export function LoadoutSheet({
  selected,
  onSelect,
  onPaste,
  labels,
  renderEquipment,
  renderAffix,
  availableActions,
  onCopy,
  onMax,
  sets: availableSets,
  onSet,
}: Props) {
  const table = useRef<HTMLTableElement>(null);
  const [cursor, setCursor] = useState<Cell>({
    row: loadoutSlots.indexOf(selected),
    column: 0,
  });
  const [setId, setSetId] = useState('');
  const [anchor, setAnchor] = useState<Cell | null>(null);
  const first = anchor ?? cursor;
  const contains = (row: number, column: number) =>
    row >= Math.min(first.row, cursor.row) &&
    row <= Math.max(first.row, cursor.row) &&
    column >= Math.min(first.column, cursor.column) &&
    column <= Math.max(first.column, cursor.column);
  const cells = loadoutSlots.flatMap((slot, row) =>
    columns.flatMap((_, column) =>
      contains(row, column) ? [{ slot, position: column + 1 }] : [],
    ),
  );
  const { copy, max, set } = availableActions(cells);
  const sets = availableSets(cells);
  const canPreviewSet = set && sets.length > 0;

  function key(
    event: KeyboardEvent<HTMLTableCellElement>,
    row: number,
    column: number,
  ) {
    if (event.target !== event.currentTarget || event.nativeEvent.isComposing)
      return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'c') {
      if (copy) {
        event.preventDefault();
        onCopy(cells);
      }
      return;
    }
    const step =
      arrows[event.key] ??
      (event.key === 'Enter' ? { row: 1, column: 0 } : undefined);
    if (!step) return;
    event.preventDefault();
    const next = {
      row: Math.min(loadoutSlots.length - 1, Math.max(0, row + step.row)),
      column: Math.min(columns.length - 1, Math.max(0, column + step.column)),
    };
    setAnchor(event.shiftKey ? (anchor ?? { row, column }) : null);
    setCursor(next);
    onSelect(loadoutSlots[next.row]);
    table.current
      ?.querySelector<HTMLElement>(
        '[data-cell="' + next.row + ':' + next.column + '"]',
      )
      ?.focus();
  }

  return (
    <>
      {(canPreviewSet || copy || max) && (
        <div className="loadout-toolbar" aria-label="選取操作">
          {canPreviewSet && (
            <>
              <label>
                批次套裝
                <select
                  aria-label="批次套裝"
                  value={setId}
                  onChange={(event) => setSetId(event.target.value)}
                >
                  <option value="">選擇套裝</option>
                  {sets.map((set) => (
                    <option value={set.id} key={set.id}>
                      {set.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                disabled={!sets.some((set) => set.id === setId)}
                onClick={() => onSet(cells, setId)}
              >
                預覽批次套裝
              </button>
            </>
          )}
          {copy && <button onClick={() => onCopy(cells)}>複製選取 TSV</button>}
          {max && <button onClick={() => onMax(cells)}>預覽選取滿值</button>}
        </div>
      )}
      <div
        className="loadout-table"
        tabIndex={0}
        role="region"
        aria-label="配裝表格"
      >
        <table ref={table}>
          <thead>
            <tr>
              <th scope="col">部位</th>
              <th scope="col">裝備與鎖定</th>
              {columns.map((label) => (
                <th key={label} scope="col">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loadoutSlots.map((slot, row) => (
              <tr key={slot} onFocus={() => onSelect(slot)}>
                <th scope="row">{labels[slot]}</th>
                <td>{renderEquipment(slot)}</td>
                {columns.map((label, column) => (
                  <td
                    key={label}
                    data-cell={row + ':' + column}
                    data-selected={contains(row, column) || undefined}
                    tabIndex={
                      cursor.row === row && cursor.column === column ? 0 : -1
                    }
                    aria-label={labels[slot] + ' ' + label}
                    onClick={(event) => {
                      if (event.currentTarget !== event.target) return;
                      setAnchor(event.shiftKey ? (anchor ?? cursor) : null);
                      setCursor({ row, column });
                      event.currentTarget.focus();
                    }}
                    onPaste={(event) => {
                      const text = event.clipboardData.getData('text/plain');
                      if (text.includes('\t')) {
                        event.preventDefault();
                        onPaste(text);
                      }
                    }}
                    onKeyDown={(event) => key(event, row, column)}
                  >
                    {renderAffix(slot, column + 1)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
