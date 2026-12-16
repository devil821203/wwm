import { useState, type CSSProperties, type ReactNode } from 'react';

const layoutStorage = 'wwm.loadout-layout';
type Layout = { slots: number; panel: number; slotsVisible: boolean };
const defaultLayout = { slots: 192, panel: 328, slotsVisible: true };

function loadLayout(): Layout {
  try {
    const raw: unknown = JSON.parse(
      localStorage.getItem(layoutStorage) ?? 'null',
    );
    if (
      raw &&
      typeof raw === 'object' &&
      'slots' in raw &&
      'panel' in raw &&
      'slotsVisible' in raw &&
      typeof raw.slots === 'number' &&
      raw.slots >= 128 &&
      raw.slots <= 256 &&
      typeof raw.panel === 'number' &&
      raw.panel >= 240 &&
      raw.panel <= 440 &&
      typeof raw.slotsVisible === 'boolean'
    ) {
      return {
        slots: raw.slots,
        panel: raw.panel,
        slotsVisible: raw.slotsVisible,
      };
    }
  } catch {
    return defaultLayout;
  }
  return defaultLayout;
}

export function LoadoutLayout({
  main,
  panel,
  gameMode,
}: {
  main: ReactNode;
  panel: ReactNode;
  gameMode: boolean;
}) {
  const [layout, setLayout] = useState(loadLayout);
  function change(next: Layout) {
    setLayout(next);
    try {
      localStorage.setItem(layoutStorage, JSON.stringify(next));
    } catch {
      // Resizing remains usable for this session when persistent storage is unavailable.
    }
  }
  const styles = {
    '--slot-width': layout.slots + 'px',
    '--stat-width': layout.panel + 'px',
  } as CSSProperties;
  return (
    <>
      <div className="loadout-toolbar loadout-layout-controls">
        {gameMode && (
          <>
            <button
              aria-expanded={layout.slotsVisible}
              onClick={() =>
                change({ ...layout, slotsVisible: !layout.slotsVisible })
              }
            >
              {layout.slotsVisible ? '收合部位欄' : '展開部位欄'}
            </button>
            {layout.slotsVisible && (
              <label className="loadout-width-control">
                部位欄寬度
                <input
                  type="range"
                  min={128}
                  max={256}
                  step={8}
                  value={layout.slots}
                  onChange={(event) =>
                    change({ ...layout, slots: event.target.valueAsNumber })
                  }
                />
              </label>
            )}
          </>
        )}
        <label className="loadout-width-control">
          人物欄寬度
          <input
            type="range"
            min={240}
            max={440}
            step={8}
            value={layout.panel}
            onChange={(event) =>
              change({ ...layout, panel: event.target.valueAsNumber })
            }
          />
        </label>
      </div>
      <div
        className="loadout-layout"
        style={styles}
        data-slots-hidden={!layout.slotsVisible || undefined}
      >
        <div className="loadout-main">{main}</div>
        <div className="loadout-panel-shell">{panel}</div>
      </div>
    </>
  );
}
