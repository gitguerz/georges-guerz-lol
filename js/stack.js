// George's Deli: build a hero. Tap toppings and they fall onto a long roll and stack up where they land.
// "Close it up" drops the top half on. "Make it 6 feet" stretches the roll to party size with a ruler.
// In hand mode, pinch your thumb and finger over the counter to drop the topping you picked last.

const canvas = document.getElementById('hero-roll');                 // the counter
const ctx = canvas.getContext('2d');                                 // its pen
const hint = document.getElementById('hint');                        // the line that says what to do
const wrapBtn = document.getElementById('wrap');                     // "Close it up"
const sixBtn = document.getElementById('six');                       // "Make it 6 feet"
const handBtn = document.getElementById('hand-on');                  // "Use my hand"
const still = matchMedia('(prefers-reduced-motion: reduce)').matches; // people who asked for less motion

const COLS = 60;                                                     // the roll's length is tracked in 60 columns per foot
const THICK = { ham: 11, salami: 8, turkey: 11, provolone: 6, lettuce: 9, tomato: 9, onion: 5, peppers: 6 }; // how much each adds to the stack
let W = 0, H = 0, dpr = 1, segW = 0;                                 // canvas size, one foot of roll in pixels
let heights = new Array(COLS).fill(0), pieces = [], current = 'ham'; // stack height per column, the toppings, last pick
let lid = null, feet = 1, feetTarget = 1;                            // the top half (when on), the roll's length now and where it's going

function size() {                                                    // fit to the canvas
  const r = canvas.getBoundingClientRect(); W = r.width; H = r.height; dpr = Math.min(devicePixelRatio || 1, 2); // CSS size, sharpness
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); // pixels
  segW = Math.min(W * .86, 900);                                     // one foot of roll at full size
}

// ---------- dropping toppings ----------
function drop(type, around = null) {                                 // drop a handful of one topping on the roll
  if (lid && !lid.falling) { lid = null; hint.textContent = 'Opened back up. Keep stacking.'; } // adding more opens it back up
  current = type;                                                    // remember it for hand mode
  const n = around === null ? 7 : 3;                                 // a row across the roll, or a few where the hand is
  for (let i = 0; i < n; i++) {
    const u = around === null ? (i + .5) / n + (Math.random() - .5) * .06 : Math.max(.06, Math.min(.94, around + (i - 1) * .1)); // where along the roll (0 to 1)
    pieces.push({ type, u, w: type === 'lettuce' ? .26 : type === 'onion' ? .16 : .21, y: 260 + Math.random() * 80, v: 0, land: null, squash: 0, rot: (Math.random() - .5) * .3, seed: Math.random() }); // starts above, falls
  }
  const b = document.querySelector(`[data-t="${type}"]`); if (b) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); } // the button bounces
  if (hint.textContent.startsWith('Tap')) hint.textContent = 'Keep going. Then close it up.'; // first drop
}
document.querySelectorAll('.top-btn').forEach(b => b.addEventListener('click', () => drop(b.dataset.t))); // the deli case
function landAt(p) {                                                 // where a piece settles: on whatever is under it
  const c0 = Math.max(0, Math.floor((p.u - p.w / 2) * COLS)), c1 = Math.min(COLS - 1, Math.floor((p.u + p.w / 2) * COLS)); // the columns it covers
  let h = 0; for (let c = c0; c <= c1; c++) h = Math.max(h, heights[c]); // the highest thing under it
  for (let c = c0; c <= c1; c++) heights[c] = h + THICK[p.type];     // now it's on top
  return h;                                                          // its resting height
}
function physics(dt) {                                               // things fall and land
  const g = still ? 1e9 : 1400;                                      // gravity (instant for reduced motion)
  for (const p of pieces) {
    if (p.land !== null) { p.squash *= .85; continue; }              // already landed: settle the squish
    if (p.target === undefined) p.target = Math.max(...heights.slice(Math.max(0, Math.floor((p.u - p.w / 2) * COLS)), Math.min(COLS, Math.floor((p.u + p.w / 2) * COLS) + 1))); // aim for the top of the stack
    p.v += g * dt; p.y -= p.v * dt;                                  // fall (y is height above the bottom half)
    if (p.y <= p.target) { p.land = landAt(p); p.y = p.land; p.squash = 1; } // landed: squish a bit
  }
  if (lid) { const peak = [...heights].sort((a, b) => a - b)[Math.floor(COLS * .8)]; if (lid.falling) { lid.v += g * dt; lid.y -= lid.v * dt; if (lid.y <= peak) { lid.y = peak; lid.falling = false; lid.squash = 1; } } else { lid.y = peak; lid.squash *= .85; } } // the top half rests on the stack (its 80th-percentile height), not on one stray piece
  const peak = Math.max(...heights);
  if (peak > 110 && !lid && !hint.textContent.startsWith('That')) hint.textContent = 'That’s a big one. Close it up.'; // tall enough
  feet += (feetTarget - feet) * (still ? 1 : Math.min(1, dt * 1.6)); // stretch toward the target length
}

