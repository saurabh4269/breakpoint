// The paper ladder: a die-cut cardstock step ladder on a sheet of grid paper, after the heisenbug.ai workcell
// (same papercraft kit, MIT, vendored in ./lib). One paper strip per live rung, smallest at the bottom. Solved rungs
// have snapped at one end and hang in the red accent; the frontier (largest solved rung) is lit and flagged.
import * as THREE from 'three';
import { paperTextures, paperMaterial, makeCard, prismFold, paperLights, enableSoftShadows, PaperPost, PAPER_LIGHT } from './lib/paperkit-3d.js';
import { smootherstep } from './lib/paper-motion.js';

const C = { mat: '#eeebe4', card: '#f6f3ec', cardB: '#e8e3d8', ink: '#2a221b', inkSoft: '#8c8172', red: '#d2412f', redDeep: '#b8321f', paperRed: '#e2402e', black: '#1c1712' };
const S = 0.6;          // rung spacing
const RAIL_X = 1.3;     // rail centre offset
const RAIL_W = 0.24;
const RUNG_W = (RAIL_X - RAIL_W / 2) * 2 + 0.04;
const RUNG_H = 0.4;
const LEAN = 0.16;       // the front frame leans back this much (radians)

function monoFamily() {
  let fam = '';
  try { fam = getComputedStyle(document.body).getPropertyValue('--font-geist-mono').trim(); } catch { /* ignore */ }
  return `${fam ? fam + ', ' : ''}"Geist Mono", ui-monospace, Menlo, monospace`;
}

const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

function printText(g, text, x, y, size, color, font, align = 'center', weight = 500) {
  g.save(); g.translate(x, y); g.scale(1, -1);
  g.fillStyle = color; g.font = `${weight} ${size}px ${font}`; g.textAlign = align; g.textBaseline = 'middle';
  g.fillText(text, 0, 0); g.restore();
}

export function sortRungs(rungs) {
  return [...(rungs || [])].sort((a, b) => a.bits - b.bits || a.rungId - b.rungId);
}

