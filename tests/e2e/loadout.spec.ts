import { readFile, writeFile } from 'node:fs/promises';
import { optimizerArchive } from '../../packages/optimizer/src/test/fixtures.js';
import { loadoutFixture } from '../../apps/web/src/loadout/loadout-fixture';
import { expect, test } from '@playwright/test';
import {
  equipmentFixture,
  releaseFixture,
  recorded,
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
  await expect(
    page.getByRole('status').filter({ hasText: /^備份已匯入。$/ }),
  ).toBeVisible();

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
  await page.getByLabel('方案名稱').fill('已鎖定頭盔');
  await page.getByRole('button', { name: '另存方案' }).click();
  await expect(page.getByText('方案已保存')).toBeVisible();
  await page.getByRole('button', { name: '復原' }).click();
  await expect(page.getByLabel('頭盔裝備', { exact: true })).toBeEnabled();
  await page.getByRole('button', { name: '比較方案' }).click();
  await expect(page.getByLabel('已存方案比較')).toBeVisible();
  await page.getByRole('button', { name: '載入方案' }).click();
  await expect(page.getByLabel('頭盔裝備', { exact: true })).toBeDisabled();

  await page.reload();
  await open.click();
  await page.getByRole('button', { name: '頭盔 · 工作台測試頭盔' }).click();
  await expect(page.getByLabel('頭盔裝備', { exact: true })).toHaveValue(
    sample.id,
  );
  await expect(page.getByLabel('鎖定部位')).toBeChecked();
});

