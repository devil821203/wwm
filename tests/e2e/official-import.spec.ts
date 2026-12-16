import { expect, test } from '@playwright/test';

test('官方 JSON 本機預覽、入庫、人物小計及工作台分流', async ({ page }) => {
  await page.goto('/');
  const button = (name: string) =>
    page.getByRole('button', { name, exact: true });
  await button('角色與配置').click();
  await button('匯入官方裝備').click();
  const importRegion = page.getByLabel('官方裝備匯入', { exact: true });
  const bookmarkLink = importRegion.getByRole('link', {
    name: '匯出 WWM 角色書籤',
  });
  await expect(bookmarkLink).toHaveAttribute('href', /^javascript:/);
  const bookmark = (await bookmarkLink.getAttribute('href'))!;
  const armour = {
    itemId: '10000009',
    exVo: {
      baseAttrs: { HP_MAX: 13758, W_DEF: 25 },
      suffix: 2,
      baseAffixes: [],
    },
  };
  const weapon = {
    exVo: {
      baseAttrs: { MIN_W_ATK: 75, MAX_W_ATK: 175 },
      suffix: 1,
      baseAffixes: [[10122001, 80]],
    },
  };
  const payload = {
    source: 'wwm-dashboard',
    v: 2,
    capturedAt: '2026-12-16T15:00:00Z',
    roleInfo: {
      roleName: '官方匯入測試角',
      level: 100,
      kongfuMain: 10102,
      kongMainLevel: 22,
      kongfuSub: 10202,
      passiveSlots: [43, 0, 0, 0],
      xinfaInfo: { '43': { rank: 3 } },
      wearEquips: { '1': '123456789012345678', '2': '123456789012345679' },
      wearEquipsDetailed: { '1': weapon, '2': weapon, '4': armour },
    },
  };
  const official = await page.context().newPage();
  const dashboard = 'https://www.wherewindsmeetgame.com/m/2025h5sjgj/en/';
  await official.route(dashboard, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<h1>合成官方頁</h1>' }),
  );
  await official.goto(dashboard);
  await official.evaluate(
    ({ href, role }) => {
      localStorage.setItem(
        'getAreaServer',
        JSON.stringify({ ...role, token: 'mocked-token' }),
      );
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async (value: string) => {
            localStorage.setItem('copied', value);
          },
        },
      });
      window.alert = () => undefined;
      window.location.href = href;
    },
    { href: bookmark, role: payload.roleInfo },
  );
  await expect
    .poll(() => official.evaluate(() => localStorage.getItem('copied')))
    .toContain('官方匯入測試角');
  const copied = (await official.evaluate(() =>
    localStorage.getItem('copied'),
  ))!;
  expect(copied).not.toContain('mocked-token');
  await official.close();
  await importRegion
    .getByLabel('官方角色 JSON')
    .fill('{"status":false,"code":-1,"data":null}');
  await button('預覽官方配裝').click();
  await expect(importRegion.getByRole('alert')).toContainText('尚未登入');
  await importRegion.getByLabel('選擇官方 JSON 檔').setInputFiles({
    name: 'official.json',
    mimeType: 'application/json',
    buffer: Buffer.from(copied),
  });
  await button('預覽官方配裝').click();
  const preview = page.getByLabel('官方配裝預覽');
  await expect(preview).toContainText('官方匯入測試角 · 3 件裝備');
  await expect(preview).toContainText('Nameless Sword · 22 級');
  await expect(preview.getByLabel('官方裝備屬性小計')).toContainText('13,758');
  await preview.getByText('主武器 · 100 · 金色').click();
  await expect(
    preview.getByText(/官方裝備 ID.*123456789012345678/),
  ).toBeVisible();
  await expect(
    preview.getByText(/參考滿值.*預估值/).filter({ visible: true }),
  ).toBeVisible();
  await button('儲存官方配裝').click();
  await expect(
    page.getByRole('status').filter({ hasText: '已儲存官方角色及配裝。' }),
  ).toBeVisible();
  await expect(page.getByLabel('官方角色面板')).toContainText('玉斗 × 2');
  await page.reload();
  await button('角色與配置').click();
  await expect(
    page.getByLabel('官方角色面板').getByLabel('官方裝備屬性小計'),
  ).toContainText('13,758');
  await button('配裝工作台').click();
  await expect(button('生成滿值')).toBeEnabled();
  await page
    .getByLabel('工作台匯入來源')
    .selectOption({ label: '官方匯入測試角 · 官方配裝' });
  await button('預覽既有配置').click();
  const loadout = page.getByLabel('配裝生成預覽');
  await expect(loadout).toContainText('副武器：空槽 → 副武器');
  await button('套用配裝').click();
  await expect(page.getByText('此版本缺少 100 階生成規則。')).toBeVisible();
  await page
    .getByLabel('規則版本')
    .selectOption({ label: '100 階 · 截圖資料' });
  await button('生成滿值').click();
  await expect(loadout).toContainText('槍・玉斗');
});