export function mountLadderScene(stage, { rungs = [], reduce = false, onReady = null } = {}) {
  const FONT = monoFamily();
  const size = () => { const r = stage.getBoundingClientRect(); return [Math.max(1, Math.round(r.width)), Math.max(1, Math.round(r.height))]; };
  const mobile = (w, h) => w < 700 || w / h < 1.05;
  const budget = (matchMedia('(pointer: coarse)').matches ? 1.6 : 4.5) * 1e6;
  const pixelRatio = (w, h) => Math.max(0.5, Math.min(devicePixelRatio || 1, 2, Math.sqrt(budget / (w * h))));

  let [W, H] = size();
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(pixelRatio(W, H));
  renderer.setSize(W, H);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.BasicShadowMap;
  const canvas = renderer.domElement;
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity 900ms ease';
  canvas.setAttribute('aria-hidden', 'true');
  stage.appendChild(canvas);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(C.mat);
  const camera = new THREE.PerspectiveCamera(26, W / H, 1, 200);
  const paper = paperTextures(renderer, { color: C.card, seed: 4, unitsPerTile: 5, fibres: 1.0, mottle: 0.018, normalStrength: 2.6 });

  PAPER_LIGHT.wrap.value = 0.32; PAPER_LIGHT.leak.value.set('#9a7a5e'); PAPER_LIGHT.trans.value = 0.22;
  const lights = paperLights(scene, {
    key: '#fff4e6', keyIntensity: 3.0, keyDir: [-0.75, 0.92, 0.42], fill: '#e2e6f0', fillIntensity: 0.85, fillDir: [0.5, 0.55, 1.0],
    sky: '#fbf6ee', ground: '#a89a86', skyIntensity: 0.5, shadowExtent: 9, distance: 40, mapSize: 2048, target: new THREE.Vector3(0, 3, 0),
  });
  enableSoftShadows(lights.key, { softness: 0.24, maxPenumbra: 0.7 });

  const card = (pts, paint, o = {}) => makeCard(pts, { paper, paint, thickness: 0.05, edgeWidth: 0.03, back: 'mirror', folds: [], pxPerUnit: 160, contact: null, seed: o.seed ?? 1, ...o });

  // ---- the sheet: grid paper with crosshairs and pencil notes ------------------------------------------------------
  const matTex = matTexture(renderer, paper, FONT);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), paperMaterial({ map: matTex, normalMap: paper.normalMap, normalScale: 0.45 }));
  ground.material.normalMap.repeat.set(8, 8);
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  // ---- props: a paper key on the sheet and two printed cubes ----------------------------------------------------
  const props = new THREE.Group(); scene.add(props);
  {
    const r = 0.36, pts = [];
    for (let i = 0; i <= 28; i++) { const a = 0.3 + (Math.PI * 2 - 0.6) * (i / 28); pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
    pts.push([1.25, -0.1], [1.25, -0.3], [1.4, -0.3], [1.4, -0.1], [1.52, -0.1], [1.52, -0.26], [1.64, -0.26], [1.64, 0.1]);
    const key = card(pts, (P) => { P.fill(C.card); P.draw((g) => { g.strokeStyle = C.ink; g.lineWidth = 0.025; g.beginPath(); g.arc(-0.04, 0, 0.13, 0, 7); g.stroke(); printText(g, 'k', 0.82, 0.0, 0.16, C.ink, FONT); }); }, { seed: 7 });
    key.rotation.x = -Math.PI / 2; key.rotation.z = 0.35; key.position.set(-0.6, 0.03, 2.2);
    props.add(key);
  }
  const cube = (label, s, x, z, yaw, seed) => {
    const face = (P) => { P.fill(C.card); P.draw((g) => { const cx = (P.box.x0 + P.box.x1) / 2; printText(g, label, cx, s * 0.52, s * 0.3, C.ink, FONT, 'center', 600); g.fillStyle = C.red; g.fillRect(P.box.x0 + s * 0.2, s * 0.22, s * 0.6, s * 0.05); }); };
    const b = prismFold(rect(-s / 2, 0, s / 2, -s).map(([a, c]) => [a, c]), { h: s, roof: 'flat', paper, thickness: 0.04, edgeWidth: 0.03, center: true, seed, paints: { wall: [face, (P) => P.fill(C.cardB), face, (P) => P.fill(C.cardB)], roof: (P) => P.fill(C.cardB) } });
    b.position.set(x, 0, z); b.rotation.y = yaw; props.add(b);
  };
  cube('128', 0.9, 2.9, -1.6, 0.35, 101);
  cube('256', 0.7, 3.9, -0.3, -0.25, 111);

  // ---- the ladder (rebuilt when the live rungs change) -----------------------------------------------------------
  let ladder = null, hanging = [], frontierLight = null, ladderH = 4;
  function disposeTree(root) {
    root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of ms) { for (const k of ['map', 'emissiveMap']) if (m[k] && m[k] !== paper.map) m[k].dispose(); m.dispose(); }
    });
  }
  function buildLadder(list) {
    if (ladder) { scene.remove(ladder); disposeTree(ladder); }
    hanging = [];
    const ordered = sortRungs(list);
    const n = Math.max(ordered.length, 1);
    ladderH = (n + 1) * S;
    let frontierIdx = -1;
    ordered.forEach((r, i) => { if (r.solver && (frontierIdx < 0 || r.bits >= ordered[frontierIdx].bits)) frontierIdx = i; });

    const root = new THREE.Group();
    root.rotation.y = -0.12;
    const front = new THREE.Group(); front.rotation.x = -LEAN; root.add(front);
    const railL = ladderH + 0.32;
    const railPaint = (P) => {
      P.fill(C.card);
      P.draw((g) => {
        g.strokeStyle = C.inkSoft; g.lineWidth = 0.014; g.setLineDash([0.05, 0.045]);
        g.beginPath(); g.moveTo(0, 0.1); g.lineTo(0, railL - 0.1); g.stroke(); g.setLineDash([]);
        g.fillStyle = C.ink; for (let i = 1; i <= n; i++) g.fillRect(-RAIL_W * 0.42, i * S - 0.008, RAIL_W * 0.18, 0.016);
      });
    };
    for (const s of [-1, 1]) {
      const m = card(rect(-RAIL_W / 2, 0, RAIL_W / 2, railL), railPaint, { seed: 20 + s, folds: ['bottom'] });
      m.position.x = s * RAIL_X; front.add(m);
    }
    // rear legs: the A-frame, meeting the front rails at the top
    const rear = new THREE.Group();
    rear.position.set(0, Math.cos(LEAN) * railL, -Math.sin(LEAN) * railL);
    rear.rotation.x = Math.PI + LEAN;
    for (const s of [-1, 1]) {
      const m = card(rect(-RAIL_W / 2, 0, RAIL_W / 2, railL), (P) => P.fill(C.cardB), { seed: 30 + s });
      m.position.set(s * (RAIL_X - 0.02), 0, 0.06); rear.add(m);
    }
    root.add(rear);
    // top cap
    const cap = card(rect(-RAIL_X - RAIL_W * 0.6, -0.1, RAIL_X + RAIL_W * 0.6, 0.12), (P) => { P.fill(C.cardB); P.draw((g) => { g.fillStyle = C.ink; g.fillRect(-RAIL_X, 0.0, RAIL_X * 2, 0.012); }); }, { seed: 40 });
    cap.position.set(0, railL + 0.02, 0.04); front.add(cap);

    ordered.forEach((r, i) => {
      const y = (i + 1) * S, solved = !!r.solver, isFrontier = i === frontierIdx;
      const paint = (P) => {
        P.fill(solved ? (isFrontier ? C.paperRed : C.red) : C.card);
        P.draw((g) => {
          const col = solved ? '#fff6ea' : C.ink;
          printText(g, `${r.bits} bits`, RUNG_W * 0.5, 0, RUNG_H * 0.46, col, FONT, 'center', 600);
          g.fillStyle = solved ? 'rgba(255,246,234,.75)' : C.inkSoft;
          g.fillRect(0.08, -RUNG_H * 0.32, 0.12, 0.012); g.fillRect(RUNG_W - 0.2, -RUNG_H * 0.32, 0.12, 0.012);
          if (solved) { g.strokeStyle = 'rgba(40,16,10,.35)'; g.lineWidth = 0.012; g.setLineDash([0.03, 0.025]); g.beginPath(); g.moveTo(RUNG_W - 0.04, -RUNG_H / 2); g.lineTo(RUNG_W - 0.09, RUNG_H / 2); g.stroke(); }
        });
      };
      const m = card(rect(0, -RUNG_H / 2, RUNG_W, RUNG_H / 2), paint, { seed: 100 + i * 3 });
      if (isFrontier) { m.material[0].emissive = new THREE.Color('#ff7a40'); m.material[0].emissiveIntensity = 0.32; }
      const pivot = new THREE.Group();
      const side = i % 2 === 0 ? -1 : 1;           // which rail it stayed fixed to
      pivot.position.set(side * (RUNG_W / 2), y, 0.07);
      if (side > 0) { m.position.x = -RUNG_W; }       // hinge on the right end
      pivot.add(m);
      if (solved) {
        const base = side < 0 ? -(1.18 + ((i * 37) % 7) * 0.03) : 1.18 + ((i * 53) % 7) * 0.03;
        pivot.rotation.z = base;
        pivot.position.z = 0.1;
        hanging.push({ pivot, base, phase: i * 1.7 });
      } else {
        pivot.rotation.x = 0.18;                      // a strip, not a plane: tilted toward the light a touch
      }
      front.add(pivot);
      if (isFrontier) {
        const tab = card([[0, -0.15], [0.62, -0.15], [0.74, 0], [0.62, 0.15], [0, 0.15]], (P) => { P.fill(C.paperRed); P.draw((g) => printText(g, 'frontier', 0.34, 0, 0.13, '#fff6ea', FONT, 'center', 600)); }, { seed: 300 });
        tab.material[0].emissive = new THREE.Color('#ff7a40'); tab.material[0].emissiveIntensity = 0.25;
        tab.position.set(RAIL_X + RAIL_W / 2 - 0.02, y, 0.05); front.add(tab);
        frontierLight = new THREE.PointLight('#ffb070', 2.2, 3.2, 1.6);
        frontierLight.position.set(0, y, 0.9); front.add(frontierLight);
      }
    });
    if (frontierIdx < 0) frontierLight = null;
    scene.add(root); ladder = root;
    lights.key.target.position.set(0, ladderH * 0.4, 0);
  }
  buildLadder(rungs);

  // ---- lens + framing ----------------------------------------------------------------------------------------------
  const post = new PaperPost(renderer, scene, camera, {
    exposure: 1.05, tint: [0.995, 1.0, 1.005], saturation: 0.96, contrast: 1.06, greenDesat: 0, shadowLift: 0.02,
    haze: C.mat, hazeStart: 30, hazeEnd: 60, hazeAmount: 0.5, vignette: 0.03, vignetteColor: '#5a4a38',
    focusBand: 0.5, ramp: 0.45, maxBlur: 5, nearGain: 1.0, depthWeight: 0.75, ao: 0.9, aoRadius: 0.7, aoBias: 0.03, aoTint: '#6a4a30', shadowTint: '#3a2a1c',
    edgeLine: 0.25, grain: 0.01, chroma: 0.3, falloff: 0.06, falloffTint: 0.03,
  });
  const AZ = -0.62;
  const view = { tgt: new THREE.Vector3(), dist: 20, pitch: 0.3 };
  const focus = new THREE.Vector3();
  function frame() {
    [W, H] = size();
    const m = mobile(W, H);
    camera.aspect = W / H; camera.fov = m ? 30 : 24; camera.updateProjectionMatrix();
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const need = ladderH * (m ? 1.18 : 1.3);
    view.dist = need / (2 * t);
    if (camera.aspect < 0.9) view.dist = Math.max(view.dist, (6 / camera.aspect) / (2 * t));
    view.pitch = m ? 0.34 : 0.3;
    const vh = 2 * view.dist * t, right = new THREE.Vector3(Math.cos(AZ), 0, -Math.sin(AZ));
    const shift = m ? 0 : vh * camera.aspect * 0.2;
    view.tgt.set(0, ladderH * 0.52, 0).addScaledVector(right, -shift);
    focus.set(0, ladderH * 0.5, 0);
    post.o.hazeStart = view.dist + 8; post.o.hazeEnd = view.dist + 40; post.apply();
    renderer.setPixelRatio(pixelRatio(W, H)); renderer.setSize(W, H, false); post.setSize(W, H);
    canvas.style.width = '100%'; canvas.style.height = '100%';
    place(0);
  }
  function place(time) {
    const drift = reduce ? 0 : 1;
    const az = AZ + drift * (0.07 * Math.sin(time * 0.09) + 0.02 * Math.sin(time * 0.23));
    const pitch = view.pitch + drift * 0.025 * Math.sin(time * 0.07 + 1.3);
    const d = view.dist;
    camera.position.set(view.tgt.x + Math.sin(az) * Math.cos(pitch) * d, view.tgt.y + Math.sin(pitch) * d, view.tgt.z + Math.cos(az) * Math.cos(pitch) * d);
    camera.lookAt(view.tgt);
  }
  frame();

  const render = (time) => { post.focus.copy(focus); post.render(time); };
  let start = performance.now(), raf = 0, running = false, disposed = false, shown = false;
  const show = () => {
    if (shown) return; shown = true;
    requestAnimationFrame(() => { if (!disposed) { canvas.style.opacity = '1'; onReady && onReady(); } });
  };
  function pose(time) {
    place(time);
    if (reduce) return;
    for (const h of hanging) h.pivot.rotation.z = h.base + 0.05 * Math.sin(time * 0.8 + h.phase) * smootherstep(0, 2, time);
    if (frontierLight) frontierLight.intensity = 2.0 + 0.4 * Math.sin(time * 1.3);
  }
  function tick(now) {
    raf = 0;
    if (!running || disposed) return;
    const t = (now - start) / 1000;
    pose(t); render(t); show();
    raf = requestAnimationFrame(tick);
  }
  const still = () => { if (disposed) return; pose(reduce ? 0 : (performance.now() - start) / 1000); render(0); show(); };

  const ro = new ResizeObserver(() => { if (disposed) return; frame(); if (!running) still(); });
  ro.observe(stage);

  still();

  let lastSig = (rungs || []).map((r) => `${r.rungId}:${r.bits}:${r.solver ? 1 : 0}`).join('|');
  return {
    setRunning(v) {
      const want = !!v && !reduce;
      if (want === running) return;
      running = want;
      if (running && !raf) raf = requestAnimationFrame(tick);
    },
    setRungs(list) {
      if (disposed) return;
      // Polls return the same rungs most of the time: rebuild only when ids, bits or solve states change.
      const sig = (list || []).map((r) => `${r.rungId}:${r.bits}:${r.solver ? 1 : 0}`).join('|');
      if (sig === lastSig) return;
      lastSig = sig;
      buildLadder(list); frame(); if (!running) still();
    },
    dispose() {
      disposed = true; running = false;
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      disposeTree(scene);
      matTex.dispose(); paper.map?.dispose?.(); paper.normalMap?.dispose?.();
      post.dispose();
      lights.key.shadow?.map?.dispose?.();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}

// The sheet: off-white grid paper (1 and 5 unit lines), crosshair marks and pencil notes, after the workcell mat.
function matTexture(renderer, paper, FONT) {
  const N = 2048, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d'), U = N / 40, cx = N / 2, cy = N / 2;
  g.fillStyle = C.mat; g.fillRect(0, 0, N, N);
  g.globalAlpha = 0.28; g.globalCompositeOperation = 'multiply'; g.drawImage(paper.sheet, 0, 0, N, N); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  const lines = (step, a, w) => { g.strokeStyle = `rgba(70,56,42,${a})`; g.lineWidth = w; for (let i = -20; i <= 20; i += step) { g.beginPath(); g.moveTo(cx + i * U, 0); g.lineTo(cx + i * U, N); g.moveTo(0, cy + i * U); g.lineTo(N, cy + i * U); g.stroke(); } };
  lines(1, 0.08, 1.2); lines(5, 0.17, 2);
  g.strokeStyle = 'rgba(42,33,26,.48)'; g.lineWidth = 2.4;
  const cross = (x, y, s) => { g.beginPath(); g.moveTo(x - s, y); g.lineTo(x + s, y); g.moveTo(x, y - s); g.lineTo(x, y + s); g.stroke(); g.beginPath(); g.arc(x, y, s * 0.45, 0, 7); g.stroke(); };
  for (const [x, y] of [[-6, -6], [6, -6], [-6, 6], [6, 6], [-11, 0], [11, 0], [0, -11], [0, 9], [-3, 3]]) cross(cx + x * U, cy + y * U, U * 0.35);
  // the base mark under the ladder
  g.strokeStyle = 'rgba(210,65,47,.7)'; g.lineWidth = 3;
  { const x = cx - 2.2 * U, y = cy + 1.2 * U, r = U * 0.4; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x - r * 1.7, y); g.lineTo(x - r * 0.6, y); g.moveTo(x + r * 0.6, y); g.lineTo(x + r * 1.7, y); g.stroke(); }
  g.fillStyle = 'rgba(42,33,26,.5)'; g.font = `${U * 0.3}px ${FONT}`;
  for (let i = -15; i <= 15; i += 5) if (i) { g.fillText(String(i), cx + i * U + 6, cy - 6); g.fillText(String(-i), cx + 6, cy + i * U - 6); }
  // pencil notes
  g.fillStyle = 'rgba(42,33,26,.62)'; g.font = `500 ${U * 0.42}px ${FONT}`;
  g.save(); g.translate(cx + 1.4 * U, cy + 2.9 * U); g.rotate(-0.06); g.fillText('k·G = Q', 0, 0);
  g.font = `${U * 0.26}px ${FONT}`; g.fillStyle = 'rgba(42,33,26,.5)'; g.fillText('find k, claim the bounty', 0, U * 0.5); g.restore();
  g.save(); g.translate(cx + 2.6 * U, cy + 0.9 * U); g.rotate(0.04); g.font = `${U * 0.26}px ${FONT}`; g.fillStyle = 'rgba(42,33,26,.52)';
  g.fillText('toy curves, one rung per key', 0, 0); g.fillStyle = 'rgba(210,65,47,.75)'; g.fillText('red = verified solve', 0, U * 0.42); g.restore();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
