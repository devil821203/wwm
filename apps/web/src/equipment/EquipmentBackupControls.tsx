import { useState } from 'react';
import { parsePlayerBackup, type PlayerArchive } from '@wwm/game-data';
import { playerRepository } from '../player/database';
import { equipmentArchive } from './equipment-archive';

export function EquipmentBackupControls() {
  const [preview, setPreview] = useState<PlayerArchive>();
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  async function action(operation: () => Promise<void>) {
    setBusy(true);
    setError('');
    setStatus('');
    try {
      await operation();
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : '無法處理裝備庫備份。',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="panel">
      <summary>裝備庫批次備份</summary>
      <button
        disabled={busy}
        onClick={() =>
          void action(async () => {
            const data = equipmentArchive(await playerRepository.snapshot());
            const url = URL.createObjectURL(
              new Blob([JSON.stringify(data, null, 2)], {
                type: 'application/json',
              }),
            );
            const anchor = document.createElement('a');
            anchor.download = 'wwm-equipment.json';
            anchor.href = url;
            anchor.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
          })
        }
      >
        下載裝備庫備份
      </button>
      <label>
        選擇裝備庫備份
        <input
          type="file"
          disabled={busy}
          accept="application/json,.json"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            setPreview(undefined);
            if (file)
              void action(async () => {
                setPreview(
                  equipmentArchive(
                    parsePlayerBackup(await file.text()).archive,
                  ),
                );
              });
          }}
        />
      </label>
      {preview && (
        <section aria-label="裝備庫備份預覽">
          <p>
            裝備 {preview.equipment.length} 件 · 版本{' '}
            {preview.dataReleases.length} 筆 · 原圖{' '}
            {preview.equipmentImages?.length ?? 0} 張
          </p>
          <button
            disabled={busy || !preview.equipment.length}
            onClick={() =>
              void action(async () => {
                await playerRepository.importJson(preview);
                setPreview(undefined);
                setStatus('裝備庫備份已匯入。');
              })
            }
          >
            匯入裝備庫備份
          </button>
          <button disabled={busy} onClick={() => setPreview(undefined)}>
            取消裝備匯入
          </button>
        </section>
      )}
      {status && <p role="status">{status}</p>}
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
