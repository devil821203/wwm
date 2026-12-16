/* global alert, document, fetch, localStorage, location, navigator, prompt */
(async function () {
  if (
    location.origin !== 'https://www.wherewindsmeetgame.com' ||
    !location.pathname.startsWith('/m/2025h5sjgj/')
  ) {
    alert('請在燕雲十六聲國際服的官方角色頁執行此書籤。');
    return;
  }
  const pick = (row, keys) =>
    Object.fromEntries(
      keys
        .filter(
          (key) =>
            typeof row?.[key] === 'string' ||
            typeof row?.[key] === 'number' ||
            typeof row?.[key] === 'boolean',
        )
        .map((key) => [key, row[key]]),
    );
  const isAmount = (value) =>
    (typeof value === 'number' ||
      (typeof value === 'string' && /^\d+(?:\.\d+)?$/.test(value.trim()))) &&
    Number.isFinite(Number(value)) &&
    Number(value) >= 0;
  const gearFields = [
    'itemId',
    'suffix',
    'level',
    'tier',
    'gearLevel',
    'gearTier',
    'rarity',
    'quality',
    'star',
    'relayed',
    'relaying',
    'isRelayed',
    'tuningStage',
  ];
  const roleData = (value) => value?.data ?? value;
  let role;
  try {
    role = roleData(
      JSON.parse(localStorage.getItem('getAreaServer') || 'null'),
    );
  } catch {
    // Continue through the current dashboard session when the cache is unreadable.
  }
  if (!role?.wearEquipsDetailed) {
    try {
      const access =
        localStorage.getItem('h72na_data_token') ||
        /(?:^|;\s*)token=([^;]+)/.exec(document.cookie || '')?.[1];
      if (!access) {
        alert('請先在官方頁登入並載入自己的角色。');
        return;
      }
      const response = await fetch(
        'https://s2.easebar.com/78ae9d90792a3e9b/role/roleInfo',
        {
          method: 'GET',
          headers: { access_token: access },
          credentials: 'include',
          redirect: 'error',
          cache: 'no-store',
        },
      );
      if (!response.ok) throw Error();
      role = roleData(await response.json());
    } catch {
      alert('無法讀取官方資料。請在官方頁重新載入自己的角色後再執行書籤。');
      return;
    }
  }
  if (
    !role?.wearEquipsDetailed ||
    typeof role.wearEquipsDetailed !== 'object'
  ) {
    alert('官方頁沒有回傳裝備。請確認已登入並載入自己的角色。');
    return;
  }
  const selected = pick(role, [
    'roleName',
    'name',
    'level',
    'roleLevel',
    'serverName',
    'kongfuMain',
    'kongfuSub',
    'kongMainLevel',
    'kongSubLevel',
    'xiuWeiKungFu',
  ]);
  selected.passiveSlots = Array.isArray(role.passiveSlots)
    ? role.passiveSlots
        .slice(0, 4)
        .map((id) => (/^\d+$/.test(String(id)) ? String(id) : null))
    : undefined;
  selected.xinfaInfo = Object.fromEntries(
    (selected.passiveSlots ?? [])
      .filter(Boolean)
      .map((id) => [id, pick(role.xinfaInfo?.[id], ['rank'])]),
  );
  selected.battleQs = Object.values(role.battleQs ?? {})
    .slice(0, 12)
    .filter((id) => /^\d+$/.test(String(id)))
    .map(String);
  selected.battleQsLevel = Object.fromEntries(
    selected.battleQs.flatMap((id) => {
      const rank = role.battleQsLevel?.[id];
      return /^\d+$/.test(String(rank)) ? [[id, rank]] : [];
    }),
  );
  selected.wearEquipsDetailed = {};
  selected.wearEquips = {};
  for (const slot of ['1', '2', '3', '4', '5', '8', '9', '10', '11', '21']) {
    const gear = role.wearEquipsDetailed[slot];
    const detail = gear?.exVo;
    if (/^\d+$/.test(String(role.wearEquips?.[slot])))
      selected.wearEquips[slot] = role.wearEquips[slot];
    if (!detail || typeof detail !== 'object') continue;
    const baseAttrs = Object.fromEntries(
      Object.entries(detail.baseAttrs ?? {}).filter(
        ([key, value]) => /^(?:\d+|[A-Z_]+)$/.test(key) && isAmount(value),
      ),
    );
    const baseAffixes = Array.isArray(detail.baseAffixes)
      ? detail.baseAffixes.slice(0, 12).map((line) => {
          const pair = Array.isArray(line)
            ? line
            : (line?.equipmentDetails ?? line?.baseAffix);
          return Array.isArray(pair) &&
            /^\d+$/.test(String(pair[0])) &&
            isAmount(pair[1])
            ? [String(pair[0]), Number(pair[1])]
            : null;
        })
      : [];
    selected.wearEquipsDetailed[slot] = {
      ...pick(gear, gearFields),
      exVo: { ...pick(detail, gearFields), baseAttrs, baseAffixes },
    };
  }
  const json = JSON.stringify({
    source: 'wwm-dashboard',
    v: 2,
    capturedAt: new Date().toISOString(),
    roleInfo: selected,
  });
  try {
    await navigator.clipboard.writeText(json);
    alert('已複製裝備 JSON，請回模擬器貼上。');
  } catch {
    prompt('請複製下方 JSON，然後回模擬器貼上。', json);
  }
})();