test('空白配裝一鍵預覽十槽滿值，取消、套用與復原', async ({
  page,
}, testInfo) => {
  const { context } = loadoutFixture();
  const version = context.release;
  version.equipmentSets!.push({
    ...version.equipmentSets![0],
    id: 'fixture-alt',
    name: '另一組合成套裝',
  });
  const weapon = version.equipment.find(
    (item) => item.loadout?.slot === 'mainWeapon',
  )!;
  version.equipment.push({
    ...weapon,
    id: 'alternative-weapon',
    setId: 'fixture-alt',
  });
  await page.goto('/');
  await page.getByRole('button', { name: '角色與配置', exact: true }).click();
  await page.getByLabel('匯入玩家備份').setInputFiles({
    name: 'synthetic-loadout-generation.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        format: 'WWM_PLAYER_ARCHIVE',
        schemaVersion: '1.0.0',
        exportedAt: testTime,
        dataReleases: [context.release],
        equipment: [],
        characters: [
          {
            id: 'panel-player',
            name: '測試角色',
            pathId: 'synthetic-path',
            level: 100,
            realm: '',
            gameVersionId: context.release.version.id,
            createdAt: testTime,
            updatedAt: testTime,
          },
        ],
        builds: [
          {
            id: 'original-panel',
            name: '裸裝面板',
            characterId: 'panel-player',
            panelMode: 'BASE_ONLY',
            stats: [{ statId: 'synthetic-attack', value: recorded(100) }],
            equipmentIds: [],
            martialArts: [],
            innerWays: [],
            mysticSkillIds: [],
            talentIds: [],
            notes: '',
            createdAt: testTime,
            updatedAt: testTime,
          },
        ],
        overrides: [],
      }),
    ),
  });
  await page.getByRole('button', { name: '匯入已檢查備份' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: /^備份已匯入。$/ }),
  ).toBeVisible();
  await page.getByRole('button', { name: '配裝工作台', exact: true }).click();

  const panel = page.getByLabel('即時人物面板');
  await panel.getByLabel('人物面板基準').selectOption('original-panel');
  await expect(panel.getByText(/Synthetic attack：100 points/)).toBeVisible();

  await page.getByRole('button', { name: 'DPS 最佳化', exact: true }).click();
  const search = page.getByLabel('配裝 DPS 搜尋');
  await search.getByLabel('搜尋情境配置').selectOption('original-panel');
  await expect(search).toContainText('DPS 無法計算');
  await expect(search.getByRole('button', { name: '開始最佳化' })).toHaveCount(
    0,
  );

  const generate = page.getByRole('button', { name: '生成滿值', exact: true });
  const preview = page.getByLabel('配裝生成預覽');
  const equipped = page.getByLabel('主武器裝備', { exact: true });
  const previewStarted = await page.evaluate(() => performance.now());
  await generate.click();
  await expect(preview.getByRole('heading')).toHaveText('十槽配裝預覽');
  await expect(preview.getByRole('listitem')).toHaveCount(10);
  const elapsed = await page.evaluate(
    (started) => Math.round(performance.now() - started),
    previewStarted,
  );
  const timing = testInfo.outputPath('synthetic-generation-timing.json');
  await writeFile(
    timing,
    JSON.stringify({
      fixture: '10 slots · 48 affixes · 11 definitions',
      clickToPreviewMs: elapsed,
    }),
  );
  await testInfo.attach('synthetic-generation-timing', {
    path: timing,
    contentType: 'application/json',
  });
  await expect(equipped).toHaveValue('');
  await page.getByRole('button', { name: '取消預覽' }).click();
  await expect(preview).toHaveCount(0);
  await expect(equipped).toHaveValue('');

  await generate.click();
  await page.getByRole('button', { name: '套用配裝' }).click();
  await expect(equipped).not.toHaveValue('');
  await page.getByRole('button', { name: '另存至裝備庫' }).click();
  await expect(page.getByText('已儲存至裝備庫。')).toBeVisible();
  await page.getByRole('button', { name: '試算表式' }).click();
  const input = page.getByLabel('貼上詞條 TSV');
  const batch = page.getByLabel('批次編輯預覽');
  const firstCell = page.getByRole('cell', {
    name: '主武器 固定詞',
    exact: true,
  });
  const nextCell = page.getByRole('cell', {
    name: '主武器 調律 1',
    exact: true,
  });
  await firstCell.focus();
  await firstCell.press('Shift+ArrowRight');
  await expect(nextCell).toBeFocused();
  await expect(firstCell).toHaveAttribute('data-selected', 'true');
  const amount = firstCell.getByLabel('原始數值', { exact: true });
  await amount.focus();
  await amount.fill('66');
  expect(
    await amount.evaluate((input) => {
      input.dispatchEvent(
        new CompositionEvent('compositionstart', { bubbles: true }),
      );
      const event = new KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true,
        isComposing: true,
      });
      input.dispatchEvent(event);
      input.closest('form')?.requestSubmit();
      return event.defaultPrevented;
    }),
  ).toBe(false);
  await expect(
    firstCell.getByText('生效值 100', { exact: true }),
  ).toBeVisible();
  await amount.dispatchEvent('compositionend');
  await amount.press('Enter');
  await expect(firstCell.getByText('生效值 66', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '復原', exact: true }).click();
  await amount.focus();
  await amount.press('Tab');
  await expect(
    firstCell.getByRole('button', { name: '更新', exact: true }),
  ).toBeFocused();
  await page.getByRole('button', { name: '複製選取 TSV' }).click();
  await expect(input).toHaveValue(
    'mainWeapon	1	affix-0	MAX\nmainWeapon	2	affix-0	MAX',
  );
  await page.getByRole('button', { name: '預覽選取滿值' }).click();
  await expect(
    batch.getByRole('button', { name: '套用批次編輯' }),
  ).toBeEnabled();
  await page
    .getByLabel('批次套裝', { exact: true })
    .selectOption('fixture-alt');
  await page.getByRole('button', { name: '預覽批次套裝' }).click();
  await expect(preview.getByRole('heading')).toHaveText('批次套裝預覽');
  await expect(preview).toContainText('fixture-alt');
  await preview.getByRole('button', { name: '套用配裝' }).click();
  await expect(equipped).not.toHaveValue('');
  await page.getByRole('button', { name: '復原' }).click();
  await input.fill('head\t1\taffix-0\t66\nlegs\t1\taffix-0\t101');
  await page.getByRole('button', { name: '預覽批次編輯' }).click();
  await expect(batch.getByText(/第 2 列/)).toBeVisible();
  await expect(
    batch.getByRole('button', { name: '套用批次編輯' }),
  ).toBeDisabled();
  await input.fill('head\t1\taffix-0\t66\nlegs\t1\taffix-0\t65');
  await page.getByRole('button', { name: '預覽批次編輯' }).click();
  await batch.getByRole('button', { name: '套用批次編輯' }).click();
  const head = page
    .getByRole('row')
    .filter({ has: page.getByRole('rowheader', { name: '頭盔' }) });
  await expect(head.getByText('生效值 66')).toBeVisible();
  await expect(panel.getByText(/Synthetic attack：5471 points/)).toBeVisible();
  await page.getByRole('button', { name: '復原' }).click();
  await expect(head.getByText('生效值 100').first()).toBeVisible();
  await page.getByRole('button', { name: '復原' }).click();
  await expect(equipped).toHaveValue('');
});

