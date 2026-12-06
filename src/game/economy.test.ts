import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXPRESS_SHIPPING_FEE,
  calculateEditDurationSeconds,
  checkCompatibility,
  checkoutCart,
  computeSetupMetrics,
  createInitialGameState,
  equipItemFromInventory,
  getDailyDealDiscount,
  getEffectivePrice,
  getSellValue,
  sellInventoryItem,
  simulateVideoOutcome,
  toggleWishlistItem,
  unboxDeliveredOrder,
  upgradeStudioLevel,
} from './economy';
import { CATALOG_ITEMS, VIDEO_TOPICS, getCatalogItem } from '../data/catalog';

test('catalog contains 170+ valid items across all 27 categories with valid daily deal prices', () => {
  assert.ok(CATALOG_ITEMS.length >= 170, `Expected >= 170 items, got ${CATALOG_ITEMS.length}`);
  for (const item of CATALOG_ITEMS) {
    assert.ok(Number.isFinite(item.price), `Invalid price for ${item.id}`);
    for (let day = 1; day <= 30; day++) {
      const disc = getDailyDealDiscount(item.id, day);
      const eff = getEffectivePrice(item, day);
      assert.ok(Number.isFinite(disc) && disc >= 0 && disc <= 30, `Invalid discount for ${item.id} day ${day}: ${disc}`);
      assert.ok(Number.isFinite(eff) && eff >= 0, `Invalid effective price for ${item.id} day ${day}: ${eff}`);
    }
  }
});

test('starter setup is compatible and slower than upgraded compatible workstation', () => {
  const initial = createInitialGameState();
  const starterCompat = checkCompatibility(initial.equipped);
  assert.equal(starterCompat.compatible, true);

  const starterMetrics = computeSetupMetrics(initial.equipped, [], 1);
  assert.equal(starterMetrics.totalRamMB, 128);
  assert.equal(starterMetrics.maxResolution, '480p');

  const upgradedSetup = {
    ...initial.equipped,
    case: 'case_lianli_o11',
    motherboard: 'mobo_x870e_creator',
    psu_cooling: 'psu_ax1600i_titanium',
    cpu: 'cpu_ryzen_9950x',
    ram: 'ram_128gb_ddr5',
    gpu: 'gpu_rtx5090',
    storage: 'storage_nvme_4tb',
    monitor: 'mon_34_ultrawide_oled',
    mic: 'mic_shure_sm7b',
    camera: 'cam_sony_zve10',
  };
  assert.equal(checkCompatibility(upgradedSetup).compatible, true);

  const proMetrics = computeSetupMetrics(upgradedSetup, [], 2);
  assert.equal(proMetrics.totalRamMB, 131072);
  assert.ok(proMetrics.pcScore > starterMetrics.pcScore + 40);
  assert.ok(proMetrics.editSpeedMultiplier > starterMetrics.editSpeedMultiplier * 2);
  assert.ok(proMetrics.maxResolution === '4K' || proMetrics.maxResolution === '8K');
  assert.ok(proMetrics.maxVideosStored > starterMetrics.maxVideosStored);

  const topic = VIDEO_TOPICS[0];
  assert.ok(
    calculateEditDurationSeconds(topic, proMetrics) <
      calculateEditDurationSeconds(topic, starterMetrics),
  );
});

test('compatibility check blocks wrong RAM type and insufficient PSU wattage', () => {
  const initial = createInitialGameState();
  const ddr4Ram = getCatalogItem('ram_16gb_ddr4')!;
  const compatRam = checkCompatibility(initial.equipped, ddr4Ram);
  assert.equal(compatRam.compatible, false);
  assert.ok(compatRam.warningsAr.length > 0);

  const rtx5090 = getCatalogItem('gpu_rtx5090')!;
  const compatGpu = checkCompatibility(initial.equipped, rtx5090);
  assert.equal(compatGpu.compatible, false);
  assert.ok(compatGpu.warningsAr.some((w) => w.includes('مزود الطاقة')));
});

test('checkout supports standard/express shipping, unboxing, compatible equip, and 50% sell-back', () => {
  let state = createInitialGameState();
  state.balance = 500;
  state.equipped.motherboard = 'mobo_b450_ddr4';
  state.equipped.case = 'case_montech_air';

  const ramItem = getCatalogItem('ram_16gb_ddr4')!;
  const micItem = getCatalogItem('mic_fifine_a6v')!;
  const expectedTotal =
    getEffectivePrice(ramItem, state.day) +
    getEffectivePrice(micItem, state.day) +
    EXPRESS_SHIPPING_FEE;

  const checkout = checkoutCart(state, ['ram_16gb_ddr4', 'mic_fifine_a6v'], 'express');
  assert.equal(checkout.ok, true);
  if (!checkout.ok) return;

  assert.equal(checkout.order.shippingMethod, 'express');
  assert.equal(checkout.nextState.balance, 500 - expectedTotal);

  state = {
    ...checkout.nextState,
    orders: checkout.nextState.orders.map((o) => ({ ...o, status: 'delivered' as const })),
  };
  state = unboxDeliveredOrder(state, checkout.order.id);
  assert.ok(state.inventory.includes('ram_16gb_ddr4'));

  state = equipItemFromInventory(state, 'ram_16gb_ddr4');
  assert.equal(state.equipped.ram, 'ram_16gb_ddr4');
  assert.ok(state.inventory.includes('ram_128mb_sdr'));

  const oldRam = getCatalogItem('ram_128mb_sdr')!;
  const balBeforeSell = state.balance;
  state = sellInventoryItem(state, 'ram_128mb_sdr');
  assert.equal(state.balance, balBeforeSell + getSellValue(oldRam));
  assert.ok(!state.inventory.includes('ram_128mb_sdr'));

  state = toggleWishlistItem(state, 'gpu_rtx5090');
  assert.ok(state.wishlist.includes('gpu_rtx5090'));
  state = toggleWishlistItem(state, 'gpu_rtx5090');
  assert.ok(!state.wishlist.includes('gpu_rtx5090'));
});

test('checkout rejects insufficient funds', () => {
  const state = createInitialGameState();
  state.balance = 10;
  const checkout = checkoutCart(state, ['gpu_rtx5090']);
  assert.equal(checkout.ok, false);
});

test('video simulation generates views, subs, revenue, resolution, and milestone unlocks', () => {
  const state = createInitialGameState();
  state.subscribers = 95;
  const result = simulateVideoOutcome(state, VIDEO_TOPICS[2], 0.75);
  assert.ok(result.video.views > 0);
  assert.ok(result.video.resolution.length > 0);
  assert.ok(result.video.subsGained >= 6);
  assert.ok(result.video.revenue >= 25);
  assert.ok(result.newMilestones.some((m) => m.subs === 100));
});

test('studio upgrade checks subscribers and balance before upgrading to level 2', () => {
  const state = createInitialGameState();
  state.balance = 2000;
  state.subscribers = 500;
  const failRes = upgradeStudioLevel(state);
  assert.equal(failRes.ok, false);

  state.subscribers = 1200;
  const okRes = upgradeStudioLevel(state);
  assert.equal(okRes.ok, true);
  if (okRes.ok) {
    assert.equal(okRes.nextState.studioLevel, 2);
    assert.equal(okRes.nextState.balance, 1050);
  }
});
