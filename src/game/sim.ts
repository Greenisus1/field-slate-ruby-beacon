import type { Cone, Input, Sim } from "./types";

const ROAD = 4.15;
const SHOULDER = 5.35;
const TURN = 2.85;
const HIT = 0.78;

let nextId = 1;

function loadBest() {
  try {
    return Number(localStorage.getItem("blink-drive-best") || "0") || 0;
  } catch {
    return 0;
  }
}

function saveBest(n: number) {
  try {
    localStorage.setItem("blink-drive-best", String(n));
  } catch {
    /* private mode */
  }
}

export function makeSim(): Sim {
  const sim: Sim = {
    x: 0,
    y: 0,
    yaw: 0,
    speed: 0,
    distance: 0,
    near: 0,
    score: 0,
    alive: true,
    cones: [],
    spawnAt: 16,
    shake: 0,
    flash: "",
    flashT: 0,
    best: loadBest(),
  };
  while (sim.spawnAt < 110) layCones(sim);
  return sim;
}

function layCones(sim: Sim) {
  const heat = Math.min(1, sim.spawnAt / 420);
  const gap = 9.2 - heat * 3.4 + Math.random() * 3.2;
  const pair = Math.random() < 0.28 + heat * 0.35;
  const span = 3.15;
  const a = (Math.random() * 2 - 1) * span;
  const cones: Cone[] = [{ id: nextId++, x: a, y: sim.spawnAt }];
  if (pair) {
    let b = (Math.random() * 2 - 1) * span;
    if (Math.abs(b - a) < 1.7) b = a > 0 ? a - 2.1 : a + 2.1;
    b = Math.max(-span, Math.min(span, b));
    cones.push({ id: nextId++, x: b, y: sim.spawnAt + (Math.random() < 0.5 ? 0 : 1.4) });
  }
  // Always leave a driveable gap near center on the opening stretch.
  if (sim.spawnAt < 28) {
    for (const c of cones) {
      if (Math.abs(c.x) < 1.1) c.x = c.x < 0 ? -1.8 : 1.8;
    }
  }
  sim.cones.push(...cones);
  sim.spawnAt += gap;
}

export function step(sim: Sim, input: Input, dt: number) {
  if (!sim.alive) {
    sim.shake = Math.max(0, sim.shake - dt * 1.4);
    sim.flashT = Math.max(0, sim.flashT - dt);
    return;
  }

  const steer = Math.max(-1, Math.min(1, input.steer));
  const gas = input.throttle > 0.5;
  const pace = Math.min(1, Math.abs(sim.speed) / 7);
  sim.yaw += steer * TURN * Math.max(0.55, pace) * dt;
  if (steer === 0) sim.yaw += -sim.yaw * 1.7 * dt;
  sim.yaw = Math.max(-1.05, Math.min(1.05, sim.yaw));

  const cap = 9 + Math.min(13, sim.distance * 0.012);
  const want = gas ? cap : Math.min(5.2, cap * 0.42);
  const rate = gas ? 3.6 : 2.1;
  sim.speed += (want - sim.speed) * Math.min(1, dt * rate);

  const fx = -Math.sin(sim.yaw);
  const fy = Math.cos(sim.yaw);
  sim.x += fx * sim.speed * dt;
  sim.y += fy * sim.speed * dt;
  sim.distance += Math.max(0, fy * sim.speed) * dt;

  if (Math.abs(sim.x) > ROAD) {
    const over = Math.abs(sim.x) - ROAD;
    sim.speed *= Math.max(0.2, 1 - over * dt * 3);
    sim.x += -Math.sign(sim.x) * over * dt * 1.4;
  }
  if (Math.abs(sim.x) > SHOULDER) {
    wreck(sim, "OFF THE SHOULDER");
    return;
  }

  while (sim.spawnAt < sim.y + 70) layCones(sim);

  for (const c of sim.cones) {
    if (c.hit) continue;
    const dx = sim.x - c.x;
    const dy = sim.y - c.y;
    const d = Math.hypot(dx, dy);
    if (d < HIT && dy > -0.4) {
      c.hit = true;
      wreck(sim, "CONE");
      return;
    }
    if (!c.grazed && d < 1.18 && d >= HIT && dy > -0.2 && dy < 1.6 && sim.speed > 5) {
      c.grazed = true;
      sim.near += 1;
      sim.flash = "NEAR MISS";
      sim.flashT = 0.45;
      sim.shake = Math.max(sim.shake, 0.28);
    }
  }

  sim.score = Math.floor(sim.distance * 10 + sim.near * 25);
  if (sim.score > sim.best) {
    sim.best = sim.score;
    saveBest(sim.best);
  }

  sim.cones = sim.cones.filter((c) => c.y > sim.y - 12);
  sim.shake = Math.max(0, sim.shake - dt * 1.8);
  sim.flashT = Math.max(0, sim.flashT - dt);
}

function wreck(sim: Sim, why: string) {
  sim.alive = false;
  sim.speed = 0;
  sim.shake = 1;
  sim.flash = why;
  sim.flashT = 1.4;
  if (sim.score > sim.best) {
    sim.best = sim.score;
    saveBest(sim.best);
  }
}

export const WORLD = { ROAD, SHOULDER };
