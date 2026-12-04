import { useEffect, useRef, useState } from "react";
import { makeSim, step, WORLD } from "./sim";
import type { Input, Phase, Sim } from "./types";

const PPM = 52;

type AudioRig = {
  ctx: AudioContext | null;
  osc: OscillatorNode | null;
  gain: GainNode | null;
  muted: boolean;
};

function readKeys(held: Set<string>, qa: Set<string> | null): Input {
  const keys = qa ?? held;
  const left = keys.has("KeyA") || keys.has("KeyS") || keys.has("ArrowLeft");
  const right = keys.has("KeyD") || keys.has("ArrowRight");
  const gas = keys.has("KeyW") || keys.has("ArrowUp");
  let steer = 0;
  if (left) steer += 1;
  if (right) steer -= 1;
  return { throttle: gas ? 1 : 0, steer: Math.max(-1, Math.min(1, steer)) };
}

function mix(base: Input, extra: Input): Input {
  return {
    throttle: Math.max(base.throttle, extra.throttle),
    steer: Math.max(-1, Math.min(1, base.steer + extra.steer)),
  };
}

export function BlinkDrive() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const simRef = useRef<Sim>(makeSim());
  const phaseRef = useRef<Phase>("ready");
  const heldRef = useRef(new Set<string>());
  const qaRef = useRef<Set<string> | null>(null);
  const touchRef = useRef<Input>({ throttle: 0, steer: 0 });
  const audioRef = useRef<AudioRig>({ ctx: null, osc: null, gain: null, muted: false });
  const [hud, setHud] = useState({
    phase: "ready" as Phase,
    score: 0,
    best: 0,
    speed: 0,
    flash: "",
    muted: false,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced =
      typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

    const armAudio = () => {
      const rig = audioRef.current;
      if (rig.muted) return;
      if (!rig.ctx) {
        const ac = new AudioContext();
        const osc = ac.createOscillator();
        const filter = ac.createBiquadFilter();
        const gain = ac.createGain();
        osc.type = "sawtooth";
        osc.frequency.value = 48;
        filter.type = "lowpass";
        filter.frequency.value = 280;
        gain.gain.value = 0;
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ac.destination);
        osc.start();
        rig.ctx = ac;
        rig.osc = osc;
        rig.gain = gain;
      }
      void rig.ctx.resume();
    };

    const blip = (freq: number, dur: number, type: OscillatorType, vol: number) => {
      const rig = audioRef.current;
      if (!rig.ctx || rig.muted) return;
      const o = rig.ctx.createOscillator();
      const g = rig.ctx.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.setValueAtTime(vol, rig.ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, rig.ctx.currentTime + dur);
      o.connect(g);
      g.connect(rig.ctx.destination);
      o.start();
      o.stop(rig.ctx.currentTime + dur);
    };

    const onKey = (e: KeyboardEvent, down: boolean) => {
      if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
        e.preventDefault();
      }
      if (down) heldRef.current.add(e.code);
      else heldRef.current.delete(e.code);
      if (down && phaseRef.current === "ready" && ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowLeft", "ArrowRight"].includes(e.code)) {
        begin();
      }
      if (down && e.code === "Space" && phaseRef.current === "dead") begin();
    };
    const down = (e: KeyboardEvent) => onKey(e, true);
    const up = (e: KeyboardEvent) => onKey(e, false);
    const blur = () => heldRef.current.clear();
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);

    const probeOn = import.meta.env.DEV || new URLSearchParams(location.search).has("qa");
    if (probeOn) {
      window.__controlsTest = {
        getYaw: () => simRef.current.yaw,
        getSpeed: () => simRef.current.speed,
        setKeys: (codes) => {
          qaRef.current = new Set(codes);
          if (phaseRef.current === "ready") begin();
        },
      };
    }

    function begin() {
      simRef.current = makeSim();
      phaseRef.current = "run";
      armAudio();
      setHud((h) => ({ ...h, phase: "run", score: 0, speed: 0, flash: "", best: simRef.current.best }));
    }

    let acc = 0;
    let last = performance.now();
    let hudAt = 0;
    let raf = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      acc += dt;
      const sim = simRef.current;
      const input = mix(readKeys(heldRef.current, qaRef.current), touchRef.current);
      while (acc >= 1 / 60) {
        if (phaseRef.current === "run") step(sim, input, 1 / 60);
        acc -= 1 / 60;
      }
      if (phaseRef.current === "run" && !sim.alive) {
        phaseRef.current = "dead";
        blip(90, 0.28, "square", 0.08);
        setHud((h) => ({
          ...h,
          phase: "dead",
          score: sim.score,
          best: sim.best,
          speed: 0,
          flash: sim.flash,
        }));
      }

      const rig = audioRef.current;
      if (rig.osc && rig.gain && rig.ctx && !rig.muted && phaseRef.current === "run") {
        rig.osc.frequency.setTargetAtTime(42 + sim.speed * 7, rig.ctx.currentTime, 0.08);
        rig.gain.gain.setTargetAtTime(sim.alive ? 0.018 + sim.speed * 0.001 : 0, rig.ctx.currentTime, 0.1);
      }

      draw(ctx, canvas, sim, phaseRef.current, reduced ? 0 : sim.shake);

      if (now - hudAt > 100 && phaseRef.current === "run") {
        hudAt = now;
        setHud((h) => ({
          ...h,
          score: sim.score,
          best: sim.best,
          speed: sim.speed,
          flash: sim.flashT > 0 ? sim.flash : "",
        }));
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const startApi = { begin };
    (canvas as HTMLCanvasElement & { __begin?: () => void }).__begin = startApi.begin;

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      if (probeOn) delete window.__controlsTest;
      audioRef.current.ctx?.close();
      audioRef.current.ctx = null;
    };
    // begin is stable enough inside the effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const beginFromUi = () => {
    const canvas = canvasRef.current as (HTMLCanvasElement & { __begin?: () => void }) | null;
    canvas?.__begin?.();
  };

  const hold = (partial: Partial<Input>, on: boolean) => {
    const t = touchRef.current;
    if ("throttle" in partial) t.throttle = on ? 1 : 0;
    if (partial.steer === 1) t.steer = on ? 1 : t.steer === 1 ? 0 : t.steer;
    if (partial.steer === -1) t.steer = on ? -1 : t.steer === -1 ? 0 : t.steer;
    if (on && phaseRef.current === "ready") beginFromUi();
  };

  const toggleMute = () => {
    const rig = audioRef.current;
    rig.muted = !rig.muted;
    if (rig.gain && rig.ctx) rig.gain.gain.setTargetAtTime(0, rig.ctx.currentTime, 0.05);
    setHud((h) => ({ ...h, muted: rig.muted }));
  };

  return (
    <main className="relative h-dvh w-full overflow-hidden bg-bg text-fg">
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" />

      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 px-4 pt-4 sm:px-6">
        <div>
          <p className="font-sans text-xs tracking-[0.28em] text-lane">NIGHT SHIFT</p>
          <h1 className="font-sans text-2xl font-extrabold leading-none tracking-tight sm:text-3xl">Blink Drive</h1>
        </div>
        <div className="text-right font-mono">
          <p className="text-3xl font-bold leading-none tabular-nums sm:text-4xl">{hud.score}</p>
          <p className="mt-1 text-xs text-muted">best {hud.best}</p>
        </div>
      </header>

      {hud.flash && hud.phase === "run" ? (
        <p className="pointer-events-none absolute top-24 left-1/2 -translate-x-1/2 font-mono text-sm tracking-[0.2em] text-face">
          {hud.flash}
        </p>
      ) : null}

      <div className="pointer-events-none absolute bottom-28 left-1/2 w-48 -translate-x-1/2 sm:bottom-8">
        <div className="mb-1 flex justify-between font-mono text-[10px] tracking-widest text-muted">
          <span>SPEED</span>
          <span>{Math.round(hud.speed * 8)}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-border">
          <div
            className="h-full rounded-full bg-lane"
            style={{ width: `${Math.min(100, (hud.speed / 22) * 100)}%` }}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={toggleMute}
        className="absolute top-16 right-4 rounded-full border border-border bg-surface/80 px-3 py-2 font-mono text-[10px] tracking-widest text-muted sm:top-auto sm:right-6 sm:bottom-8"
      >
        {hud.muted ? "SOUND OFF" : "SOUND ON"}
      </button>

      <div className="absolute inset-x-0 bottom-3 flex items-end justify-between gap-3 px-3 md:hidden">
        <div className="flex gap-2">
          <Pad label="LEFT" sub="S" onDown={() => hold({ steer: 1 }, true)} onUp={() => hold({ steer: 1 }, false)} />
          <Pad label="RIGHT" sub="D" onDown={() => hold({ steer: -1 }, true)} onUp={() => hold({ steer: -1 }, false)} />
        </div>
        <Pad label="GAS" sub="W" onDown={() => hold({ throttle: 1 }, true)} onUp={() => hold({ throttle: 1 }, false)} wide />
      </div>

      {hud.phase !== "run" ? (
        <div className="absolute inset-0 flex items-center justify-center bg-bg/70 px-6 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface px-6 py-7 text-center shadow-2xl">
            <p className="font-mono text-3xl text-face">(-.-)/</p>
            <h2 className="mt-2 font-sans text-3xl font-extrabold tracking-tight">
              {hud.phase === "dead" ? "Splat." : "Dodge the cones."}
            </h2>
            <p className="mt-2 font-mono text-sm text-muted">
              {hud.phase === "dead"
                ? `${hud.flash || "Wrecked"} · score ${hud.score}`
                : "The car is (-.-)/ . The cones are /|\\ ."}
            </p>
            <ul className="mt-5 space-y-1 font-mono text-sm text-fg">
              <li>
                <span className="text-lane">W</span> speeds up
              </li>
              <li>
                <span className="text-lane">S</span> or <span className="text-lane">A</span> steers left
              </li>
              <li>
                <span className="text-lane">D</span> steers right
              </li>
            </ul>
            <button
              type="button"
              onClick={beginFromUi}
              className="mt-6 w-full rounded-full bg-lane px-6 py-3 font-sans text-base font-extrabold text-bg"
            >
              {hud.phase === "dead" ? "Start again" : "Start"}
            </button>
          </div>
        </div>
      ) : null}
    </main>
  );
}