test('資料維護將待審核上限與版本規則分開', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '資料維護', exact: true }).click();
  const versions = page.getByLabel('可用版本');
  await versions.getByLabel('版本與來源').selectOption({
    label: '1.0.334.64785 · 100 階裝備開發版（Build 待核）',
  });
  await expect(versions).toContainText('裝備開發資料（Build 待核）');
  const pending = page.getByLabel('100 階待審核資料');
  await expect(pending).toContainText('適用遊戲版本：未知');
  await expect(pending).toContainText('90.6 · 待審核');
  await expect(pending).toContainText('level-100-affix-maxima-2026-12-01.json');
});

test('工作台欄寬可鍵盤調整且養成草稿可重載', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('/');
  const open = page.getByRole('button', { name: '配裝工作台', exact: true });
  await open.click();
  const sidebar = page.getByLabel('部位欄寬度');
  await sidebar.focus();
  await sidebar.press('ArrowRight');
  await expect(sidebar).toHaveValue('200');
  await page
    .getByRole('combobox', { name: '生成方式', exact: true })
    .selectOption('inherit');
  await page.getByRole('button', { name: '保存生成預設' }).click();
  await expect(page.getByText('生成預設已保存。')).toBeVisible();
  await page.getByRole('button', { name: '收合部位欄' }).click();
  await expect(page.getByRole('navigation', { name: '裝備部位' })).toBeHidden();
  await expect(sidebar).toHaveCount(0);
  await page.getByRole('button', { name: '展開部位欄' }).click();
  await expect(
    page.getByRole('navigation', { name: '裝備部位' }),
  ).toBeVisible();

  const training = page.getByLabel('角色養成', { exact: true });
  await training.locator('summary').click();
  await training.getByLabel('頭盔疊音', { exact: true }).fill('75');
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'wwm.loadout-draft') {
        Storage.prototype.setItem = original;
        throw new DOMException('Test storage quota', 'QuotaExceededError');
      }
      return original.call(this, key, value);
    };
  });
  await training.getByRole('button', { name: '保存理論養成' }).click();
  await expect(page.getByText('草稿保存失敗。')).toBeVisible();
  await page.getByRole('button', { name: '重試保存' }).click();
  await expect(page.getByText('草稿已保存', { exact: true })).toBeVisible();
  await page.reload();
  await open.click();
  await expect(sidebar).toHaveValue('200');
  await expect(
    page.getByRole('combobox', { name: '生成方式', exact: true }),
  ).toHaveValue('inherit');
  await training.locator('summary').click();
  await expect(training.getByLabel('頭盔疊音', { exact: true })).toHaveValue(
    '75',
  );

  await page.getByRole('button', { name: '試算表式' }).click();
  await expect(page.getByLabel('選取操作')).toHaveCount(0);
  for (const [width, height] of [
    [1280, 720],
    [1920, 1080],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(page.getByLabel('即時人物面板')).toBeVisible();
    await expect(
      page.getByRole('button', { name: '預覽生成配裝', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('button', { name: '全部滿值', exact: true }),
    ).toHaveCount(0);
    const panelWidth = page.getByLabel('人物欄寬度');
    if (width === 390) await expect(panelWidth).toBeHidden();
    else await expect(panelWidth).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }
});

test('工作台 DPS 真實循環排序及候選套用保留既有鎖定', async ({ page }) => {
  const archive = optimizerArchive();
  for (const def of archive.dataReleases[0].equipment) {
    def.loadout = {
      slot: def.slotId === 'head' ? 'head' : 'mainWeapon',
      positions: [['attack-affix']],
      tuningStage: 0,
      sourceIds: ['synthetic-source'],
    };
  }
  await page.goto('/');
  await page.getByRole('button', { name: '角色與配置', exact: true }).click();
  await page.getByLabel('匯入玩家備份').setInputFiles({
    name: 'optimizer-workbench.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(archive)),
  });
  await page.getByRole('button', { name: '匯入已檢查備份' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: /^備份已匯入。$/ }),
  ).toBeVisible();
  await page.getByRole('button', { name: '配裝工作台', exact: true }).click();
  await page.getByLabel('工作台匯入來源').selectOption('synthetic-build');
  await page.getByRole('button', { name: '預覽既有配置' }).click();
  await expect(page.getByLabel('配裝生成預覽')).toContainText('既有配置預覽');
  await page.getByRole('button', { name: '套用配裝' }).click();
  await expect(page.getByLabel('主武器裝備', { exact: true })).toHaveValue(
    'weapon-0',
  );
  await page.getByRole('button', { name: '頭盔 · 合成 head 0' }).click();
  await expect(page.getByLabel('頭盔裝備', { exact: true })).toHaveValue(
    'head-0',
  );
  await page.getByLabel('鎖定部位').check();

  await page.getByRole('button', { name: 'DPS 最佳化', exact: true }).click();
  const search = page.getByLabel('配裝 DPS 搜尋');
  await search.getByLabel('搜尋情境配置').selectOption('synthetic-build');
  await expect(search.getByLabel('鎖定 head', { exact: true })).toBeDisabled();
  await search.getByRole('button', { name: '開始最佳化' }).click();
  await expect(search.getByLabel('候選DPS 1')).toHaveText('730');
  await search.getByRole('button', { name: '預覽候選 1', exact: true }).click();
  await expect(page.getByLabel('配裝生成預覽')).toContainText(
    'DPS 候選配裝預覽',
  );
  await page.getByRole('button', { name: '套用配裝' }).click();

  await expect(page.getByLabel('頭盔裝備', { exact: true })).toHaveValue(
    'head-0',
  );
  await expect(page.getByLabel('鎖定部位')).toBeChecked();
  await page.getByRole('button', { name: '主武器 · 合成 weapon 1' }).click();
  await expect(page.getByLabel('主武器裝備', { exact: true })).toHaveValue(
    'weapon-1',
  );
});

