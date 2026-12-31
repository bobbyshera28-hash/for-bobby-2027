(() => {
  'use strict';

  // ---------------------------------------------------------------------------
  // DOM References & Personalization State
  // ---------------------------------------------------------------------------
  const canvas = document.getElementById('scene');
  const ctx = canvas.getContext('2d', { alpha: false });

  const dedicationHeader = document.getElementById('dedicationHeader');
  const dedicationEyebrow = document.getElementById('dedicationEyebrow');
  const dedicationTitle = document.getElementById('dedicationTitle');
  const tapHint = document.getElementById('tapHint');

  const replayBtn = document.getElementById('replayBtn');
  const noteBtn = document.getElementById('noteBtn');
  const pandaBtn = document.getElementById('pandaBtn');
  const shareBtn = document.getElementById('shareBtn');
  const soundBtn = document.getElementById('soundBtn');

  const noteModal = document.getElementById('noteModal');
  const shareModal = document.getElementById('shareModal');
  const openShareFromNote = document.getElementById('openShareFromNote');

  const noteToLabel = document.getElementById('noteToLabel');
  const noteBody = document.getElementById('noteBody');
  const noteFromLabel = document.getElementById('noteFromLabel');

  const shareForm = document.getElementById('shareForm');
  const inputTo = document.getElementById('inputTo');
  const inputMsg = document.getElementById('inputMsg');
  const inputFrom = document.getElementById('inputFrom');
  const previewBtn = document.getElementById('previewBtn');
  const copyToast = document.getElementById('copyToast');

  const DEFAULT_TO = 'Bobby';
  const DEFAULT_MSG = `Yeh saal bas khatam hone wala hai, aur peeche mud kar dekhu to jo sabse acchi cheez mere saath rahi — woh thi teri dosti aur teri smile.

Har mushkil waqt mein saath dene ke liye, bina bole samajhne ke liye, aur meri har bakwaas ko itne pyaar se sunne ke liye — dil se thank you.

Dua hai ki 2027 tere liye dher saari khushiyan, sukoon, kamyabi aur aise hi khoobsurat pal lekar aaye. Tu hamesha aise hi khush aur chamakti rahe! ✨`;

  const state = {
    to: DEFAULT_TO,
    msg: DEFAULT_MSG,
    from: '',
  };

  function readUrlParams() {
    const params = new URLSearchParams(window.location.search);
    const to = (params.get('to') || '').trim().slice(0, 40);
    const msg = (params.get('msg') || '').trim().slice(0, 500);
    const from = (params.get('from') || '').trim().slice(0, 40);
    state.to = to || DEFAULT_TO;
    state.msg = msg || DEFAULT_MSG;
    state.from = from;
    applyDedication();
  }

  function applyDedication() {
    if (state.to) {
      dedicationEyebrow.textContent = `Cheers to 2027, ${state.to} ✨`;
      dedicationTitle.textContent = 'Happy New Year';
      noteToLabel.textContent = `Meri pyaari ${state.to},`;
      document.title = `Happy New Year 2027, ${state.to} ✨`;
    } else {
      dedicationEyebrow.textContent = 'Cheers to a magical 2027 ✨';
      dedicationTitle.textContent = 'Happy New Year';
      noteToLabel.textContent = 'Meri pyaari dost,';
      document.title = 'Happy New Year 2027 ✨';
    }
    noteBody.textContent = state.msg;
    noteFromLabel.textContent = state.from
      ? `— Hamesha tere saath, ${state.from} ❤️`
      : '— Hamesha tere saath, dil se ❤️';

    inputTo.value = state.to;
    inputMsg.value = state.msg === DEFAULT_MSG ? '' : state.msg;
    inputFrom.value = state.from;
  }

  // ---------------------------------------------------------------------------
  // Gentle Web Audio Music-Box / Harp Chimes
  // ---------------------------------------------------------------------------
  let audioCtx = null;
  let soundEnabled = false;
  let lastChimeCue = {};

  // Warm D-major / pentatonic frequencies for magical chimes
  const CHIME_NOTES = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66, 1318.51, 1479.98];

  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
  }

  function playChime(freq, volume = 0.055, duration = 1.6) {
    if (!soundEnabled || !audioCtx || audioCtx.state !== 'running') return;
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);

    const g2 = audioCtx.createGain();
    g2.gain.setValueAtTime(0.18, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    osc2.connect(g2);
    g2.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + duration + 0.05);
    osc2.stop(now + duration + 0.05);
  }

  function triggerCue(name, freq, vol = 0.045, dur = 1.8) {
    if (lastChimeCue[name]) return;
    lastChimeCue[name] = true;
    playChime(freq, vol, dur);
  }

  // ---------------------------------------------------------------------------
  // Utility Math & Deterministic Hash
  // ---------------------------------------------------------------------------
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const easeInOutSine = (t) => -(Math.cos(Math.PI * clamp(t, 0, 1)) - 1) / 2;

  function hash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  function rgbStr(r, g, b, a = 1) {
    return `rgba(${r | 0},${g | 0},${b | 0},${a.toFixed(3)})`;
  }

  function mixRgb(c1, c2, t) {
    return [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
  }

  // ---------------------------------------------------------------------------
  // Pre-rendered Crisp "Happy New Year" Text Stamp Sprites (blazing 60 FPS!)
  // ---------------------------------------------------------------------------
  const LOVE_TEXT = 'Happy New Year';

  function makeTextSprite(r, g, b, fontSize = 18, text = LOVE_TEXT, glowAlpha = 0) {
    const padX = Math.ceil(fontSize * 0.8);
    const padY = Math.ceil(fontSize * 0.7);
    const measureCanvas = document.createElement('canvas');
    const mctx = measureCanvas.getContext('2d');
    const font = `italic 600 ${fontSize}px 'Cormorant Garamond', Georgia, serif`;
    mctx.font = font;
    const tw = Math.ceil(mctx.measureText(text).width);
    const c = document.createElement('canvas');
    c.width = tw + padX * 2;
    c.height = Math.ceil(fontSize * 1.4) + padY * 2;
    const gctx = c.getContext('2d');
    gctx.font = font;
    gctx.textAlign = 'center';
    gctx.textBaseline = 'middle';
    if (glowAlpha > 0) {
      gctx.shadowColor = `rgba(${r},${g},${b},${glowAlpha})`;
      gctx.shadowBlur = fontSize * 0.45;
    }
    gctx.fillStyle = `rgb(${r},${g},${b})`;
    gctx.fillText(text, c.width / 2, c.height / 2);
    return {
      canvas: c,
      aspect: c.width / c.height,
    };
  }

  function drawTextStamp(stamp, x, y, drawH, angle = 0) {
    const drawW = drawH * stamp.aspect;
    if (angle === 0) {
      ctx.drawImage(stamp.canvas, x - drawW * 0.5, y - drawH * 0.5, drawW, drawH);
      return;
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.drawImage(stamp.canvas, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    ctx.restore();
  }

  // Dedicated tinted "I love you" sprites for foliage, ribbon, heart, gem, and blossoms
  const textSprites = {
    greenRamp: [0, 1, 2, 3, 4].map((i) => {
      const rgb = mixRgb([34, 134, 68], [156, 240, 162], i / 4);
      return makeTextSprite(rgb[0] | 0, rgb[1] | 0, rgb[2] | 0, 18, LOVE_TEXT, 0.35);
    }),
    goldRamp: [0, 1, 2, 3, 4].map((i) => {
      const rgb = mixRgb([168, 114, 34], [255, 242, 188], i / 4);
      return makeTextSprite(rgb[0] | 0, rgb[1] | 0, rgb[2] | 0, 18, LOVE_TEXT, 0.45);
    }),
    heartGold: makeTextSprite(255, 224, 132, 20, LOVE_TEXT, 0.85),
    heartCream: makeTextSprite(255, 246, 214, 20, LOVE_TEXT, 0.9),
    pinkGem: makeTextSprite(255, 92, 164, 18, LOVE_TEXT, 0.65),
    pinkGemLight: makeTextSprite(255, 210, 232, 18, LOVE_TEXT, 0.75),
  };

  function makeGlowSprite(r, g, b, size = 32) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    const half = size / 2;
    const grad = gctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, `rgba(255,255,255,1)`);
    grad.addColorStop(0.22, `rgba(${r},${g},${b},0.95)`);
    grad.addColorStop(0.55, `rgba(${r},${g},${b},0.28)`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
    return c;
  }

  const sprites = {
    gold: makeGlowSprite(255, 210, 120, 32),
    rose: makeGlowSprite(255, 110, 165, 32),
    pink: makeGlowSprite(255, 165, 205, 32),
    cyan: makeGlowSprite(90, 245, 255, 36),
    green: makeGlowSprite(115, 225, 145, 28),
    cream: makeGlowSprite(255, 242, 210, 28),
    coral: makeGlowSprite(255, 140, 110, 32),
    violet: makeGlowSprite(215, 110, 255, 32),
  };

  // ---------------------------------------------------------------------------
  // Rose Palette Definitions (Deep velvet shadow -> rich mid -> glowing edge)
  // ---------------------------------------------------------------------------
  const PALETTES = {
    heroMagenta: {
      shadow: [62, 4, 28],
      mid: [216, 36, 108],
      edge: [255, 198, 220],
      glow: 'rose',
    },
    crimson: {
      shadow: [58, 4, 20],
      mid: [204, 28, 86],
      edge: [255, 178, 202],
      glow: 'rose',
    },
    coral: {
      shadow: [68, 16, 10],
      mid: [226, 86, 62],
      edge: [255, 214, 194],
      glow: 'coral',
    },
    violet: {
      shadow: [48, 8, 56],
      mid: [184, 52, 168],
      edge: [248, 192, 250],
      glow: 'violet',
    },
    orchid: {
      shadow: [56, 12, 46],
      mid: [192, 68, 142],
      edge: [248, 198, 228],
      glow: 'pink',
    },
    apricot: {
      shadow: [72, 20, 12],
      mid: [228, 98, 66],
      edge: [255, 222, 196],
      glow: 'coral',
    },
    blush: {
      shadow: [70, 12, 34],
      mid: [222, 72, 122],
      edge: [255, 212, 228],
      glow: 'pink',
    },
  };

  // Create cached "I love you" text sprite ramps per rose palette
  const paletteSprites = {};
  for (const [key, pal] of Object.entries(PALETTES)) {
    const ramp = [];
    const steps = 8;
    for (let i = 0; i < steps; i++) {
      const f = i / (steps - 1);
      const rgb =
        f < 0.56
          ? mixRgb(pal.shadow, pal.mid, f / 0.56)
          : mixRgb(pal.mid, pal.edge, (f - 0.56) / 0.44);
      ramp.push(makeTextSprite(rgb[0] | 0, rgb[1] | 0, rgb[2] | 0, 18, LOVE_TEXT, f > 0.65 ? 0.45 : 0.15));
    }
    paletteSprites[key] = ramp;
  }

  // ---------------------------------------------------------------------------
  // Bouquet Data Builders
  // ---------------------------------------------------------------------------
  let isMobile = window.innerWidth < 680;
  let width = 0;
  let height = 0;
  let dpr = 1;
  let scale = 1;
  let centerX = 0;
  let centerY = 0;

  let roses = [];
  let stems = [];
  let leaves = [];
  let sprigs = [];
  let blossoms = [];
  let ribbonParticles = [];
  let heartGemParticles = [];
  let heartOutlineParticles = [];
  let driftingPetals = [];
  let ambientStars = [];
  let butterflyTrail = [];
  let burstParticles = [];

  // Pointer parallax
  const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };

  function buildRose(cfg) {
    const pal = PALETTES[cfg.palette];
    const ramp = paletteSprites[cfg.palette];
    const particles = [];
    const layers = cfg.layers;
    const densityMult = isMobile ? 0.55 : 0.72;

    for (let l = 0; l < layers; l++) {
      const lt = l / (layers - 1); // 0 inner -> 1 outer
      const petalCount = Math.round(lerp(4, 8, lt));
      const baseAngle = lt * Math.PI * 1.9 + cfg.seed * 6.283;
      const layerRadius = cfg.radius * lerp(0.18, 1.0, Math.pow(lt, 0.88));
      const openTilt = lerp(0.32, 1.0, lt);

      for (let p = 0; p < petalCount; p++) {
        const pSeed = hash(cfg.seed * 91.3 + l * 13.7 + p * 3.1);
        const angle = baseAngle + (p / petalCount) * Math.PI * 2 + (pSeed - 0.5) * 0.24;
        const arcSpan = lerp(0.95, 0.72, lt) * (Math.PI * 2 / petalCount) * 1.48;
        // Spaced cleanly so each "I love you" word is genuinely legible!
        const cols = Math.max(2, Math.round(lerp(2, 4, lt) * cfg.detail * densityMult));
        const rows = Math.max(2, Math.round(lerp(2, 4, lt) * cfg.detail * densityMult));

        for (let r = 0; r < rows; r++) {
          const v = rows > 1 ? r / (rows - 1) : 0.85; // 0 inner base -> 1 outer rim
          for (let c = 0; c < cols; c++) {
            const u = cols > 1 ? c / (cols - 1) : 0.5;
            const nu = (u - 0.5) * 2; // -1..1 across petal width

            const ripple =
              Math.sin(u * Math.PI * 3 + pSeed * 9.0) * 0.08 +
              Math.sin(u * Math.PI * 5 + l * 1.3) * 0.035;
            const cupWidth = Math.sqrt(Math.max(0.06, 1 - nu * nu * 0.72));
            const rLocal = layerRadius * (0.34 + 0.66 * v * (0.86 + 0.14 * cupWidth + ripple));

            const curlDip = Math.max(0, 1 - Math.abs(nu) * 1.3) * 0.12 * v * v;
            const aLocal = angle + nu * arcSpan * (0.48 + 0.52 * v) * 0.52;

            const radX = Math.cos(aLocal) * rLocal;
            const radY = Math.sin(aLocal) * rLocal * (0.84 - 0.16 * (1 - openTilt));
            const liftZ =
              (1 - lt) * cfg.radius * 0.2 +
              v * cfg.radius * lerp(0.24, 0.06, lt) -
              curlDip * cfg.radius;

            const edgeFactor = Math.pow(v, 1.35);
            const angleShade = 0.52 + 0.48 * Math.sin(aLocal - 0.8);
            const jitter = (hash(l * 101 + p * 31 + r * 7 + c * 1.7 + cfg.seed) - 0.5) * 0.1;
            const lightVal = clamp(
              edgeFactor * 0.74 + (1 - lt) * 0.1 + angleShade * 0.24 - 0.08 + jitter,
              0,
              1
            );

            const isRimSparkle = v > 0.82 && hash(c * 19.3 + r * 7.1 + p * 43 + l * 11 + cfg.seed) > 0.6;
            const shadeIdx = Math.min(ramp.length - 1, Math.max(0, Math.floor(lightVal * (ramp.length - 1))));

            // Tangent angle around the rose so "I love you" curves naturally along petals!
            let tangent = aLocal + Math.PI * 0.5;
            if (Math.cos(tangent) < 0) tangent += Math.PI; // Keep text right-side-up & readable!

            particles.push({
              tx: radX,
              ty: radY * 0.92 - liftZ * 0.22,
              bx: radX * 0.24,
              by: radY * 0.18 - cfg.radius * 0.34 * (0.5 + 0.5 * v),
              layer: lt,
              v,
              angle: tangent,
              shadeIdx,
              isSparkle: isRimSparkle,
              size: lerp(7.2, 11.8, lt) * (0.78 + 0.28 * v) * (cfg.radius > 75 ? 1.08 : 0.86),
              phase: pSeed * 6.28 + c * 0.22 + r * 0.4,
            });
          }
        }
      }
    }

    return {
      ...cfg,
      pal,
      ramp,
      particles,
    };
  }

  function buildStemsAndLeaves() {
    stems = [];
    leaves = [];
    sprigs = [];
    blossoms = [];

    const tieX = 0;
    const tieY = 148;
    const densityMult = isMobile ? 0.65 : 1.0;

    // Converging green stems from below the bow up to each rose
    const stemTargets = [
      { x: 0, y: -12, w: 6.5, start: 0.0, dur: 1.05, hero: true },
      { x: -102, y: -92, w: 4.4, start: 2.3, dur: 0.9 },
      { x: 98, y: -94, w: 4.4, start: 2.6, dur: 0.9 },
      { x: -12, y: -146, w: 4.6, start: 2.9, dur: 0.9 },
      { x: -122, y: 20, w: 4.0, start: 3.3, dur: 0.85 },
      { x: 118, y: 12, w: 4.2, start: 3.5, dur: 0.85 },
      { x: -2, y: 74, w: 4.0, start: 3.8, dur: 0.8 },
      { x: -58, y: -158, w: 2.6, start: 3.6, dur: 0.8 },
      { x: 64, y: -146, w: 2.6, start: 3.9, dur: 0.8 },
    ];

    // Extra lower gathered bundle stems fanning out beneath the bow
    for (let i = -9; i <= 9; i++) {
      const f = i / 9;
      stemTargets.push({
        x: tieX + f * 68,
        y: tieY - 40 - Math.abs(f) * 20,
        bx: tieX + f * 30,
        by: 256 - Math.abs(f) * 14,
        w: 2.4,
        start: 1.4 + Math.abs(f) * 0.9,
        dur: 0.95,
        bundleOnly: true,
      });
    }

    for (let s = 0; s < stemTargets.length; s++) {
      const st = stemTargets[s];
      const dots = [];
      const steps = st.bundleOnly
        ? Math.round(11 * densityMult)
        : Math.round((st.hero ? 18 : 13) * densityMult);

      const x0 = st.bundleOnly ? st.bx : tieX + (st.x * 0.14);
      const y0 = st.bundleOnly ? st.by : 244 - Math.abs(st.x) * 0.08;
      const cpx = st.bundleOnly ? tieX + (st.x - tieX) * 0.15 : tieX + st.x * 0.18;
      const cpy = st.bundleOnly ? tieY : lerp(y0, st.y, 0.56);

      for (let i = 0; i < steps; i++) {
        const t = i / (steps - 1);
        const omt = 1 - t;
        const cx = omt * omt * x0 + 2 * omt * t * cpx + t * t * st.x;
        const cy = omt * omt * y0 + 2 * omt * t * cpy + t * t * st.y;
        // Tangent along stem
        const tx = 2 * omt * (cpx - x0) + 2 * t * (st.x - cpx);
        const ty = 2 * omt * (cpy - y0) + 2 * t * (st.y - cpy);
        let ang = Math.atan2(ty, tx);
        if (Math.cos(ang) < 0) ang += Math.PI;
        const light = clamp(0.25 + 0.65 * hash(s * 53 + i * 5), 0, 1);
        const greenIdx = Math.min(textSprites.greenRamp.length - 1, Math.floor(light * textSprites.greenRamp.length));
        dots.push({
          x: cx + (hash(s * 97 + i * 11) - 0.5) * st.w * 0.9,
          y: cy,
          t,
          ang,
          size: st.bundleOnly ? 7.8 : 9.2,
          sprite: textSprites.greenRamp[greenIdx],
        });
      }
      stems.push({ start: st.start, dur: st.dur, dots });
    }

    // Lush veined green particle leaves fanning around the roses
    const leafDefs = [
      { bx: -76, by: 62, ang: -2.42, len: 88, wid: 26, start: 2.8 },
      { bx: -110, by: -8, ang: -2.75, len: 92, wid: 26, start: 3.1 },
      { bx: -102, by: -76, ang: -2.18, len: 82, wid: 24, start: 3.4 },
      { bx: 78, by: 68, ang: -0.72, len: 90, wid: 26, start: 2.9 },
      { bx: 112, by: -12, ang: -0.35, len: 94, wid: 26, start: 3.2 },
      { bx: 102, by: -86, ang: -0.92, len: 84, wid: 24, start: 3.5 },
      { bx: -44, by: 96, ang: -2.12, len: 74, wid: 22, start: 3.6 },
      { bx: 48, by: 98, ang: -1.04, len: 76, wid: 22, start: 3.7 },
      { bx: -68, by: -122, ang: -1.96, len: 68, wid: 20, start: 3.9 },
      { bx: 68, by: -126, ang: -1.16, len: 68, wid: 20, start: 4.0 },
      { bx: -14, by: 116, ang: -1.58, len: 62, wid: 20, start: 4.1 },
      { bx: 24, by: 120, ang: -1.32, len: 62, wid: 20, start: 4.2 },
      { bx: -142, by: -42, ang: -2.55, len: 68, wid: 20, start: 4.3 },
      { bx: 140, by: -46, ang: -0.58, len: 70, wid: 20, start: 4.4 },
    ];

    leafDefs.forEach((ld, idx) => {
      const dots = [];
      const rows = Math.round(9 * densityMult);
      const ca = Math.cos(ld.ang);
      const sa = Math.sin(ld.ang);
      let readableAng = ld.ang;
      if (Math.cos(readableAng) < 0) readableAng += Math.PI;
      for (let i = 0; i < rows; i++) {
        const u = (i + 0.5) / rows;
        const halfW = ld.wid * Math.sin(Math.pow(u, 0.72) * Math.PI);
        const cols = halfW > 11 ? 3 : 2;
        for (let j = 0; j < cols; j++) {
          const v = cols > 1 ? (j / (cols - 1) - 0.5) * 1.5 : 0;
          const lx = u * ld.len;
          const ly = v * halfW;
          const wx = ld.bx + lx * ca - ly * sa;
          const wy = ld.by + lx * sa + ly * ca;
          const shade = clamp(0.28 + (1 - Math.abs(v)) * 0.45 + u * 0.2, 0, 1);
          const gIdx = Math.min(textSprites.greenRamp.length - 1, Math.floor(shade * textSprites.greenRamp.length));
          dots.push({
            x: wx,
            y: wy,
            u,
            ang: readableAng + (v * 0.22),
            size: 8.6 + Math.sin(u * Math.PI) * 2.6,
            sprite: textSprites.greenRamp[gIdx],
          });
        }
      }
      leaves.push({ start: ld.start, dur: 1.0, dots });
    });

    // Delicate golden pearl / baby's-breath sprigs peeking out
    const sprigDefs = [
      { bx: -72, by: -102, ex: -138, ey: -156, start: 6.2 },
      { bx: 78, by: -104, ex: 146, ey: -152, start: 6.4 },
      { bx: -124, by: 4, ex: -178, ey: -48, start: 6.6 },
      { bx: 122, by: -4, ex: 176, ey: -54, start: 6.8 },
      { bx: -24, by: -146, ex: -42, ey: -196, start: 7.0 },
      { bx: 28, by: -142, ex: 48, ey: -194, start: 7.2 },
    ];
    sprigDefs.forEach((sp, idx) => {
      const pearls = [];
      for (let i = 0; i < 6; i++) {
        const f = 0.38 + (i / 5) * 0.62;
        const side = i % 2 === 0 ? 1 : -1;
        const px = lerp(sp.bx, sp.ex, f) + side * (7 + hash(idx * 23 + i) * 14);
        const py = lerp(sp.by, sp.ey, f) - 4 + hash(idx * 17 + i * 3) * 10;
        pearls.push({ x: px, y: py, size: 2.3 + hash(idx + i * 9) * 1.4, phase: hash(i * 41 + idx) * 6.28 });
      }
      sprigs.push({ ...sp, pearls });
    });

    // Little five-petaled blossoms nestled in bouquet gaps
    const blossomDefs = [
      { x: -56, y: -154, r: 16, col: [255, 224, 174], start: 6.3 },
      { x: 52, y: -158, r: 15, col: [176, 206, 255], start: 6.5 },
      { x: -136, y: -56, r: 15, col: [255, 204, 186], start: 6.7 },
      { x: 142, y: -48, r: 16, col: [255, 232, 186], start: 6.85 },
      { x: -72, y: -50, r: 13, col: [255, 212, 224], start: 7.0 },
      { x: 74, y: -48, r: 13, col: [212, 192, 255], start: 7.15 },
      { x: -78, y: 66, r: 15, col: [255, 224, 176], start: 7.3 },
      { x: 76, y: 68, r: 14, col: [192, 214, 255], start: 7.45 },
      { x: -24, y: -120, r: 12, col: [255, 240, 200], start: 7.55 },
      { x: 34, y: -124, r: 12, col: [255, 196, 214], start: 7.65 },
      { x: 12, y: -168, r: 14, col: [255, 230, 206], start: 7.75 },
    ];
    blossomDefs.forEach((b, idx) => {
      const dots = [];
      const sprite = makeTextSprite(b.col[0], b.col[1], b.col[2], 18, LOVE_TEXT, 0.35);
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2 + idx * 0.4;
        let ang = pa;
        if (Math.cos(ang) < 0) ang += Math.PI;
        dots.push({
          x: b.x + Math.cos(pa) * b.r * 0.62,
          y: b.y + Math.sin(pa) * b.r * 0.62,
          ang,
          size: 7.4,
          sprite,
        });
      }
      blossoms.push({ ...b, dots });
    });
  }

  // Golden satin ribbon bow + faceted pink heart jewel at (0, 148)
  function buildRibbonBow() {
    ribbonParticles = [];
    heartGemParticles = [];
    const cx = 0;
    const cy = 148;
    const densityMult = isMobile ? 0.65 : 1.0;

    // Two plump satin loops (left = -1, right = 1) woven out of golden "I love you"
    for (const side of [-1, 1]) {
      const uSteps = Math.round(10 * densityMult);
      const vSteps = 4;
      for (let i = 0; i < uSteps; i++) {
        const u = i / (uSteps - 1);
        const theta = u * Math.PI;
        const loopX = side * Math.sin(theta) * 62;
        const loopY = -Math.sin(theta * 2) * 14 + Math.cos(theta) * 2 - 2;
        const ribbonW = 12 + Math.sin(theta) * 22;
        for (let j = 0; j < vSteps; j++) {
          const v = vSteps > 1 ? j / (vSteps - 1) - 0.5 : 0;
          const x = cx + loopX;
          const y = cy + loopY + v * ribbonW;
          const sheen = Math.pow(Math.sin(u * Math.PI) * (1 - Math.abs(v) * 1.4), 1.0);
          const shade = clamp(0.24 + sheen * 0.72, 0, 1);
          const gIdx = Math.min(textSprites.goldRamp.length - 1, Math.floor(shade * textSprites.goldRamp.length));
          ribbonParticles.push({
            x,
            y,
            ang: side * Math.cos(theta * 2) * -0.28,
            order: u * 0.55,
            size: 7.4 + sheen * 2.2,
            sprite: textSprites.goldRamp[gIdx],
            spark: shade > 0.72,
            phase: hash(i * 13 + j * 7 + side) * 6.28,
          });
        }
      }

      // Fluttering notched ribbon tails curving downward in golden "I love you"
      const tailSteps = Math.round(9 * densityMult);
      for (let i = 0; i < tailSteps; i++) {
        const u = i / (tailSteps - 1);
        const tx = side * (12 + u * 50 + Math.sin(u * Math.PI) * 10);
        const ty = u * 86;
        const shade = clamp(0.32 + (1 - u * 0.4) * 0.55, 0, 1);
        const gIdx = Math.min(textSprites.goldRamp.length - 1, Math.floor(shade * textSprites.goldRamp.length));
        ribbonParticles.push({
          x: cx + tx,
          y: cy + 10 + ty,
          ang: side * 0.48,
          order: 0.42 + u * 0.58,
          size: 8.6 + u * 1.6,
          sprite: textSprites.goldRamp[gIdx],
          spark: i % 2 === 0,
          phase: hash(i * 17 + side) * 6.28,
        });
      }
    }

    // Center wrapped knot
    for (let j = -2; j <= 2; j++) {
      ribbonParticles.push({
        x: cx,
        y: cy + j * 5.2,
        ang: 0,
        order: 0.22,
        size: 8.2,
        sprite: textSprites.goldRamp[j === 0 ? 4 : 3],
        spark: j === 0,
        phase: j * 1.1,
      });
    }

    // Faceted glowing pink heart jewel made of pink "I love you" words
    const samples = 18;
    for (let k = 0; k < samples; k++) {
      const a = (k / samples) * Math.PI * 2;
      const rad = k % 3 === 0 ? 0.52 : 0.88;
      const hx = 16 * Math.pow(Math.sin(a), 3) * 0.94 * rad;
      const hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 0.94 * rad;
      heartGemParticles.push({
        x: cx + hx,
        y: cy + hy + 1,
        size: k % 3 === 0 ? 6.6 : 6.0,
        sprite: k % 2 === 0 ? textSprites.pinkGemLight : textSprites.pinkGem,
        spark: rad > 0.7,
        phase: a,
      });
    }
  }

  // Parametric heart point in bouquet coordinates
  function heartPoint(t) {
    const s = 15.6;
    const x = s * 16 * Math.pow(Math.sin(t), 3) / 16 * 13.6;
    const y = -((13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 13.4) - 42;
    return { x, y };
  }

  function buildHeartOutline() {
    heartOutlineParticles = [];
    const total = isMobile ? 42 : 56;
    for (let i = 0; i < total; i++) {
      const u = i / (total - 1);
      const t = Math.PI + u * Math.PI * 2;
      const pt = heartPoint(t);
      const ptNext = heartPoint(t + 0.04);
      let ang = Math.atan2(ptNext.y - pt.y, ptNext.x - pt.x);
      if (Math.cos(ang) < 0) ang += Math.PI;
      heartOutlineParticles.push({
        x: pt.x,
        y: pt.y,
        ang,
        u,
        size: 11.2 + (i % 2 === 0 ? 2.0 : 0),
        spark: i % 3 === 0,
        phase: hash(i * 7.9) * Math.PI * 2,
      });
    }
  }

  function buildAtmosphere() {
    ambientStars = [];
    const starCount = isMobile ? 55 : 95;
    for (let i = 0; i < starCount; i++) {
      ambientStars.push({
        x: (hash(i * 31.1) - 0.5) * 920,
        y: (hash(i * 47.7) - 0.5) * 920,
        size: 0.9 + hash(i * 13.3) * 1.9,
        phase: hash(i * 9.7) * Math.PI * 2,
        tint: hash(i * 23.1) > 0.65 ? 'gold' : hash(i * 19.3) > 0.5 ? 'pink' : 'cream',
      });
    }

    driftingPetals = [];
    const petalCount = isMobile ? 16 : 26;
    for (let i = 0; i < petalCount; i++) {
      driftingPetals.push({
        x: (hash(i * 61.3) - 0.5) * 860,
        y: (hash(i * 83.7) - 0.5) * 860,
        vx: -10 - hash(i * 11.9) * 16,
        vy: 14 + hash(i * 17.5) * 20,
        rot: hash(i * 5.3) * Math.PI * 2,
        vrot: (hash(i * 29.3) - 0.5) * 1.6,
        size: 5 + hash(i * 37.9) * 8,
        hue: hash(i * 43.7),
      });
    }
  }

  function initSceneData() {
    isMobile = window.innerWidth < 680;
    roses = [
      // Outer buds & upper roses (drawn behind hero rose)
      buildRose({
        x: -102, y: -92, radius: 52, layers: 7, detail: 0.85,
        palette: 'coral', seed: 2.1, start: 2.55, dur: 2.2,
      }),
      buildRose({
        x: 98, y: -94, radius: 56, layers: 8, detail: 0.88,
        palette: 'violet', seed: 3.4, start: 2.85, dur: 2.25,
      }),
      buildRose({
        x: -12, y: -146, radius: 56, layers: 8, detail: 0.9,
        palette: 'crimson', seed: 4.8, start: 3.1, dur: 2.15,
      }),
      buildRose({
        x: -122, y: 20, radius: 46, layers: 7, detail: 0.82,
        palette: 'orchid', seed: 6.2, start: 3.45, dur: 2.1,
      }),
      buildRose({
        x: 118, y: 12, radius: 50, layers: 7, detail: 0.85,
        palette: 'blush', seed: 7.5, start: 3.65, dur: 2.1,
      }),
      buildRose({
        x: -2, y: 74, radius: 48, layers: 7, detail: 0.85,
        palette: 'apricot', seed: 8.9, start: 3.95, dur: 2.0,
      }),
      // Small crimson bud peeking at top center
      buildRose({
        x: -58, y: -158, radius: 24, layers: 5, detail: 0.72,
        palette: 'crimson', seed: 9.7, start: 3.7, dur: 1.7,
      }),
      // Giant Hero Center Rose (blooms first!)
      buildRose({
        x: 0, y: -16, radius: 98, layers: 10, detail: 1.0,
        palette: 'heroMagenta', seed: 1.1, start: 0.35, dur: 3.25,
      }),
    ];

    buildStemsAndLeaves();
    buildRibbonBow();
    buildHeartOutline();
    buildAtmosphere();
  }

  // ---------------------------------------------------------------------------
  // Resize Handling
  // ---------------------------------------------------------------------------
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    // Scale virtual bouquet coordinates (~500x660) nicely inside viewport with clearance above bottom bar
    const minDim = Math.min(width / 520, height / 670);
    scale = clamp(minDim * 0.92, 0.54, 1.32);
    centerX = width * 0.5;
    centerY = height * 0.5;
  }

  // ---------------------------------------------------------------------------
  // Butterfly Trajectory
  // ---------------------------------------------------------------------------
  function getButterflyState(t) {
    // 0.0 -> 4.0: Flutter near the blooming hero rose
    if (t < 4.0) {
      const p = t / 4.0;
      const x = lerp(-150, 155, easeInOutSine(p)) + Math.sin(p * Math.PI * 3) * 32;
      const y = -135 + Math.sin(p * Math.PI * 2.2) * 75;
      const angle = Math.atan2(
        Math.cos(p * Math.PI * 2.2) * 75 * 2.2,
        155 + Math.cos(p * Math.PI * 3) * 90
      );
      return { x, y, angle, wingSpeed: 17 };
    }
    // 4.0 -> 8.2: Sweep around the outer roses down toward the golden bow
    if (t < 8.2) {
      const p = (t - 4.0) / 4.2;
      const a = -0.3 + p * Math.PI * 1.15;
      const rx = lerp(185, 80, Math.pow(p, 1.4));
      const ry = lerp(115, 165, p);
      const x = Math.cos(a) * rx;
      const y = lerp(-55, 165, p) + Math.sin(a * 2) * 28;
      return { x, y, angle: a + Math.PI * 0.5, wingSpeed: 16 };
    }
    // 8.2 -> 11.8: Trace the glowing golden heart outline smoothly!
    if (t < 11.8) {
      const p = (t - 8.2) / 3.6;
      const heartT = Math.PI + p * Math.PI * 2;
      const pt = heartPoint(heartT);
      const ptNext = heartPoint(heartT + 0.04);
      const angle = Math.atan2(ptNext.y - pt.y, ptNext.x - pt.x);
      return { x: pt.x, y: pt.y, angle, wingSpeed: 19 };
    }
    // 11.8+: Gracefully hover near top-right arch of the golden heart
    const idleT = t - 11.8;
    const base = heartPoint(Math.PI + 0.72 * Math.PI * 2);
    const x = base.x + Math.sin(idleT * 0.9) * 22;
    const y = base.y + Math.cos(idleT * 1.3) * 14 - 8;
    const angle = -0.4 + Math.sin(idleT * 0.9) * 0.25;
    return { x, y, angle, wingSpeed: 11 };
  }

  function drawButterfly(x, y, angle, t, wingSpeed) {
    const flap = 0.28 + 0.72 * Math.abs(Math.sin(t * wingSpeed));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle + Math.PI * 0.5);

    // Ambient cyan glow halo
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.42;
    ctx.drawImage(sprites.cyan, -34, -34, 68, 68);

    // Draw symmetric left & right wings
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side * flap, 1);

      // Upper glowing wing
      const gradTop = ctx.createRadialGradient(12, -10, 2, 16, -12, 28);
      gradTop.addColorStop(0, 'rgba(255,255,255,0.95)');
      gradTop.addColorStop(0.32, 'rgba(84,244,255,0.88)');
      gradTop.addColorStop(0.75, 'rgba(18,162,212,0.58)');
      gradTop.addColorStop(1, 'rgba(0,68,120,0)');

      ctx.fillStyle = gradTop;
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.bezierCurveTo(10, -28, 36, -28, 32, -8);
      ctx.bezierCurveTo(28, 4, 14, 6, 0, 2);
      ctx.closePath();
      ctx.fill();

      // Lower glowing wing
      const gradBot = ctx.createRadialGradient(9, 10, 2, 12, 12, 20);
      gradBot.addColorStop(0, 'rgba(220,255,255,0.88)');
      gradBot.addColorStop(0.45, 'rgba(42,218,242,0.68)');
      gradBot.addColorStop(1, 'rgba(0,82,126,0)');

      ctx.fillStyle = gradBot;
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.bezierCurveTo(14, 6, 26, 18, 16, 24);
      ctx.bezierCurveTo(8, 28, 2, 16, 0, 4);
      ctx.closePath();
      ctx.fill();

      // Sparkling dotted wing borders
      ctx.globalAlpha = 0.92;
      const borderPts = [
        [10, -19], [18, -22], [26, -19], [30, -12], [27, -4], [20, 1],
        [16, 11], [19, 18], [14, 23], [8, 19],
      ];
      for (const [bx, by] of borderPts) {
        ctx.drawImage(sprites.cream, bx - 2.6, by - 2.6, 5.2, 5.2);
      }

      ctx.restore();
    }

    // Glowing slender body & delicate antennae
    ctx.globalAlpha = 0.95;
    ctx.fillStyle = '#e8ffff';
    ctx.beginPath();
    ctx.ellipse(0, 1, 2.2, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(180,250,255,0.75)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-1, -7);
    ctx.quadraticCurveTo(-7, -17, -11, -18);
    ctx.moveTo(1, -7);
    ctx.quadraticCurveTo(7, -17, 11, -18);
    ctx.stroke();

    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // Interactive Sparkle Burst
  // ---------------------------------------------------------------------------
  function spawnBurst(clientX, clientY) {
    // Convert screen coords to virtual bouquet coords
    const vx = (clientX - centerX) / scale;
    const vy = (clientY - centerY) / scale;
    const count = 26;
    const spriteChoices = ['gold', 'rose', 'pink', 'cream', 'cyan'];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 28 + Math.random() * 115;
      burstParticles.push({
        x: vx,
        y: vy,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 12,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.75,
        size: 5 + Math.random() * 10,
        sprite: spriteChoices[(Math.random() * spriteChoices.length) | 0],
      });
    }
    if (soundEnabled) {
      ensureAudio();
      const note = CHIME_NOTES[(Math.random() * CHIME_NOTES.length) | 0];
      playChime(note, 0.06, 1.5);
    }
  }

  // ---------------------------------------------------------------------------
  // Animation Loop
  // ---------------------------------------------------------------------------
  let animTime = 0;
  let lastFrameTs = 0;
  let headerShown = false;

  function resetAnimation() {
    animTime = 0;
    butterflyTrail = [];
    lastChimeCue = {};
    headerShown = false;
    dedicationHeader.classList.remove('visible');
    tapHint.classList.remove('visible');
    noteBtn.classList.remove('pulse');
    if (soundEnabled) {
      ensureAudio();
      triggerCue('start', 587.33, 0.045, 2.0);
    }
  }

  function renderFrame(ts) {
    if (!lastFrameTs) lastFrameTs = ts;
    const dt = Math.min(0.05, (ts - lastFrameTs) / 1000);
    lastFrameTs = ts;
    animTime += dt;
    const t = animTime;

    // Gentle parallax smoothing
    pointer.x = lerp(pointer.x, pointer.targetX, dt * 3.0);
    pointer.y = lerp(pointer.y, pointer.targetY, dt * 3.0);

    // Subtle music-box bloom cues when sound is enabled
    if (t > 0.4) triggerCue('hero', 587.33, 0.04, 2.1);
    if (t > 2.6) triggerCue('coral', 739.99, 0.036, 1.9);
    if (t > 3.2) triggerCue('violet', 880.0, 0.036, 1.9);
    if (t > 5.8) triggerCue('bow', 987.77, 0.042, 2.0);
    if (t > 8.4) triggerCue('heartStart', 1174.66, 0.04, 2.3);
    if (t > 11.7) triggerCue('heartDone', 1479.98, 0.048, 2.8);

    // Reveal poetic header softly once heart completes
    if (!headerShown && t >= 11.4) {
      headerShown = true;
      dedicationHeader.classList.add('visible');
      tapHint.classList.add('visible');
      noteBtn.classList.add('pulse');
    }

    // Clear with deep velvety midnight background
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#020105';
    ctx.fillRect(0, 0, width, height);

    // Soft ambient radial glow behind the bouquet
    const bgGlow = ctx.createRadialGradient(
      centerX + pointer.x * 16,
      centerY - 20 * scale + pointer.y * 12,
      10,
      centerX,
      centerY,
      360 * scale
    );
    const bloomGlowAlpha = 0.24 * smoothstep(0.0, 5.5, t);
    bgGlow.addColorStop(0, `rgba(170, 26, 86, ${bloomGlowAlpha.toFixed(3)})`);
    bgGlow.addColorStop(0.55, `rgba(54, 8, 42, ${(bloomGlowAlpha * 0.45).toFixed(3)})`);
    bgGlow.addColorStop(1, 'rgba(2, 1, 5, 0)');
    ctx.fillStyle = bgGlow;
    ctx.fillRect(0, 0, width, height);

    // World transform (gentle breathing sway + pointer parallax)
    const sway = Math.sin(t * 0.55) * 2.5;
    ctx.save();
    ctx.translate(
      centerX + pointer.x * 14 + sway * 0.4,
      centerY + pointer.y * 10 + Math.sin(t * 0.7) * 3.0
    );
    ctx.scale(scale, scale);

    // 1. Ambient twinkling stars
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < ambientStars.length; i++) {
      const s = ambientStars[i];
      const tw = 0.22 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.9 + s.phase));
      ctx.globalAlpha = tw;
      const sp = sprites[s.tint];
      const sz = s.size * 6.5;
      ctx.drawImage(sp, s.x - sz * 0.5, s.y - sz * 0.5, sz, sz);
    }

    // 2. Drifting glowing rose petals in background
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < driftingPetals.length; i++) {
      const dp = driftingPetals[i];
      dp.x += dp.vx * dt;
      dp.y += dp.vy * dt;
      dp.rot += dp.vrot * dt;
      if (dp.x < -460) dp.x = 460;
      if (dp.y > 460) dp.y = -460;

      ctx.save();
      ctx.translate(dp.x, dp.y);
      ctx.rotate(dp.rot);
      ctx.globalAlpha = 0.34;
      ctx.fillStyle = dp.hue > 0.5 ? '#c42466' : '#e05c7a';
      ctx.beginPath();
      ctx.ellipse(0, 0, dp.size, dp.size * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Green Stems (plush emerald particle bundle + emerald "I love you" woven along stems)
    ctx.globalCompositeOperation = 'source-over';
    for (let s = 0; s < stems.length; s++) {
      const st = stems[s];
      if (t < st.start) continue;
      const prog = easeOutCubic((t - st.start) / st.dur);
      // Soft lush stem stroke underneath so the bundle reads full & solid
      const pts = st.dots;
      if (pts.length > 1) {
        const lastIdx = Math.max(1, Math.floor((pts.length - 1) * prog));
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = '#1f6f3d';
        ctx.lineWidth = 6.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i <= lastIdx; i++) {
          ctx.lineTo(pts[i].x, pts[i].y);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 0.92;
      for (let i = 0; i < pts.length; i++) {
        const d = pts[i];
        if (d.t > prog) continue;
        drawTextStamp(d.sprite, d.x, d.y, d.size, d.ang);
      }
    }

    // 4. Veined Green Leaves (soft botanical velvet leaf silhouette + emerald "I love you")
    for (let l = 0; l < leaves.length; l++) {
      const lf = leaves[l];
      if (t < lf.start) continue;
      const prog = easeOutCubic((t - lf.start) / lf.dur);
      const pts = lf.dots;
      // Soft dark-emerald glow dots fill the leaf shape so there are no hollow gaps
      ctx.globalAlpha = 0.42;
      for (let i = 0; i < pts.length; i++) {
        const d = pts[i];
        if (d.u > prog) continue;
        ctx.drawImage(sprites.green, d.x - 10, d.y - 10, 20, 20);
      }
      ctx.globalAlpha = 0.92;
      for (let i = 0; i < pts.length; i++) {
        const d = pts[i];
        if (d.u > prog) continue;
        drawTextStamp(d.sprite, d.x, d.y, d.size, d.ang);
      }
    }

    // 5. Roses (Plush velvety multi-layer rose silhouette + curving "I love you" petals!)
    const breath = 1 + Math.sin(t * 1.15) * 0.012;
    for (let ri = 0; ri < roses.length; ri++) {
      const rose = roses[ri];
      if (t < rose.start) continue;
      const prog = easeOutCubic((t - rose.start) / rose.dur);
      const alpha = smoothstep(0.0, 0.25, prog);
      const rNow = rose.radius * (0.42 + 0.58 * prog) * breath;

      // Rich layered velvet backing (shadow -> midtone -> soft rim) so every rose looks PLUSH & FULL!
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 0.92 * alpha;
      const rGrad = ctx.createRadialGradient(rose.x, rose.y, rNow * 0.04, rose.x, rose.y, rNow * 1.04);
      rGrad.addColorStop(0, rgbStr(rose.pal.shadow[0], rose.pal.shadow[1], rose.pal.shadow[2], 0.98));
      rGrad.addColorStop(0.55, rgbStr(rose.pal.mid[0], rose.pal.mid[1], rose.pal.mid[2], 0.72));
      rGrad.addColorStop(0.84, rgbStr(rose.pal.edge[0], rose.pal.edge[1], rose.pal.edge[2], 0.32));
      rGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rGrad;
      ctx.beginPath();
      ctx.arc(rose.x, rose.y, rNow * 1.04, 0, Math.PI * 2);
      ctx.fill();

      // Subtle concentric silk petal sheen arcs to give unmistakable 3D rose fullness
      const pts = rose.particles;
      const ramp = rose.ramp;
      const glowSprite = sprites[rose.pal.glow];
      const sparkleQueue = [];

      ctx.globalAlpha = 0.28 * alpha;
      for (let i = 0; i < pts.length; i += 2) {
        const pt = pts[i];
        const localStart = pt.layer * 0.42;
        const lp = clamp((prog - localStart) / (1 - localStart), 0, 1);
        if (lp <= 0.02) continue;
        const ep = easeOutCubic(lp);
        const px = rose.x + lerp(pt.bx, pt.tx, ep) * breath;
        const py = rose.y + lerp(pt.by, pt.ty, ep) * breath;
        ctx.drawImage(glowSprite, px - 14, py - 14, 28, 28);
      }

      // Oriented "I love you" words forming every curved ruffled petal layer on top!
      for (let i = 0; i < pts.length; i++) {
        const pt = pts[i];
        const localStart = pt.layer * 0.42;
        const lp = clamp((prog - localStart) / (1 - localStart), 0, 1);
        if (lp <= 0.01) continue;
        const ep = easeOutCubic(lp);

        const px = rose.x + lerp(pt.bx, pt.tx, ep) * breath;
        const py = rose.y + lerp(pt.by, pt.ty, ep) * breath;
        const sz = pt.size * (0.74 + 0.26 * ep);

        ctx.globalAlpha = (pt.isSparkle ? 0.98 : 0.88) * Math.min(1, lp * 1.5);
        drawTextStamp(ramp[pt.shadeIdx], px, py, sz, pt.angle);

        if (pt.isSparkle && Math.sin(t * 4.2 + pt.phase) > 0.65) {
          sparkleQueue.push([px, py, ep]);
        }
      }

      // Sparse shimmering additive glints on outer petal rims
      if (sparkleQueue.length > 0) {
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < sparkleQueue.length; i++) {
          const [sx, sy, ep] = sparkleQueue[i];
          ctx.globalAlpha = 0.46 * ep;
          ctx.drawImage(glowSprite, sx - 5.5, sy - 5.5, 11, 11);
        }
      }
    }

    // 6. Golden Pearl / Baby's-Breath Sprigs
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < sprigs.length; i++) {
      const sp = sprigs[i];
      if (t < sp.start) continue;
      const prog = easeOutCubic((t - sp.start) / 0.9);
      ctx.globalAlpha = 0.62 * prog;
      ctx.strokeStyle = 'rgba(84, 178, 102, 0.72)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(sp.bx, sp.by);
      ctx.lineTo(lerp(sp.bx, sp.ex, prog), lerp(sp.by, sp.ey, prog));
      ctx.stroke();

      for (let j = 0; j < sp.pearls.length; j++) {
        const pr = sp.pearls[j];
        const tw = 0.72 + 0.28 * Math.sin(t * 3.8 + pr.phase);
        ctx.globalAlpha = prog * tw * 0.88;
        const sz = pr.size * 3.6;
        ctx.drawImage(sprites.cream, pr.x - sz * 0.5, pr.y - sz * 0.5, sz, sz);
      }
    }

    // 7. Little Five-Petaled Blossoms (pastel "I love you" petals!)
    for (let i = 0; i < blossoms.length; i++) {
      const b = blossoms[i];
      if (t < b.start) continue;
      const prog = easeOutCubic((t - b.start) / 0.85);
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = prog * 0.94;
      for (let j = 0; j < b.dots.length; j++) {
        const d = b.dots[j];
        const dx = lerp(b.x, d.x, prog);
        const dy = lerp(b.y, d.y, prog);
        drawTextStamp(d.sprite, dx, dy, d.size, d.ang);
      }
      // Warm golden flower center
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = prog * 0.85;
      ctx.drawImage(sprites.gold, b.x - 4.5, b.y - 4.5, 9, 9);
    }

    // 8. Golden Satin Ribbon Bow + Pink Heart Gem (plush satin silhouette + "I love you"!)
    if (t > 5.75) {
      const bowProg = easeOutCubic((t - 5.75) / 1.9);
      ctx.globalCompositeOperation = 'source-over';
      // Plush golden satin loops & notched tails underneath the "I love you" weave
      ctx.save();
      ctx.globalAlpha = 0.88 * Math.min(1, bowProg * 1.3);
      for (const side of [-1, 1]) {
        const lGrad = ctx.createLinearGradient(0, 128, side * 66, 168);
        lGrad.addColorStop(0, '#9a681c');
        lGrad.addColorStop(0.5, '#e2b254');
        lGrad.addColorStop(1, '#b57e26');
        ctx.fillStyle = lGrad;
        ctx.beginPath();
        ctx.moveTo(0, 148);
        ctx.bezierCurveTo(side * 22, 118, side * 68, 122, side * 64, 149);
        ctx.bezierCurveTo(side * 62, 174, side * 20, 172, 0, 150);
        ctx.closePath();
        ctx.fill();

        // Notched swallow-tail ribbon tail
        if (bowProg > 0.35) {
          ctx.fillStyle = '#c8953a';
          ctx.beginPath();
          ctx.moveTo(side * 6, 152);
          ctx.lineTo(side * 20, 152);
          ctx.lineTo(side * 72, 238);
          ctx.lineTo(side * 56, 228);
          ctx.lineTo(side * 46, 242);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();

      const bowGlints = [];
      for (let i = 0; i < ribbonParticles.length; i++) {
        const rp = ribbonParticles[i];
        if (rp.order > bowProg) continue;
        ctx.globalAlpha = 0.96;
        drawTextStamp(rp.sprite, rp.x, rp.y, rp.size, rp.ang);
        if (rp.spark && Math.sin(t * 4.5 + rp.phase) > 0.72) {
          bowGlints.push([rp.x, rp.y]);
        }
      }
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < bowGlints.length; i++) {
        ctx.globalAlpha = 0.42;
        ctx.drawImage(sprites.gold, bowGlints[i][0] - 4.5, bowGlints[i][1] - 4.5, 9, 9);
      }

      if (t > 6.2) {
        const gemProg = easeOutCubic((t - 6.2) / 0.9);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.96 * gemProg;
        ctx.fillStyle = '#b01256';
        ctx.beginPath();
        ctx.moveTo(0, 160);
        ctx.bezierCurveTo(-19, 148, -20, 133, -8, 133);
        ctx.bezierCurveTo(-2, 133, 0, 138, 0, 140);
        ctx.bezierCurveTo(0, 138, 2, 133, 8, 133);
        ctx.bezierCurveTo(20, 133, 19, 148, 0, 160);
        ctx.closePath();
        ctx.fill();

        for (let i = 0; i < heartGemParticles.length; i++) {
          const gp = heartGemParticles[i];
          ctx.globalAlpha = gemProg * 0.95;
          drawTextStamp(gp.sprite, gp.x, gp.y, gp.size, 0);
        }
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.65 * gemProg;
        ctx.drawImage(sprites.cream, -10, 135, 11, 11);
      }
    }

    // 9. Sparkling Golden Heart Outline (golden fairy-dust halo + glowing "I love you"!)
    if (t > 8.2) {
      const heartProg = clamp((t - 8.2) / 3.6, 0, 1);
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < heartOutlineParticles.length; i++) {
        const hp = heartOutlineParticles[i];
        if (hp.u > heartProg) continue;
        const tw = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 3.4 + hp.phase));
        // Soft golden halo bead behind every word for that magical glowing heart contour
        ctx.globalAlpha = tw * 0.45;
        ctx.drawImage(sprites.gold, hp.x - 10, hp.y - 10, 20, 20);
        ctx.globalAlpha = tw * (hp.spark ? 0.98 : 0.86);
        drawTextStamp(hp.spark ? textSprites.heartCream : textSprites.heartGold, hp.x, hp.y, hp.size, hp.ang);
      }
    }

    // 10. Butterfly + Golden Stardust Trail
    const bf = getButterflyState(t);
    butterflyTrail.push({
      x: bf.x + (Math.random() - 0.5) * 6,
      y: bf.y + (Math.random() - 0.5) * 6,
      life: 0,
      maxLife: t >= 8.2 && t <= 11.8 ? 1.85 : 1.05,
      size: 4 + Math.random() * 8,
    });
    if (butterflyTrail.length > 140) butterflyTrail.shift();

    ctx.globalCompositeOperation = 'lighter';
    for (let i = butterflyTrail.length - 1; i >= 0; i--) {
      const tr = butterflyTrail[i];
      tr.life += dt;
      if (tr.life >= tr.maxLife) {
        butterflyTrail.splice(i, 1);
        continue;
      }
      const f = 1 - tr.life / tr.maxLife;
      ctx.globalAlpha = f * 0.88;
      const sz = tr.size * (0.4 + 0.6 * f);
      ctx.drawImage(sprites.gold, tr.x - sz * 0.5, tr.y - sz * 0.5, sz, sz);
    }

    drawButterfly(bf.x, bf.y, bf.angle, t, bf.wingSpeed);

    // 11. Interactive Click/Tap Stardust Bursts
    if (burstParticles.length > 0) {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = burstParticles.length - 1; i >= 0; i--) {
        const bp = burstParticles[i];
        bp.life += dt;
        if (bp.life >= bp.maxLife) {
          burstParticles.splice(i, 1);
          continue;
        }
        bp.x += bp.vx * dt;
        bp.y += bp.vy * dt;
        bp.vx *= 0.96;
        bp.vy *= 0.96;
        bp.vy += 28 * dt;
        const f = 1 - bp.life / bp.maxLife;
        ctx.globalAlpha = f;
        const sz = bp.size * (0.4 + 0.7 * f);
        ctx.drawImage(sprites[bp.sprite], bp.x - sz * 0.5, bp.y - sz * 0.5, sz, sz);
      }
    }

    ctx.restore();
    requestAnimationFrame(renderFrame);
  }

  // ---------------------------------------------------------------------------
  // Event Wiring (Interactions, Modals, Share Link)
  // ---------------------------------------------------------------------------
  function openModal(el) {
    el.hidden = false;
  }

  function closeModal(el) {
    el.hidden = true;
  }

  canvas.addEventListener('pointermove', (e) => {
    pointer.targetX = (e.clientX / width - 0.5) * 2;
    pointer.targetY = (e.clientY / height - 0.5) * 2;
  });

  canvas.addEventListener('pointerdown', (e) => {
    spawnBurst(e.clientX, e.clientY);
  });

  replayBtn.addEventListener('click', () => {
    resetAnimation();
  });

  noteBtn.addEventListener('click', () => {
    noteBtn.classList.remove('pulse');
    openModal(noteModal);
  });

  if (pandaBtn) {
    pandaBtn.addEventListener('click', () => {
      noteBtn.classList.remove('pulse');
      pandaBtn.classList.remove('hop');
      void pandaBtn.offsetWidth; // Restart hop animation cleanly
      pandaBtn.classList.add('hop');
      if (soundEnabled) {
        ensureAudio();
        playChime(1046.5, 0.06, 1.4);
      }
      setTimeout(() => openModal(noteModal), 180);
    });
  }

  shareBtn.addEventListener('click', () => {
    copyToast.textContent = '';
    openModal(shareModal);
  });

  if (openShareFromNote) {
    openShareFromNote.addEventListener('click', () => {
      closeModal(noteModal);
      copyToast.textContent = '';
      openModal(shareModal);
    });
  }

  soundBtn.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    soundBtn.setAttribute('aria-pressed', String(soundEnabled));
    if (soundEnabled) {
      ensureAudio();
      playChime(880, 0.06, 1.5);
    }
  });

  document.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById(btn.getAttribute('data-close'));
      if (target) closeModal(target);
    });
  });

  [noteModal, shareModal].forEach((modal) => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal(modal);
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal(noteModal);
      closeModal(shareModal);
    }
  });

  function buildShareUrl() {
    const url = new URL(window.location.href);
    url.search = '';
    const to = inputTo.value.trim();
    const msg = inputMsg.value.trim();
    const from = inputFrom.value.trim();
    if (to) url.searchParams.set('to', to);
    if (msg) url.searchParams.set('msg', msg);
    if (from) url.searchParams.set('from', from);
    return url.toString();
  }

  previewBtn.addEventListener('click', () => {
    state.to = inputTo.value.trim().slice(0, 40);
    state.msg = inputMsg.value.trim().slice(0, 500) || DEFAULT_MSG;
    state.from = inputFrom.value.trim().slice(0, 40);
    applyDedication();
    closeModal(shareModal);
    dedicationHeader.classList.add('visible');
    openModal(noteModal);
  });

  shareForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const shareUrl = buildShareUrl();
    state.to = inputTo.value.trim().slice(0, 40);
    state.msg = inputMsg.value.trim().slice(0, 500) || DEFAULT_MSG;
    state.from = inputFrom.value.trim().slice(0, 40);
    applyDedication();

    try {
      await navigator.clipboard.writeText(shareUrl);
      copyToast.textContent = '✨ Personalized link copied! Send it to your friend.';
    } catch {
      // Fallback for non-HTTPS local preview
      const temp = document.createElement('input');
      temp.value = shareUrl;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
      copyToast.textContent = '✨ Link copied! Ready to paste & share.';
    }
  });

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    resize();
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const nowMobile = window.innerWidth < 680;
      if (nowMobile !== isMobile) {
        initSceneData();
      }
    }, 180);
  });

  // Boot!
  readUrlParams();
  resize();
  initSceneData();
  requestAnimationFrame(renderFrame);
})();