function Pad({
  label,
  sub,
  wide,
  onDown,
  onUp,
}: {
  label: string;
  sub: string;
  wide?: boolean;
  onDown: () => void;
  onUp: () => void;
}) {
  return (
    <button
      type="button"
      className={`touch-none rounded-2xl border border-border bg-surface/90 font-sans font-extrabold text-fg select-none ${wide ? "h-16 min-w-28 px-5" : "h-16 w-20"}`}
      onPointerDown={(e) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        onDown();
      }}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onLostPointerCapture={onUp}
    >
      <span className="block text-xs tracking-widest text-lane">{sub}</span>
      {label}
    </button>
  );
}

function draw(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  sim: Sim,
  phase: Phase,
  shake: number,
) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const ox = (Math.random() - 0.5) * shake * 10;
  const oy = (Math.random() - 0.5) * shake * 10;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#10140f";
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(ox, oy);

  const anchorX = w / 2;
  const anchorY = h * 0.68;

  const to = (x: number, y: number) => ({
    x: anchorX + (x - sim.x) * PPM,
    y: anchorY - (y - sim.y) * PPM,
  });

  const samples = 28;
  const y0 = sim.y - 8;
  const y1 = sim.y + 26;
  const edge = (x: number) => {
    const pts: { x: number; y: number }[] = [];
    for (let i = 0; i <= samples; i++) pts.push(to(x, y0 + ((y1 - y0) * i) / samples));
    return pts;
  };
  const left = edge(-WORLD.ROAD);
  const right = edge(WORLD.ROAD);

  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w, 0);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.fillStyle = "#141a12";
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(left[0].x, left[0].y);
  for (const p of left) ctx.lineTo(p.x, p.y);
  for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
  ctx.closePath();
  ctx.fillStyle = "#1c2030";
  ctx.fill();

  ctx.strokeStyle = "#f0b429";
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 3;
  ctx.beginPath();
  left.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();
  ctx.beginPath();
  right.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.stroke();
  ctx.globalAlpha = 1;

  ctx.strokeStyle = "#e7d7a1";
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 16]);
  const dash0 = Math.floor((sim.y - 6) / 3) * 3;
  for (let y = dash0; y < sim.y + 26; y += 3) {
    const a = to(0, y);
    const b = to(0, y + 1.35);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  ctx.font = "700 28px 'IBM Plex Mono', ui-monospace, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const c of sim.cones) {
    const p = to(c.x, c.y);
    if (p.x < -40 || p.x > w + 40 || p.y < -40 || p.y > h + 40) continue;
    const ahead = c.y - sim.y;
    const scale = Math.max(0.55, Math.min(1.35, 1.15 - ahead * 0.012));
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(scale, scale);
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillText("/|\\", 2, 3);
    ctx.fillStyle = c.hit ? "#ff5d6c" : "#ff5a1f";
    ctx.fillText("/|\\", 0, 0);
    ctx.restore();
  }

  // Headlight wash
  const grad = ctx.createRadialGradient(anchorX, anchorY - 70, 10, anchorX, anchorY - 40, 180);
  grad.addColorStop(0, "rgba(244,239,228,0.16)");
  grad.addColorStop(1, "rgba(244,239,228,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(anchorX, anchorY);
  ctx.rotate(-sim.yaw);
  ctx.rotate(-Math.PI / 2);
  ctx.font = "700 30px 'IBM Plex Mono', ui-monospace, monospace";
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillText("(-.-)/", 3, 4);
  ctx.fillStyle = phase === "dead" ? "#ff5d6c" : "#5eead4";
  ctx.shadowColor = "#5eead4";
  ctx.shadowBlur = phase === "dead" ? 0 : 16;
  ctx.fillText("(-.-)/", 0, 0);
  ctx.restore();

  ctx.restore();
}