wrapBtn.addEventListener('click', () => {                            // "Close it up"
  if (!pieces.length) { hint.textContent = 'Put something on it first.'; return; } // nothing to close
  lid = { y: [...heights].sort((a, b) => a - b)[Math.floor(COLS * .8)] + 200, v: 0, falling: true, squash: 0 }; // the top half drops on
  hint.textContent = feetTarget > 1 ? 'Six feet, closed up. Call ahead and they’ll make it for the party.' : 'That’s a hero. Now try 6 feet.'; // the payoff
});
sixBtn.addEventListener('click', () => {                             // "Make it 6 feet" (or back to one)
  if (feetTarget === 1) { feetTarget = 6; sixBtn.textContent = 'Back to one'; hint.textContent = lid ? 'Six feet, closed up. Call ahead and they’ll make it for the party.' : 'Six feet of the same stack. Close it up.'; } // to party size
  else { feetTarget = 1; sixBtn.textContent = 'Make it 6 feet'; }    // back to lunch size
});

// ---------- drawing ----------
function bread(x, y, w, h, topHalf) {                                // one half of a hero roll, crusty
  const g = ctx.createLinearGradient(0, y - h, 0, y + h);            // golden crust
  g.addColorStop(0, topHalf ? '#e2a65a' : '#d9a35f'); g.addColorStop(1, topHalf ? '#b4742f' : '#c48b47');
  ctx.fillStyle = g; ctx.beginPath();
  if (topHalf) { ctx.moveTo(x, y); ctx.bezierCurveTo(x, y - h * 1.2, x + w * .02, y - h * 1.5, x + w * .06, y - h * 1.5); ctx.lineTo(x + w * .94, y - h * 1.5); ctx.bezierCurveTo(x + w * .98, y - h * 1.5, x + w, y - h * 1.2, x + w, y); ctx.closePath(); } // domed top
  else { ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.bezierCurveTo(x + w, y + h * .9, x + w * .97, y + h, x + w * .93, y + h); ctx.lineTo(x + w * .07, y + h); ctx.bezierCurveTo(x + w * .03, y + h, x, y + h * .9, x, y); ctx.closePath(); } // flatter bottom
  ctx.fill();
  if (topHalf) { ctx.strokeStyle = 'rgba(110,60,20,.45)'; ctx.lineWidth = 3; for (let k = 1; k < 6; k++) { const sx = x + w * k / 6; ctx.beginPath(); ctx.moveTo(sx - 14, y - h * 1.2); ctx.quadraticCurveTo(sx, y - h * 1.55, sx + 14, y - h * 1.3); ctx.stroke(); } // the scoring on top
    ctx.fillStyle = 'rgba(255,245,220,.7)'; for (let k = 0; k < 40; k++) { const sx = x + w * ((k * 37 % 100) / 100), sy = y - h * (1.1 + (k * 13 % 30) / 100); ctx.beginPath(); ctx.ellipse(sx, sy, 2.5, 1.4, .4, 0, 7); ctx.fill(); } } // sesame seeds
}
function piece(p, x, y, w) {                                         // one topping, drawn on the stack
  const s = 1 + p.squash * .18, t = THICK[p.type];                   // squish on landing
  ctx.save(); ctx.translate(x, y); ctx.rotate(p.rot * .3); ctx.scale(s, 1 / s);
  const ell = (rx, ry, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, 7); ctx.fill(); }; // a flat oval
  switch (p.type) {
    case 'ham': ell(w / 2, t * .9, '#efa6a6'); ctx.strokeStyle = '#d98484'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-w * .4, 0); ctx.quadraticCurveTo(0, -t * .6, w * .4, 0); ctx.stroke(); break; // folded ham
    case 'salami': ell(w / 2, t * .8, '#b8333a'); ctx.fillStyle = '#f3d3cc'; for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.arc((k / 5 - .5) * w * .7, Math.sin(k * 2 + p.seed * 9) * t * .3, 1.6, 0, 7); ctx.fill(); } break; // salami with its fat dots
    case 'turkey': ell(w / 2, t * .9, '#ead2b0'); ctx.strokeStyle = '#d2b68f'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-w * .35, t * .2); ctx.quadraticCurveTo(0, -t * .5, w * .35, t * .2); ctx.stroke(); break; // folded turkey
    case 'provolone': ctx.fillStyle = '#f5e6a6'; ctx.beginPath(); ctx.moveTo(-w / 2, t * .5); ctx.lineTo(w / 2, t * .5); ctx.lineTo(w * .35, -t * .6); ctx.lineTo(-w * .35, -t * .6); ctx.closePath(); ctx.fill(); break; // a cheese slice hanging over
    case 'lettuce': ctx.fillStyle = '#7fbf4d'; ctx.beginPath(); ctx.moveTo(-w / 2, t * .4); for (let k = 0; k <= 10; k++) ctx.lineTo(-w / 2 + w * k / 10, (k % 2 ? -t : -t * .2)); ctx.lineTo(w / 2, t * .4); ctx.closePath(); ctx.fill(); break; // ruffled lettuce
    case 'tomato': ell(w * .42, t * .75, '#e2463a'); ell(w * .3, t * .45, '#f27a5f'); break; // tomato slice
    case 'onion': ctx.strokeStyle = '#b779c9'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(0, 0, w * .4, t * .6, 0, 0, 7); ctx.stroke(); ctx.strokeStyle = '#f3e4f6'; ctx.beginPath(); ctx.ellipse(0, 0, w * .3, t * .4, 0, 0, 7); ctx.stroke(); break; // onion rings
    case 'peppers': ctx.fillStyle = p.seed > .5 ? '#3f9b3a' : '#d8392f'; ctx.beginPath(); ctx.roundRect(-w / 2, -t / 2, w, t, t / 2); ctx.fill(); break; // a pepper strip
  }
  ctx.restore();
}
function draw() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); // fresh paper
  const baseY = H * (feet > 1.2 ? .5 : .74), bunH = 30;            // where the bottom half sits
  const stackTop = Math.max(...heights) + (lid ? 55 : 15);          // how tall the sandwich is, top half included
  const total = segW * feet, zoom = Math.min(1, (W * .9) / total, (baseY - 12) / stackTop); // fit the roll's length, and its height, zooming out as it grows
  const left = (W - total * zoom) / 2;                               // centered
  view = { zoom, left };                                             // remember it so a pinch lands where the hand is
  ctx.save(); ctx.translate(left, baseY); ctx.scale(zoom, zoom);     // draw in roll units, zoomed
  bread(0, 0, total, bunH, false);                                   // the bottom half
  const reps = Math.ceil(feet);                                      // the stack, repeated for each foot
  for (let r = 0; r < reps; r++) for (const p of pieces) { const x = (r + p.u) * segW; if (x > total) continue; piece(p, x, -p.y - THICK[p.type] / 2, p.w * segW); } // every topping, in every foot
  if (lid) bread(0, -lid.y - 4, total, bunH * (1 + lid.squash * .05), true); // the top half
  ctx.restore();
  if (feet > 1.05) {                                                 // the ruler for the party size
    const y = H * .7; ctx.strokeStyle = '#1f5135'; ctx.fillStyle = '#1f5135'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(left, y); ctx.lineTo(left + total * zoom, y); ctx.stroke(); // the line
    ctx.font = '400 14px "Alfa Slab One", serif'; ctx.textAlign = 'center';
    for (let k = 0; k <= Math.floor(feet + .001); k++) { const x = left + k * segW * zoom; ctx.beginPath(); ctx.moveTo(x, y - 7); ctx.lineTo(x, y + 7); ctx.stroke(); if (k) ctx.fillText(`${k} ft`, x, y + 24); } // a tick every foot
  }
  if (!pieces.length) { ctx.fillStyle = 'rgba(31,81,53,.55)'; ctx.font = '400 20px "Alfa Slab One", serif'; ctx.textAlign = 'center'; ctx.fillText('Fresh bread. Your call.', W / 2, H * .3); } // an empty-roll invitation
  if (handPt) { ctx.fillStyle = pinched ? 'rgba(224,165,38,.9)' : 'rgba(31,81,53,.5)'; ctx.beginPath(); ctx.arc(handPt[0], handPt[1], 12, 0, 7); ctx.fill(); } // where the hand is
}

