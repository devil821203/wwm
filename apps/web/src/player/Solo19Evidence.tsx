import { useState } from 'react';
import { solo19Observations } from '@wwm/game-data';
import {
  resolveSolo19Judgment,
  solo19ArmoryBonus,
  type Solo19Armory,
} from '@wwm/stat-engine';

const sample = solo19Observations.panelSample;
const modes = {
  general: '通用',
  metal: '鳴金',
  stone: '裂石',
  silk: '牽絲',
} as const;
const judgment = resolveSolo19Judgment({
  accuracy: sample.accuracy / 100,
  crit: sample.crit / 100,
  affinity: sample.affinity / 100,
  directCrit: sample.directCrit / 100,
  directAffinity: sample.directAffinity / 100,
  grazeConversion: sample.grazeConversion / 100,
});
const rows = [
  ['會心', 'critical', sample.finalCrit],
  ['會意', 'affinity', sample.finalAffinity],
  ['擦傷', 'graze', sample.finalGraze],
  ['普傷', 'normal', sample.finalNormal],
] as const;

export function Solo19Evidence() {
  const [mode, setMode] = useState<Solo19Armory>('general');
  const bonus = solo19ArmoryBonus(mode);
  return (
    <details className="panel">
      <summary>國際服單人十九級 · 實測資料與判定預覽</summary>
      <p>角色等級上限 100。來源為使用者截圖轉錄，遊戲 Build 待確認。</p>
      <h3>傷害判定樣本（預估值）</h3>
      <ul>
        {rows.map(([label, key, observed]) => (
          <li key={key}>
            {label} · 實測 {observed.toFixed(2)}% · 預估{' '}
            {judgment ? (judgment[key] * 100).toFixed(2) + '%' : '未知'}
          </li>
        ))}
      </ul>
      <p>模型 {judgment?.model.id} · 判定抗性 85% · 精準基準 65%（預估）</p>
      <label>
        武庫模式
        <select
          value={mode}
          onChange={(event) => setMode(event.target.value as Solo19Armory)}
        >
          {Object.entries(modes).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <p>
        {modes[mode]}攻擊 +{bonus.attack.min}～{bonus.attack.max}，氣血 +
        {bonus.hp}（實測轉錄）
      </p>
    </details>
  );
}
