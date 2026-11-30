import { expect, test } from '@playwright/test';

test('鳴金·虹試算顯示所選配置', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '角色與配置', exact: true }).click();
  await page.getByLabel('角色名稱').fill('試算角色');
  await page.getByRole('button', { name: '建立角色', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('角色已建立。');
  await page.getByLabel('心法名稱（每行一個）').fill('易水歌');
  await page.getByLabel('面板項目名稱').fill('會心率（實算）');
  await page.getByLabel('面板項目數值').fill('25.8');
  await page.getByLabel('面板項目單位').selectOption('%');
  await page.getByRole('button', { name: '新增面板紀錄' }).click();
  await page.getByRole('button', { name: '儲存配置', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('配置已儲存。');
  await page.getByRole('button', { name: '鳴金·虹試算' }).click();
  await expect(
    page.getByRole('heading', { name: '鳴金·虹試算' }),
  ).toBeVisible();
  await page
    .getByLabel('選擇鳴金·虹配置')
    .selectOption({ label: '試算角色 · 預設配置' });
  const summary = page.getByRole('region', { name: '玩家配置面板' });
  await expect(summary).toContainText('易水歌');
  await expect(summary).toContainText('25.8%');
  await expect(summary).not.toContainText('DPS');
  await expect(page.getByLabel('預估平均 DPS')).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test('外部參考依所選條件生成面板', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '鳴金·虹試算' }).click();
  await page.getByLabel('配置來源').selectOption('external');
  await page.getByRole('button', { name: '生成參考配置' }).click();
  const panel = page.getByRole('region', { name: '外部參考配置' });
  await expect(panel).toContainText('Dustless Veilbright');
  await expect(panel).toContainText('1078.6');
  await page.getByLabel('目前武器').selectOption('Spear');
  await page.getByRole('button', { name: '生成參考配置' }).click();
  await expect(panel).toContainText('Dustless Sentinel');
  await expect(panel).not.toContainText('Dustless Veilbright');
  await page.getByLabel('配置來源').selectOption('player');
  await expect(panel).toHaveCount(0);
});
