import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import type { Build, Character } from '@wwm/game-data';
import {
  recorded,
  testTime,
} from '../../../../packages/game-data/src/test/fixtures';
import { loadoutFixture } from './loadout-fixture';
import { previewMaxLoadout } from './loadout-generation';
import { LoadoutPanel } from './LoadoutPanel';

it('uses the existing engine to compare drafts, count a ranged pair once and show each positional contribution', async () => {
  const { context, blank } = loadoutFixture();
  const statId = 'synthetic-attack';
  context.release.equipmentSets![0].bonuses = [
    { pieces: 9, stats: [{ statId, value: recorded(10) }] },
    { pieces: 10, stats: [{ statId, value: recorded(1000) }] },
  ];
  const candidate = previewMaxLoadout(blank, context);
  expect(candidate.complete).toBe(true);

  const character: Character = {
    id: 'player',
    name: '測試角色',
    pathId: 'synthetic-path',
    level: 100,
    realm: '',
    gameVersionId: context.release.version.id,
    createdAt: testTime,
    updatedAt: testTime,
  };
  const build: Build = {
    id: 'base',
    name: '裸裝面板',
    characterId: character.id,
    panelMode: 'BASE_ONLY',
    stats: [{ statId, value: recorded(100) }],
    equipmentIds: [],
    martialArts: [],
    innerWays: [],
    mysticSkillIds: [],
    talentIds: [],
    notes: '',
    createdAt: testTime,
    updatedAt: testTime,
  };
  const user = userEvent.setup();
  render(
    <LoadoutPanel
      data={{
        builds: [build],
        characters: [character],
        dataReleases: [context.release],
      }}
      snapshot={blank}
      candidate={candidate.candidate}
    />,
  );
  await user.selectOptions(screen.getByLabelText('人物面板基準'), build.id);
  expect(screen.getByText(/Synthetic attack：100 points/)).toHaveTextContent(
    '5710',
  );
  await user.click(screen.getByText(/Synthetic attack：100 points/));
  expect(screen.getByText(/角色基礎面板：100/)).toHaveTextContent(
    'synthetic-source',
  );
});