test('裝備庫批次匯入與下載保留裝備 ID 及版本來源', async ({ page }) => {
  const archive = optimizerArchive();
  await page.goto('/');
  await page.getByRole('button', { name: '裝備庫', exact: true }).click();
  await page.getByText('裝備庫批次備份', { exact: true }).click();
  await page.getByLabel('選擇裝備庫備份').setInputFiles({
    name: 'library-import.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(archive)),
  });
  await expect(page.getByLabel('裝備庫備份預覽')).toContainText('裝備 4 件');
  await page.getByRole('button', { name: '匯入裝備庫備份' }).click();
  await expect(page.getByText('裝備庫備份已匯入。')).toBeVisible();
  await page.getByLabel('搜尋裝備', { exact: true }).fill('weapon 1');
  await expect(page.getByText('顯示 1 件')).toBeVisible();

  const event = page.waitForEvent('download');
  await page.getByRole('button', { name: '下載裝備庫備份' }).click();
  const file = await event;
  const data = JSON.parse(await readFile((await file.path())!, 'utf8'));
  expect(data.characters).toEqual([]);
  expect(data.builds).toEqual([]);
  expect(data.equipment.map((item: { id: string }) => item.id).sort()).toEqual(
    archive.equipment.map((item) => item.id).sort(),
  );
  expect(data.dataReleases).toEqual(archive.dataReleases);
});

