import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createConfettiSimState,
  spawnConfettiBurst,
  stepConfettiSim,
} from './confettiSystem';

test('confetti simulation spawns upload and million bursts with distinct counts', () => {
  const sim = createConfettiSimState(180);
  assert.equal(sim.activeCount, 0);

  const uploadSpawned = spawnConfettiBurst(sim, 'upload', () => 0.5);
  assert.equal(uploadSpawned, 96);
  assert.equal(sim.activeCount, 96);

  const millionSpawned = spawnConfettiBurst(sim, 'million', () => 0.5);
  assert.equal(millionSpawned, 180);
  assert.equal(sim.activeCount, 180);
});

test('confetti simulation settles at floor and expires to zero active particles', () => {
  const sim = createConfettiSimState(60);
  spawnConfettiBurst(sim, 'upload', () => 0.25);
  assert.ok(sim.activeCount > 0);

  // Advance 2.5 seconds in small steps
  for (let i = 0; i < 50; i++) {
    stepConfettiSim(sim, 0.05);
  }
  assert.ok(sim.activeCount > 0);
  for (let i = 0; i < sim.maxCount; i++) {
    if (sim.active[i]) {
      assert.ok(sim.posY[i] >= 0.04);
    }
  }

  // Advance another 6 seconds so all particles exceed maxLife
  for (let i = 0; i < 120; i++) {
    stepConfettiSim(sim, 0.05);
  }
  assert.equal(sim.activeCount, 0);
});
