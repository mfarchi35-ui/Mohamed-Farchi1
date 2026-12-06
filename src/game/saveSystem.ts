import { createInitialGameState } from './economy';
import type { GameState } from '../types/game';

const SAVE_KEY = 'youtuber_life_3d_save_v1';

export function saveGameState(state: GameState): void {
  try {
    const serializable: GameState = {
      ...state,
      // Reset transient shipping orders to delivered on reload so no order gets stuck mid-timer
      orders: state.orders.map((o) =>
        o.status === 'placed' || o.status === 'shipped' || o.status === 'out_for_delivery'
          ? { ...o, status: 'delivered' }
          : o,
      ),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(serializable));
  } catch {
    // Ignore storage quota errors silently
  }
}

export function loadGameState(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GameState>;
    if (!parsed || typeof parsed.balance !== 'number' || !parsed.equipped) {
      return null;
    }
    const base = createInitialGameState(parsed.channelName || 'استوديو الإبداع');
    return {
      ...base,
      ...parsed,
      equipped: { ...base.equipped, ...parsed.equipped },
      inventory: Array.isArray(parsed.inventory) ? parsed.inventory : [],
      wishlist: Array.isArray(parsed.wishlist) ? parsed.wishlist : [],
      brokenSlots: Array.isArray(parsed.brokenSlots) ? parsed.brokenSlots : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      videos: Array.isArray(parsed.videos) ? parsed.videos : [],
      unlockedMilestones: Array.isArray(parsed.unlockedMilestones) ? parsed.unlockedMilestones : [],
    };
  } catch {
    return null;
  }
}

export function clearSavedGame(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore
  }
}
