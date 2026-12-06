import { useCallback, useEffect, useRef, useState } from 'react';
import { ChannelModal } from './components/ChannelModal';
import { DeskSlotModal } from './components/DeskSlotModal';
import { GameHud } from './components/GameHud';
import { InventoryModal } from './components/InventoryModal';
import { MailModal } from './components/MailModal';
import { MobileJoystick } from './components/MobileJoystick';
import { ShopModal } from './components/ShopModal';
import { TitleScreen } from './components/TitleScreen';
import { UnboxingModal } from './components/UnboxingModal';
import { VideoStudioModal } from './components/VideoStudioModal';
import { getCatalogItem } from './data/catalog';
import {
  checkCompatibility,
  checkoutCart,
  createInitialGameState,
  equipItemFromInventory,
  getAllMilestonesRewardItems,
  sellInventoryItem,
  simulateVideoOutcome,
  toggleWishlistItem,
  unboxDeliveredOrder,
  upgradeStudioLevel,
} from './game/economy';
import { clearSavedGame, loadGameState, saveGameState } from './game/saveSystem';
import { soundEngine } from './game/sound';
import { createStudioScene, type StudioSceneController } from './game/studioScene';
import {
  SLOT_LABELS_AR,
  type GameState,
  type ShippingMethod,
  type SlotType,
  type VideoTopic,
} from './types/game';

