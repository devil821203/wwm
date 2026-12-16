import { EquipmentBackupControls } from './EquipmentBackupControls';
import EquipmentWorkshop from './EquipmentWorkshop';
import EquipmentCards from './EquipmentCards';
import EquipmentRulesPanel from './EquipmentRulesPanel';
import { addOcrCandidate } from './ocr/merge';
import { lazy, Suspense, useRef, useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  EquipmentInstanceSchema,
  equipmentWeaponTypes,
  isEquipmentWeapon,
  archerySlot,
  equipmentSetGroup,
  resolveEquipment,
  valueStatusLabel,
  type EquipmentInstance,
  type EquipmentImage,
  type GameDataRelease,
} from '@wwm/game-data';
import { playerRepository } from '../player/database';
import {
  applyManualRows,
  emptyEquipment,
  newRow,
  rowsFrom,
  type ManualRow,
} from './editor-model';
import { readEquipmentImage } from './image-input';
import level100 from '../../../../data/staging/equipment-affixes/100.json';
import {
  baseLabels,
  reviewArena,
  reviewBase,
  reviewChoices,
  reviewMaximum,
  reviewSets,
  reviewStatus,
  type ReviewStatus,
} from './tier100-review';

const equipmentSlots = [
  ...Object.entries(equipmentWeaponTypes),
  ['ring', '環'],
  ['pendant', '佩'],
  ['head', '頭盔'],
  ['chest', '胸甲'],
  ['wrist', '腕甲'],
  ['legs', '脛甲'],
  ['bow', '弓箭'],
  ['archery-ring', '射玦'],
];
const affixPositions = [
  '固定詞',
  '隨機詞 1',
  '隨機詞 2',
  '隨機詞 3',
  '隨機詞 4',
  '定音詞',
];
const provisionalSets = [
  { id: 'yudou', name: '玉斗' },
  { id: 'hantian', name: '撼天' },
  { id: 'yixiang', name: '易相' },
];

const OcrPanel = lazy(() => import('./ocr/OcrPanel'));
const failureMessage = (error: unknown) =>
  error && typeof error === 'object' && 'issues' in error
    ? '裝備資料或引用不正確，未儲存任何變更。請檢查名稱、版本及數值。'
    : error instanceof Error
      ? error.message
      : '無法存取本機裝備資料。';