test('既有配置保存主副手並可跨版本切換命名方案', async ({ page }) => {
  const archive = optimizerArchive();
  const build = archive.builds[0];
  build.equipmentIds = ['weapon-0', 'weapon-1'];
  build.weaponHands = { 'weapon-1': 'MAIN' };
  const main = archive.equipment.find((item) => item.id === 'weapon-1');

  await page.goto('/');
  await page.getByRole('button', { name: '角色與配置', exact: true }).click();
  await page.getByLabel('匯入玩家備份').setInputFiles({
    name: 'legacy-hands.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(archive)),
  });
  await page.getByRole('button', { name: '匯入已檢查備份' }).click();
  await expect(
    page.getByRole('status').filter({ hasText: /^備份已匯入。$/ }),
  ).toBeVisible();

  await page.getByRole('button', { name: '配裝工作台', exact: true }).click();
  await page.getByLabel('工作台匯入來源').selectOption(build.id);
  await page.getByRole('button', { name: '預覽既有配置' }).click();
  const preview = page.getByLabel('配裝生成預覽');
  await expect(preview).toContainText('主武器：空槽 → 合成 weapon 1');
  await expect(preview).toContainText('副武器：空槽 → 合成 weapon 0');
  await preview.getByRole('button', { name: '套用配裝' }).click();
  await page.getByLabel('方案名稱').fill('舊配置測試');
  await page.getByRole('button', { name: '另存方案' }).click();
  await expect(page.getByText('方案已保存', { exact: true })).toBeVisible();
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: '匯出方案' }).click();
  const exported = JSON.parse(
    await readFile((await (await downloaded).path())!, 'utf8'),
  );
  expect(exported.plan.snapshot.slots.mainWeapon.equipment).toEqual(main);

  await page.getByRole('button', { name: '復原', exact: true }).click();
  await page
    .getByLabel('規則版本')
    .selectOption({ label: '100 階 · 本機候選（待審核）' });
  await page.getByRole('button', { name: '生成滿值', exact: true }).click();
  await preview.getByRole('button', { name: '套用配裝' }).click();
  await page.getByRole('button', { name: '比較方案' }).click();
  await expect(page.getByLabel('已存方案比較')).toContainText(
    archive.dataReleases[0].version.id,
  );

  exported.plan.id = 'imported-hands-plan';
  await page.getByLabel('匯入配裝方案').setInputFiles({
    name: 'legacy-hands-plan.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(exported)),
  });
  await expect(
    page.getByRole('combobox', { name: '已存方案', exact: true }),
  ).toHaveValue(exported.plan.id);
  await page.getByRole('button', { name: '載入方案' }).click();
  await expect(page.getByLabel('主武器裝備', { exact: true })).toHaveValue(
    'weapon-1',
  );
  await page.getByRole('button', { name: '副武器 · 合成 weapon 0' }).click();
  await expect(page.getByLabel('副武器裝備', { exact: true })).toHaveValue(
    'weapon-0',
  );
  await page.getByRole('button', { name: '復原', exact: true }).click();
  await expect(
    page.getByLabel('規則版本').locator('option:checked'),
  ).toHaveText('100 階 · 本機候選（待審核）');
});
