import { i as __toESM } from "../_runtime.mjs";
import { K as require_react, b as require_jsx_runtime } from "../_libs/@tanstack/react-router+[...].mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/routes-DsvIeoy9.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
var ROAD = 4.15;
var SHOULDER = 5.35;
var TURN = 2.85;
var HIT = .78;
var nextId = 1;
function loadBest() {
	try {
		return Number(localStorage.getItem("blink-drive-best") || "0") || 0;
	} catch {
		return 0;
	}
}
function saveBest(n) {
	try {
		localStorage.setItem("blink-drive-best", String(n));
	} catch {}
}
function makeSim() {
	const sim = {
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
		best: loadBest()
	};
	while (sim.spawnAt < 110) layCones(sim);
	return sim;
}
function layCones(sim) {
	const heat = Math.min(1, sim.spawnAt / 420);
	const gap = 9.2 - heat * 3.4 + Math.random() * 3.2;
	const pair = Math.random() < .28 + heat * .35;
	const span = 3.15;
	const a = (Math.random() * 2 - 1) * span;
	const cones = [{
		id: nextId++,
		x: a,
		y: sim.spawnAt
	}];
	if (pair) {
		let b = (Math.random() * 2 - 1) * span;
		if (Math.abs(b - a) < 1.7) b = a > 0 ? a - 2.1 : a + 2.1;
		b = Math.max(-3.15, Math.min(span, b));
		cones.push({
			id: nextId++,
			x: b,
			y: sim.spawnAt + (Math.random() < .5 ? 0 : 1.4)
		});
	}
	if (sim.spawnAt < 28) {
		for (const c of cones) if (Math.abs(c.x) < 1.1) c.x = c.x < 0 ? -1.8 : 1.8;
	}
	sim.cones.push(...cones);
	sim.spawnAt += gap;
}
function step(sim, input, dt) {
	if (!sim.alive) {
		sim.shake = Math.max(0, sim.shake - dt * 1.4);
		sim.flashT = Math.max(0, sim.flashT - dt);
		return;
	}
	const steer = Math.max(-1, Math.min(1, input.steer));
	const gas = input.throttle > .5;
	const pace = Math.min(1, Math.abs(sim.speed) / 7);
	sim.yaw += steer * TURN * Math.max(.55, pace) * dt;
	if (steer === 0) sim.yaw += -sim.yaw * 1.7 * dt;
	sim.yaw = Math.max(-1.05, Math.min(1.05, sim.yaw));
	const cap = 9 + Math.min(13, sim.distance * .012);
	const want = gas ? cap : Math.min(5.2, cap * .42);
	const rate = gas ? 3.6 : 2.1;
	sim.speed += (want - sim.speed) * Math.min(1, dt * rate);
	const fx = -Math.sin(sim.yaw);
	const fy = Math.cos(sim.yaw);
	sim.x += fx * sim.speed * dt;
	sim.y += fy * sim.speed * dt;
	sim.distance += Math.max(0, fy * sim.speed) * dt;
	if (Math.abs(sim.x) > ROAD) {
		const over = Math.abs(sim.x) - ROAD;
		sim.speed *= Math.max(.2, 1 - over * dt * 3);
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
		if (d < HIT && dy > -.4) {
			c.hit = true;
			wreck(sim, "CONE");
			return;
		}
		if (!c.grazed && d < 1.18 && d >= HIT && dy > -.2 && dy < 1.6 && sim.speed > 5) {
			c.grazed = true;
			sim.near += 1;
			sim.flash = "NEAR MISS";
			sim.flashT = .45;
			sim.shake = Math.max(sim.shake, .28);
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
function wreck(sim, why) {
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
var WORLD = {
	ROAD,
	SHOULDER
};
var PPM = 52;
function readKeys(held, qa) {
	const keys = qa ?? held;
	const left = keys.has("KeyA") || keys.has("KeyS") || keys.has("ArrowLeft");
	const right = keys.has("KeyD") || keys.has("ArrowRight");
	const gas = keys.has("KeyW") || keys.has("ArrowUp");
	let steer = 0;
	if (left) steer += 1;
	if (right) steer -= 1;
	return {
		throttle: gas ? 1 : 0,
		steer: Math.max(-1, Math.min(1, steer))
	};
}
function mix(base, extra) {
	return {
		throttle: Math.max(base.throttle, extra.throttle),
		steer: Math.max(-1, Math.min(1, base.steer + extra.steer))
	};
}
function BlinkDrive() {
	const canvasRef = (0, import_react.useRef)(null);
	const simRef = (0, import_react.useRef)(makeSim());
	const phaseRef = (0, import_react.useRef)("ready");
	const heldRef = (0, import_react.useRef)(/* @__PURE__ */ new Set());
	const qaRef = (0, import_react.useRef)(null);
	const touchRef = (0, import_react.useRef)({
		throttle: 0,
		steer: 0
	});
	const audioRef = (0, import_react.useRef)({
		ctx: null,
		osc: null,
		gain: null,
		muted: false
	});
	const [hud, setHud] = (0, import_react.useState)({
		phase: "ready",
		score: 0,
		best: 0,
		speed: 0,
		flash: "",
		muted: false
	});
	(0, import_react.useEffect)(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const ctx = canvas.getContext("2d");
		if (!ctx) return;
		const reduced = typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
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
			rig.ctx.resume();
		};
		const blip = (freq, dur, type, vol) => {
			const rig = audioRef.current;
			if (!rig.ctx || rig.muted) return;
			const o = rig.ctx.createOscillator();
			const g = rig.ctx.createGain();
			o.type = type;
			o.frequency.value = freq;
			g.gain.setValueAtTime(vol, rig.ctx.currentTime);
			g.gain.exponentialRampToValueAtTime(.001, rig.ctx.currentTime + dur);
			o.connect(g);
			g.connect(rig.ctx.destination);
			o.start();
			o.stop(rig.ctx.currentTime + dur);
		};
		const onKey = (e, down) => {
			if ([
				"KeyW",
				"KeyA",
				"KeyS",
				"KeyD",
				"ArrowUp",
				"ArrowLeft",
				"ArrowRight",
				"Space"
			].includes(e.code)) e.preventDefault();
			if (down) heldRef.current.add(e.code);
			else heldRef.current.delete(e.code);
			if (down && phaseRef.current === "ready" && [
				"KeyW",
				"KeyA",
				"KeyS",
				"KeyD",
				"ArrowUp",
				"ArrowLeft",
				"ArrowRight"
			].includes(e.code)) begin();
			if (down && e.code === "Space" && phaseRef.current === "dead") begin();
		};
		const down = (e) => onKey(e, true);
		const up = (e) => onKey(e, false);
		const blur = () => heldRef.current.clear();
		window.addEventListener("keydown", down);
		window.addEventListener("keyup", up);
		window.addEventListener("blur", blur);
		const probeOn = new URLSearchParams(location.search).has("qa");
		if (probeOn) window.__controlsTest = {
			getYaw: () => simRef.current.yaw,
			getSpeed: () => simRef.current.speed,
			setKeys: (codes) => {
				qaRef.current = new Set(codes);
				if (phaseRef.current === "ready") begin();
			}
		};
		function begin() {
			simRef.current = makeSim();
			phaseRef.current = "run";
			armAudio();
			setHud((h) => ({
				...h,
				phase: "run",
				score: 0,
				speed: 0,
				flash: "",
				best: simRef.current.best
			}));
		}
		let acc = 0;
		let last = performance.now();
		let hudAt = 0;
		let raf = 0;
		const frame = (now) => {
			const dt = Math.min(.05, (now - last) / 1e3);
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
				blip(90, .28, "square", .08);
				setHud((h) => ({
					...h,
					phase: "dead",
					score: sim.score,
					best: sim.best,
					speed: 0,
					flash: sim.flash
				}));
			}
			const rig = audioRef.current;
			if (rig.osc && rig.gain && rig.ctx && !rig.muted && phaseRef.current === "run") {
				rig.osc.frequency.setTargetAtTime(42 + sim.speed * 7, rig.ctx.currentTime, .08);
				rig.gain.gain.setTargetAtTime(sim.alive ? .018 + sim.speed * .001 : 0, rig.ctx.currentTime, .1);
			}
			draw(ctx, canvas, sim, phaseRef.current, reduced ? 0 : sim.shake);
			if (now - hudAt > 100 && phaseRef.current === "run") {
				hudAt = now;
				setHud((h) => ({
					...h,
					score: sim.score,
					best: sim.best,
					speed: sim.speed,
					flash: sim.flashT > 0 ? sim.flash : ""
				}));
			}
			raf = requestAnimationFrame(frame);
		};
		raf = requestAnimationFrame(frame);
		canvas.__begin = { begin }.begin;
		return () => {
			cancelAnimationFrame(raf);
			window.removeEventListener("keydown", down);
			window.removeEventListener("keyup", up);
			window.removeEventListener("blur", blur);
			if (probeOn) delete window.__controlsTest;
			audioRef.current.ctx?.close();
			audioRef.current.ctx = null;
		};
	}, []);
	const beginFromUi = () => {
		canvasRef.current?.__begin?.();
	};
	const hold = (partial, on) => {
		const t = touchRef.current;
		if ("throttle" in partial) t.throttle = on ? 1 : 0;
		if (partial.steer === 1) t.steer = on ? 1 : t.steer === 1 ? 0 : t.steer;
		if (partial.steer === -1) t.steer = on ? -1 : t.steer === -1 ? 0 : t.steer;
		if (on && phaseRef.current === "ready") beginFromUi();
	};
	const toggleMute = () => {
		const rig = audioRef.current;
		rig.muted = !rig.muted;
		if (rig.gain && rig.ctx) rig.gain.gain.setTargetAtTime(0, rig.ctx.currentTime, .05);
		setHud((h) => ({
			...h,
			muted: rig.muted
		}));
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
		className: "relative h-dvh w-full overflow-hidden bg-bg text-fg",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("canvas", {
				ref: canvasRef,
				className: "absolute inset-0 h-full w-full touch-none"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
				className: "pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-4 px-4 pt-4 sm:px-6",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "font-sans text-xs tracking-[0.28em] text-lane",
					children: "NIGHT SHIFT"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					className: "font-sans text-2xl font-extrabold leading-none tracking-tight sm:text-3xl",
					children: "Blink Drive"
				})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "text-right font-mono",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-3xl font-bold leading-none tabular-nums sm:text-4xl",
						children: hud.score
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "mt-1 text-xs text-muted",
						children: ["best ", hud.best]
					})]
				})]
			}),
			hud.flash && hud.phase === "run" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "pointer-events-none absolute top-24 left-1/2 -translate-x-1/2 font-mono text-sm tracking-[0.2em] text-face",
				children: hud.flash
			}) : null,
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "pointer-events-none absolute bottom-28 left-1/2 w-48 -translate-x-1/2 sm:bottom-8",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mb-1 flex justify-between font-mono text-[10px] tracking-widest text-muted",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "SPEED" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: Math.round(hud.speed * 8) })]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "h-1.5 overflow-hidden rounded-full bg-border",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "h-full rounded-full bg-lane",
						style: { width: `${Math.min(100, hud.speed / 22 * 100)}%` }
					})
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				onClick: toggleMute,
				className: "absolute top-16 right-4 rounded-full border border-border bg-surface/80 px-3 py-2 font-mono text-[10px] tracking-widest text-muted sm:top-auto sm:right-6 sm:bottom-8",
				children: hud.muted ? "SOUND OFF" : "SOUND ON"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "absolute inset-x-0 bottom-3 flex items-end justify-between gap-3 px-3 md:hidden",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pad, {
						label: "LEFT",
						sub: "S",
						onDown: () => hold({ steer: 1 }, true),
						onUp: () => hold({ steer: 1 }, false)
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pad, {
						label: "RIGHT",
						sub: "D",
						onDown: () => hold({ steer: -1 }, true),
						onUp: () => hold({ steer: -1 }, false)
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pad, {
					label: "GAS",
					sub: "W",
					onDown: () => hold({ throttle: 1 }, true),
					onUp: () => hold({ throttle: 1 }, false),
					wide: true
				})]
			}),
			hud.phase !== "run" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "absolute inset-0 flex items-center justify-center bg-bg/70 px-6 backdrop-blur-[2px]",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "w-full max-w-md rounded-2xl border border-border bg-surface px-6 py-7 text-center shadow-2xl",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "font-mono text-3xl text-face",
							children: "(-.-)/"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							className: "mt-2 font-sans text-3xl font-extrabold tracking-tight",
							children: hud.phase === "dead" ? "Splat." : "Dodge the cones."
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "mt-2 font-mono text-sm text-muted",
							children: hud.phase === "dead" ? `${hud.flash || "Wrecked"} · score ${hud.score}` : "The car is (-.-)/ . The cones are /|\\ ."
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("ul", {
							className: "mt-5 space-y-1 font-mono text-sm text-fg",
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-lane",
									children: "W"
								}), " speeds up"] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", { children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-lane",
										children: "S"
									}),
									" or ",
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: "text-lane",
										children: "A"
									}),
									" steers left"
								] }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
									className: "text-lane",
									children: "D"
								}), " steers right"] })
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
							type: "button",
							onClick: beginFromUi,
							className: "mt-6 w-full rounded-full bg-lane px-6 py-3 font-sans text-base font-extrabold text-bg",
							children: hud.phase === "dead" ? "Start again" : "Start"
						})
					]
				})
			}) : null
		]
	});
}
function Pad({ label, sub, wide, onDown, onUp }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
		type: "button",
		className: `touch-none rounded-2xl border border-border bg-surface/90 font-sans font-extrabold text-fg select-none ${wide ? "h-16 min-w-28 px-5" : "h-16 w-20"}`,
		onPointerDown: (e) => {
			e.preventDefault();
			e.currentTarget.setPointerCapture(e.pointerId);
			onDown();
		},
		onPointerUp: onUp,
		onPointerCancel: onUp,
		onLostPointerCapture: onUp,
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "block text-xs tracking-widest text-lane",
			children: sub
		}), label]
	});
}
function draw(ctx, canvas, sim, phase, shake) {
	const dpr = Math.min(2, window.devicePixelRatio || 1);
	const w = canvas.clientWidth;
	const h = canvas.clientHeight;
	if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
		canvas.width = Math.floor(w * dpr);
		canvas.height = Math.floor(h * dpr);
	}
	ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	const ox = (Math.random() - .5) * shake * 10;
	const oy = (Math.random() - .5) * shake * 10;
	ctx.clearRect(0, 0, w, h);
	ctx.fillStyle = "#10140f";
	ctx.fillRect(0, 0, w, h);
	ctx.save();
	ctx.translate(ox, oy);
	const anchorX = w / 2;
	const anchorY = h * .68;
	const to = (x, y) => ({
		x: anchorX + (x - sim.x) * PPM,
		y: anchorY - (y - sim.y) * PPM
	});
	const samples = 28;
	const y0 = sim.y - 8;
	const y1 = sim.y + 26;
	const edge = (x) => {
		const pts = [];
		for (let i = 0; i <= samples; i++) pts.push(to(x, y0 + (y1 - y0) * i / samples));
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
	ctx.globalAlpha = .85;
	ctx.lineWidth = 3;
	ctx.beginPath();
	left.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
	ctx.stroke();
	ctx.beginPath();
	right.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
	ctx.stroke();
	ctx.globalAlpha = 1;
	ctx.strokeStyle = "#e7d7a1";
	ctx.globalAlpha = .55;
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
		const scale = Math.max(.55, Math.min(1.35, 1.15 - ahead * .012));
		ctx.save();
		ctx.translate(p.x, p.y);
		ctx.scale(scale, scale);
		ctx.fillStyle = "rgba(0,0,0,0.35)";
		ctx.fillText("/|\\", 2, 3);
		ctx.fillStyle = c.hit ? "#ff5d6c" : "#ff5a1f";
		ctx.fillText("/|\\", 0, 0);
		ctx.restore();
	}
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
function Home() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BlinkDrive, {});
}
//#endregion
export { Home as component };
