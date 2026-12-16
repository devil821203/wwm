import { useState } from 'react';
import { permanentPanelEffects } from '@wwm/stat-engine';
import reference from './panel-reference.json';

export function PanelReference() {
  const [held, setHeld] = useState(0);
  const [armory, setArmory] = useState<'general' | 'splendor'>('general');
  const [hp, setHp] = useState(String(reference.baseHp));
  const [lo, hi] = reference.armoryBonus;
  const effects = permanentPanelEffects({
    baseHp:
      hp.trim() && Number.isFinite(Number(hp)) && Number(hp) >= 0
        ? Number(hp)
        : null,
    hpBonusRatio: reference.hpBonusRatio,
    armory,
    armoryBonus: [lo, hi],
    arts: reference.arts.map((a) => ({
      attack: [a.attack[0], a.attack[1]],
      penetrationRatio: a.penetrationRatio,
    })),
  });
  return (
    <details className="panel-reference">
      <summary>武庫、氣血與穿透規格試算</summary>
      <p>
        {reference.source} · {reference.version}。獨立範例，未套用到角色或 DPS。
      </p>
      <label>
        範例武庫
        <select
          value={armory}
          onChange={(e) =>
            setArmory(e.target.value === 'general' ? 'general' : 'splendor')
          }
        >
          <option value="general">通用</option>
          <option value="splendor">鳴金</option>
        </select>
      </label>
      <p>
        外功加成 {effects.physical?.join('–')} · 鳴金加成{' '}
        {effects.elemental?.join('–')}
      </p>
      <label>
        範例基礎氣血
        <input
          type="number"
          min="0"
          value={hp}
          onChange={(e) => setHp(e.target.value)}
        />
      </label>
      <p>
        疊音 +{reference.hpBonusRatio * 100}% · 生效氣血 {effects.hp ?? '未知'}
      </p>
      <label>
        範例手持武器
        <select value={held} onChange={(e) => setHeld(Number(e.target.value))}>
          {reference.arts.map((a, i) => (
            <option key={a.name} value={i}>
              {a.name}
            </option>
          ))}
        </select>
      </label>
      <p>
        裂石 {effects.fixed?.join('–')} · 穿透{' '}
        {effects.estimatedPenetration?.toFixed(1)}（預估值）
      </p>
      <p>
        {reference.arts
          .map((a) => a.name + ' ' + a.attack.join('–'))
          .join(' ＋ ')}
        。兩門各以合計最小值 × {reference.arts[0].penetrationRatio} 估算後加總。
      </p>
    </details>
  );
}