export default function EquipmentWorkspace({
  onSimulate,
}: { onSimulate?: (buildId: string) => void } = {}) {
  const result = useLiveQuery(async () => {
    try {
      return { data: await playerRepository.snapshot(), error: '' };
    } catch (error) {
      return { data: null, error: failureMessage(error) };
    }
  }, []);
  const [seed, setSeed] = useState(emptyEquipment);
  const [expected, setExpected] = useState<EquipmentInstance | undefined>();
  const [seedImages, setSeedImages] = useState<EquipmentImage[]>([]);
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [buildId, setBuildId] = useState('');
  const [weaponHand, setWeaponHand] = useState<'MAIN' | 'OFF'>('MAIN');
  const data = result?.data;
  const open = (
    item: EquipmentInstance,
    images: EquipmentImage[],
    persisted: boolean,
  ) => {
    setSeed(structuredClone(item));
    setExpected(persisted ? structuredClone(item) : undefined);
    setSeedImages(structuredClone(images));
    setRevision((value) => value + 1);
    setError('');
    setNotice('');
  };
  async function action(operation: () => Promise<void>, message: string) {
    if (busy) return false;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await operation();
      setNotice(message);
      return true;
    } catch (reason) {
      setError(failureMessage(reason));
      return false;
    } finally {
      setBusy(false);
    }
  }
  const builds = data?.builds ?? [];
  const references = expected
    ? builds.filter((build) => build.equipmentIds.includes(expected.id))
    : [];

  return (
    <section className="character-workspace" aria-labelledby="equipment-title">
      <div className="section-heading">
        <div>
          <span className="eyebrow">EQUIPMENT / ONE LIBRARY</span>
          <h1 id="equipment-title" className="page-title">
            裝備庫
          </h1>
        </div>
        <span className="muted">手動與截圖，共用同一份裝備</span>
      </div>
      <p className="intro">
        先輸入你看見的內容，未知欄位可以留白。原圖與數值並排校對，逐欄確認再保存。
      </p>
      <div className="toolbar">
        <button
          className="primary"
          disabled={busy}
          onClick={() =>
            open(
              {
                ...emptyEquipment(),
                name: '新裝備',
                creationMethod: 'GENERATED',
                affixLayout: 'FIXED_RANDOM_TUNED',
              },
              [],
              false,
            )
          }
        >
          生成裝備
        </button>
        <button
          className="secondary-button"
          disabled={busy}
          onClick={() => open(emptyEquipment(), [], false)}
        >
          新增手動裝備
        </button>
        <button
          className="secondary-button"
          disabled={busy}
          onClick={() =>
            open(
              { ...emptyEquipment(), creationMethod: 'SCREENSHOT' },
              [],
              false,
            )
          }
        >
          新增截圖裝備
        </button>
      </div>
      <div role="status" aria-live="polite">
        {notice}
      </div>
      {(error || result?.error) && (
        <p role="alert" className="error-message">
          {error || result?.error}
        </p>
      )}
      {!result && <p>讀取裝備中…</p>}
      {data && <EquipmentBackupControls />}
      {data && (
        <EquipmentWorkshop
          releases={data.dataReleases}
          equipment={data.equipment}
          onOpen={(item) => open(item, [], false)}
        />
      )}
      {data && (
        <EquipmentCards
          equipment={data.equipment}
          images={data.equipmentImages ?? []}
          builds={data.builds}
          releases={data.dataReleases}
          selectedId={expected?.id}
          onOpen={(item) =>
            open(
              item,
              (data.equipmentImages ?? []).filter(
                (image) => image.equipmentId === item.id,
              ),
              true,
            )
          }
        />
      )}
      {data && (
        <div className="equipment-layout">
          <aside className="panel equipment-actions">
            <h2>裝備操作</h2>
            {expected && (
              <>
                <div className="toolbar">
                  <button
                    type="button"
                    className="secondary-button"
                    disabled={busy}
                    onClick={() =>
                      action(async () => {
                        const id = await playerRepository.copyEquipment(
                          expected.id,
                        );
                        const current = await playerRepository.snapshot();
                        open(
                          current.equipment.find((item) => item.id === id)!,
                          (current.equipmentImages ?? []).filter(
                            (image) => image.equipmentId === id,
                          ),
                          true,
                        );
                      }, '裝備已複製。')
                    }
                  >
                    複製裝備
                  </button>
                  <button
                    type="button"
                    className="danger-button"
                    disabled={busy}
                    onClick={() => {
                      if (
                        window.confirm(
                          '刪除此裝備、相關原圖與編輯歷史？' +
                            (references.length
                              ? ' 目前引用此裝備的配置：' +
                                references
                                  .map((build) => build.name)
                                  .join('、') +
                                '。確認後將解除這些引用。'
                              : ' 目前沒有配置引用。'),
                        )
                      )
                        action(async () => {
                          await playerRepository.deleteEquipment(expected.id);
                          open(emptyEquipment(), [], false);
                        }, '裝備已刪除，配置引用已解除。');
                    }}
                  >
                    刪除裝備
                  </button>
                </div>
                <label htmlFor="equipment-build">加入配置（待驗證）</label>
                <select
                  id="equipment-build"
                  value={buildId}
                  onChange={(event) => setBuildId(event.target.value)}
                  disabled={busy}
                >
                  <option value="">選擇配置</option>
                  {builds.map((build) => (
                    <option key={build.id} value={build.id}>
                      {
                        data.characters.find(
                          (character) => character.id === build.characterId,
                        )?.name
                      }{' '}
                      / {build.name}
                    </option>
                  ))}
                </select>
                {isEquipmentWeapon(expected.slotId) && (
                  <label>
                    配裝武器位置
                    <select
                      value={weaponHand}
                      onChange={(event) =>
                        setWeaponHand(
                          event.target.value === 'OFF' ? 'OFF' : 'MAIN',
                        )
                      }
                    >
                      <option value="MAIN">主武器</option>
                      <option value="OFF">副武器</option>
                    </select>
                  </label>
                )}
                <button
                  className="secondary-button"
                  disabled={busy || !buildId || !expected.slotId}
                  onClick={() =>
                    action(async () => {
                      await playerRepository.assignEquipment(
                        buildId,
                        expected.id,
                        isEquipmentWeapon(expected.slotId)
                          ? weaponHand
                          : undefined,
                      );
                    }, '已加入配置；裝備仍待合法性驗證。')
                  }
                >
                  加入配置
                </button>
                {onSimulate &&
                  buildId &&
                  data.builds
                    .find((b) => b.id === buildId)
                    ?.equipmentIds.includes(expected.id) && (
                    <button
                      type="button"
                      className="secondary-button"
                      onClick={() => onSimulate(buildId)}
                    >
                      以此配置前往模擬中心
                    </button>
                  )}
                <p className="field-note">
                  部位確認後才可配裝；同部位會替換既有引用，原裝備保留在庫中。
                </p>
                {data.builds
                  .filter((build) => build.equipmentIds.includes(expected.id))
                  .map((build) => (
                    <p key={build.id} className="field-note">
                      已引用：{build.name}{' '}
                      <button
                        className="text-button"
                        disabled={busy}
                        onClick={() =>
                          action(async () => {
                            await playerRepository.removeEquipment(
                              build.id,
                              expected.id,
                            );
                          }, '已解除配裝，裝備仍保留。')
                        }
                      >
                        解除 {build.name} 配裝
                      </button>
                    </p>
                  ))}
                <details>
                  <summary>編輯歷史</summary>
                  {(data.equipmentHistory ?? []).filter(
                    (entry) => entry.equipmentId === expected.id,
                  ).length === 0 && <p>尚無舊版快照。</p>}
                  {(data.equipmentHistory ?? [])
                    .filter((entry) => entry.equipmentId === expected.id)
                    .map((entry) => (
                      <div key={entry.id}>
                        <p>{entry.at}</p>
                        <button
                          className="secondary-button"
                          disabled={busy}
                          onClick={() => {
                            const old = EquipmentInstanceSchema.parse(
                              JSON.parse(entry.previousJson),
                            );
                            // Old images may have been deliberately removed; never resurrect without consent.
                            open(
                              { ...old, imageIds: expected.imageIds },
                              (data.equipmentImages ?? []).filter(
                                (image) => image.equipmentId === expected.id,
                              ),
                              false,
                            );
                            setExpected(expected);
                          }}
                        >
                          載入此版供校對
                        </button>
                        <details>
                          <summary>查看舊版輸入</summary>
                          <pre>{entry.previousJson}</pre>
                        </details>
                      </div>
                    ))}
                </details>
              </>
            )}
          </aside>
          <EquipmentEditor
            key={seed.id + revision}
            item={seed}
            images={seedImages}
            releases={data.dataReleases}
            busy={busy}
            onSave={(item, images) =>
              action(
                async () => {
                  await playerRepository.saveEquipment(item, images, expected);
                  const current = await playerRepository.snapshot();
                  open(
                    current.equipment.find((entry) => entry.id === item.id)!,
                    (current.equipmentImages ?? []).filter(
                      (image) => image.equipmentId === item.id,
                    ),
                    true,
                  );
                },
                item.validation.status === 'VALID'
                  ? '裝備已儲存，已通過版本規則驗證。'
                  : item.validation.status === 'INVALID'
                    ? '裝備已保存為草稿，存在不合法項目。'
                    : '裝備已儲存，尚未完成合法值驗證。',
              )
            }
          />
        </div>
      )}
      <p className="field-note">
        看不清楚的數值請留作未知；辨識只提供候選。承音與滿值依當前版本規則解析，查無資料不補值。
      </p>
    </section>
  );
}

