import { PlayerArchiveSchema, type PlayerArchive } from '@wwm/game-data';

export function equipmentArchive(archive: PlayerArchive): PlayerArchive {
  const versions = new Set(archive.equipment.map((item) => item.gameVersionId));
  return PlayerArchiveSchema.parse({
    format: archive.format,
    schemaVersion: archive.schemaVersion,
    exportedAt: archive.exportedAt,
    characters: [],
    builds: [],
    equipment: archive.equipment,
    overrides: archive.overrides,
    equipmentHistory: archive.equipmentHistory,
    equipmentImages: archive.equipmentImages,
    dataReleases: archive.dataReleases.filter((item) =>
      versions.has(item.version.id),
    ),
  });
}
