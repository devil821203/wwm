import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { rulesFixture } from '../../packages/game-data/src/test/equipment-rules-fixture.js';

test('100 階面板可即時比較同武器類型的主副槽及持有與虛擬裝備', async ({
  page,
}) => {
  const archive = JSON.parse(
    await readFile(
      'data/staging/equipment-affixes/100-equipment-panel-development-v2.json',
      'utf8',
    ),
  );
  const release = archive.dataReleases[0];
  const gameVersionId = release.version.id;
  const time = archive.exportedAt;
  archive.characters.push({
    id: 'panel-character',
    name: '100 階面板角色',
    level: 100,
    realm: '',
    gameVersionId,
    pathId: 'bellstrike_splendor',
    createdAt: time,
    updatedAt: time,
  });
  archive.builds.push({
    id: 'panel-build',
    characterId: 'panel-character',
    name: '裝備比較',
    panelMode: 'BASE_ONLY',
    stats: [
      {
        statId: 'max-physical-attack',
        value: {
          status: 'RECORDED',
          gameVersionId,
          value: 100,
          sourceIds: [release.sources[0].id],
        },
      },
    ],
    equipmentIds: [],
    martialArts: [],
    innerWays: [],
    mysticSkillIds: [],
    talentIds: [],
    notes: '',
    createdAt: time,
    updatedAt: time,
  });
  for (const [id, name, creationMethod] of [
    ['owned-fan', '持有扇', 'MANUAL'],
    ['virtual-fan', '生成扇', 'GENERATED'],
  ]) {
    archive.equipment.push({
      id,
      name,
      creationMethod,
      gameVersionId,
      slotId: 'fan',
      definitionId: 'tier-100-fan-gold',
      tierId: 'tier-100',
      equipmentLevel: 100,
      quality: 'gold',
      isChengYin: false,
      tuningStage: null,
      evidenceIds: [],
      baseStats: [],
      affixes: [],
      validation: { status: 'UNVERIFIED', reasons: [] },
    });
  }
  await page.goto('/');
  await page.getByRole('button', { name: '角色與配置', exact: true }).click();
  await page.getByLabel('匯入玩家備份').setInputFiles({
    name: 'equipment-panel-test.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(archive)),
  });
  await page.getByRole('button', { name: '匯入已檢查備份' }).click();
  await expect(page.getByRole('status')).toHaveText('備份已匯入。');
  const panel = page.getByRole('region', { name: '人物數值面板' });
  const attack = panel.getByRole('row').filter({ hasText: '最大外功攻擊' });
  await expect(attack.getByRole('cell').first()).toHaveText('100');
  await page.getByLabel('主武器', { exact: true }).selectOption('owned-fan');
  await page.getByLabel('副武器', { exact: true }).selectOption('virtual-fan');
  await expect(attack.getByRole('cell').first()).toHaveText(
    '450（包含預估資料）',
  );
  await expect(attack.getByRole('cell').last()).toHaveText('+350');
  await attack.getByText('最大外功攻擊', { exact: true }).click();
  await expect(attack.getByText(/持有扇 基礎屬性/)).toBeVisible();
  await expect(attack.getByText(/生成扇 基礎屬性/)).toBeVisible();
  await page.getByRole('button', { name: '儲存配置', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('配置已儲存。');
  await page.reload();
  await page.getByRole('button', { name: '角色與配置', exact: true }).click();
  await expect(page.getByLabel('主武器', { exact: true })).toHaveValue(
    'owned-fan',
  );
  await expect(page.getByLabel('副武器', { exact: true })).toHaveValue(
    'virtual-fan',
  );
});

test('新瀏覽器可直接選用內建 100 階開發資料', async ({ page }) => {
  const version = 'global-100-1-0-334-64785-development-v2';
  await page.goto('/');
  await page.getByRole('button', { name: '裝備庫', exact: true }).click();
  await page.getByLabel('生成資料版本', { exact: true }).selectOption(version);
  const [, sword] = await Promise.all([
    expect(page.getByLabel('生成裝備定義')).toBeEnabled(),
    page
      .getByLabel('生成裝備定義')
      .locator('option')
      .filter({ hasText: '100 階 sword gold' })
      .getAttribute('value'),
  ]);
  await page.getByLabel('生成裝備定義').selectOption(sword!);
  await expect(page.getByLabel('生成調律階段')).toBeDisabled();
  await expect(
    page.getByRole('button', { name: '預覽生成候選' }),
  ).toBeDisabled();
  await page.getByRole('button', { name: '以此裝備開啟編輯器' }).click();
  await expect(page.getByLabel('裝備資料版本', { exact: true })).toHaveValue(
    version,
  );
  await expect(page.getByLabel('裝備部位', { exact: true })).toHaveValue(
    'sword',
  );
  await expect(page.getByLabel('裝備品質', { exact: true })).toHaveValue(
    'gold',
  );
  await expect(
    page.getByRole('group', { name: '裝備基礎屬性' }),
  ).not.toContainText('基礎屬性未知');
});

test('匯入獨立 100 階開發包並儲存可計算的承音裝備', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '角色與配置', exact: true }).click();
  await page
    .getByLabel('匯入玩家備份')
    .setInputFiles(
      'data/staging/equipment-affixes/100-pve-development-v1.json',
    );
  await page.getByRole('button', { name: '匯入已檢查備份' }).click();
  await expect(page.getByRole('status')).toHaveText('備份已匯入。');
  await page.getByRole('button', { name: '裝備庫', exact: true }).click();
  await page.getByRole('button', { name: '生成裝備', exact: true }).click();
  await page
    .getByLabel('裝備資料版本', { exact: true })
    .selectOption('global-100-1-0-334-64785-development-v1');
  await page.getByLabel('裝備部位', { exact: true }).selectOption('sword');
  await page.getByLabel('裝備品質', { exact: true }).selectOption('gold');
  await page.getByLabel('套裝', { exact: true }).selectOption('yudou');
  await page.getByLabel(/使用承音/).check();
  for (const [label, name] of [
    ['固定詞', '最大外功攻擊'],
    ['隨機詞 1', '會心率'],
    ['隨機詞 2', '勁'],
    ['隨機詞 3', '勢'],
    ['隨機詞 4', '全奇術增傷'],
    ['定音詞', '外功穿透'],
  ])
    await page.getByLabel(label, { exact: true }).selectOption(name);
  await page.getByLabel('固定詞數值', { exact: true }).fill('85.2');
  await page
    .getByRole('button', { name: '填入隨機詞 4滿值', exact: true })
    .click();
  await page.getByLabel('定音詞數值', { exact: true }).fill('12.8');
  await page
    .getByRole('button', { name: '生成並儲存裝備', exact: true })
    .click();
  await expect(page.getByRole('status')).toHaveText(
    '裝備已儲存，尚未完成合法值驗證。',
  );
  await page.getByRole('button', { name: '角色與配置', exact: true }).click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: '下載 JSON 備份' }).click();
  const exported = JSON.parse(
    await readFile((await (await downloading).path())!, 'utf8'),
  );
  const [item] = exported.equipment;
  expect(item.setId).toBe('yudou');
  expect(
    item.effectiveBaseStats.map(
      (entry: { value: { value: number } }) => entry.value.value,
    ),
  ).toEqual([75, 175]);
  expect(item.affixes[0].effective).toMatchObject({
    value: 85.2,
    status: 'MANUAL_CONFIRMED',
  });
  expect(item.affixes[1].effective.value).toBeCloseTo(9.776);
  expect(item.affixes[4].effective).toMatchObject({
    value: 11.4,
    status: 'ESTIMATED',
  });
  expect(item.affixes[5].effective.value).toBe(12.8);
});

