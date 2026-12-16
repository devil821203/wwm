import { review100 } from './review-100';
import panel from '../../../../data/staging/splendor-templates/observed-panel-2026-11-19.json';
import equipment from '../../../../data/staging/splendor-templates/player-equipment.json';
import laterPanel from '../../../../management/data-sources/comparison-2026-11-27/player-panel-2026-11-28-import.json';
import solo19 from '../../../../data/raw/user-game-reports/2026-12-10-solo19/evidence.json';

export const tier100Evidence = {
  release: review100,
  observations: [
    {
      id: 'player-panel-2026-11-19',
      source: 'equiement-recognition.md',
      data: panel,
    },
    {
      id: 'player-gear-2026-11-19',
      source: 'data/staging/splendor-templates/player-equipment.json',
      data: equipment,
    },
    {
      id: 'player-panel-2026-11-28',
      source:
        'management/data-sources/comparison-2026-11-27/player-panel-2026-11-28-import.json',
      data: laterPanel.builds,
    },
    {
      id: 'player-solo19-2026-12-10',
      source: 'data/raw/user-game-reports/2026-12-10-solo19/evidence.json',
      data: solo19,
    },
  ],
};
