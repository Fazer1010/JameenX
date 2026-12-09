/* Jameenx hero: the flip sphere.
   A floating, faceted planet with a flattened plateau at each pole. The
   north plateau carries the Retail side (an apartment tower with balconies,
   a roof pergola and a pool); the south plateau carries the Commercial side
   (a stepped skyscraper over a podium of shops), built upside down.
   Flipping rolls the sphere 180 degrees so the chosen side comes to the top.
   Clicking a building opens that side's listings page.

   Classic script (not a module) that pulls three.js in with a dynamic
   import(), so the page also works when index.html is opened straight from
   disk. Without WebGL the overlay copy still flips and the 3D controls hide.

   Markup contract (see index.html):
     [data-hero3d]                root; data-side="retail|commercial", data-lighting,
                                  data-retail-href / data-commercial-href (listing pages)
     [data-hero3d-canvas]         canvas
     [data-hero3d-tip]            pointer label shown over a building
     [data-hero3d-side="..."]     side buttons;  [data-hero3d-flip] toggle
     [data-hero3d-lighting="..."] lighting buttons;  [data-hero3d-audio] ambience
     [data-flip-to="..."]         anywhere on the page: flip to that side
   index.html?side=commercial opens on the Commercial side. */
(async () => {
  'use strict';

  const root = document.querySelector('[data-hero3d]');
  if (!root) return;

  const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
  const canvas = root.querySelector('[data-hero3d-canvas]');
  const tip = root.querySelector('[data-hero3d-tip]');
  const audioBtn = root.querySelector('[data-hero3d-audio]');
  const flipBtn = root.querySelector('[data-hero3d-flip]');
  const live = root.querySelector('[data-hero3d-live]');
  const sideBtns = Array.from(root.querySelectorAll('[data-hero3d-side]'));
  const lightingBtns = Array.from(root.querySelectorAll('[data-hero3d-lighting]'));
  const REDUCE_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const SIDES = {
    retail: {
      label: 'Residential',
      announce: 'Showing Residential: the apartment tower',
      href: root.dataset.retailHref || 'retail.html',
    },
    commercial: {
      label: 'Commercial',
      announce: 'Showing Commercial: the skyscraper and its shops',
      href: root.dataset.commercialHref || 'commercial.html',
    },
  };

  /* ---------------------------------------------------------------- */
  /* Icons (lucide, inlined)                                           */
  /* ---------------------------------------------------------------- */
  const svg = (body) =>
    `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
  const ICON = {
    volumeOn: svg('<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>'),
    volumeOff: svg('<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>'),
  };

  /* ---------------------------------------------------------------- */
  /* Side state: works with or without WebGL                           */
  /* ---------------------------------------------------------------- */
  // index.html?side=commercial opens on that side (used by the listing pages).
  const askedSide = new URLSearchParams(window.location.search).get('side') || root.dataset.side;
  let side = askedSide === 'commercial' ? 'commercial' : 'retail';
  let scene3d = null; // set once WebGL is running

  function paintSide() {
    root.dataset.side = side;
    document.documentElement.dataset.side = side;
    sideBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.hero3dSide === side)));
    if (live) live.textContent = SIDES[side].announce;
  }

  function setSide(next) {
    if (!SIDES[next] || next === side) return;
    if (scene3d && scene3d.isFlipping()) return;
    side = next;
    paintSide();
    if (scene3d) scene3d.flipTo(next);
  }

  sideBtns.forEach((b) => b.addEventListener('click', () => setSide(b.dataset.hero3dSide)));
  if (flipBtn) flipBtn.addEventListener('click', () => setSide(side === 'retail' ? 'commercial' : 'retail'));
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-flip-to]');
    if (t) setSide(t.dataset.flipTo);
  });
  paintSide();

  function canWebGL() {
    try {
      const c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (e) {
      return false;
    }
  }
  if (!canWebGL()) {
    root.classList.add('is-static');
    return;
  }

  let THREE;
  try {
    THREE = await import(THREE_URL);
  } catch (e) {
    root.classList.add('is-static');
    return;
  }

  /* ---------------------------------------------------------------- */
  /* Geometry constants                                                */
  /* ---------------------------------------------------------------- */
  const R = 3.4;                          // sphere radius
  const C = 2.2;                          // plateau height (cap cut)
  const RC = Math.sqrt(R * R - C * C);    // plateau radius
  const DISC_H = 0.14;                    // lawn / plaza disc thickness
  const FLIP_MS = 1700;

  /* ---------------------------------------------------------------- */
  /* Textures                                                          */
  /* ---------------------------------------------------------------- */
  function mulberry32(a) {
    return () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeCanvas(w, h, draw) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    if (ctx) draw(ctx, w, h);
    return c;
  }

  function toTexture(c, rx = 1, ry = 1) {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  const stoneTexture = () => toTexture(makeCanvas(128, 128, (ctx) => {
    ctx.fillStyle = 'rgb(215,203,186)';
    ctx.fillRect(0, 0, 128, 128);
    const rnd = mulberry32(7);
    for (let i = 0; i < 2500; i++) {
      const shade = Math.floor(rnd() * 40 - 20);
      const v = shade > 0 ? 255 : 0;
      ctx.fillStyle = `rgba(${v},${v},${v},${Math.abs(shade) / 255})`;
      ctx.fillRect(rnd() * 128, rnd() * 128, 1.5, 1.5);
    }
  }), 4, 4);

  const pavingTexture = () => toTexture(makeCanvas(256, 256, (ctx) => {
    ctx.fillStyle = 'rgb(206,201,191)';
    ctx.fillRect(0, 0, 256, 256);
    const rnd = mulberry32(11);
    for (let y = 0; y < 256; y += 32) {
      for (let x = 0; x < 256; x += 32) {
        const v = 196 + Math.floor(rnd() * 22);
        ctx.fillStyle = `rgb(${v},${v - 3},${v - 9})`;
        ctx.fillRect(x + 1, y + 1, 30, 30);
      }
    }
    ctx.fillStyle = 'rgba(90,86,80,0.55)';
    for (let i = 0; i <= 256; i += 32) { ctx.fillRect(i, 0, 1.5, 256); ctx.fillRect(0, i, 256, 1.5); }
  }), 3, 3);

  /** Lit-window helper: a colour map plus a matching emissive map in
      which only the lit windows glow. `paint(ctx, cell)` draws one cell. */
  function windowed({ seed, cols, rows, chance, background, paint }) {
    const rnd = mulberry32(seed);
    const W = 128, H = 256, cw = W / cols, rh = H / rows;
    const cells = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push({ r, c, on: rnd() < chance, n: rnd() });
    const color = makeCanvas(W, H, (ctx) => {
      background(ctx, W, H);
      cells.forEach((cell) => paint(ctx, cell, cw, rh, false));
    });
    const glow = makeCanvas(W, H, (ctx) => {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);
      cells.forEach((cell) => { if (cell.on) paint(ctx, cell, cw, rh, true); });
    });
    return { map: toTexture(color), emissiveMap: toTexture(glow) };
  }

  /** Glass curtain wall for the skyscraper. */
  const curtainWall = ({ seed, top, bottom, lit, chance, cols = 6, rows = 16 }) => windowed({
    seed, cols, rows, chance,
    background: (ctx, W, H) => {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, top);
      g.addColorStop(1, bottom);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    },
    paint: (ctx, { r, c, on, n }, cw, rh, glowPass) => {
      ctx.fillStyle = on ? lit : `rgba(255,255,255,${0.04 + n * 0.1})`;
      ctx.fillRect(c * cw + 2, r * rh + 2, cw - 4, rh - 4);
      if (glowPass) return;
      ctx.fillStyle = 'rgba(14,18,22,0.85)';
      ctx.fillRect(c * cw - 1, 0, 2, 256);
      if (r % 2 === 0) { ctx.fillStyle = 'rgba(190,200,210,0.35)'; ctx.fillRect(0, r * rh - 1, 128, 2); }
    },
  });

  /** Plastered residential facade: punched windows, one per bay per floor. */
  const residentialFacade = ({ seed, cols, rows, chance }) => windowed({
    seed, cols, rows, chance,
    background: (ctx, W, H) => {
      ctx.fillStyle = '#ebe4d6';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(120,104,84,0.18)';
      for (let y = 0; y < H; y += H / rows) ctx.fillRect(0, y, W, 2); // floor lines
    },
    paint: (ctx, { r, c, on, n }, cw, rh) => {
      const x = c * cw + cw * 0.18, y = r * rh + rh * 0.2, w = cw * 0.64, h = rh * 0.62;
      ctx.fillStyle = on ? '#ffd49a' : (n > 0.5 ? '#34434f' : '#3d4d5a');
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(235,228,214,0.9)';
      ctx.fillRect(x + w / 2 - 1, y, 2, h); // mullion
    },
  });

  /** Small gradient environment so glass and the gold ring have
      something to reflect. */
  function makeEnvironment(renderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    const geo = new THREE.SphereGeometry(10, 32, 16);
    const p = geo.attributes.position;
    const cols = new Float32Array(p.count * 3);
    const top = new THREE.Color(0xdbe6f3), hor = new THREE.Color(0xf1cfa2), bot = new THREE.Color(0x26221e);
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i) / 10;
      c.copy(hor).lerp(t > 0 ? top : bot, Math.abs(t));
      cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    envScene.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const rt = pmrem.fromScene(envScene, 0.02);
    pmrem.dispose();
    geo.dispose();
    return rt.texture;
  }

  /* ---------------------------------------------------------------- */
  /* Sphere body                                                       */
  /* ---------------------------------------------------------------- */
  function rockNoise(x, y, z) {
    return Math.sin(x * 1.7 + y * 0.9) * Math.cos(z * 1.6 - y * 0.7) * 0.6
      + Math.sin((x + z) * 3.1 + y) * 0.25
      + Math.cos(y * 4.2 + x * 1.3) * 0.15;
  }
  // Facet noise fades to zero at the plateau rims so the discs sit flush.
  const rockAmp = (y) => 0.075 * THREE.MathUtils.smoothstep(C - Math.abs(y), 0, 0.6);

  function buildBody() {
    const geo = new THREE.SphereGeometry(R, 72, 44);
    const p = geo.attributes.position;
    const cols = new Float32Array(p.count * 3);
    const warm = new THREE.Color(0x8a7059), warmDeep = new THREE.Color(0x3e342c);
    const cool = new THREE.Color(0x6f7b8c), coolDeep = new THREE.Color(0x343a44);
    const v = new THREE.Vector3();
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      v.multiplyScalar(1 + rockNoise(v.x, v.y, v.z) * rockAmp(v.y));
      v.y = THREE.MathUtils.clamp(v.y, -C, C);
      p.setXYZ(i, v.x, v.y, v.z);
      const t = v.y / C;
      if (t >= 0) c.copy(warmDeep).lerp(warm, t);
      else c.copy(coolDeep).lerp(cool, -t);
      c.multiplyScalar(0.86 + 0.14 * Math.sin(v.y * 9 + rockNoise(v.x, v.y, v.z) * 2)); // strata
      cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
      vertexColors: true, flatShading: true, roughness: 0.95, metalness: 0.02,
    }));
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  /** A plateau: a group whose origin sits on the cap, local +y outward,
      with a disc on top and a scaled `content` group whose ground is at
      y = 0.45 (the original component's units). */
  function makePlateau(discMat, scale) {
    const sideGroup = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(RC + 0.03, RC + 0.03, DISC_H, 72), discMat);
    disc.position.y = DISC_H / 2;
    disc.receiveShadow = true;
    sideGroup.add(disc);
    const content = new THREE.Group();
    content.scale.setScalar(scale);
    content.position.y = DISC_H - 0.45 * scale;
    sideGroup.add(content);
    const add = (geo, mat, x, y, z, opts = {}) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      if (opts.cast !== false) m.castShadow = true;
      if (opts.receive) m.receiveShadow = true;
      (opts.parent || content).add(m);
      return m;
    };
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    return { sideGroup, content, add, box };
  }

  function addLights(content, list) {
    return list.map(([color, intensity, dist, x, y, z]) => {
      const l = new THREE.PointLight(color, intensity, dist);
      l.position.set(x, y, z);
      content.add(l);
      return l;
    });
  }

  /* ---------------------------------------------------------------- */
  /* North plateau: Retail, an apartment tower                         */
  /* ---------------------------------------------------------------- */
  function buildApartments(env) {
    const slabMat = new THREE.MeshStandardMaterial({ color: 0xf3eee5, roughness: 0.7 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x8d8478, roughness: 0.85 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xd6c8b2, map: stoneTexture(), roughness: 0.7 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xa9cadb, transparent: true, opacity: 0.42, roughness: 0.1, metalness: 0.2, envMap: env, envMapIntensity: 0.9 });
    const lobbyMat = new THREE.MeshStandardMaterial({ color: 0xffdf96, emissive: 0xff9933, emissiveIntensity: 0.65, roughness: 0.2 });
    const waterMat = new THREE.MeshStandardMaterial({ color: 0x1ba8a8, roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.9, envMap: env, envMapIntensity: 0.6 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8a6a4c, roughness: 0.75 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x2d3238, roughness: 0.5, metalness: 0.5 });
    const cypressMat = new THREE.MeshStandardMaterial({ color: 0x1e3621, roughness: 0.85 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x5b7050, roughness: 0.8, flatShading: true });
    const roofGreen = new THREE.MeshStandardMaterial({ color: 0x55743f, roughness: 0.9, flatShading: true });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3d3027, roughness: 0.9 });
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x4a6a3f, roughness: 0.9 });

    const facade = (seed, cols, rows) => {
      const { map, emissiveMap } = residentialFacade({ seed, cols, rows, chance: 0.3 });
      return new THREE.MeshStandardMaterial({ map, emissiveMap, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.8 });
    };
    // BoxGeometry face order: +x, -x, +y, -y, +z, -z
    const faces = (front, sideMat) => [sideMat, sideMat, roofMat, roofMat, front, front];

    const { sideGroup, content, add, box } = makePlateau(grassMat, 0.78);

    // Tower A: nine floors, two balconies per floor on the front
    const aFront = facade(21, 5, 9), aSide = facade(22, 3, 9);
    add(box(2.0, 3.6, 1.4), faces(aFront, aSide), -0.5, 2.25, -0.5, { receive: true });
    for (let i = 1; i <= 8; i++) {
      const y = 0.45 + i * 0.4;
      [-1.0, 0.0].forEach((x) => {
        add(box(0.85, 0.05, 0.32), slabMat, x, y, 0.36);
        add(box(0.85, 0.16, 0.02), railMat, x, y + 0.105, 0.51, { cast: false });
      });
    }
    add(box(2.08, 0.07, 1.48), slabMat, -0.5, 4.085, -0.5);

    // Roof pergola and lift core
    [[-1.25, -0.95], [-0.25, -0.95], [-1.25, -0.1], [-0.25, -0.1]].forEach(([x, z]) => add(new THREE.CylinderGeometry(0.025, 0.025, 0.32, 6), woodMat, x, 4.28, z));
    for (let i = 0; i < 6; i++) add(box(1.1, 0.03, 0.05), woodMat, -0.75, 4.45, -0.95 + i * 0.17);
    add(box(0.45, 0.36, 0.45), slabMat, 0.15, 4.3, -0.85);
    add(box(0.9, 0.06, 0.25), roofGreen, -0.75, 4.15, 0.08);

    // Tower B: six floors, stepped down, with a green roof
    const bFront = facade(23, 3, 6), bSide = facade(24, 3, 6);
    add(box(1.4, 2.4, 1.3), faces(bFront, bSide), 1.3, 1.65, -0.75, { receive: true });
    for (let i = 1; i <= 5; i++) {
      const y = 0.45 + i * 0.4;
      add(box(1.2, 0.05, 0.3), slabMat, 1.3, y, 0.05);
      add(box(1.2, 0.16, 0.02), railMat, 1.3, y + 0.105, 0.19, { cast: false });
    }
    add(box(1.46, 0.07, 1.36), slabMat, 1.3, 2.885, -0.75);
    add(box(1.2, 0.05, 1.1), roofGreen, 1.3, 2.94, -0.75, { receive: true });
    [[1.0, -0.5], [1.55, -1.0], [1.6, -0.45]].forEach(([x, z]) => add(new THREE.DodecahedronGeometry(0.12, 0), leafMat, x, 3.04, z));

    // Lobby, canopy and entrance path
    add(box(0.8, 0.45, 0.04), lobbyMat, -0.5, 0.68, 0.22, { cast: false });
    add(box(1.1, 0.05, 0.55), slabMat, -0.5, 0.98, 0.47);
    [-0.98, -0.02].forEach((x) => add(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), darkMat, x, 0.72, 0.7));
    add(box(0.5, 0.02, 2.0), trimMat, -0.5, 0.46, 1.5, { cast: false, receive: true });

    // Pool terrace with loungers
    add(box(2.2, 0.12, 1.8), trimMat, 1.5, 0.5, 1.6, { receive: true });
    add(box(1.8, 0.3, 1.0), trimMat, 1.7, 0.58, 1.9);
    add(new THREE.PlaneGeometry(1.6, 0.8), waterMat, 1.7, 0.735, 1.9, { cast: false }).rotation.x = -Math.PI / 2;
    [0.75, 1.15, 1.55].forEach((x) => add(box(0.22, 0.05, 0.4), woodMat, x, 0.6, 0.95));

    // Cypresses and olive trees
    function cypress(x, z, s) {
      const g = new THREE.Group();
      [
        [new THREE.CylinderGeometry(0.06 * s, 0.08 * s, 0.6 * s, 6), trunkMat, 0.3 * s],
        [new THREE.ConeGeometry(0.35 * s, 1.6 * s, 7), cypressMat, 1.1 * s],
        [new THREE.ConeGeometry(0.28 * s, 1.2 * s, 7), cypressMat, 1.7 * s],
      ].forEach(([geo, mat, py]) => {
        const m = new THREE.Mesh(geo, mat);
        m.position.y = py;
        m.castShadow = true;
        g.add(m);
      });
      g.position.set(x, 0.45, z);
      content.add(g);
    }
    cypress(2.9, -0.3, 1.2);
    cypress(3.0, 0.5, 1.0);
    cypress(-2.3, 0.6, 1.2);
    cypress(-2.6, -0.4, 1.0);
    cypress(-1.9, -2.0, 1.25);
    const puffGeo = new THREE.DodecahedronGeometry(0.55, 1);
    function olive(x, z) {
      const g = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.9, 7), trunkMat);
      trunk.position.y = 0.45;
      trunk.castShadow = true;
      g.add(trunk);
      [[1, -0.15, 1.0, 0], [0.8, 0.3, 1.15, 0.15], [0.7, 0, 1.3, -0.2]].forEach(([s, px, py, pz]) => {
        const p = new THREE.Mesh(puffGeo, leafMat);
        p.scale.setScalar(s);
        p.position.set(px, py, pz);
        p.castShadow = true;
        g.add(p);
      });
      g.position.set(x, 0.45, z);
      content.add(g);
    }
    olive(-2.2, 1.7);
    olive(0.6, 2.6);

    const lights = addLights(content, [
      [0xffa834, 2.2, 5, -0.5, 0.8, 0.9],
      [0xff9922, 1.6, 5, -0.5, 2.4, 0.9],
    ]);

    return { group: sideGroup, lights, glowMats: [aFront, aSide, bFront, bSide, lobbyMat] };
  }

  /* ---------------------------------------------------------------- */
  /* South plateau: Commercial, a skyscraper over a podium of shops    */
  /* ---------------------------------------------------------------- */
  function buildSkyscraper(env) {
    const plazaMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: pavingTexture(), roughness: 0.85 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xdcd8cf, map: stoneTexture(), roughness: 0.7 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0xb9c0c7, roughness: 0.35, metalness: 0.6, envMap: env, envMapIntensity: 0.8 });
    const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x2d3238, roughness: 0.5, metalness: 0.5, envMap: env, envMapIntensity: 0.5 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x5b6168, roughness: 0.8 });
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x4f6b45, roughness: 0.85, flatShading: true });
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3b2e, roughness: 0.9 });
    const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x2a2c2f, roughness: 0.95 });
    const waterMat = new THREE.MeshStandardMaterial({ color: 0x3aa6b9, roughness: 0.1, metalness: 0.2, envMap: env, envMapIntensity: 0.7 });
    const shopMat = new THREE.MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffb860, emissiveIntensity: 0.7, roughness: 0.2 });
    const signMat = new THREE.MeshStandardMaterial({ color: 0xfff6e6, emissive: 0xfff1d6, emissiveIntensity: 0.6 });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffd9a0, emissiveIntensity: 0.8 });

    const glass = (opts) => {
      const { map, emissiveMap } = curtainWall(opts);
      return new THREE.MeshStandardMaterial({
        map, emissiveMap, emissive: 0xffffff, emissiveIntensity: 0.4,
        roughness: 0.22, metalness: 0.35, envMap: env, envMapIntensity: 0.9,
      });
    };
    const shaft1Glass = glass({ seed: 3, top: '#5a7790', bottom: '#22303d', lit: '#ffd9a0', chance: 0.3, cols: 6, rows: 16 });
    const shaft2Glass = glass({ seed: 4, top: '#607f98', bottom: '#2a3946', lit: '#ffd9a0', chance: 0.32, cols: 5, rows: 12 });
    const shaft3Glass = glass({ seed: 6, top: '#6886a0', bottom: '#30404e', lit: '#cfe6ff', chance: 0.4, cols: 4, rows: 6 });
    const crownGlass = glass({ seed: 5, top: '#9cc6e6', bottom: '#41586c', lit: '#e6f3ff', chance: 0.7, cols: 4, rows: 2 });

    const { sideGroup, content, add, box } = makePlateau(plazaMat, 0.72);
    const glassBox = (g) => [g, g, roofMat, roofMat, g, g];

    // Podium: two storeys of shops
    add(box(3.6, 1.0, 2.6), stoneMat, 0, 0.95, -0.3, { receive: true });
    const awningCols = [0xb4532a, 0x3f6a86, 0xd9a55b, 0x4f6b45, 0x2d3238];
    [-1.4, -0.7, 0, 0.7, 1.4].forEach((x, i) => {
      add(box(0.56, 0.5, 0.03), shopMat, x, 0.76, 1.015, { cast: false });
      const awning = add(box(0.6, 0.035, 0.24), new THREE.MeshStandardMaterial({ color: awningCols[i], roughness: 0.6 }), x, 1.06, 1.12);
      awning.rotation.x = 0.28;
      add(box(0.36, 0.06, 0.02), signMat, x, 1.17, 1.01, { cast: false });
    });
    [-1.1, -0.3, 0.5].forEach((z) => {
      add(box(0.03, 0.5, 0.6), shopMat, 1.815, 0.76, z, { cast: false });
      add(box(0.03, 0.5, 0.6), shopMat, -1.815, 0.76, z, { cast: false });
    });
    add(box(3.4, 0.16, 0.03), shopMat, 0, 1.33, 1.015, { cast: false });
    add(box(3.4, 0.04, 0.45), greenMat, 0, 1.47, 0.72, { cast: false, receive: true });
    [-1.5, -0.9, 0.9, 1.5].forEach((x, i) => add(new THREE.DodecahedronGeometry(0.11, 0), greenMat, x, 1.56, 0.68 + (i % 2) * 0.1));

    // Skyscraper: three stepped shafts, crown and spire
    const shafts = [
      [1.7, 3.0, 1.45, shaft1Glass],
      [1.42, 2.2, 4.45, shaft2Glass],
      [1.1, 1.2, 6.65, shaft3Glass],
    ];
    shafts.forEach(([w, h, base, mat]) => {
      add(box(w, h, w), glassBox(mat), 0, base + h / 2, -0.4, { receive: true });
      for (let y = base + 0.4; y < base + h - 0.05; y += 0.4) add(box(w + 0.04, 0.025, w + 0.04), metalMat, 0, y, -0.4, { cast: false });
      const o = w / 2;
      [[-o, -o], [o, -o], [-o, o], [o, o]].forEach(([dx, dz]) => add(box(0.06, h, 0.06), metalMat, dx, base + h / 2, -0.4 + dz));
      add(box(w + 0.08, 0.06, w + 0.08), darkMetalMat, 0, base + h, -0.4); // setback ledge
    });
    add(box(0.8, 0.4, 0.8), glassBox(crownGlass), 0, 8.05, -0.4);
    add(box(0.86, 0.05, 0.86), darkMetalMat, 0, 8.27, -0.4);
    add(new THREE.CylinderGeometry(0.02, 0.06, 0.8, 8), metalMat, 0, 8.68, -0.4);
    const beacon = add(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff3b30 }), 0, 9.1, -0.4, { cast: false });

    // Arrival lane with cars
    add(box(3.0, 0.03, 0.45), asphaltMat, -0.3, 0.465, 1.55, { cast: false, receive: true });
    [[-1.3, 0xf2f0eb], [-0.5, 0x23272c], [0.4, 0xb4532a]].forEach(([x, col]) => {
      const m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.35, metalness: 0.4, envMap: env, envMapIntensity: 0.6 });
      add(box(0.4, 0.12, 0.19), m, x, 0.54, 1.55);
      add(box(0.22, 0.09, 0.17), darkMetalMat, x - 0.02, 0.64, 1.55);
    });

    // Fountain court
    add(new THREE.CylinderGeometry(0.45, 0.5, 0.14, 24), stoneMat, 2.0, 0.52, 1.6, { receive: true });
    add(new THREE.CylinderGeometry(0.4, 0.4, 0.02, 24), waterMat, 2.0, 0.585, 1.6, { cast: false });
    add(new THREE.CylinderGeometry(0.025, 0.05, 0.3, 8), waterMat, 2.0, 0.73, 1.6, { cast: false });

    // Shade trees and street lamps
    const crown = new THREE.IcosahedronGeometry(0.3, 0);
    const trunkGeo = new THREE.CylinderGeometry(0.04, 0.05, 0.4, 6);
    [[-2.5, 0.9], [-2.2, 2.0], [-1.0, 2.5], [0.6, 2.6], [2.6, 0.4], [2.5, -1.5], [-2.6, -1.1], [-1.0, -2.4], [0.8, -2.4]].forEach(([x, z], i) => {
      add(trunkGeo, trunkMat, x, 0.65, z);
      add(crown, greenMat, x, 0.98, z).scale.setScalar(0.9 + (i % 3) * 0.12);
    });
    const poleGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.5, 6);
    const lampGeo = new THREE.SphereGeometry(0.045, 10, 8);
    [-1.6, -0.6, 0.4].forEach((x) => {
      add(poleGeo, darkMetalMat, x, 0.7, 1.22);
      add(lampGeo, lampMat, x, 0.97, 1.22, { cast: false });
    });

    const lights = addLights(content, [
      [0xffc27a, 2.4, 5, 0, 0.8, 1.6],
      [0xdfeaff, 1.4, 6, 0, 3.5, 0.8],
      [0xcfe0ff, 1.2, 4, 0, 8.1, 0.2],
    ]);

    return {
      group: sideGroup, lights, beacon,
      glowMats: [shaft1Glass, shaft2Glass, shaft3Glass, crownGlass, shopMat, signMat, lampMat],
    };
  }

  /* ---------------------------------------------------------------- */
  /* Lighting presets                                                  */
  /* ---------------------------------------------------------------- */
  const LIGHTING = {
    golden: { amb: [0xffeedd, 0.65], hemi: [0xb1e1ff, 0x3d352e, 0.75], sun: [0xffdfa4, 2.2, [8, 12, 6]], rim: [0xffb066, 1.4], interior: 1, glow: 0.55, ring: 0.25 },
    sunset: { amb: [0x7a4430, 0.55], hemi: [0xff7744, 0x2d1a15, 0.75], sun: [0xff6622, 2.6, [10, 4, 3]], rim: [0xffbb55, 2.0], interior: 1.5, glow: 0.9, ring: 0.45 },
    twilight: { amb: [0x404860, 0.4], hemi: [0x445a80, 0x181c24, 0.95], sun: [0x6070a0, 0.8, [-6, 8, -6]], rim: [0x5599ff, 2.2], interior: 2.1, glow: 1.5, ring: 0.7 },
  };

  /* ---------------------------------------------------------------- */
  /* Procedural breeze (Web Audio pink noise)                          */
  /* ---------------------------------------------------------------- */
  class Ambiance {
    constructor() { this.ctx = null; this.gain = null; this.playing = false; }

    init() {
      if (this.ctx) return;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.gain = this.ctx.createGain();
      this.gain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      this.gain.connect(this.ctx.destination);
      const size = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, size, this.ctx.sampleRate);
      const out = buffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < size; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
        b6 = white * 0.115926;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(320, this.ctx.currentTime);
      src.connect(filter);
      filter.connect(this.gain);
      src.start();
    }

    toggle() {
      this.init();
      if (!this.ctx || !this.gain) return false;
      if (this.ctx.state === 'suspended') this.ctx.resume();
      const now = this.ctx.currentTime;
      this.gain.gain.cancelScheduledValues(now);
      this.gain.gain.setValueAtTime(Math.max(this.gain.gain.value, 0.0001), now);
      this.playing = !this.playing;
      this.gain.gain.linearRampToValueAtTime(this.playing ? 0.18 : 0.0001, now + (this.playing ? 0.6 : 0.4));
      return this.playing;
    }
  }

  /* ---------------------------------------------------------------- */
  /* Controller                                                        */
  /* ---------------------------------------------------------------- */
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function init() {
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch (e) {
      root.classList.add('is-static');
      return;
    }

    let width = root.clientWidth;
    let height = root.clientHeight;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 120);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    const env = makeEnvironment(renderer);

    /* --- world ---------------------------------------------------- */
    const floater = new THREE.Group();   // bobbing + flip lift
    const world = new THREE.Group();     // rotates on flip
    floater.add(world);
    scene.add(floater);

    world.add(buildBody());

    const ringMat = new THREE.MeshStandardMaterial({ color: 0xd9a55b, metalness: 0.9, roughness: 0.28, emissive: 0x7a4a14, emissiveIntensity: 0.25, envMap: env, envMapIntensity: 1.2 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R + 0.34, 0.05, 10, 200), ringMat);
    ring.rotation.x = Math.PI / 2;
    world.add(ring);

    const retail = buildApartments(env);
    retail.group.position.y = C;
    world.add(retail.group);

    const commercial = buildSkyscraper(env);
    commercial.group.position.y = -C;
    commercial.group.rotation.x = Math.PI;
    world.add(commercial.group);

    // Tag every mesh with the side it belongs to, for click-through.
    retail.group.traverse((o) => { o.userData.side = 'retail'; });
    commercial.group.traverse((o) => { o.userData.side = 'commercial'; });

    // Golden motes
    const COUNT = 120;
    const pPos = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 3.8 + Math.random() * 3.5;
      pPos[i * 3] = Math.cos(a) * r;
      pPos[i * 3 + 1] = Math.random() * 16 - 7;
      pPos[i * 3 + 2] = Math.sin(a) * r;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({
      color: 0xffd580, size: 0.08, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    floater.add(particles);

    // Lights
    const ambient = new THREE.AmbientLight(0xffeedd, 0.65);
    const hemi = new THREE.HemisphereLight(0xb1e1ff, 0x3d352e, 0.75);
    const sun = new THREE.DirectionalLight(0xffdfa4, 2.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { near: 1, far: 50, left: -10, right: 10, top: 11, bottom: -9 });
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    const rim = new THREE.DirectionalLight(0xffb066, 1.4);
    rim.position.set(-10, 4, -8);
    scene.add(ambient, hemi, sun, rim);

    /* --- camera rig ------------------------------------------------ */
    // Each side has its own home framing so its building clears the header,
    // switch and hint. The skyscraper is much taller, so the camera aims
    // higher and lets the bottom of the sphere fall out of frame.
    const HOME_DIR = new THREE.Vector3(7.2, 4.6, 9.8).normalize();
    const HOME_TARGET = { retail: new THREE.Vector3(0, 2.3, 0), commercial: new THREE.Vector3(0, 5.2, 0) };
    const HOME_DIST = { retail: 15, commercial: 16 };
    const homeDistance = () => Math.max(HOME_DIST[side], 4.4 / (Math.tan(THREE.MathUtils.degToRad(21)) * (width / height)));
    const homeTarget = () => HOME_TARGET[side];
    const homePos = () => HOME_DIR.clone().multiplyScalar(homeDistance()).add(homeTarget());

    // On narrow screens the headline covers the lower half, so the render
    // window is shifted to lift the model toward the switch.
    function frameView() {
      const shift = width < 720 ? Math.round(height * 0.1) : 0;
      if (shift) camera.setViewOffset(width, height, 0, shift, width, height);
      else camera.clearViewOffset();
    }
    frameView();

    const lookAt = homeTarget().clone();
    const lookTarget = homeTarget().clone();
    const camTarget = homePos();
    const offset = new THREE.Vector3().subVectors(camTarget, lookAt);
    const spherical = new THREE.Spherical().setFromVector3(offset);
    camera.position.copy(camTarget);
    let transitioning = false;
    let zoomed = false;

    let hovered = false;
    let pointerDown = false;
    let engaged = false; // wheel zooms only after a click into the scene
    let prevX = 0, prevY = 0;
    let downX = 0, downY = 0, downT = 0, dragged = false;

    const flip = { active: false, pending: false, start: 0, from: 0 };

    root.classList.add('is-3d');

    /* --- flip ------------------------------------------------------ */
    function goHome() {
      camTarget.copy(homePos());
      lookTarget.copy(homeTarget());
      transitioning = true;
      zoomed = false;
    }
    function flipTo() {
      goHome();
      flip.from = world.rotation.x;
      if (REDUCE_MOTION) {
        world.rotation.x = side === 'retail' ? 0 : Math.PI;
        return;
      }
      flip.pending = true; // starts on the next rendered frame
      root.classList.add('is-flipping');
    }
    scene3d = { flipTo, isFlipping: () => flip.active || flip.pending };
    world.rotation.x = side === 'retail' ? 0 : Math.PI;

    /* --- lighting -------------------------------------------------- */
    function setLighting(mode) {
      const p = LIGHTING[mode];
      if (!p) return;
      ambient.color.setHex(p.amb[0]);
      ambient.intensity = p.amb[1];
      hemi.color.setHex(p.hemi[0]);
      hemi.groundColor.setHex(p.hemi[1]);
      hemi.intensity = p.hemi[2];
      sun.color.setHex(p.sun[0]);
      sun.intensity = p.sun[1];
      sun.position.set(...p.sun[2]);
      rim.color.setHex(p.rim[0]);
      rim.intensity = p.rim[1];
      [retail, commercial].forEach((d) => {
        d.lights.forEach((l) => {
          if (l.userData.base === undefined) l.userData.base = l.intensity;
          l.intensity = l.userData.base * p.interior;
        });
        d.glowMats.forEach((m) => {
          if (m.userData.base === undefined) m.userData.base = m.emissiveIntensity;
          m.emissiveIntensity = m.userData.base * (p.glow / 0.55);
        });
      });
      ringMat.userData.base = p.ring;
      ringMat.emissiveIntensity = p.ring;
      root.dataset.lighting = mode;
      lightingBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.hero3dLighting === mode)));
    }
    lightingBtns.forEach((b) => b.addEventListener('click', () => setLighting(b.dataset.hero3dLighting)));
    setLighting(root.dataset.lighting || 'golden');

    /* --- audio ----------------------------------------------------- */
    let ambiance = null;
    function paintAudio(on) {
      if (!audioBtn) return;
      audioBtn.innerHTML = on ? ICON.volumeOn : ICON.volumeOff;
      audioBtn.setAttribute('aria-label', on ? 'Mute ambient breeze' : 'Play ambient breeze');
      audioBtn.setAttribute('aria-pressed', String(on));
    }
    if (audioBtn) {
      paintAudio(false);
      audioBtn.addEventListener('click', () => {
        ambiance = ambiance || new Ambiance();
        paintAudio(ambiance.toggle());
      });
    }

    /* --- picking: which side's building is under the pointer ------- */
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    function sideAt(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const hit = raycaster.intersectObject(world, true)[0];
      if (!hit) return null;
      return hit.object.userData.side || side; // the sphere itself counts as the side on top
    }

    let hoverSide = null;
    let pendingHover = null;
    function paintHover(next, x, y) {
      hoverSide = next;
      root.classList.toggle('is-over-model', !!next);
      if (!tip) return;
      if (!next) {
        tip.hidden = true;
        return;
      }
      tip.textContent = `Open ${SIDES[next].label} listings`;
      tip.hidden = false;
      const rect = root.getBoundingClientRect();
      tip.style.transform = `translate(${(x - rect.left + 16).toFixed(0)}px, ${(y - rect.top + 18).toFixed(0)}px)`;
    }

    /* --- pointer: orbit, hover, click-through ---------------------- */
    root.addEventListener('mouseenter', () => { hovered = true; });
    root.addEventListener('mouseleave', () => { hovered = false; engaged = false; pendingHover = null; paintHover(null); });
    root.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.target.closest('button, a, input')) return;
      pointerDown = true;
      engaged = true;
      dragged = false;
      prevX = downX = e.clientX;
      prevY = downY = e.clientY;
      downT = performance.now();
      root.classList.add('is-dragging');
    });
    window.addEventListener('pointermove', (e) => {
      if (!pointerDown) {
        if (e.pointerType === 'mouse' && !e.target.closest('button, a') && root.contains(e.target)) pendingHover = [e.clientX, e.clientY];
        else if (hoverSide) { pendingHover = null; paintHover(null); }
        return;
      }
      const dx = e.clientX - prevX;
      const dy = e.clientY - prevY;
      prevX = e.clientX;
      prevY = e.clientY;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) dragged = true;
      if (!dragged) return;
      if (hoverSide) paintHover(null);
      spherical.theta -= dx * 0.007;
      // Allow dipping a little below the equator to peek at the underside.
      spherical.phi = THREE.MathUtils.clamp(spherical.phi - dy * 0.007, 0.15, 1.95);
      transitioning = false;
    });
    const release = (e) => {
      if (!pointerDown) return;
      pointerDown = false;
      root.classList.remove('is-dragging');
      // A tap or short click on a building opens that side's listings.
      if (e && e.type === 'pointerup' && !dragged && performance.now() - downT < 600 && !flip.active && !flip.pending) {
        const hit = sideAt(e.clientX, e.clientY);
        if (hit) window.location.href = SIDES[hit].href;
      }
    };
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    root.addEventListener('wheel', (e) => {
      // Let the page scroll past the hero until the visitor clicks into it.
      if (!engaged) return;
      e.preventDefault();
      spherical.radius = THREE.MathUtils.clamp(spherical.radius + e.deltaY * 0.01, 7, 26);
      transitioning = false;
      zoomed = true;
    }, { passive: false });

    /* --- resize ---------------------------------------------------- */
    new ResizeObserver(() => {
      width = root.clientWidth;
      height = root.clientHeight;
      if (!width || !height) return;
      camera.aspect = width / height;
      frameView(); // also updates the projection matrix
      renderer.setSize(width, height, false);
      if (!zoomed && !transitioning) spherical.radius = homeDistance();
    }).observe(root);

    /* --- loop ------------------------------------------------------ */
    let raf = 0;
    let last = 0;

    function frame(now) {
      raf = requestAnimationFrame(frame);
      const delta = Math.min(0.1, (now - last) / 1000);
      last = now;

      // Flip
      let lift = 0;
      if (flip.pending) {
        flip.pending = false;
        flip.active = true;
        flip.start = now;
      }
      if (flip.active) {
        const t = Math.min(1, (now - flip.start) / FLIP_MS);
        world.rotation.x = flip.from + Math.PI * ease(t);
        lift = Math.sin(Math.PI * t);
        if (t >= 1) {
          flip.active = false;
          world.rotation.x = side === 'retail' ? 0 : Math.PI;
          root.classList.remove('is-flipping');
        }
      }
      ringMat.emissiveIntensity = (ringMat.userData.base || 0.25) + lift * 2.2;

      if (!REDUCE_MOTION) {
        floater.position.y = Math.sin(now * 0.0012) * 0.12 + lift * 0.7;
        floater.rotation.z = Math.sin(now * 0.0008) * 0.015;
      }
      if (!REDUCE_MOTION && !pointerDown && !hovered && !transitioning) {
        spherical.theta += delta * 0.12;
      }
      commercial.beacon.visible = Math.floor(now / 700) % 2 === 0;

      const pp = particles.geometry.attributes.position;
      for (let i = 0; i < pp.count; i++) {
        let y = pp.getY(i) + delta * 0.25;
        if (y > 9) y = -7;
        pp.setY(i, y);
      }
      pp.needsUpdate = true;

      if (transitioning) {
        camera.position.lerp(camTarget, 0.06);
        lookAt.lerp(lookTarget, 0.06);
        // Keep the orbit sphere relative to the look-at point so dragging
        // after a transition continues smoothly instead of jumping.
        spherical.setFromVector3(offset.subVectors(camera.position, lookAt));
        if (camera.position.distanceTo(camTarget) < 0.08 && lookAt.distanceTo(lookTarget) < 0.08) transitioning = false;
      } else {
        camera.position.setFromSpherical(spherical).add(lookAt);
      }
      camera.lookAt(lookAt);
      renderer.render(scene, camera);

      // One hover pick per frame at most.
      if (pendingHover) {
        const [x, y] = pendingHover;
        pendingHover = null;
        paintHover(flip.active ? null : sideAt(x, y), x, y);
      }
    }

    // Render only while the hero is on screen and the tab is visible.
    let onScreen = true;
    function sync() {
      const run = onScreen && !document.hidden;
      if (run && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      } else if (!run && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    }
    new IntersectionObserver((entries) => {
      onScreen = entries[0].isIntersecting;
      sync();
    }).observe(root);
    document.addEventListener('visibilitychange', sync);
    sync();
  }

  init();
})();
