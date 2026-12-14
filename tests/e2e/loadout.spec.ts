import { expect, test } from '@playwright/test';
import {
  equipmentFixture,
  releaseFixture,
  testTime,
} from '../../packages/game-data/src/test/fixtures.js';

test('配裝雙模式同步裝備、鎖定、復原及草稿', async ({ page }) => {
  const release = releaseFixture();
  const sample = equipmentFixture();
  release.equipment[0].slotId = 'head';
  sample.slotId = 'head';
  sample.name = '工作台測試頭盔';

  await page.goto('/');
  await page.getByRole('button', { name: '角色與配置', exact: true }).click();
  await page.getByLabel('匯入玩家備份').setInputFiles({
    name: 'loadout-fixture.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        format: 'WWM_PLAYER_ARCHIVE',
        schemaVersion: '1.0.0',
        exportedAt: testTime,
        dataReleases: [release],
        equipment: [sample],
        characters: [],
        builds: [],
        overrides: [],
      }),
    ),
  });
  await page.getByRole('button', { name: '匯入已檢查備份' }).click();
  await expect(page.getByRole('status')).toHaveText('備份已匯入。');

  const open = page.getByRole('button', { name: '配裝工作台', exact: true });
  await open.click();
  await page.getByRole('button', { name: '頭盔 · 空槽' }).click();
  await page.getByLabel('頭盔裝備', { exact: true }).selectOption(sample.id);
  await page.getByLabel('鎖定部位').check();
  await page.getByRole('button', { name: '試算表式' }).click();
  await expect(page.getByLabel('頭盔裝備', { exact: true })).toHaveValue(
    sample.id,
  );
  await expect(page.getByLabel('頭盔裝備', { exact: true })).toBeDisabled();
  await page.getByRole('button', { name: '復原' }).click();
  await expect(page.getByLabel('頭盔裝備', { exact: true })).toBeEnabled();
  await page.getByRole('button', { name: '重做' }).click();
  await expect(page.getByLabel('頭盔裝備', { exact: true })).toBeDisabled();
  await expect(page.getByRole('status')).toHaveText('草稿已保存');

  await page.reload();
  await open.click();
  await page.getByRole('button', { name: '頭盔 · 工作台測試頭盔' }).click();
  await expect(page.getByLabel('頭盔裝備', { exact: true })).toHaveValue(
    sample.id,
  );
  await expect(page.getByLabel('鎖定部位')).toBeChecked();
});
