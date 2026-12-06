import rawCatalog from '../data/catalog.json';
import type { CatalogItem, SlotType, StudioLevelInfo, VideoTopic } from '../types/game';

export interface MilestoneInfo {
  subs: number;
  titleAr: string;
  rewardCash: number;
  rewardNoteAr: string;
}

export const CATALOG_ITEMS: CatalogItem[] = rawCatalog.items as CatalogItem[];
export const VIDEO_TOPICS: VideoTopic[] = rawCatalog.topics as VideoTopic[];
export const STUDIO_LEVELS: StudioLevelInfo[] = rawCatalog.studios as StudioLevelInfo[];
export const MILESTONES: MilestoneInfo[] = rawCatalog.milestones as MilestoneInfo[];

const ITEM_MAP = new Map<string, CatalogItem>(
  CATALOG_ITEMS.map((item) => [item.id, item]),
);

export function getCatalogItem(id: string | undefined | null): CatalogItem | undefined {
  if (!id) return undefined;
  return ITEM_MAP.get(id);
}

export function getItemsByCategory(category: SlotType): CatalogItem[] {
  return CATALOG_ITEMS.filter((item) => item.category === category);
}

export function getStudioLevelInfo(level: 1 | 2 | 3): StudioLevelInfo {
  return STUDIO_LEVELS.find((s) => s.level === level) ?? STUDIO_LEVELS[0];
}
