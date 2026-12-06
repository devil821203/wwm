import actual from '../../../../data/staging/splendor-templates/player-equipment.json';

const theory = [
  ['劍', '最大外功攻擊', '劍武學增傷', '勢'],
  ['槍', '最大外功攻擊', '會意率', '勢'],
  ['環', '最大外功攻擊', '全武學增效', '勢'],
  ['佩', '最大外功攻擊', '全武學增效', '勢'],
  ['頭', '會意率', '會意率', '勢'],
  ['胸', '會意率', '會意率', '勢'],
  ['手', '勁', '對首領增傷', '勢'],
  ['腿', '勁', '對首領增傷', '會意率'],
];

const screenshotPanel = [
  ['體', '187'],
  ['勁', '373'],
  ['御', '187'],
  ['敏', '187'],
  ['勢', '442'],
  ['氣血最大值', '175923（211108）'],
  ['真氣最大值', '100'],
  ['外功攻擊', '1184～3685'],
  ['鳴金攻擊', '401～997'],
  ['外功防禦', '673'],
  ['精準率（總值／實算）', '118.3%／93.8%'],
  ['會心率（總值／實算）', '47.8%／25.8%'],
  ['會意率（總值／實算）', '73.1%／39.5%'],
  ['直接會心率', '0.0%'],
  ['直接會意率', '2.3%'],
  ['擦傷轉化率', '0.0%'],
  ['最終會心會意率', '66.0%'],
  ['判定抗性', '85%'],
  ['外功穿透', '46.1'],
  ['外功抗性', '0.0'],
  ['屬攻穿透', '29.6'],
  ['全武學增效', '6.0%'],
  ['指定武學增效', '7.0%'],
  ['指定技能增效', '22.6%'],
  ['全部奇術增傷', '0.0%'],
  ['對首領增傷', '6.0%'],
  ['對玩家增效', '0.0%'],
  ['會心傷害加成', '50.0%'],
  ['會意傷害加成', '40.2%'],
  ['外功傷害加成', '0.0%'],
  ['外功傷害減免', '0.0%'],
  ['屬攻傷害加成', '11.8%'],
  ['屬攻傷害減免', '0.0%'],
  ['屬性治療', '26～75'],
  ['會心／外功／屬攻治療加成', '50.0%／0.0%／0.0%'],
];

export function SplendorScenarioComparison() {
  return (
    <section className="panel" aria-label="裝備情境與面板對照">
      <h2>裝備情境</h2>
      <p>
        理論配裝採用你提供的 110 階詞綴圖，劍、槍、環、佩預設玉斗四件。 實裝取自
        11 月 19 日同批截圖，玉斗 3/4、撼天 1/4、易相 4/4。
      </p>
      <p>
        每件的「勁／鳴金」保留兩種候選。圖上標題另列「5
        神力」，逐件表未標部位，配置歸屬待確認。
      </p>
      <div className="splendor-comparison-scroll">
        <table>
          <caption>八部位配裝</caption>
          <thead>
            <tr>
              <th scope="col">部位</th>
              <th scope="col">110 階理論配裝</th>
              <th scope="col">96／100 階實際配裝</th>
            </tr>
          </thead>
          <tbody>
            {theory.map(([slot, initial, special, last]) => {
              const item = actual.equipment.find(
                (entry) => entry.slot === slot,
              );
              return (
                <tr key={slot}>
                  <th scope="row">{slot}</th>
                  <td>
                    <div>胚子 {initial}</div>
                    <div>
                      調律 最大外功攻擊、勁／最大鳴金攻擊、{special}、{last}
                    </div>
                  </td>
                  <td>
                    {item && (
                      <details>
                        <summary>
                          {item.name} · {item.tier} 階 · {item.set}
                        </summary>
                        <div>基礎 {item.base}</div>
                        <ul>
                          {item.affixes.map((affix, index) => (
                            <li key={index}>{affix}</li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <h2>人物面板差異</h2>
      <p>
        理論欄待補 110
        階裝備基礎值、胚子與調律滿值、套裝效果，以及同條件的角色基值和換算規則。差值以理論值減實拍值計算，資料不足時顯示待比較。
      </p>
      <div className="splendor-comparison-scroll">
        <table>
          <caption>理論配裝與 11 月 19 日實拍面板</caption>
          <thead>
            <tr>
              <th scope="col">屬性</th>
              <th scope="col">理論面板</th>
              <th scope="col">實拍面板</th>
              <th scope="col">差值</th>
            </tr>
          </thead>
          <tbody>
            {screenshotPanel.map(([label, value]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>未知</td>
                <td>{value}</td>
                <td>待比較</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
