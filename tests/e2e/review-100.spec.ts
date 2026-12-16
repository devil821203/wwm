import { expect, test } from '@playwright/test';
import type { LoadoutSnapshot } from '../../apps/web/src/loadout/loadout-history';

test('全新環境生成十槽並計算人物與首領參考 DPS', async ({ page }, info) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  const open = button('配裝工作台');
  const draft = () =>
    page.evaluate(
      () =>
        JSON.parse(
          localStorage.getItem('wwm.loadout-draft') ?? 'null',
        ) as LoadoutSnapshot,
    );
  await open.click();
  const generate = button('生成滿值');
  await expect(generate).toBeEnabled();
  await expect(button('全部滿值')).toHaveCount(0);
  await expect(button('DPS 最佳化')).toHaveCount(0);
  await expect(button('收合人物詳情')).toHaveCount(0);
  await expect(page.getByLabel('人物面板基準')).toHaveCount(0);
  await expect(page.getByLabel('生成品質')).toHaveCount(0);
  const version = page.getByRole('combobox', { name: '規則版本' });
  await version.selectOption({
    label: '1.0.334.64785 · 100 階裝備開發版（Build 待核）',
  });
  await expect(page.getByText('此版本缺少 100 階生成規則。')).toBeVisible();
  await expect(generate).toHaveCount(0);
  await version.selectOption({ label: '100 階 · 截圖資料' });
  const preview = page.getByLabel('配裝生成預覽');
  await page.getByLabel('允許預估值').uncheck();
  await generate.click();
  await expect(button('套用配裝')).toBeDisabled();
  await expect(preview).toContainText('定音缺明確上限');
  await page.getByLabel('允許預估值').check();
  const start = Date.now();
  await generate.click();
  await expect(preview.getByRole('heading')).toHaveText('十槽配裝預覽');
  console.log(info.project.name, 'review preview ms', Date.now() - start);
  const panel = page.getByLabel('即時人物面板');
  await expect(panel.getByText(/55 秒參考 DPS：\d/)).toContainText('預估值');
  await expect(panel.getByText(/氣血最大值：— → 34395/)).toBeVisible();
  await panel.getByText(/精準率：— →/).click();
  await expect(panel.getByText('飲羽 2 件：4.7%')).toBeVisible();
  await expect(preview.getByRole('listitem')).toHaveCount(10);
  await button('取消預覽').click();
  expect(await draft()).toBeNull();
  await generate.click();
  await button('套用配裝').click();
  const first = await draft();
  expect(
    Object.values(first.slots).map((e) => e.equipment.affixes.length),
  ).toEqual([6, 6, 6, 6, 6, 6, 6, 6, 0, 0]);
  expect(first.slots.bow?.equipment.setId).toBe('yinyu');
  expect(first.slots.archeryJade?.equipment.setId).toBe('yinyu');
  const registered = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('wwm-player-v1');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    try {
      const tx = db.transaction(['dataReleases', 'dataEvidence']);
      const release = tx.objectStore('dataReleases').get('review-100-20261216');
      const records = tx.objectStore('dataEvidence').count();
      return await new Promise((resolve, reject) => {
        tx.oncomplete = () =>
          resolve({
            scope: release.result?.equipmentEvidence,
            count: records.result,
          });
        tx.onerror = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  });
  expect(registered).toEqual({ scope: 'USER_OBSERVATIONS', count: 4 });
  await button('另存至裝備庫').click();
  await expect(page.getByText('已儲存至裝備庫。')).toBeVisible();
  await expect(page.getByLabel('套裝統計')).toContainText('飲羽 × 2');
  await expect(button('全部滿值')).toBeVisible();
  await expect(button('收合人物詳情')).toBeVisible();
  await button('復原').click();
  expect((await draft()).slots).toEqual({});
  await button('重做').click();
  const fixed = page.getByRole('form', { name: '固定詞' });
  await fixed.getByLabel('原始數值').fill('84.08');
  await fixed.getByRole('button', { name: '更新' }).click();
  await fixed.getByLabel('鎖定詞條').check();
  await page.getByLabel('鎖定套裝').check();
  await generate.click();
  await button('套用配裝').click();
  const item = (await draft()).slots.mainWeapon!;
  expect(item.equipment.id).toBe(first.slots.mainWeapon?.equipment.id);
  expect(item.equipment.affixes[0].effective.value).toBe(84.08);
  expect(item.setLocked).toBe(true);
  await button('試算表式').click();
  const cell = page.getByRole('cell', { name: '主武器 固定詞', exact: true });
  await expect(cell.getByLabel('原始數值')).toHaveValue('84.08');
  await expect(cell.getByLabel('原始數值')).toBeDisabled();
  const paste = async (text: string) =>
    cell.evaluate((element, value) => {
      const data = new DataTransfer();
      data.setData('text/plain', value);
      element.dispatchEvent(
        new ClipboardEvent('paste', {
          clipboardData: data,
          bubbles: true,
          cancelable: true,
        }),
      );
    }, text);
  await paste(
    'mainWeapon\t1\tmax-physical-attack\t72\nring\t2\tcombat-boost-against-boss-units\tMAX',
  );
  const batch = page.getByLabel('批次編輯預覽');
  await expect(batch).toContainText('第 1 列');
  await expect(batch).toContainText('第 2 列');
  const total = page
    .getByLabel('候選裝備小計')
    .locator('summary')
    .filter({ hasText: '最大外功攻擊' });
  const before = await total.innerText();
  await paste(
    'mainWeapon\t2\tmax-physical-attack\t84.13\noffWeapon\t1\tmax-physical-attack\t80',
  );
  await expect(total).toContainText('差值');
  await button('套用批次編輯').click();
  await expect(total).not.toHaveText(before);
  await button('復原').click();
  await expect(total).toHaveText(before);
  await button('重做').click();
  await button('遊戲式').click();
  await expect(fixed.getByText('生效值 84.1', { exact: true })).toBeVisible();
  await page.getByLabel('方案名稱').fill('審核用');
  await button('另存方案').click();
  await expect(page.getByText('方案已保存')).toBeVisible();
  const saved = await draft();
  await page.reload();
  await open.click();
  await expect(fixed.getByLabel('鎖定詞條')).toBeChecked();
  expect(await draft()).toEqual(saved);
  await expect(button('DPS 最佳化')).toHaveCount(0);
  await expect(page.getByText(/55 秒參考 DPS：\d/)).toContainText('預估值');
  for (const [width, height] of [
    [1280, 720],
    [1920, 1080],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await expect(page.getByText('武庫、氣血與穿透規格試算')).toHaveCount(0);
  await button('資料維護').click();
  await expect(page.getByText(/條件四件套的觸發/)).toBeVisible();
  await page.getByText('武庫、氣血與穿透規格試算').click();
  const ref = page.locator('.panel-reference');
  await expect(ref.getByLabel('範例武庫')).toBeVisible();
  await expect(ref).toContainText('生效氣血 221112');
  await ref.getByLabel('範例武庫').selectOption('splendor');
  await expect(ref).toContainText('外功加成 0–0 · 鳴金加成 148–297');
  await expect(ref).toContainText('生效氣血 221112');
  await expect(ref).toContainText('裂石 139–278 · 穿透 18.7（預估值）');
  await ref.getByLabel('範例手持武器').selectOption('1');
  await expect(ref).toContainText('裂石 139–278 · 穿透 18.7（預估值）');
  await ref.getByLabel('範例基礎氣血').fill('');
  await expect(ref).toContainText('生效氣血 未知');
  expect(await draft()).toEqual(saved);
  await button('裝備庫').click();
  const workshop = page.getByLabel('理想裝備工坊');
  await workshop
    .getByLabel('生成資料版本')
    .selectOption({ label: '100 階 · 截圖資料' });
  await workshop.getByLabel('生成裝備定義').selectOption('review-100-chest');
  await expect(workshop.getByLabel('生成調律階段')).toHaveCount(0);
  await workshop.getByRole('button', { name: '預覽生成候選' }).click();
  await expect(workshop.getByLabel('生成預覽')).toContainText('max-hp：13758');
  expect(errors).toEqual([]);
});

test('指定玉斗槍、全套效果、批次換裝與兩種介面共用套裝鎖定', async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.goto('/');
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  await button('配裝工作台').click();
  const preview = page.getByLabel('配裝生成預覽');
  const effects = page.getByLabel('套裝統計');
  const panel = page.getByLabel('即時人物面板');
  const dps = panel.getByText(/55 秒參考 DPS：\d/);
  const mode = page.getByLabel('套裝生成模式');
  const config = page.getByLabel('武器與配飾套裝');
  const generateOne = button('生成所選部位');
  const apply = button('套用配裝');
  const offWeapon = () =>
    preview.getByRole('listitem').filter({ hasText: /^副武器：/ });
  await page
    .getByRole('button', { name: /副武器/ })
    .first()
    .click();
  const singleSet = page.getByLabel('單件套裝（副武器）');
  await singleSet.selectOption('yudou');
  await generateOne.click();
  await expect(offWeapon()).toContainText('空槽 → 槍・玉斗');
  await apply.click();
  await singleSet.selectOption('hantian');
  await generateOne.click();
  await expect(offWeapon()).toContainText('槍・玉斗 → 槍');
  await expect(offWeapon()).toContainText('撼天 (hantian)');
  await apply.click();
  await singleSet.selectOption('yudou');
  await generateOne.click();
  await expect(offWeapon()).toContainText('槍 → 槍・玉斗');
  await apply.click();
  await mode.selectOption('specified');
  await config.selectOption('yudou');
  await button('生成滿值').click();
  await expect(effects).toContainText('玉斗 × 4');
  await effects.getByText(/玉斗 × 4/).click();
  await expect(effects.getByText('2 件套 · 最大外功攻擊 91')).toBeVisible();
  await expect(effects.getByText(/4 件套 · 會意傷害提高 10%/)).toBeVisible();
  const initialDps = await dps.innerText();
  await apply.click();
  await singleSet.selectOption('hantian');
  await page.getByLabel('全套採用單件套裝設定').check();
  await button('生成滿值').click();
  await expect(effects).toContainText('玉斗 × 3');
  await expect(offWeapon()).toContainText('撼天 (hantian)');
  await button('取消預覽').click();
  await page.getByLabel('全套採用單件套裝設定').uncheck();
  await config.selectOption('hantian');
  await button('預覽套裝批次修改').click();
  await expect(effects).toContainText('撼天 × 4');
  await expect(dps).not.toHaveText(initialDps);
  await apply.click();
  const batchDps = await dps.innerText();
  await page.getByLabel('鎖定套裝').check();
  await config.selectOption('yudou');
  await button('生成滿值').click();
  await expect(offWeapon()).toContainText('撼天 (hantian)');
  await expect(effects).toContainText('玉斗 × 3');
  await apply.click();
  await expect(dps).not.toHaveText(batchDps);
  const game = await effects.innerText();
  await button('試算表式').click();
  await expect(effects).toHaveText(game, { useInnerText: true });
  await expect(page.getByLabel('配裝表格')).toContainText('套裝 撼天');
  await mode.selectOption('dps');
  await button('生成滿值').click();
  await expect(preview.getByRole('heading')).toHaveText(
    '55 秒參考 DPS 套裝預覽',
  );
  await expect(offWeapon()).toContainText('撼天 (hantian)');
  await expect(dps).toBeVisible();
  console.log(
    '玉斗四件',
    initialDps,
    '撼天四件',
    batchDps,
    '含鎖定的最佳化',
    await dps.innerText(),
  );
});