test('生成六詞綴裝備並從資料庫加入配置', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '角色與配置', exact: true }).click();
  await page.getByLabel('角色名稱').fill('裝備測試角色');
  await page.getByRole('button', { name: '建立角色', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('角色已建立。');

  await page.getByRole('button', { name: '裝備庫', exact: true }).click();
  await page.getByRole('button', { name: '生成裝備', exact: true }).click();
  await expect(page.getByLabel('裝備等級')).toHaveValue('100');
  await page.getByLabel('裝備名稱（玩家標籤）').fill('玉斗測試劍');
  await page.getByLabel('裝備部位', { exact: true }).selectOption('sword');
  await page.getByLabel('裝備品質', { exact: true }).selectOption('gold');
  await expect(page.getByText('175 · 已確認（審核資料）')).toBeVisible();
  for (const [label, name] of [
    ['固定詞', '最大外功攻擊'],
    ['隨機詞 1', '最大外功攻擊'],
    ['隨機詞 2', '勁'],
    ['隨機詞 3', '劍武學增傷'],
    ['隨機詞 4', '全奇術增傷'],
    ['定音詞', '外功穿透'],
  ]) {
    await page.getByLabel(label, { exact: true }).selectOption(name);
  }

  await page.getByLabel('固定詞數值', { exact: true }).fill('81');
  await page
    .getByRole('button', { name: '填入隨機詞 1滿值', exact: true })
    .click();
  await expect(page.getByLabel('隨機詞 1數值', { exact: true })).toHaveValue(
    '90.6',
  );
  await expect(page.getByText('最高值 11.4% · 預估值')).toBeVisible();
  await page
    .getByLabel('定音詞', { exact: true })
    .selectOption('arena-guard-break-qi');
  await expect(page.getByText(/止戈 · 僅 PvP/)).toContainText('真氣傷害15');
  await page.getByLabel('定音詞', { exact: true }).selectOption('外功穿透');
  await page.getByLabel('定音詞數值', { exact: true }).fill('9.8');
  await page.getByLabel('套裝', { exact: true }).selectOption('yudou');
  await page
    .getByRole('button', { name: '生成並儲存裝備', exact: true })
    .click();
  await expect(page.getByRole('status')).toHaveText(
    '裝備已儲存，尚未完成合法值驗證。',
  );

  await page.reload();
  await page.getByRole('button', { name: '裝備庫', exact: true }).click();
  await page.getByRole('button', { name: /玉斗測試劍.*生成/ }).click();
  await expect(page.getByLabel('固定詞數值', { exact: true })).toHaveValue(
    '81',
  );
  await expect(page.getByLabel('隨機詞 1數值', { exact: true })).toHaveValue(
    '90.6',
  );
  await expect(page.getByLabel('定音詞數值', { exact: true })).toHaveValue(
    '9.8',
  );
  await expect(page.getByLabel('套裝', { exact: true })).toHaveValue('yudou');
  await page
    .getByLabel('加入配置（待驗證）')
    .selectOption({ label: '裝備測試角色 / 預設配置' });
  await page.getByRole('button', { name: '加入配置', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText(
    '已加入配置；裝備仍待合法性驗證。',
  );
});

test('弓箭與射玦使用獨立套裝欄，生成後保留資料', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '裝備庫', exact: true }).click();
  for (const [slot, name] of [
    ['bow', '飲羽弓'],
    ['archery-ring', '飲羽射玦'],
  ]) {
    await page.getByRole('button', { name: '生成裝備', exact: true }).click();
    await page.getByLabel('裝備名稱（玩家標籤）').fill(name);
    await page.getByLabel('裝備部位', { exact: true }).selectOption(slot);
    await page.getByLabel('裝備品質', { exact: true }).selectOption('gold');
    await expect(page.getByLabel('定音詞', { exact: true })).toHaveCount(0);
    await page.getByLabel('套裝', { exact: true }).selectOption('yinyu');
    await expect(page.getByText(/精準率 \+4.7%/)).toContainText('生效等級 98');
    await page
      .getByRole('button', { name: '生成並儲存裝備', exact: true })
      .click();
    await expect(page.getByRole('status')).toContainText('裝備已儲存');
  }
  await page.reload();
  await page.getByRole('button', { name: '裝備庫', exact: true }).click();
  await page.getByRole('button', { name: /飲羽射玦.*生成/ }).click();
  await expect(page.getByLabel('套裝', { exact: true })).toHaveValue('yinyu');
  await expect(page.getByLabel('定音詞', { exact: true })).toHaveCount(0);
});

