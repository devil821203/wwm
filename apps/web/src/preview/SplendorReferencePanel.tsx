import { useState } from 'react';
import {
  generateReferencePanel,
  panelSources,
  splendorGear,
  splendorHearts,
} from './splendor-panel';

const tiers = [
  ...new Set(splendorGear.map((item) => item.baseFields['Gear Tier'])),
].sort((a, b) => b - a);

export function SplendorReferencePanel() {
  const [tier, setTier] = useState(100);
  const [rarity, setRarity] = useState('Gold');
  const [weapon, setWeapon] = useState<'Sword' | 'Spear'>('Sword');
  const [hearts, setHearts] = useState<readonly string[]>(splendorHearts);
  const [result, setResult] = useState<ReturnType<
    typeof generateReferencePanel
  > | null>(null);
  return (
    <section className="panel" aria-label="外部參考配置">
      <label>
        裝備階級
        <select
          value={tier}
          onChange={(event) => setTier(Number(event.target.value))}
        >
          {tiers.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
      </label>
      <label>
        裝備品質
        <select
          value={rarity}
          onChange={(event) => setRarity(event.target.value)}
        >
          <option value="Gold">金</option>
          <option value="Purple">紫</option>
          <option value="Blue">藍</option>
        </select>
      </label>
      <label>
        目前武器
        <select
          value={weapon}
          onChange={(event) =>
            setWeapon(event.target.value === 'Sword' ? 'Sword' : 'Spear')
          }
        >
          <option value="Sword">劍</option>
          <option value="Spear">槍</option>
        </select>
      </label>
      <fieldset>
        <legend>心法（突破 2、單人世界等級 18）</legend>
        {splendorHearts.map((name) => (
          <label key={name}>
            <input
              type="checkbox"
              checked={hearts.includes(name)}
              onChange={(event) =>
                setHearts(
                  event.target.checked
                    ? [...hearts, name]
                    : hearts.filter((entry) => entry !== name),
                )
              }
            />
            {name}
          </label>
        ))}
      </fieldset>
      <button
        type="button"
        onClick={() =>
          setResult(generateReferencePanel(tier, rarity, weapon, hearts))
        }
      >
        生成參考配置
      </button>
      {result && (
        <>
          <h2>生成裝備</h2>
          {result.outfit.length ? (
            <ul>
              {result.outfit.map((item) => (
                <li key={item.sourceIndex}>
                  {item.slot} · {item.name} · {item.baseFields['Gear Tier']} 階
                  · {item.rarity}
                </li>
              ))}
            </ul>
          ) : (
            <p>此條件沒有裝備候選。</p>
          )}
          {[
            'Weapon',
            'Helmet',
            'Chestpiece',
            'Bracer',
            'Greaves',
            'Disc',
            'Pendant',
          ]
            .filter((slot) => !result.outfit.some((item) => item.slot === slot))
            .map((slot) => (
              <p key={slot}>{slot}：未知</p>
            ))}
          <h2>配置心法</h2>
          <p>
            {result.selectedHearts.map((heart) => heart.name).join('、') ||
              '未選擇'}
          </p>
          <h2>人物數值面板</h2>
          <p>
            面板為預估小計。來源遊戲版本待確認，裝備詞條、套裝、心法觸發效果與實算率仍缺規則。
          </p>
          <dl>
            {result.rows.map(
              ({ label, base, equipment, innerWays, unit, subtotal }) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>
                    {subtotal === null
                      ? '未知'
                      : `${Number(subtotal.toFixed(6))}${unit}（預估值）`}
                    {' · '}人物{' '}
                    {base === undefined ? '未知' : `${base}${unit}（預估值）`}
                    {equipment !== undefined &&
                      ` · 裝備 +${equipment}${unit}（預估值）`}
                    {innerWays !== undefined &&
                      ` · 心法 +${innerWays}${unit}（預估值）`}
                  </dd>
                </div>
              ),
            )}
          </dl>
          <ul>
            {panelSources.map((source) => (
              <li key={source.module}>
                <a href={source.url}>{source.module}來源</a> ·{' '}
                {source.commit.slice(0, 7)}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