type ActiveOverlay =
  | { type: 'none' }
  | { type: 'shop'; category: SlotType | 'all' }
  | { type: 'slot'; slot: SlotType }
  | { type: 'produce' }
  | { type: 'mail' }
  | { type: 'channel' }
  | { type: 'inventory' }
  | { type: 'unbox'; itemIds: string[] };

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<StudioSceneController | null>(null);

  const [savedState, setSavedState] = useState<GameState | null>(() => loadGameState());
  const [gameState, setGameState] = useState<GameState>(() => savedState ?? createInitialGameState());
  const [screenMode, setScreenMode] = useState<'title' | 'playing' | 'paused'>(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('autostart') === '1') {
      return 'playing';
    }
    return 'title';
  });

  const [overlay, setOverlay] = useState<ActiveOverlay>({ type: 'none' });
  const [muted, setMuted] = useState(false);
  const [nearbyBoxOrderId, setNearbyBoxOrderId] = useState<string | null>(null);
  const [nearDesk, setNearDesk] = useState(false);
  const [hoverHint, setHoverHint] = useState<{ labelAr: string; slot?: SlotType; orderId?: string } | null>(null);
  const [milestoneBanner, setMilestoneBanner] = useState<string | null>(null);
  const [unboxToast, setUnboxToast] = useState<string | null>(null);

  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;
  const screenModeRef = useRef(screenMode);
  screenModeRef.current = screenMode;
  const nearbyBoxRef = useRef(nearbyBoxOrderId);
  nearbyBoxRef.current = nearbyBoxOrderId;

  // Sync body dataset.state for game shell discipline
  useEffect(() => {
    document.body.dataset.state = screenMode;
  }, [screenMode]);

  // Auto-save whenever state changes during play
  useEffect(() => {
    if (screenMode !== 'title') {
      saveGameState(gameState);
    }
    sceneRef.current?.syncState(gameState);
  }, [gameState, screenMode]);

  // Sync camera focus when inspecting PC internals or opening the side panel
  useEffect(() => {
    const inspectingPc =
      (overlay.type === 'slot' &&
        ['case', 'motherboard', 'cpu', 'ram', 'gpu', 'storage', 'psu_cooling'].includes(overlay.slot)) ||
      (overlay.type === 'none' && gameState.pcSidePanelOpen);
    sceneRef.current?.focusCameraOnPc(inspectingPc);
  }, [overlay, gameState.pcSidePanelOpen]);

  const handleUnboxOrder = useCallback((orderId: string) => {
    const order = gameStateRef.current.orders.find((o) => o.id === orderId);
    if (!order || order.status !== 'delivered') return;

    soundEngine.playUnbox();
    sceneRef.current?.triggerUnboxAnimation(orderId);
    sceneRef.current?.triggerConfetti('upload');

    setGameState((prev) => unboxDeliveredOrder(prev, orderId));
    setNearbyBoxOrderId(null);

    window.setTimeout(() => {
      setOverlay({ type: 'unbox', itemIds: order.itemIds });
    }, 360);
  }, []);

  const handlePlaceUnboxedOnDesk = useCallback((itemIds: string[]) => {
    let next = gameStateRef.current;
    let equippedCount = 0;
    let firstIncompatibleSlot: SlotType | null = null;

    for (const id of itemIds) {
      const item = getCatalogItem(id);
      if (!item) continue;
      const compat = checkCompatibility(next.equipped, item);
      if (compat.compatible) {
        const updated = equipItemFromInventory(next, id);
        if (updated !== next) {
          next = updated;
          equippedCount += 1;
        }
      } else if (!firstIncompatibleSlot) {
        firstIncompatibleSlot = item.category;
      }
    }

    if (equippedCount > 0) {
      soundEngine.playEquip();
      setGameState(next);
    }

    if (firstIncompatibleSlot) {
      setOverlay({ type: 'slot', slot: firstIncompatibleSlot });
    } else {
      setOverlay({ type: 'none' });
      if (equippedCount > 0) {
        setUnboxToast('تم تركيب القطع الجديدة على المكتب بنجاح!');
        window.setTimeout(() => setUnboxToast(null), 3200);
      }
    }
  }, []);

  const handleKeepUnboxedInInventory = useCallback(() => {
    soundEngine.playClick();
    setOverlay({ type: 'none' });
    setUnboxToast('تم حفظ القطع في المخزون!');
    window.setTimeout(() => setUnboxToast(null), 2800);
  }, []);

  // Mount Three.js scene once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const controller = createStudioScene(mount, {
      onSelectSlot: (slot) => {
        soundEngine.playClick();
        setOverlay({ type: 'slot', slot });
      },
      onUnboxOrder: (orderId) => {
        handleUnboxOrder(orderId);
      },
      onNearbyBoxChange: (orderId) => setNearbyBoxOrderId(orderId),
      onNearDeskChange: (near) => setNearDesk(near),
      onHoverHintChange: (hint) => setHoverHint(hint),
    });

    sceneRef.current = controller;
    controller.syncState(gameStateRef.current);
    controller.setMode(screenModeRef.current);

    return () => {
      controller.dispose();
      sceneRef.current = null;
    };
  }, [handleUnboxOrder]);

  useEffect(() => {
    sceneRef.current?.setMode(screenMode);
  }, [screenMode]);

  // Global keyboard shortcuts (Enter/Space on Title, E to unbox, Esc/P to pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement &&
        (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')
      ) {
        return;
      }

      if (screenModeRef.current === 'title' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        setScreenMode('playing');
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (overlay.type !== 'none') {
          setOverlay({ type: 'none' });
          return;
        }
        if (screenModeRef.current === 'playing') {
          setScreenMode('paused');
        } else if (screenModeRef.current === 'paused') {
          setScreenMode('playing');
        }
      }

      if (e.code === 'KeyE' && screenModeRef.current === 'playing' && nearbyBoxRef.current) {
        handleUnboxOrder(nearbyBoxRef.current);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [overlay.type, handleUnboxOrder]);

  const handleStartNew = (name: string) => {
    clearSavedGame();
    const fresh = createInitialGameState(name);
    saveGameState(fresh);
    setSavedState(fresh);
    setGameState(fresh);
    setOverlay({ type: 'none' });
    setScreenMode('playing');
    soundEngine.playEquip();
  };

  const handleClearSave = () => {
    clearSavedGame();
    setSavedState(null);
    setGameState(createInitialGameState());
    soundEngine.playClick();
  };

  const handleContinue = () => {
    setScreenMode('playing');
    soundEngine.playClick();
  };

  const handleCheckout = (itemIds: string[], shippingMethod: ShippingMethod = 'standard') => {
    const res = checkoutCart(gameStateRef.current, itemIds, shippingMethod);
    if (!res.ok) return res;

    soundEngine.playCash();
    setGameState(res.nextState);
    const orderId = res.order.id;

    // Shipping speed: 5s express vs 10s standard
    const t1 = shippingMethod === 'express' ? 1200 : 2800;
    const t2 = shippingMethod === 'express' ? 2800 : 6500;
    const t3 = shippingMethod === 'express' ? 5000 : 10000;

    window.setTimeout(() => {
      setGameState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => (o.id === orderId ? { ...o, status: 'shipped' } : o)),
      }));
    }, t1);

    window.setTimeout(() => {
      setGameState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => (o.id === orderId ? { ...o, status: 'out_for_delivery' } : o)),
      }));
    }, t2);

    window.setTimeout(() => {
      soundEngine.playDeliveryDoorbell();
      setGameState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => (o.id === orderId ? { ...o, status: 'delivered' } : o)),
      }));
    }, t3);

    return { ok: true as const };
  };

  const handleEquipItem = (itemId: string) => {
    soundEngine.playEquip();
    setGameState((prev) => equipItemFromInventory(prev, itemId));
  };

  const handleSellItem = (itemId: string) => {
    soundEngine.playCash();
    setGameState((prev) => sellInventoryItem(prev, itemId));
  };

  const handleToggleWishlist = (itemId: string) => {
    soundEngine.playClick();
    setGameState((prev) => toggleWishlistItem(prev, itemId));
  };

  const handleFreeStorageSpace = () => {
    soundEngine.playClick();
    setGameState((prev) => ({
      ...prev,
      videos: prev.videos.length > 0 ? prev.videos.slice(1) : prev.videos,
    }));
  };

  const handleTogglePcPanel = () => {
    soundEngine.playClick();
    setGameState((prev) => ({ ...prev, pcSidePanelOpen: !prev.pcSidePanelOpen }));
  };

  const handleRepairSlot = (slot: SlotType) => {
    const item = getCatalogItem(gameStateRef.current.equipped[slot]);
    const cost = Math.max(18, Math.round((item?.price ?? 40) * 0.25));
    if (gameStateRef.current.balance < cost) return;
    soundEngine.playEquip();
    setGameState((prev) => ({
      ...prev,
      balance: prev.balance - cost,
      brokenSlots: prev.brokenSlots.filter((s) => s !== slot),
      activeEvent:
        prev.activeEvent?.affectedSlot === slot ? { ...prev.activeEvent, resolved: true } : prev.activeEvent,
    }));
  };

  const handleFinishVideo = useCallback((topic: VideoTopic) => {
    const prev = gameStateRef.current;
    const outcome = simulateVideoOutcome(prev, topic);
    const milestoneCash = outcome.newMilestones.reduce((s, m) => s + m.rewardCash, 0);
    const nextSubs = prev.subscribers + outcome.video.subsGained;
    const unlockedItems = getAllMilestonesRewardItems(nextSubs);
    const newInventoryItems = unlockedItems.filter(
      (id) => !prev.inventory.includes(id) && prev.equipped.decor !== id,
    );

    const hitOneMillion =
      outcome.newMilestones.some((m) => m.subs >= 1_000_000) ||
      (prev.subscribers < 1_000_000 && nextSubs >= 1_000_000);

    if (outcome.newMilestones.length > 0) {
      soundEngine.playMilestone();
      setMilestoneBanner(`إنجاز جديد: ${outcome.newMilestones[0].titleAr} (+$${milestoneCash})`);
      window.setTimeout(() => setMilestoneBanner(null), 5000);
    } else {
      soundEngine.playCash();
    }

    sceneRef.current?.triggerConfetti(hitOneMillion ? 'million' : 'upload');

    setGameState((cur) => ({
      ...cur,
      balance: cur.balance + outcome.video.revenue + milestoneCash,
      subscribers: cur.subscribers + outcome.video.subsGained,
      totalViews: cur.totalViews + outcome.video.views,
      day: cur.day + 1,
      timeOfDay: (cur.timeOfDay + 0.18) % 1,
      videos: [...cur.videos, outcome.video],
      inventory: [...cur.inventory, ...newInventoryItems],
      unlockedMilestones: [
        ...cur.unlockedMilestones,
        ...outcome.newMilestones.map((m) => m.subs),
      ],
      sponsorBoostVideosLeft: Math.max(0, cur.sponsorBoostVideosLeft - 1),
      brokenSlots:
        outcome.triggeredEvent?.type === 'hardware_break' && outcome.triggeredEvent.affectedSlot
          ? [...cur.brokenSlots, outcome.triggeredEvent.affectedSlot]
          : cur.brokenSlots,
      activeEvent: outcome.triggeredEvent ?? cur.activeEvent,
    }));

    sceneRef.current?.setWorkingAtDesk(false);
    return outcome.video;
  }, []);

  const handleResolveEvent = (action: 'accept' | 'repair' | 'dismiss') => {
    const evt = gameState.activeEvent;
    if (!evt) return;
    if (action === 'accept' && evt.type === 'sponsor' && evt.sponsorPayout) {
      soundEngine.playCash();
      setGameState((prev) => ({
        ...prev,
        balance: prev.balance + (evt.sponsorPayout ?? 0),
        sponsorBoostVideosLeft: 3,
        activeEvent: { ...evt, resolved: true },
      }));
      return;
    }
    if (action === 'repair' && evt.type === 'hardware_break' && evt.affectedSlot) {
      handleRepairSlot(evt.affectedSlot);
      return;
    }
    setGameState((prev) => ({ ...prev, activeEvent: { ...evt, resolved: true } }));
  };

  const handleUpgradeStudio = () => {
    const res = upgradeStudioLevel(gameStateRef.current);
    if (!res.ok) return res;
    soundEngine.playMilestone();
    setGameState(res.nextState);
    return { ok: true as const };
  };

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#232735]">
      {/* Dedicated isolated WebGL canvas container */}
      <div
        ref={canvasMountRef}
        data-testid="studio-canvas"
        className="absolute inset-0 w-full h-full"
      />

      {/* Title Screen */}
      {screenMode === 'title' && (
        <TitleScreen
          hasSavedGame={Boolean(savedState)}
          savedState={savedState}
          initialChannelName={gameState.channelName}
          muted={muted}
          onToggleMute={() => {
            const next = !muted;
            setMuted(next);
            soundEngine.setMuted(next);
          }}
          onClearSave={handleClearSave}
          onStartNew={handleStartNew}
          onContinue={handleContinue}
        />
      )}

      {/* Playing HUD */}
      {screenMode === 'playing' && (
        <>
          <GameHud
            state={gameState}
            muted={muted}
            nearbyBoxOrderId={nearbyBoxOrderId}
            nearDesk={nearDesk}
            hoverHint={hoverHint}
            milestoneBanner={milestoneBanner}
            onOpenProduce={() => setOverlay({ type: 'produce' })}
            onOpenShop={() => setOverlay({ type: 'shop', category: 'all' })}
            onOpenInventory={() => setOverlay({ type: 'inventory' })}
            onOpenMail={() => setOverlay({ type: 'mail' })}
            onOpenChannel={() => setOverlay({ type: 'channel' })}
            onTogglePcPanel={handleTogglePcPanel}
            onUnboxOrder={handleUnboxOrder}
            onToggleMute={() => {
              const next = !muted;
              setMuted(next);
              soundEngine.setMuted(next);
            }}
            onPause={() => setScreenMode('paused')}
            onResolveEvent={handleResolveEvent}
          />

          <MobileJoystick
            onMove={(dx, dz) => {
              sceneRef.current?.setJoystickInput(dx, dz);
            }}
          />

          {unboxToast && (
            <div className="fixed top-20 left-1/2 -translate-x-1/2 z-30 px-4 py-2.5 rounded-2xl bg-gradient-to-b from-white to-slate-100 border border-amber-300 text-slate-900 text-xs font-extrabold shadow-xl pointer-events-none">
              {unboxToast}
            </div>
          )}
        </>
      )}

      {/* Modals */}
      {screenMode === 'playing' && overlay.type === 'shop' && (
        <ShopModal
          balance={gameState.balance}
          subscribers={gameState.subscribers}
          day={gameState.day}
          wishlist={gameState.wishlist}
          equipped={gameState.equipped}
          initialCategory={overlay.category}
          orders={gameState.orders}
          onToggleWishlist={handleToggleWishlist}
          onCheckout={handleCheckout}
          onClose={() => setOverlay({ type: 'none' })}
        />
      )}

      {screenMode === 'playing' && overlay.type === 'slot' && (
        <DeskSlotModal
          state={gameState}
          slot={overlay.slot}
          onSelectSlot={(s) => setOverlay({ type: 'slot', slot: s })}
          onEquipItem={handleEquipItem}
          onSellItem={handleSellItem}
          onTogglePcPanel={handleTogglePcPanel}
          onRepairSlot={handleRepairSlot}
          onOpenShopCategory={(cat) => setOverlay({ type: 'shop', category: cat })}
          onClose={() => setOverlay({ type: 'none' })}
        />
      )}

      {screenMode === 'playing' && overlay.type === 'produce' && (
        <VideoStudioModal
          state={gameState}
          onStartWorking={() => sceneRef.current?.setWorkingAtDesk(true)}
          onFreeStorageSpace={handleFreeStorageSpace}
          onFinishVideo={handleFinishVideo}
          onClose={() => {
            sceneRef.current?.setWorkingAtDesk(false);
            setOverlay({ type: 'none' });
          }}
        />
      )}

      {screenMode === 'playing' && overlay.type === 'channel' && (
        <ChannelModal
          state={gameState}
          onUpgradeStudio={handleUpgradeStudio}
          onClose={() => setOverlay({ type: 'none' })}
        />
      )}

      {screenMode === 'playing' && overlay.type === 'mail' && (
        <MailModal
          state={gameState}
          onResolveEvent={handleResolveEvent}
          onUnboxOrder={handleUnboxOrder}
          onOpenInventory={() => setOverlay({ type: 'inventory' })}
          onClose={() => setOverlay({ type: 'none' })}
        />
      )}

      {screenMode === 'playing' && overlay.type === 'inventory' && (
        <InventoryModal
          state={gameState}
          onEquipItem={handleEquipItem}
          onSellItem={handleSellItem}
          onOpenShop={(cat) => setOverlay({ type: 'shop', category: cat })}
          onClose={() => setOverlay({ type: 'none' })}
        />
      )}

      {screenMode === 'playing' && overlay.type === 'unbox' && (
        <UnboxingModal
          itemIds={overlay.itemIds}
          equipped={gameState.equipped}
          onPlaceOnDesk={handlePlaceUnboxedOnDesk}
          onKeepInInventory={handleKeepUnboxedInInventory}
        />
      )}

      {/* Pause Modal */}
      {screenMode === 'paused' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="إيقاف مؤقت"
            className="w-full max-w-sm rounded-xl bg-slate-900 border border-slate-700 p-6 text-center space-y-4 shadow-2xl"
          >
            <h2 className="text-xl font-extrabold text-slate-100">اللعبة متوقفة مؤقتاً</h2>
            <p className="text-xs text-slate-400">
              يتم حفظ تقدمك تلقائياً في المتصفح.
            </p>
            <div className="grid grid-cols-2 gap-2.5 text-xs bg-slate-950 p-3 rounded-lg border border-slate-800">
              <div>
                <div className="text-slate-400">الرصيد</div>
                <div className="font-mono-nums font-bold text-emerald-400">${gameState.balance}</div>
              </div>
              <div>
                <div className="text-slate-400">المشتركون</div>
                <div className="font-mono-nums font-bold text-amber-400">{gameState.subscribers}</div>
              </div>
            </div>
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => setScreenMode('playing')}
                className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
              >
                متابعة اللعب
              </button>
              <button
                type="button"
                onClick={() => {
                  setSavedState(gameState);
                  setOverlay({ type: 'none' });
                  setScreenMode('title');
                }}
                className="w-full py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-sm cursor-pointer"
              >
                العودة للشاشة الرئيسية
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hidden accessibility status for screen readers / quick verification */}
      <span className="sr-only">
        {SLOT_LABELS_AR.case}: {getCatalogItem(gameState.equipped.case)?.nameAr}
      </span>
    </main>
  );
}