test('基礎屬性和滿值依裝備等級、品質與版本切換', async ({ page }) => {
  const { release, definition } = rulesFixture();
  await page.goto('/');
  await page.getByRole('button', { name: '角色與配置', exact: true }).click();
  await page.getByLabel('匯入玩家備份').setInputFiles({
    name: 'synthetic-equipment-rules.json',
    mimeType: 'application/json',
    buffer: Buffer.from(
      JSON.stringify({
        format: 'WWM_PLAYER_ARCHIVE',
        schemaVersion: '1.0.0',
        exportedAt: new Date().toISOString(),
        characters: [],
        builds: [],
        equipment: [],
        overrides: [],
        dataReleases: [release],
      }),
    ),
  });
  await page.getByRole('button', { name: '匯入已檢查備份' }).click();
  await expect(page.getByRole('status')).toHaveText('備份已匯入。');
  await page.getByRole('button', { name: '裝備庫', exact: true }).click();
  await page.getByRole('button', { name: '生成裝備', exact: true }).click();
  await page
    .getByLabel('裝備資料版本', { exact: true })
    .selectOption(release.version.id);
  await page
    .getByLabel('裝備部位', { exact: true })
    .selectOption(definition.slotId);
  await page
    .getByLabel('裝備品質', { exact: true })
    .selectOption(definition.quality);
  await page
    .getByLabel('裝備等級', { exact: true })
    .fill(String(definition.requiredLevel));
  const base = page.getByRole('group', { name: '裝備基礎屬性' });
  await expect(base).toContainText('80');
  await page.getByLabel('調律階段', { exact: true }).fill('0');
  await page
    .getByLabel('固定詞', { exact: true })
    .selectOption('Synthetic affix');
  await page
    .getByRole('button', { name: '填入固定詞滿值', exact: true })
    .click();
  await expect(page.getByLabel('固定詞數值')).toHaveValue('100');
  await page
    .getByLabel('裝備等級', { exact: true })
    .fill(String(Number(definition.requiredLevel) + 1));
  await expect(base).toContainText('基礎屬性未知');
  await expect(page.getByLabel('固定詞數值')).toHaveValue('');
});
