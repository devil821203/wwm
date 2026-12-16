import { useEffect, useRef, useState } from 'react';
import { playerRepository } from '../database';
import { OfficialGearList, OfficialProfilePanel } from './OfficialProfilePanel';
import {
  maxOfficialJsonLength,
  previewOfficialImport,
} from './official-import';
import bookmarkletSource from './official-export.js?raw';

const dashboardUrl = 'https://www.wherewindsmeetgame.com/m/2025h5sjgj/en/';
const bookmarklet = 'javascript:' + encodeURIComponent(bookmarkletSource);

export default function OfficialImport({
  onSaved,
}: {
  onSaved: (characterId: string, buildId: string) => void;
}) {
  const [text, setText] = useState('');
  const [preview, setPreview] =
    useState<ReturnType<typeof previewOfficialImport>>();
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [showBookmarkUrl, setShowBookmarkUrl] = useState(false);
  const link = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    link.current?.setAttribute('href', bookmarklet);
  }, []);
  return (
    <section className="panel" aria-label="官方裝備匯入">
      <h2>官方裝備匯入</h2>
      <p>
        把下方書籤拖到書籤列。在官方角色頁登入並載入自己的角色後，執行書籤，再把
        JSON 貼回此處。
      </p>
      <div className="toolbar">
        <a ref={link} draggable onClick={(event) => event.preventDefault()}>
          匯出 WWM 角色書籤
        </a>
        <a href={dashboardUrl} target="_blank" rel="noreferrer">
          開啟國際服官方角色頁
        </a>
        <button
          type="button"
          aria-expanded={showBookmarkUrl}
          onClick={() => setShowBookmarkUrl(!showBookmarkUrl)}
        >
          顯示書籤網址
        </button>
      </div>
      {showBookmarkUrl && (
        <label>
          書籤網址，可複製到瀏覽器書籤的網址欄
          <input
            value={bookmarklet}
            readOnly
            onFocus={(event) => event.currentTarget.select()}
          />
        </label>
      )}
      <label>
        官方角色 JSON
        <textarea
          value={text}
          maxLength={maxOfficialJsonLength}
          rows={4}
          disabled={saving}
          onChange={(event) => {
            setText(event.target.value);
            setPreview(undefined);
            setError('');
          }}
        />
      </label>
      <label>
        選擇官方 JSON 檔
        <input
          type="file"
          accept=".json,application/json"
          disabled={saving}
          onChange={async (event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file) return;
            setPreview(undefined);
            setError('');
            try {
              if (file.size > maxOfficialJsonLength)
                throw Error('角色 JSON 超過可匯入大小。');
              setText(await file.text());
            } catch (reason) {
              setText('');
              setError(
                reason instanceof Error ? reason.message : '無法讀取檔案。',
              );
            }
          }}
        />
      </label>
      <button
        disabled={!text.trim() || saving}
        onClick={() => {
          setError('');
          try {
            setPreview(previewOfficialImport(text));
          } catch (reason) {
            setPreview(undefined);
            setError(reason instanceof Error ? reason.message : '無法預覽。');
          }
        }}
      >
        預覽官方配裝
      </button>
      {error && <p role="alert">{error}</p>}
      {preview && (
        <section aria-label="官方配裝預覽">
          <h3>
            {preview.character.name} · {preview.equipment.length} 件裝備
          </h3>
          <OfficialProfilePanel
            build={preview.build}
            equipment={preview.equipment}
          />
          <OfficialGearList equipment={preview.equipment} />
          {preview.warnings.length > 0 && (
            <details>
              <summary>部分欄位待對照</summary>
              <ul>
                {preview.warnings.map((message) => (
                  <li key={message}>{message}</li>
                ))}
              </ul>
            </details>
          )}
          <button
            disabled={saving}
            onClick={async () => {
              setSaving(true);
              setError('');
              try {
                await playerRepository.importJson(preview.archive);
                setText('');
                setPreview(undefined);
                onSaved(preview.character.id, preview.build.id);
              } catch {
                setError('無法保存官方配裝，請重新預覽後再試。');
              } finally {
                setSaving(false);
              }
            }}
          >
            儲存官方配裝
          </button>
        </section>
      )}
    </section>
  );
}