function EquipmentEditor({
  item,
  images: savedImages,
  releases,
  busy,
  onSave,
}: {
  item: EquipmentInstance;
  images: EquipmentImage[];
  releases: GameDataRelease[];
  busy: boolean;
  onSave: (
    item: EquipmentInstance,
    images: EquipmentImage[],
  ) => Promise<boolean>;
}) {
  const touched = useRef(new Set<string>());
  function remember<T>(key: string, value: T): T {
    touched.current.add(key);
    return value;
  }
  const [draft, setDraft] = useState(() => structuredClone(item));
  const originalRelease = releases.find(
    (release) => release.version.id === item.gameVersionId,
  );
  const [baseRows, setBaseRows] = useState(() =>
    rowsFrom(item, 'base', originalRelease),
  );
  const initialAffixes = () =>
    item.affixLayout && !item.affixes.length
      ? affixPositions.map(() => newRow())
      : rowsFrom(item, 'affix', originalRelease);
  const [affixRows, setAffixRows] = useState(initialAffixes);
  const [images, setImages] = useState(savedImages);
  const [persist, setPersist] = useState(savedImages.length > 0);
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [zoom, setZoom] = useState(1);
  const release = releases.find(
    (entry) => entry.version.id === draft.gameVersionId,
  );
  const isArchery = Boolean(archerySlot(draft.slotId));
  const structured = Boolean(draft.affixLayout) || isArchery;
  const usesReview = !release && draft.equipmentLevel === 100;
  const draftSets = usesReview ? reviewSets(draft.slotId) : provisionalSets;
  const observedSet = usesReview
    ? reviewSets(draft.slotId).find((entry) => entry.id === draft.setId)
    : undefined;
  const observedBase = usesReview
    ? reviewBase(draft.slotId, draft.quality)
    : undefined;
  const arenaChoices =
    usesReview || release?.equipmentDevelopment
      ? reviewArena(draft.slotId)
      : [];
  const definitions =
    release?.equipment.filter(
      (entry) =>
        (entry.loadout?.equipmentLevel ?? entry.requiredLevel) ===
          draft.equipmentLevel &&
        entry.slotId === draft.slotId &&
        entry.quality === draft.quality &&
        (release.equipmentDevelopment ||
          !draft.setId ||
          entry.setId === draft.setId),
    ) ?? [];
  const selectedDefinition =
    definitions.find((entry) => entry.id === draft.definitionId) ??
    (definitions.length === 1 ? definitions[0] : undefined);
  const sets = release
    ? (release.equipmentSets ?? []).filter(
        (set) =>
          set.group === equipmentSetGroup(draft.slotId) ||
          (!set.group && !isArchery),
      )
    : draftSets;
  const selectedSet = release?.equipmentSets?.find(
    (entry) => entry.id === (draft.setId ?? selectedDefinition?.setId),
  );
  function maximumFor(row: ManualRow, index: number) {
    const caps =
      release?.affixCaps.filter(
        (cap) =>
          cap.affixId === row.id &&
          cap.tierId === (selectedDefinition?.tierId ?? draft.tierId) &&
          cap.quality === draft.quality &&
          (cap.tuningStage === draft.tuningStage ||
            (release.equipmentDevelopment && cap.tuningStage === null)),
      ) ?? [];
    const exact = caps.filter(
      (entry) => entry.tuningStage === draft.tuningStage,
    );
    const applicable = exact.length ? exact : caps;
    const cap = applicable.length === 1 ? applicable[0] : undefined;
    if (
      cap?.maximum.status === 'RECORDED' ||
      cap?.maximum.status === 'ESTIMATED'
    )
      return {
        value: cap.maximum.value,
        unit: cap.unit,
        statusLabel: valueStatusLabel(cap.maximum),
        review: undefined,
      };
    if (!usesReview) return undefined;
    const candidate = reviewMaximum(row.label, draft.slotId, index);
    if (!candidate) return undefined;
    return {
      ...candidate,
      statusLabel: reviewStatus[candidate.status as ReviewStatus],
      review: {
        source: 'issue-021-review-v4',
        status: candidate.status as ReviewStatus,
        value: candidate.value,
        unit: candidate.unit,
      },
    };
  }
  const context = (change: Partial<EquipmentInstance>) => {
    Object.keys(change).forEach((key) => touched.current.add(key));
    setDraft((previous) => ({
      ...previous,
      ...(structured ? { definitionId: undefined } : {}),
      ...change,
    }));
    const invalidate = (rows: ManualRow[]) =>
      rows.map((row) => ({
        ...row,
        original: undefined,
        confirmed: structured ? row.confirmed : false,
        ...(structured &&
        row.valueMode === 'MAX' &&
        (release || !('setId' in change))
          ? { text: '', valueMode: 'MANUAL' as const, reviewMaximum: undefined }
          : {}),
      }));
    setBaseRows(invalidate);
    setAffixRows(invalidate);
  };
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    try {
      const arenaEffectId =
        arenaChoices.find((entry) => entry.id === affixRows[5]?.id)?.id ??
        (draft.arenaEffectId === affixRows[5]?.id
          ? draft.arenaEffectId
          : undefined);
      if (
        !isArchery &&
        draft.affixLayout &&
        draft.equipmentLevel === 100 &&
        new Set(affixRows.slice(1, 5).map((row) => row.label.trim())).size !== 4
      )
        throw new Error('第 2 至 5 條隨機詞不可重複。');
      const matching = release?.equipment.filter(
        (def) =>
          def.name === draft.name &&
          (!draft.quality || draft.quality === def.quality) &&
          (!draft.tierId || draft.tierId === def.tierId) &&
          (!draft.slotId || draft.slotId === def.slotId),
      );
      const identified = structured
        ? selectedDefinition
        : matching?.length === 1
          ? matching[0]
          : undefined;
      const assembled = applyManualRows(
        {
          ...draft,
          affixLayout: isArchery ? undefined : draft.affixLayout,
          arenaEffectId: isArchery ? undefined : arenaEffectId,
          equipmentLevel: draft.equipmentLevel ?? 100,
          definitionId: identified?.id ?? draft.definitionId,
          slotId: identified?.slotId ?? draft.slotId,
          tierId: identified?.tierId ?? draft.tierId,
          quality: identified?.quality ?? draft.quality,
        },
        isArchery ? (item.createdAt ? baseRows : []) : baseRows,
        isArchery
          ? item.createdAt
            ? affixRows.filter((row) => row.label)
            : []
          : affixRows,
        item,
      );
      assembled.imageIds = persist ? images.map((image) => image.id) : [];
      await onSave(
        EquipmentInstanceSchema.parse(
          resolveEquipment(assembled, release).equipment,
        ),
        persist ? images : [],
      );
    } catch (reason) {
      setError(failureMessage(reason));
    }
  }
  return (
    <form className="panel equipment-editor" onSubmit={submit}>
      <h2>{item.name ?? '裝備人工校對'}</h2>
      <div className="ocr-notice">
        可使用本機 OCR
        或文字匯入取得候選；未勾選確認的值仍保存為未知，既有人工輸入不會被辨識覆蓋。
      </div>
      <label htmlFor="equipment-images">
        選擇裝備截圖（PNG／JPEG／WebP，最多 3 張）
      </label>
      <input
        id="equipment-images"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        multiple
        disabled={busy || reading}
        onChange={async (event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = '';
          setError('');
          if (files.length + images.length > 3) {
            setError('每件裝備最多 3 張原圖。');
            return;
          }
          setReading(true);
          try {
            const added = await Promise.all(
              files.map((file) => readEquipmentImage(file, draft.id)),
            );
            setImages((previous) => [...previous, ...added]);
            if (!item.createdAt)
              setDraft((previous) => ({
                ...previous,
                creationMethod: 'SCREENSHOT',
              }));
          } catch (reason) {
            setError(failureMessage(reason));
          } finally {
            setReading(false);
          }
        }}
      />
      {images.length > 0 && (
        <div className="image-review">
          <div className="toolbar">
            <button
              type="button"
              className="secondary-button"
              onClick={() => setRotation((previous) => (previous + 90) % 360)}
            >
              旋轉預覽
            </button>
            <label className="inline-label">
              放大
              <input
                aria-label="截圖放大倍率"
                type="range"
                min="1"
                max="3"
                step=".25"
                value={zoom}
                onChange={(event) => setZoom(Number(event.target.value))}
              />
            </label>
          </div>
          {images.map((image) => (
            <figure key={image.id}>
              <div className="image-viewport">
                <img
                  alt={'裝備原圖：' + image.name}
                  src={image.dataUrl}
                  style={{
                    transform:
                      'rotate(' + rotation + 'deg) scale(' + zoom + ')',
                  }}
                />
              </div>
              <figcaption>
                {image.name} · {image.width} × {image.height}
                <button
                  type="button"
                  className="text-button"
                  onClick={() =>
                    setImages((previous) =>
                      previous.filter((item) => item.id !== image.id),
                    )
                  }
                >
                  移除此圖
                </button>
              </figcaption>
            </figure>
          ))}
          <label className="check-label">
            <input
              type="checkbox"
              checked={persist}
              onChange={(event) => setPersist(event.target.checked)}
            />
            我同意將原圖保存在本機，並包含於 JSON 備份
          </label>
          {!persist && (
            <p className="field-note">
              原圖只在本次編輯預覽，儲存時不保留圖片。
            </p>
          )}
        </div>
      )}
      {!structured && (
        <Suspense fallback={<p>載入辨識介面…</p>}>
          <OcrPanel
            images={images}
            release={release}
            disabled={busy || reading}
            onAdd={(candidate, kind) => {
              const current = kind === 'base' ? baseRows : affixRows;
              const added = addOcrCandidate(current, candidate, kind);
              if (added.added) {
                if (kind === 'base') setBaseRows(added.rows);
                else setAffixRows(added.rows);
              }
              return added.message;
            }}
            onMetadata={(candidate) => {
              const field = candidate.field;
              if (candidate.value === null || touched.current.has(field))
                return false;
              const current = draft[field];
              if (
                field === 'name'
                  ? !!current && current !== '新裝備草稿'
                  : current !== null &&
                    current !== undefined &&
                    current !== false
              )
                return false;
              const patch: Partial<EquipmentInstance> = {};
              if (field === 'name' && typeof candidate.value === 'string')
                patch.name = candidate.value;
              else if (
                field === 'quality' &&
                typeof candidate.value === 'string'
              )
                patch.quality = candidate.value;
              else if (
                field === 'tierId' &&
                typeof candidate.value === 'string'
              )
                patch.tierId = candidate.value;
              else if (
                field === 'slotId' &&
                typeof candidate.value === 'string'
              )
                patch.slotId = candidate.value;
              else if (
                field === 'tuningStage' &&
                typeof candidate.value === 'number'
              )
                patch.tuningStage = candidate.value;
              else if (
                field === 'isChengYin' &&
                typeof candidate.value === 'boolean'
              )
                patch.isChengYin = candidate.value;
              else return false;
              context(patch);
              setDraft((previous) => ({
                ...previous,
                ocrMetadata: [
                  ...(previous.ocrMetadata ?? []),
                  { field, trace: candidate.trace },
                ],
              }));
              return true;
            }}
          />
        </Suspense>
      )}
      <label htmlFor="equipment-name">裝備名稱（玩家標籤）</label>
      <input
        id="equipment-name"
        value={draft.name ?? ''}
        maxLength={100}
        required
        onChange={(event) =>
          setDraft((previous) => ({
            ...previous,
            name: remember('name', event.target.value),
            definitionId: undefined,
          }))
        }
        disabled={busy}
      />
      <label htmlFor="equipment-level">裝備等級</label>
      <input
        id="equipment-level"
        type="number"
        min="1"
        step="1"
        required
        value={draft.equipmentLevel ?? 100}
        onChange={(event) => {
          const equipmentLevel = event.target.valueAsNumber;
          if (structured) context({ equipmentLevel, tierId: null });
          else setDraft((previous) => ({ ...previous, equipmentLevel }));
        }}
        disabled={busy}
      />
      {structured && (
        <fieldset disabled={busy}>
          <legend>裝備基礎屬性</legend>
          <label htmlFor="generated-slot">裝備部位</label>
          <select
            id="generated-slot"
            required
            value={draft.slotId ?? ''}
            onChange={(event) => {
              const slotId = event.target.value || undefined;
              context({
                slotId,
                tierId: null,
                setId: undefined,
                arenaEffectId: undefined,
                affixLayout: archerySlot(slotId)
                  ? undefined
                  : 'FIXED_RANDOM_TUNED',
              });
              setAffixRows((rows) => {
                if (isArchery && !archerySlot(slotId))
                  return affixPositions.map(() => newRow());
                return rows.map((row, index) =>
                  index === 5 && row.id.startsWith('arena-') ? newRow() : row,
                );
              });
            }}
          >
            <option value="">選擇部位</option>
            {[
              ...new Map([
                ...equipmentSlots.map(([id, name]) => [id, name] as const),
                ...(release?.equipment.map(
                  ({ slotId }) =>
                    [
                      slotId,
                      equipmentSlots.find(([id]) => id === slotId)?.[1] ??
                        slotId,
                    ] as const,
                ) ?? []),
                ...(draft.slotId &&
                !equipmentSlots.some(([id]) => id === draft.slotId)
                  ? [[draft.slotId, draft.slotId] as const]
                  : []),
              ]),
            ].map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
          <label htmlFor="generated-quality">裝備品質</label>
          <select
            id="generated-quality"
            required
            value={draft.quality ?? ''}
            onChange={(event) =>
              context({ quality: event.target.value || null, tierId: null })
            }
          >
            <option value="">選擇品質</option>
            {[
              ...new Set([
                'purple',
                'gold',
                ...(release?.equipment.map((entry) => entry.quality) ?? []),
                ...(draft.quality ? [draft.quality] : []),
              ]),
            ].map((quality) => (
              <option key={quality} value={quality}>
                {quality === 'purple'
                  ? '紫裝'
                  : quality === 'gold'
                    ? '金裝'
                    : quality}
              </option>
            ))}
          </select>
          <label htmlFor="generated-version">裝備資料版本</label>
          <select
            id="generated-version"
            value={draft.gameVersionId ?? ''}
            onChange={(event) =>
              context({
                gameVersionId: event.target.value || null,
                tierId: null,
              })
            }
          >
            <option value="">未指定版本</option>
            {releases.map((entry) => (
              <option key={entry.version.id} value={entry.version.id}>
                {entry.version.id}
              </option>
            ))}
          </select>
          {definitions.length > 1 && (
            <>
              <label htmlFor="generated-definition">同條件裝備定義</label>
              <select
                id="generated-definition"
                value={selectedDefinition?.id ?? ''}
                onChange={(event) =>
                  context({
                    definitionId: event.target.value || undefined,
                    tierId: null,
                  })
                }
              >
                <option value="">選擇裝備定義</option>
                {definitions.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.name}
                  </option>
                ))}
              </select>
            </>
          )}
          {isArchery ? (
            <p>弓箭與射玦只使用配對套裝效果。</p>
          ) : selectedDefinition?.baseStats.length ? (
            <dl>
              {selectedDefinition.baseStats.map(({ statId, value }) => (
                <div key={statId}>
                  <dt>
                    {release?.stats.find((entry) => entry.id === statId)
                      ?.name ?? statId}
                  </dt>
                  <dd>
                    {value.value ?? '未知'} · {valueStatusLabel(value)}
                  </dd>
                </div>
              ))}
            </dl>
          ) : observedBase ? (
            <dl>
              {Object.entries(observedBase.stats)
                .filter(([, stat]) => stat)
                .map(([id, stat]) => (
                  <div key={id}>
                    <dt>{baseLabels[id]}</dt>
                    <dd>
                      {stat.value} · {reviewStatus[stat.status as ReviewStatus]}
                    </dd>
                  </div>
                ))}
            </dl>
          ) : (
            <p>基礎屬性未知，待同等級、部位與品質資料。</p>
          )}
          {!isArchery && (
            <>
              <label className="check-label">
                <input
                  type="checkbox"
                  checked={draft.isChengYin}
                  onChange={(event) => {
                    const enabled = event.target.checked;
                    context({ isChengYin: enabled });
                    setAffixRows((rows) =>
                      rows.map((row, index) =>
                        index < 5
                          ? {
                              ...row,
                              valueMode: enabled ? 'CHENG_YIN' : 'MANUAL',
                              maxOnChengYinConfirmed: false,
                            }
                          : row,
                      ),
                    );
                  }}
                />
                使用承音（已確認實值優先，普通詞缺值時依適用規則預估）
              </label>
              <label htmlFor="generated-stage">調律階段</label>
              <input
                id="generated-stage"
                type="number"
                min="0"
                step="1"
                value={draft.tuningStage ?? ''}
                onChange={(event) =>
                  context({
                    tuningStage:
                      event.target.value === ''
                        ? null
                        : event.target.valueAsNumber,
                  })
                }
              />
            </>
          )}
        </fieldset>
      )}
      {!structured && (
        <>
          <p className="field-note">
            裝備本身不需選擇遊戲版本；傷害計算使用角色的版本資料。
          </p>
          <details>
            <summary>品質與階級等補充欄位（可留白）</summary>
            <label htmlFor="equipment-quality">品質</label>
            <select
              id="equipment-quality"
              value={draft.quality ?? ''}
              disabled={busy}
              onChange={(event) =>
                context({ quality: event.target.value || null })
              }
            >
              <option value="">未知</option>
              <option value="purple">紫裝（人工指定）</option>
              {draft.quality && draft.quality !== 'purple' && (
                <option value={draft.quality}>{draft.quality}</option>
              )}
            </select>
            <label htmlFor="equipment-tier">階級代號（未確認可留白）</label>
            <input
              id="equipment-tier"
              value={draft.tierId ?? ''}
              onChange={(event) =>
                context({ tierId: event.target.value || null })
              }
              disabled={busy}
              pattern="[a-z0-9][a-z0-9_-]*"
            />
            <label htmlFor="equipment-slot">部位代號（未確認可留白）</label>
            <input
              id="equipment-slot"
              value={draft.slotId ?? ''}
              onChange={(event) =>
                setDraft((previous) => ({
                  ...previous,
                  slotId: remember('slotId', event.target.value || undefined),
                }))
              }
              disabled={busy}
              pattern="[a-z0-9][a-z0-9_-]*"
            />
            <label className="check-label">
              <input
                type="checkbox"
                checked={draft.isChengYin}
                onChange={(event) => {
                  context({ isChengYin: event.target.checked });
                  setAffixRows((rows) =>
                    rows.map((row) => ({
                      ...row,
                      original: undefined,
                      confirmed: false,
                      valueMode: event.target.checked ? 'CHENG_YIN' : 'MANUAL',
                      maxOnChengYinConfirmed: false,
                    })),
                  );
                }}
                disabled={busy}
              />
              此裝備有承音特徵（先查實值，缺值才用適用模型）
            </label>
            <label htmlFor="equipment-tuning">調律階段（未知留白）</label>
            <input
              id="equipment-tuning"
              type="number"
              min="0"
              step="1"
              value={draft.tuningStage ?? ''}
              onChange={(event) =>
                context({
                  tuningStage:
                    event.target.value === ''
                      ? null
                      : Number(event.target.value),
                })
              }
              disabled={busy}
            />
          </details>
        </>
      )}
      {!isArchery && (
        <ManualRows
          title="基礎屬性"
          rows={baseRows}
          setRows={setBaseRows}
          busy={busy}
          release={release}
          kind="base"
        />
      )}
      {!isArchery && structured && (
        <button
          type="button"
          className="secondary-button"
          disabled={busy}
          onClick={() =>
            setAffixRows((rows) =>
              rows.map((row, index) => {
                const cap = maximumFor(row, index);
                return cap
                  ? {
                      ...row,
                      text: String(cap.value),
                      confirmed: false,
                      valueMode: 'MAX',
                      maxOnChengYinConfirmed: true,
                      original: undefined,
                      reviewMaximum: cap.review,
                    }
                  : row;
              }),
            )
          }
        >
          填入所有已知滿值
        </button>
      )}
      {!isArchery && (
        <ManualRows
          title="既有詞條"
          rows={affixRows}
          setRows={setAffixRows}
          busy={busy}
          release={release}
          kind="affix"
          chengYin={draft.isChengYin}
          positions={structured ? affixPositions : undefined}
          maximumFor={structured ? maximumFor : undefined}
          choicesFor={
            selectedDefinition?.affixPositions && release
              ? (index) => {
                  const role =
                    index === 0
                      ? 'fixed'
                      : index === 5
                        ? 'attunement'
                        : 'random';
                  const pool = selectedDefinition.affixPositions![role];
                  return release.affixes
                    .filter((entry) => pool.includes(entry.id))
                    .map((entry) => entry.name);
                }
              : (usesReview || release?.equipmentDevelopment) && structured
                ? (index) => reviewChoices(draft.slotId, index)
                : undefined
          }
          arenaChoices={arenaChoices}
          quality={draft.quality}
        />
      )}
      {structured && (
        <fieldset disabled={busy}>
          <legend>套裝效果</legend>
          <label htmlFor="generated-set">套裝</label>
          <select
            id="generated-set"
            value={draft.setId ?? selectedDefinition?.setId ?? ''}
            onChange={(event) =>
              context({ setId: event.target.value || undefined, tierId: null })
            }
          >
            <option value="">依裝備定義／未指定</option>
            {sets.map((set) => (
              <option key={set.id} value={set.id}>
                {set.name}
              </option>
            ))}
            {draft.setId && !sets.some((set) => set.id === draft.setId) && (
              <option value={draft.setId}>{draft.setId}</option>
            )}
          </select>
          {selectedSet?.verified ? (
            <ul>
              {selectedSet.bonuses.map((bonus) => (
                <li key={bonus.pieces}>
                  {bonus.pieces} 件套
                  <ul>
                    {bonus.stats.map(({ statId, value }) => (
                      <li key={statId}>
                        {release?.stats.find((entry) => entry.id === statId)
                          ?.name ?? statId}{' '}
                        {value.value ?? '未知'} · {valueStatusLabel(value)}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          ) : observedSet ? (
            <p>
              {observedSet.pieces} 件套 · {observedSet.stat} +
              {observedSet.value ?? '未知'}
              {observedSet.stat.endsWith('率') ? '%' : ''} ·{' '}
              {reviewStatus[observedSet.status as ReviewStatus]} · 生效等級{' '}
              {observedSet.effectiveLevel ?? '未知'}
              {!isArchery && '；四件套事件待審核'}
            </p>
          ) : (
            <p>套裝效果未知，待同版本資料。</p>
          )}
        </fieldset>
      )}
      {!structured && (
        <EquipmentRulesPanel
          key={JSON.stringify([draft, baseRows, affixRows])}
          disabled={busy || reading}
          getEquipment={() =>
            applyManualRows(structuredClone(draft), baseRows, affixRows, item)
          }
          release={release}
          onlyExplicit={draft.onlyExplicit ?? false}
          onOnlyExplicit={(value) =>
            setDraft((previous) => ({ ...previous, onlyExplicit: value }))
          }
          onMaximum={() =>
            setAffixRows((rows) =>
              rows.map((row) => ({
                ...row,
                valueMode: 'MAX',
                maxOnChengYinConfirmed: true,
              })),
            )
          }
        />
      )}
      {error && (
        <p role="alert" className="error-message">
          {error}
        </p>
      )}
      <p className="field-note">
        保存的是人工草稿，不等同合法裝備。空白或未確認數字不當作
        0；所有推估沿用「預估值」標示。
      </p>
      <div className="toolbar">
        <button
          type="submit"
          className="secondary-button"
          disabled={busy || reading || !draft.name?.trim()}
        >
          {structured && !item.createdAt ? '生成並儲存裝備' : '確認並儲存裝備'}
        </button>
        <button
          type="button"
          className="secondary-button"
          disabled={busy || reading}
          onClick={() => {
            setDraft(structuredClone(item));
            setBaseRows(rowsFrom(item, 'base', originalRelease));
            setAffixRows(initialAffixes());
            setError('');
          }}
        >
          還原本次數值修改
        </button>
      </div>
    </form>
  );
}
// Names observed in the user's screenshot drafts; these are labels, not game values.
const draftAffixNames = [
  '最大外功攻擊',
  '最小外功攻擊',
  '最大鳴金攻擊',
  '最大無相攻擊',
  '全武學增效',
  '劍武學增傷',
  '外功穿透',
  '會心率',
  '會意率',
  '精準率',
  '勢',
  '勁',
  '[轉]勢',
  '[轉]勁',
  '[轉]最大外功攻擊',
  '對首領單位增傷',
  '無名劍法・蓄力技增傷',
  '弓箭弱點傷害提升',
  '弓箭拉弓速度提升',
  '箭矢飛行速度增加',
  '停淵止水單位消耗減少',
  '停淵止水降速比例增加',
  '弓箭基礎傷害提升',
  '箭矢最大飛行時長增加',
];
function ManualRows({
  title,
  rows,
  setRows,
  busy,
  release,
  kind,
  chengYin = false,
  positions,
  maximumFor,
  choicesFor,
  arenaChoices = [],
  quality,
}: {
  title: string;
  rows: ManualRow[];
  setRows: (change: (rows: ManualRow[]) => ManualRow[]) => void;
  busy: boolean;
  release?: GameDataRelease;
  kind: 'base' | 'affix';
  chengYin?: boolean;
  positions?: string[];
  maximumFor?: (
    row: ManualRow,
    index: number,
  ) =>
    | {
        value: number;
        unit: string | null;
        statusLabel: string;
        review?: ManualRow['reviewMaximum'];
      }
    | undefined;
  choicesFor?: (index: number) => string[];
  arenaChoices?: ReturnType<typeof reviewArena>;
  quality?: string | null;
}) {
  const [customRows, setCustomRows] = useState<string[]>([]);
  const choices = [
    ...new Set([
      ...(release?.affixes.map((item) => item.name) ?? []),
      ...draftAffixNames,
      ...level100.maxima.flatMap((entry) => entry.affixes),
    ]),
  ];
  const update = (key: string, change: Partial<ManualRow>) =>
    setRows((previous) =>
      previous.map((row) => (row.key === key ? { ...row, ...change } : row)),
    );
  return (
    <fieldset disabled={busy}>
      <legend>{title}</legend>
      {rows.length === 0 && (
        <p className="muted">尚無{title}，也可先保存空白草稿。</p>
      )}
      {rows.map((row, index) => {
        const position = positions?.[index];
        const maximum = maximumFor?.(row, index);
        const rowChoices = choicesFor?.(index) ?? choices;
        const arena =
          index === 5
            ? arenaChoices.find((entry) => entry.id === row.id)
            : undefined;
        return (
          <div key={row.key} className="manual-row">
            <label htmlFor={row.key + '-name'}>
              {position ?? `${title}名稱 ${index + 1}`}
            </label>
            {kind === 'affix' ? (
              (() => {
                const custom =
                  customRows.includes(row.key) ||
                  (!!row.label && !arena && !rowChoices.includes(row.label));
                const selected = arena?.id ?? (custom ? '__custom' : row.label);
                const setLabel = (label: string) => {
                  const matches = release?.affixes.filter(
                    (def) => def.name === label,
                  );
                  update(row.key, {
                    label,
                    id:
                      matches?.length === 1
                        ? matches[0].id
                        : 'manual-' + crypto.randomUUID(),
                    original: undefined,
                    confirmed: false,
                    ...(position && {
                      text: '',
                      valueMode: chengYin && index < 5 ? 'CHENG_YIN' : 'MANUAL',
                      reviewMaximum: undefined,
                    }),
                  });
                };
                return (
                  <>
                    <select
                      id={row.key + '-name'}
                      value={selected}
                      required
                      onChange={(event) => {
                        const value = event.target.value;
                        const effect =
                          index === 5
                            ? arenaChoices.find((entry) => entry.id === value)
                            : undefined;
                        if (effect) {
                          update(row.key, {
                            id: effect.id,
                            label: effect.name,
                            text: '',
                            confirmed: false,
                            valueMode: 'MANUAL',
                            original: undefined,
                            reviewMaximum: undefined,
                          });
                          return;
                        }
                        setCustomRows((previous) =>
                          value === '__custom'
                            ? [...new Set([...previous, row.key])]
                            : previous.filter((key) => key !== row.key),
                        );
                        setLabel(value === '__custom' ? '' : value);
                      }}
                    >
                      <option value="">請選擇詞條</option>
                      {rowChoices.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                      {index === 5 && arenaChoices.length > 0 && (
                        <optgroup label="止戈（僅 PvP）">
                          {arenaChoices.map((entry) => (
                            <option key={entry.id} value={entry.id}>
                              {entry.name}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      <option value="__custom">其他（手動輸入）</option>
                    </select>
                    {custom && (
                      <>
                        <label htmlFor={row.key + '-custom'}>
                          手動輸入詞條名稱 {index + 1}
                        </label>
                        <input
                          id={row.key + '-custom'}
                          value={row.label}
                          required
                          maxLength={100}
                          onChange={(event) => setLabel(event.target.value)}
                        />
                      </>
                    )}
                  </>
                );
              })()
            ) : (
              <input
                id={row.key + '-name'}
                value={row.label}
                required
                maxLength={100}
                onChange={(event) => {
                  const label = event.target.value;
                  const match = release?.stats.filter(
                    (def) => def.name === label,
                  );
                  update(row.key, {
                    label,
                    id:
                      match?.length === 1
                        ? match[0].id
                        : 'manual-' + crypto.randomUUID(),
                    original: undefined,
                    confirmed: false,
                  });
                }}
              />
            )}
            {arena ? (
              <p>
                止戈 · 僅 PvP · {reviewStatus[arena.status as ReviewStatus]}。
                {arena.trigger}。
                {quality === 'gold'
                  ? arena.quality.gold
                  : quality === 'purple'
                    ? arena.quality.purple
                    : '依品質決定'}
              </p>
            ) : (
              <>
                <label htmlFor={row.key + '-value'}>
                  {position
                    ? `${position}數值`
                    : `${title}數值 ${index + 1}（原單位）`}
                </label>
                <input
                  id={row.key + '-value'}
                  type="number"
                  step="any"
                  value={row.text}
                  onChange={(event) =>
                    update(row.key, {
                      text: event.target.value,
                      confirmed: !!position && event.target.value !== '',
                      ...(position && {
                        valueMode:
                          chengYin && index < 5 ? 'CHENG_YIN' : 'MANUAL',
                        reviewMaximum: undefined,
                      }),
                    })
                  }
                />
                {position && row.label && (
                  <div>
                    <span>
                      {maximum
                        ? `最高值 ${maximum.value}${maximum.unit ?? ''}${maximum.statusLabel ? ' · ' + maximum.statusLabel : ''}`
                        : '最高值未知'}
                    </span>
                    {maximum && (
                      <button
                        type="button"
                        className="text-button"
                        onClick={() =>
                          update(row.key, {
                            text: String(maximum.value),
                            confirmed: false,
                            valueMode: 'MAX',
                            maxOnChengYinConfirmed: true,
                            original: undefined,
                            reviewMaximum: maximum.review,
                          })
                        }
                      >
                        填入{position}滿值
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
            {!position && (
              <>
                <label className="check-label">
                  <input
                    aria-label={'已確認' + title + ' ' + (index + 1)}
                    type="checkbox"
                    checked={row.confirmed}
                    disabled={row.text.trim() === ''}
                    onChange={(event) =>
                      update(row.key, {
                        confirmed: event.target.checked,
                        original: undefined,
                      })
                    }
                  />
                  已人工核對此值
                </label>
                <span className="muted">
                  {row.original &&
                  row.text === row.originalText &&
                  row.label === row.originalLabel &&
                  row.confirmed === row.originalConfirmed
                    ? valueStatusLabel(row.original)
                    : row.confirmed
                      ? '手動輸入（待儲存）'
                      : '未知（原文待確認）'}
                </span>
              </>
            )}
            {kind === 'affix' && !position && (
              <>
                <label htmlFor={row.key + '-mode'}>
                  有效值模式 {index + 1}
                </label>
                <select
                  id={row.key + '-mode'}
                  value={row.valueMode ?? (chengYin ? 'CHENG_YIN' : 'MANUAL')}
                  onChange={(event) =>
                    update(row.key, {
                      valueMode: event.target.value as ManualRow['valueMode'],
                      maxOnChengYinConfirmed: event.target.value === 'MAX',
                    })
                  }
                >
                  <option value="MANUAL">目前值（人工確認優先）</option>
                  <option value="CHENG_YIN">
                    承音（人工覆寫／實值／適用模型）
                  </option>
                  <option value="MAX">明確選擇當階滿值（取代承音預覽）</option>
                </select>
                <p className="field-note">
                  模式只影響有效值，不改寫原值。承音模式保留已確認的實例覆寫；選擇滿值即明確解除同詞條承音衝突。
                </p>
              </>
            )}
            {row.ocr && (
              <details className="ocr-evidence">
                <summary>辨識原文與信心</summary>
                <p>{row.ocr.rawText}</p>
                <p>
                  辨識信心：
                  {row.ocr.confidence === null
                    ? '未知'
                    : Math.round(row.ocr.confidence * 100) + '%'}
                  ；尚需人工核對
                </p>
                <p>
                  原候選：{row.ocr.recognizedLabel}{' '}
                  {row.ocr.recognizedValue ?? '未知'}
                  {row.ocr.unit}
                </p>
              </details>
            )}
            {row.original && (
              <details>
                <summary>原數值依據</summary>
                <pre>{JSON.stringify(row.original, null, 2)}</pre>
              </details>
            )}
            {!position && (
              <button
                type="button"
                className="text-button"
                onClick={() =>
                  setRows((previous) =>
                    previous.filter((item) => item.key !== row.key),
                  )
                }
              >
                移除{title} {index + 1}
              </button>
            )}
          </div>
        );
      })}
      {!positions && (
        <button
          className="secondary-button"
          type="button"
          onClick={() => setRows((previous) => [...previous, newRow()])}
        >
          新增{title}
        </button>
      )}
    </fieldset>
  );
}
