import { expect, it } from 'vitest';
import { parseAffixTsv, previewAffixEdits } from './loadout-affixes';
import { loadoutFixture } from './loadout-fixture';
import { previewMaxLoadout } from './loadout-generation';
import { applyLoadout, openLoadout, undoLoadout } from './loadout-history';

it('validates each row and applies a legal batch atomically with one undo', () => {
  const { blank, context } = loadoutFixture();
  const generated = previewMaxLoadout(blank, context).candidate;
  const history = openLoadout(generated);
  const { release, evaluatedAt } = context;
  const malformed = parseAffixTsv(
    'head\t1\taffix-0\t66\r\nhead\t7\taffix-0\t3',
  );
  expect(malformed.issues).toEqual([{ row: 2, message: expect.any(String) }]);
  const invalid = parseAffixTsv('head\t1\taffix-0\t66\nlegs\t1\taffix-0\t101');
  const rejected = previewAffixEdits(
    generated,
    invalid.edits,
    release,
    evaluatedAt,
  );
  expect(rejected.issues).toEqual([{ row: 2, message: expect.any(String) }]);
  expect(applyLoadout(history, rejected)).toEqual({
    ok: false,
    reason: 'incomplete',
  });

  const batch = parseAffixTsv('head\t1\taffix-0\t66\nlegs\t1\taffix-0\t65');
  const preview = previewAffixEdits(
    generated,
    batch.edits,
    release,
    evaluatedAt,
  );
  const result = applyLoadout(history, preview);
  if (!result.ok) throw new Error(result.reason);
  expect(
    result.history.current.slots.head?.equipment.affixes[0].effective.value,
  ).toBe(66);
  expect(
    result.history.current.slots.legs?.equipment.affixes[0].effective.value,
  ).toBe(65);
  expect(undoLoadout(result.history).current.slots).toEqual(generated.slots);

  generated.slots.head!.lockedPositions = [1];
  expect(
    previewAffixEdits(generated, batch.edits, release, evaluatedAt).issues,
  ).toEqual([{ row: 1, message: '部位或詞條已鎖定' }]);
});