// ---------- hand tracking: pinch to drop ----------
let landmarker = null, camOn = false, handPt = null, pinched = false, view = { zoom: 1, left: 0 }; // hand model, camera, the hand's spot, pinching?
handBtn.addEventListener('click', async () => {                      // "Use my hand"
  if (camOn) { stopCam(); return; }                                  // pressing again turns it off
  handBtn.textContent = 'Starting camera…';                          // working on it
  try {
    const video = document.getElementById('cam');                    // hidden video
    video.srcObject = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 } }); // front camera
    await video.play();                                              // start the feed
    if (!landmarker) {                                               // load the hand model once
      const vision = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs'); // MediaPipe
      const files = await vision.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'); // its engine
      landmarker = await vision.HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task', delegate: 'GPU' }, runningMode: 'VIDEO', numHands: 1 }); // one hand
    }
    camOn = true; handBtn.setAttribute('aria-pressed', 'true'); handBtn.textContent = 'Camera off'; // on
    hint.textContent = `Pinch over the roll to drop ${current}. Tap a topping to switch.`; // new instruction
    watch(video);                                                    // start watching
  } catch (err) { handBtn.textContent = 'Camera unavailable'; }      // no camera or no permission
});
function watch(video) {                                              // follow the pinch
  if (!camOn) return;
  const res = landmarker.detectForVideo(video, performance.now());   // find the hand
  const h = res.landmarks && res.landmarks[0];                       // first hand
  if (h) {
    const x = (1 - (h[4].x + h[8].x) / 2) * W, y = ((h[4].y + h[8].y) / 2) * H; handPt = [x, y]; // between thumb and finger, mirrored
    const size = Math.hypot(h[5].x - h[17].x, h[5].y - h[17].y) || .1, gap = Math.hypot(h[4].x - h[8].x, h[4].y - h[8].y) / size; // pinch, relative to hand size
    if (gap < .35 && !pinched) { pinched = true; drop(current, (((x - view.left) / view.zoom / segW) % 1 + 1) % 1); } // pinch closed: drop
    if (gap > .5) pinched = false;                                   // pinch opened: ready again
  } else handPt = null;                                              // no hand
  requestAnimationFrame(() => watch(video));                         // next frame
}
function stopCam() {                                                 // camera off
  camOn = false; handPt = null; const v = document.getElementById('cam');
  if (v.srcObject) v.srcObject.getTracks().forEach(t => t.stop());   // release the camera
  v.srcObject = null; handBtn.setAttribute('aria-pressed', 'false'); handBtn.textContent = 'Use my hand'; // back to start
}

// ---------- loop ----------
let prev = performance.now();                                        // frame timing
function frame(t) { const dt = Math.min(.05, (t - prev) / 1000); prev = t; physics(dt); draw(); requestAnimationFrame(frame); } // one frame
size(); addEventListener('resize', () => { if (canvas.getBoundingClientRect().width !== W) size(); }); // fit, refit when the width changes
requestAnimationFrame(frame);                                        // go

// ---------- open now, and today's row ----------
(function openState() {
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/New_York' })); // deli time
  const d = now.getDay(), m = now.getHours() * 60 + now.getMinutes(); // weekday, minutes since midnight
  const close = d === 6 ? 960 : 1020, badge = document.getElementById('open-badge'); // 4 PM Saturday, 5 PM weekdays
  if (d !== 0 && m >= 360 && m < close) { badge.classList.add('is-open'); badge.textContent = 'Open now'; } else badge.textContent = d === 0 ? 'Closed Sundays' : 'Opens 6 AM'; // open or not
  document.querySelectorAll('.week tr').forEach(r => { if (r.dataset.days === String(d)) r.classList.add('is-today'); }); // today
})();
