import { expect, test } from '@playwright/test';
import type { LoadoutSnapshot } from '../../apps/web/src/loadout/loadout-history';

test('全新環境免匯入生成待審核十槽，跨模式鎖定、貼上、復原及保存', async ({
  page,
}, info) => {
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
  await version.selectOption({ label: '100 階 · 本機候選（待審核）' });
  const preview = page.getByLabel('配裝生成預覽');
  await page.getByLabel('允許預估值').uncheck();
  await generate.click();
  await expect(button('套用配裝')).toBeDisabled();
  await expect(preview).toContainText('頭盔：定音缺明確上限');
  await page.getByLabel('允許預估值').check();
  const start = Date.now();
  await generate.click();
  await expect(preview.getByRole('heading')).toHaveText('十槽配裝預覽');
  console.log(info.project.name, 'review preview ms', Date.now() - start);
  await expect(preview).toContainText('飲羽配對只見於 96 階');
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
  await expect(page.getByText(/套裝統計/)).toContainText('飲羽 × 1');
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
  await expect(
    page.getByText(/本機候選 · 待審核，僅套用至草稿，無法計算 DPS/),
  ).toBeVisible();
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
  expect(errors).toEqual([]);
});
