import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { Muxer, ArrayBufferTarget } from 'https://cdn.jsdelivr.net/npm/mp4-muxer@5.2.2/build/mp4-muxer.mjs';

// ============================================================================
// 1. PROCEDURAL PBR TEXTURES & TOONKIT (TK) PRO 3D ENGINE
// ============================================================================
const textureCache = new Map();

function getProceduralTexture(kind, baseHex = '#d6b87c') {
  const key = `${kind}:${baseHex}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  if (kind === 'stone') {
    for (let i = 0; i < 3800; i++) {
      const x = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1 * 512;
      const y = ((Math.sin(i * 78.233) * 43758.5453) % 1 + 1) % 1 * 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.09)' : 'rgba(255,255,255,0.08)';
      ctx.fillRect(x, y, 4, 4);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.32)';
    ctx.lineWidth = 4;
    for (let r = 0; r < 8; r++) {
      const y = r * 64;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(512, y); ctx.stroke();
      for (let x = (r % 2) * 64; x < 512; x += 128) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 64); ctx.stroke();
      }
    }
  } else if (kind === 'wood') {
    for (let i = 0; i < 150; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(0, (i / 150) * 512, 512, 3);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.38)';
    ctx.lineWidth = 3;
    for (let p = 0; p < 512; p += 64) {
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(512, p); ctx.stroke();
    }
  } else if (kind === 'grid') {
    ctx.fillStyle = '#0d1322';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 512; i += 32) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(512, i); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(0, 0, 512, 512);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(kind === 'grid' ? 14 : 2, kind === 'grid' ? 14 : 2);
  textureCache.set(key, tex);
  return tex;
}

const TK = {
  v3(v, y = 0, z = 0) {
    if (v instanceof THREE.Vector3) return v.clone();
    if (Array.isArray(v)) return new THREE.Vector3(v[0] || 0, v[1] || 0, v[2] || 0);
    return new THREE.Vector3(Number(v) || 0, y, z);
  },
  clamp(v, min = 0, max = 1) { return Math.min(max, Math.max(min, v)); },
  lerp(a, b, t) { return a + (b - a) * TK.clamp(t, 0, 1); },
  easeOut(t) { const x = TK.clamp(t); return 1 - Math.pow(1 - x, 3); },
  easeInOut(t) { const x = TK.clamp(t); return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; },
  elastic(t) {
    const x = TK.clamp(t);
    return (x === 0 || x === 1) ? x : Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
  },

  mat: {
    stone(color = '#d9b372') {
      const tex = getProceduralTexture('stone', color);
      return new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.04, roughness: 0.78, metalness: 0.05 });
    },
    wood(color = '#8b5a2b') {
      const tex = getProceduralTexture('wood', color);
      return new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.03, roughness: 0.72, metalness: 0.05 });
    },
    metal(color = '#94a3b8', roughness = 0.28) {
      return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.82 });
    },
    gold(color = '#facc15') {
      return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.15, roughness: 0.18, metalness: 0.92 });
    },
    solid(color = '#e2e8f0', roughness = 0.45) {
      return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.1 });
    },
    glass(color = '#38bdf8', opacity = 0.24) {
      return new THREE.MeshPhysicalMaterial({ color, transparent: true, opacity, roughness: 0.1, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide });
    },
    glow(color = '#f97316', intensity = 1.2) {
      return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.2 });
    }
  },

  mesh: {
    shadow(m) {
      m.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } });
      return m;
    },
    box(w, h, d, mat, pos) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat || TK.mat.solid());
      if (pos) m.position.copy(TK.v3(pos));
      return TK.mesh.shadow(m);
    },
    cyl(rTop, rBot, h, mat, pos, segs = 24) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, segs), mat || TK.mat.solid());
      if (pos) m.position.copy(TK.v3(pos));
      return TK.mesh.shadow(m);
    },
    cone(r, h, mat, pos, segs = 24) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, segs), mat || TK.mat.solid());
      if (pos) m.position.copy(TK.v3(pos));
      return TK.mesh.shadow(m);
    },
    sphere(r, mat, pos, segs = 28) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, segs, segs), mat || TK.mat.solid());
      if (pos) m.position.copy(TK.v3(pos));
      return TK.mesh.shadow(m);
    },
    arch(w = 3.2, h = 4.0, d = 1.0, mat, pos) {
      const g = new THREE.Group(), m = mat || TK.mat.stone(), pw = w * 0.24;
      g.add(TK.mesh.box(pw, h * 0.65, d, m, [-w / 2 + pw / 2, h * 0.325, 0]));
      g.add(TK.mesh.box(pw, h * 0.65, d, m, [w / 2 - pw / 2, h * 0.325, 0]));
      const ring = new THREE.Mesh(new THREE.TorusGeometry((w - pw) / 2, pw * 0.55, 12, 24, Math.PI), m);
      ring.position.y = h * 0.65;
      g.add(TK.mesh.shadow(ring));
      if (pos) g.position.copy(TK.v3(pos));
      return g;
    },
    dome(r = 2.5, mat, pos, cutHalf = false) {
      const geo = new THREE.SphereGeometry(r, 28, 20, 0, cutHalf ? Math.PI : Math.PI * 2, 0, Math.PI / 2);
      const m = new THREE.Mesh(geo, mat || TK.mat.stone());
      if (pos) m.position.copy(TK.v3(pos));
      return TK.mesh.shadow(m);
    },
    column(r = 0.35, h = 3.6, mat, pos) {
      const g = new THREE.Group(), m = mat || TK.mat.stone('#f1f5f9');
      g.add(TK.mesh.box(r * 2.6, h * 0.08, r * 2.6, m, [0, h * 0.04, 0]));
      g.add(TK.mesh.cyl(r * 0.88, r, h * 0.84, m, [0, h * 0.5, 0], 16));
      g.add(TK.mesh.box(r * 2.8, h * 0.08, r * 2.8, m, [0, h * 0.96, 0]));
      if (pos) g.position.copy(TK.v3(pos));
      return g;
    },
    gear(r = 1.2, teeth = 12, thickness = 0.3, mat, pos) {
      const g = new THREE.Group(), m = mat || TK.mat.metal();
      g.add(TK.mesh.cyl(r * 0.85, r * 0.85, thickness, m, [0, 0, 0], 24).rotateX(Math.PI / 2));
      for (let i = 0; i < teeth; i++) {
        const a = (i / teeth) * Math.PI * 2;
        const tooth = TK.mesh.box(r * 0.25, r * 0.28, thickness * 0.95, m, [Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92, 0]);
        tooth.rotation.z = a - Math.PI / 2;
        g.add(tooth);
      }
      if (pos) g.position.copy(TK.v3(pos));
      return g;
    },
    boatHull(len = 7.0, w = 2.2, h = 1.2, mat, pos) {
      const g = new THREE.Group(), m = mat || TK.mat.wood('#6b4226');
      const mid = TK.mesh.cyl(w / 2, w * 0.3, len * 0.65, m, [0, h / 2, 0], 16);
      mid.rotation.z = Math.PI / 2; mid.scale.set(1, 1, 0.65);
      const bow = TK.mesh.cone(w * 0.35, len * 0.28, m, [len * 0.42, h * 0.6, 0], 12);
      bow.rotation.z = -Math.PI / 2.3;
      const stern = TK.mesh.cone(w * 0.35, len * 0.28, m, [-len * 0.42, h * 0.6, 0], 12);
      stern.rotation.z = Math.PI / 2.3;
      g.add(mid, bow, stern);
      if (pos) g.position.copy(TK.v3(pos));
      return g;
    },
    human(color = '#38bdf8', scale = 1, hasShield = false) {
      const g = new THREE.Group();
      const bodyMat = TK.mat.solid(color, 0.4), skinMat = TK.mat.solid('#f1c27d', 0.5);
      const legL = TK.mesh.cyl(0.09, 0.08, 0.65, bodyMat, [-0.12, 0.32, 0], 10);
      const legR = TK.mesh.cyl(0.09, 0.08, 0.65, bodyMat, [0.12, 0.32, 0], 10);
      const torso = TK.mesh.box(0.42, 0.62, 0.24, bodyMat, [0, 0.92, 0]);
      const head = TK.mesh.sphere(0.19, skinMat, [0, 1.44, 0], 14);
      const armL = TK.mesh.cyl(0.07, 0.06, 0.55, skinMat, [-0.29, 0.92, 0], 10);
      const armR = TK.mesh.cyl(0.07, 0.06, 0.55, skinMat, [0.29, 0.92, 0], 10);
      g.add(legL, legR, torso, head, armL, armR);
      if (hasShield) {
        const helmet = TK.mesh.cone(0.22, 0.28, TK.mat.gold('#d97706'), [0, 1.62, 0], 12);
        const shield = TK.mesh.cyl(0.34, 0.34, 0.06, TK.mat.gold('#b45309'), [-0.36, 0.92, 0.15], 18);
        shield.rotation.x = Math.PI / 2;
        const spear = TK.mesh.cyl(0.025, 0.025, 1.9, TK.mat.wood(), [0.36, 1.1, 0.1], 8);
        g.add(helmet, shield, spear);
      }
      g.scale.setScalar(scale);
      g.userData.walk = (t, speed = 6) => {
        legL.rotation.x = Math.sin(t * speed) * 0.45;
        legR.rotation.x = -Math.sin(t * speed) * 0.45;
        armL.rotation.x = -Math.sin(t * speed) * 0.35;
        armR.rotation.x = Math.sin(t * speed) * 0.35;
      };
      return g;
    },
    palmTree(scale = 1) {
      const g = new THREE.Group();
      const trunk = TK.mesh.cyl(0.14, 0.24, 2.6, TK.mat.wood('#784b23'), [0, 1.3, 0], 10);
      trunk.rotation.z = 0.08;
      g.add(trunk);
      const leafMat = TK.mat.solid('#15803d', 0.6);
      for (let i = 0; i < 6; i++) {
        const leaf = TK.mesh.box(1.3, 0.06, 0.32, leafMat, [0, 2.55, 0]);
        leaf.rotation.y = (i * Math.PI) / 3; leaf.rotation.z = -0.35;
        leaf.position.x = Math.cos((i * Math.PI) / 3) * 0.55;
        leaf.position.z = Math.sin((i * Math.PI) / 3) * 0.55;
        g.add(leaf);
      }
      g.scale.setScalar(scale);
      return g;
    }
  },

  prefab: {
    pyramid(opts = {}) {
      const layers = opts.layers || 11, blockH = opts.blockH || 0.46, blockW = opts.blockW || 0.72;
      const g = new THREE.Group(), blocks = [];
      for (let y = 0; y < layers; y++) {
        const side = layers - y;
        for (let ix = 0; ix < side; ix++) {
          for (let iz = 0; iz < side; iz++) {
            if (ix === 0 || ix === side - 1 || iz === 0 || iz === side - 1 || y >= layers - 3) {
              blocks.push({
                px: (ix - (side - 1) / 2) * blockW,
                py: y * blockH + blockH / 2,
                pz: (iz - (side - 1) / 2) * blockW
              });
            }
          }
        }
      }
      const inst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(blockW * 0.96, blockH * 0.94, blockW * 0.96),
        TK.mat.stone(opts.color || '#dfb873'),
        blocks.length
      );
      inst.castShadow = true; inst.receiveShadow = true;
      g.add(inst);
      const capstone = TK.mesh.cone(0.62, 0.75, TK.mat.gold('#facc15'), [0, layers * blockH + 0.35, 0], 4);
      capstone.rotation.y = Math.PI / 4;
      g.add(capstone);
      const dummy = new THREE.Object3D();
      g.userData.animateStack = (p) => {
        const sp = TK.clamp(p / 0.82);
        blocks.forEach((b, i) => {
          const bp = TK.easeOut((sp - (i / blocks.length) * 0.78) / 0.22);
          dummy.position.set(b.px, b.py + (1 - bp) * 5.2, b.pz);
          dummy.scale.setScalar(bp > 0.01 ? 1 : 0.0001);
          dummy.updateMatrix();
          inst.setMatrixAt(i, dummy.matrix);
        });
        inst.instanceMatrix.needsUpdate = true;
        const capP = TK.easeOut((p - 0.78) / 0.14);
        capstone.visible = capP > 0.01;
        capstone.position.y = (layers * blockH + 0.35) + (1 - capP) * 5.5;
      };
      g.userData.animateStack(1);
      return g;
    },

    ship(opts = {}) {
      const g = new THREE.Group(), len = opts.length || 7.2;
      const wood = TK.mat.wood(opts.color || '#6b4226');
      g.add(TK.mesh.boatHull(len, 2.2, 1.2, wood, [0, 0.3, 0]));
      g.add(TK.mesh.cyl(0.11, 0.14, 4.8, wood, [0, 2.7, 0], 12));
      g.add(TK.mesh.box(0.12, 2.7, 2.9, TK.mat.solid(opts.sailColor || '#dc2626', 0.6), [0.22, 3.1, 0]));
      const oars = [];
      for (let i = -3; i <= 3; i++) {
        [-0.95, 0.95].forEach(side => {
          g.add(TK.mesh.cyl(0.28, 0.28, 0.06, TK.mat.gold('#f59e0b'), [i * 0.75, 0.95, side], 16).rotateX(Math.PI / 2));
          const oar = TK.mesh.cyl(0.03, 0.04, 2.2, wood, [i * 0.75, 0.75, side * 1.4], 8);
          oar.rotation.x = side > 0 ? 0.95 : -0.95;
          g.add(oar);
          oars.push({ mesh: oar });
        });
      }
      g.userData.animateRow = (t) => {
        g.rotation.z = Math.sin(t * 2.2) * 0.04;
        g.rotation.x = Math.cos(t * 1.8) * 0.03;
        oars.forEach((o, i) => { o.mesh.rotation.z = Math.sin(t * 3.8 + (i % 3) * 0.2) * 0.35; });
      };
      return g;
    },

    castleWall(opts = {}) {
      const g = new THREE.Group(), rows = opts.rows || 8, cols = opts.cols || 8;
      const bw = 0.88, bh = 0.52, bd = 0.75, mat = TK.mat.stone(opts.color || '#cbd5e1'), bricks = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x0 = opts.x ?? 1.5, y0 = r * bh + bh / 2, z0 = (c - (cols - 1) / 2) * bw;
          const dist = Math.hypot(y0 - 2.3, z0);
          const m = TK.mesh.box(bd, bh * 0.95, bw * 0.95, mat, [x0, y0, z0]);
          g.add(m);
          const hit = dist < 2.25, force = Math.max(0, (2.4 - dist) * 4.2);
          bricks.push({
            mesh: m, x0, y0, z0, hit,
            vx: hit ? (2.5 + force * 1.4 + ((r * 7 + c * 13) % 5) * 0.4) : 0,
            vy: hit ? (1.8 + (y0 - 1.5) * 1.6) : 0,
            vz: hit ? (z0 * 1.9) : 0,
            rx: (r % 3 - 1) * 4, rz: (c % 3 - 1) * 5
          });
        }
      }
      g.userData.animateImpact = (p, impactAt = 0.35) => {
        if (p < impactAt) {
          bricks.forEach(b => { b.mesh.position.set(b.x0, b.y0, b.z0); b.mesh.rotation.set(0, 0, 0); });
        } else {
          const dt = (p - impactAt) * 2.8;
          bricks.forEach(b => {
            if (!b.hit) return;
            b.mesh.position.set(b.x0 + b.vx * dt, Math.max(bh / 2, b.y0 + b.vy * dt - 6.8 * dt * dt), b.z0 + b.vz * dt);
            b.mesh.rotation.set(b.rx * dt, b.rz * dt * 0.5, b.rz * dt);
          });
        }
      };
      return g;
    },

    rocket(opts = {}) {
      const g = new THREE.Group();
      const bodyMat = TK.mat.metal(opts.color || '#f8fafc', 0.25), accentMat = TK.mat.solid('#ef4444', 0.35);
      g.add(TK.mesh.cyl(0.68, 0.78, 3.8, bodyMat, [0, 2.2, 0], 24));
      g.add(TK.mesh.cone(0.68, 1.4, accentMat, [0, 4.8, 0], 24));
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        const fin = TK.mesh.box(0.12, 1.1, 0.85, accentMat, [Math.sin(a) * 0.85, 0.85, Math.cos(a) * 0.85]);
        fin.rotation.y = a;
        g.add(fin);
      }
      const flame = TK.mesh.cone(0.55, 1.8, TK.mat.glow('#f97316', 1.6), [0, -0.4, 0], 16);
      flame.rotation.x = Math.PI;
      g.add(flame);
      g.userData.animateLaunch = (localT, p) => {
        g.position.y = Math.pow(p, 2.1) * 6.5;
        flame.scale.y = 0.85 + Math.sin(localT * 35) * 0.25;
      };
      return g;
    }
  },

  fx: {
    fire(pos = [0, 0, 0], scale = 1) {
      const g = new THREE.Group();
      const outer = TK.mesh.cone(0.45 * scale, 1.2 * scale, TK.mat.glow('#f97316', 1.4), [0, 0.6 * scale, 0], 12);
      const inner = TK.mesh.cone(0.25 * scale, 0.8 * scale, TK.mat.glow('#fde047', 1.8), [0, 0.45 * scale, 0], 12);
      g.add(outer, inner);
      g.position.copy(TK.v3(pos));
      g.userData.update = (t) => {
        outer.scale.y = 1 + Math.sin(t * 18) * 0.16;
        inner.scale.y = 1 + Math.cos(t * 23) * 0.2;
      };
      return g;
    },
    crowd(count = 16, radius = 4.8, color = '#f59e0b', scale = 0.35, hasShield = false) {
      const g = new THREE.Group(), people = [];
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const h = TK.mesh.human(i % 2 === 0 ? color : '#e2e8f0', scale, hasShield);
        h.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius);
        h.rotation.y = -a;
        g.add(h);
        people.push(h);
      }
      g.userData.walk = (t) => people.forEach((p, i) => p.userData.walk(t + i * 0.25, 7));
      return g;
    }
  },

  ui: {
    label(text, pos = [0, 4, 0], color = '#facc15', subtext = '', stemHeight = 0) {
      const g = new THREE.Group();
      const c = document.createElement('canvas');
      c.width = 680; c.height = subtext ? 184 : 132;
      const ctx = c.getContext('2d');

      ctx.fillStyle = 'rgba(11, 15, 27, 0.93)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.roundRect(12, 12, c.width - 24, c.height - 24, 24);
      ctx.fill(); ctx.stroke();

      const titleStr = String(text), maxTextW = c.width - 64;
      let titleFont = 44;
      ctx.font = `900 ${titleFont}px system-ui, -apple-system, sans-serif`;
      const mW = ctx.measureText(titleStr).width;
      if (mW > maxTextW) {
        titleFont = Math.max(20, Math.floor(titleFont * (maxTextW / mW)));
        ctx.font = `900 ${titleFont}px system-ui, -apple-system, sans-serif`;
      }
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(titleStr, c.width / 2, subtext ? 64 : c.height / 2 + 2);

      if (subtext) {
        const subStr = String(subtext);
        let subFont = 28;
        ctx.font = `700 ${subFont}px system-ui, -apple-system, sans-serif`;
        const subW = ctx.measureText(subStr).width;
        if (subW > maxTextW) {
          subFont = Math.max(16, Math.floor(subFont * (maxTextW / subW)));
          ctx.font = `700 ${subFont}px system-ui, -apple-system, sans-serif`;
        }
        ctx.fillStyle = color;
        ctx.fillText(subStr, c.width / 2, 126);
      }

      const tex = new THREE.CanvasTexture(c);
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
      const aspect = c.width / c.height;
      sprite.scale.set(0.95 * aspect, 0.95, 1);
      sprite.renderOrder = 999;
      g.add(sprite);

      if (stemHeight > 0) {
        g.add(TK.mesh.cyl(0.03, 0.03, stemHeight, TK.mat.glow(color, 1), [0, -stemHeight / 2 - 0.45, 0], 8));
        g.add(TK.mesh.sphere(0.11, TK.mat.glow(color, 1.5), [0, -stemHeight - 0.45, 0], 10));
      }
      g.position.copy(TK.v3(pos));
      return g;
    },

    dimensionLine(from, to, text = '100M', color = '#facc15') {
      const p1 = TK.v3(from), p2 = TK.v3(to), dir = p2.clone().sub(p1);
      const len = dir.length() || 1, mid = p1.clone().add(p2).multiplyScalar(0.5);
      const g = new THREE.Group(), mat = TK.mat.glow(color, 1.1);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, len, 10), mat);
      bar.position.copy(mid);
      bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      g.add(bar);
      [p1, p2].forEach(pt => {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.07, 0.45), mat);
        cap.position.copy(pt); cap.quaternion.copy(bar.quaternion);
        g.add(cap);
      });
      const badge = TK.ui.label(text, mid.clone().add(new THREE.Vector3(0, 0.35, 0.4)), color);
      badge.scale.setScalar(0.76);
      g.add(badge);
      return g;
    },

    arrow3D(from, to, color = '#38bdf8') {
      const p1 = TK.v3(from), p2 = TK.v3(to), dir = p2.clone().sub(p1);
      const len = Math.max(0.5, dir.length()), g = new THREE.Group(), mat = TK.mat.glow(color, 1.0);
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, len - 0.5, 14), mat);
      shaft.position.y = (len - 0.5) / 2;
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.6, 16), mat);
      head.position.y = len - 0.25;
      g.add(shaft, head);
      g.position.copy(p1);
      g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      return g;
    }
  }
};

// ============================================================================
// 2. UPGRADED MASTER PROMPT (BRAIN-FLOW STORYTELLING + REGION/LANG/DURATION)
// ============================================================================
function buildMasterPrompt(topic, lang, region, durationPref) {
  const cleanTopic = (topic || '').trim();
  const chosenLang = lang || 'Ask me in chat';
  const chosenRegion = region || 'Auto-personalize based on me & my region';
  const chosenDur = durationPref || 'Recommend the best duration for my topic and ask me to confirm';

  const onboardingOrDirect = cleanTopic
    ? `USER SELECTION:
- Topic: "${cleanTopic}"
- Language: ${chosenLang}
- Regional Context: ${chosenRegion}
- Target Duration: ${chosenDur}

ACTION: Start with a 2-line Producer's Note recommending the ideal duration and shot count for "${cleanTopic}" (and why that pacing lets the story breathe). If Language is set to "Ask me in chat", ask me to confirm my preferred language and duration first; otherwise generate the full VOICEOVER SCRIPT and 3D SCENE CODE right now.`
    : `USER PREFERENCES SO FAR:
- Language: ${chosenLang}
- Regional Context: ${chosenRegion}
- Target Duration: ${chosenDur}

ACTION (INTERACTIVE ONBOARDING):
Since I haven't typed my topic yet, greet me in 2 short lines and:
1. Suggest 6 irresistible, high-retention 3D explainer topics tailored to my Region (${chosenRegion}) and what you know about my interests—mixing regional history/engineering marvels (e.g., for Egypt & MENA: Great Pyramid's Hidden Chambers, Raising Ancient Obelisks, Suez Canal Mega-Ships, Saladin's Citadel Siege Defenses, Aswan High Dam) with legendary global machines/wonders (Trojan Horse, Viking Longship, Medieval Trebuchet, Saturn V).
2. Next to each suggested topic, state your **Recommended Duration** (e.g., 35s, 45s, 60s) and the 1-line "Curiosity Hook" that makes it go viral.
3. Ask me to reply with: (a) My chosen topic, (b) My desired language, and (c) My preferred duration.`;

  return `You are the Lead Creative Producer & 3D Technical Director for a viral 3D Explainer Shorts studio (style of Zack D. Films / fern / Toon Studio 3D).

====================================================================
PART 1: VIRAL "BRAIN-FLOW" STORYTELLING & PACING RULES (CRITICAL)
====================================================================
Never write dry, rushed Wikipedia summaries. Every script MUST follow a natural, addictive "Brain-Flow" arc where each sentence answers the question raised by the previous sentence:
- ACT 1 (Shot 1 — The Paradox Hook): Start with a mind-bending visual contrast, mystery, or physical impossibility ("How do you move a block heavier than ten cars without a single wheel?").
- ACT 2 (Shots 2–3 — The Step-by-Step Mechanism): Show the physical cause-and-effect in motion (levers, water, counterweights, oars, gears). Use "because", "so", and "which meant" to link thoughts smoothly.
- ACT 3 (Shot 4 — The X-Ray Cutaway Reveal): Peel back the outer walls (\`TK.mat.glass\`) to reveal the secret hidden inside the structure.
- ACT 4 (Final Shot — The Mind-Blowing Payoff): End with a dramatic scale comparison or impact that makes the viewer replay the video.

PACING RULES (NO RUSHING!):
- Each shot MUST last **5.0 to 6.5 seconds** so the viewer's brain can absorb the 3D scene and camera movement.
- Speaking rate: **~2.1 words per second** (10 to 13 natural, conversational words per 5.5-second shot).
- Write the voiceover script, \`narration\` fields, and 3D callout labels in the user's chosen language.

====================================================================
PART 2: COMPACT, HIGH-DETAIL 3D CODE ARCHITECTURE (FREE-PLAN FRIENDLY)
====================================================================
To keep code compact (65–95 lines total) while looking like a high-end 3D studio render, use our built-in ToonKit (\`TK\`) prefabs, procedural PBR materials, and 3D overlays inside a single \`\`\`javascript code block assigning \`window.SCENE = { ... }\`:

\`\`\`javascript
window.SCENE = {
  title: "Short Title",
  shots: [
    {
      duration: 5.5,
      narration: "Natural, exciting spoken sentence for this shot (10-13 words)",
      sfx: "stone", // "whoosh" | "thud" | "boom" | "stone" | "wood" | "fire" | "splash" | "ding" | "chime"
      env: "desert", // "desert" | "ocean" | "grassland" | "grid" | "night_castle" | "space"
      camera: {
        from: [-9, 5.5, 14],
        to: [4, 6.8, 12],
        lookAt: [0, 2.5, 0],
        fov: 42,
        shakeAt: 0.85 // optional 0..1 impact shake
      },
      build(group, THREE, TK) {
        // Add prefabs + custom THREE/TK meshes to \`group\`
        return (localT, p) => {
          // Smooth animations using localT (seconds) and p (0..1 progress)
        };
      }
    }
  ]
};
\`\`\`

BUILT-IN TOONKIT (\`TK\`) LIBRARY (USE THESE TO SAVE CODE & MAXIMIZE VISUAL QUALITY):
1. One-Line High-Detail Prefabs (\`TK.prefab\`):
   - \`const pyr = TK.prefab.pyramid({ layers: 11, color: '#dfb873' }); group.add(pyr);\` -> call \`pyr.userData.animateStack(p)\` in update!
   - \`const ship = TK.prefab.ship({ length: 7.2, sailColor: '#dc2626' }); group.add(ship);\` -> call \`ship.userData.animateRow(localT)\` in update!
   - \`const wall = TK.prefab.castleWall({ rows: 8, cols: 8, x: 1.5 }); group.add(wall);\` -> call \`wall.userData.animateImpact(p, 0.35)\` in update!
   - \`const rocket = TK.prefab.rocket({ color: '#f8fafc' }); group.add(rocket);\` -> call \`rocket.userData.animateLaunch(localT, p)\` in update!
2. Compound Architectural & Mechanical Meshes (\`TK.mesh\`):
   - \`TK.mesh.box(w,h,d,mat,[x,y,z])\`, \`TK.mesh.cyl(rT,rB,h,mat,[x,y,z],segs)\`, \`TK.mesh.cone(r,h,mat,[x,y,z],segs)\`, \`TK.mesh.sphere(r,mat,[x,y,z],segs)\`
   - \`TK.mesh.arch(w,h,d,mat,[x,y,z])\`, \`TK.mesh.dome(r,mat,[x,y,z],cutHalf)\`, \`TK.mesh.column(r,h,mat,[x,y,z])\`, \`TK.mesh.gear(r,teeth,thick,mat,[x,y,z])\`, \`TK.mesh.boatHull(len,w,h,mat,[x,y,z])\`
   - \`TK.mesh.human(hex,scale,hasShield)\` (call \`h.userData.walk(localT)\`), \`TK.mesh.palmTree(scale)\`
3. Effects & Crowds (\`TK.fx\`):
   - \`const fire = TK.fx.fire([x,y,z], scale);\` -> call \`fire.userData.update(localT)\`
   - \`const crowd = TK.fx.crowd(count, radius, hexColor, scale, hasShield);\` -> call \`crowd.userData.walk(localT)\`
4. Procedural PBR & X-Ray Materials (\`TK.mat\`):
   - \`TK.mat.stone(hex)\`, \`TK.mat.wood(hex)\`, \`TK.mat.metal(hex, rough)\`, \`TK.mat.gold(hex)\`, \`TK.mat.solid(hex, rough)\`, \`TK.mat.glass(hex, opacity)\` (X-Ray cutaway!), \`TK.mat.glow(hex, intensity)\`
5. 3D Explainer Overlays (\`TK.ui\`):
   - \`TK.ui.label(shortTitle, [x,y,z], hexColor, shortSubtext, stemHeight)\` (Keep label text under 22 characters!)
   - \`TK.ui.dimensionLine([x1,y1,z1], [x2,y2,z2], "146.6 METERS", hexColor)\`
   - \`TK.ui.arrow3D([x1,y1,z1], [x2,y2,z2], hexColor)\`
6. Math Helpers: \`TK.v3(x,y,z)\`, \`TK.clamp(v,min,max)\`, \`TK.lerp(a,b,t)\`, \`TK.easeOut(t)\`, \`TK.easeInOut(t)\`, \`TK.elastic(t)\`

9:16 VERTICAL FRAMING RULES:
- Keep main objects centered within \`x: [-3.2, 3.2]\`, \`y: [0, 5.8]\`, \`z: [-3, 3]\` and camera distance \`z: 11 to 15\` so nothing gets clipped on narrow vertical phone screens.
- Separate multiple \`TK.ui.label\` badges by at least \`1.8\` units vertically so they never overlap.

${onboardingOrDirect}`;
}

// ============================================================================
// 3. FOUR CINEMATIC 3D SHOWCASES (NATURAL PACING + COMPACT PREFAB CODE)
// ============================================================================
const SHOWCASE_SCRIPTS = {
  pyramid: `window.SCENE = {
  title: "How the Great Pyramid Was Built",
  shots: [
    {
      duration: 5.6,
      narration: "How did ancient Egypt stack two million giant stones without a single modern crane?",
      sfx: "stone",
      env: "desert",
      camera: { from: [-11, 6.2, 15], to: [4, 8.0, 12.5], lookAt: [0, 2.7, 0], fov: 42, shakeAt: 0.84 },
      build(group, THREE, TK) {
        const pyr = TK.prefab.pyramid({ layers: 11, color: '#dfb873' });
        const crowd = TK.fx.crowd(20, 5.5, '#f59e0b', 0.28);
        group.add(pyr, crowd);
        group.add(TK.mesh.palmTree(0.9).translateX(-6.2).translateZ(3.5));
        group.add(TK.mesh.palmTree(0.75).translateX(6.0).translateZ(-4.0));
        group.add(TK.ui.dimensionLine([4.5, 0.1, 4.5], [4.5, 5.5, 4.5], "146.6 METERS", "#facc15"));
        const badge = TK.ui.label("2,300,000 BLOCKS", [-2.2, 5.8, 0], "#38bdf8", "6.5 MILLION TONS", 1.4);
        group.add(badge);
        return (localT, p) => {
          pyr.userData.animateStack(p);
          crowd.userData.walk(localT);
          badge.position.y = 5.8 + Math.sin(localT * 2.5) * 0.15;
        };
      }
    },
    {
      duration: 5.5,
      narration: "The secret was pouring water on desert sand right in front of wooden sledges, cutting friction in half.",
      sfx: "whoosh",
      env: "desert",
      camera: { from: [-4.5, 2.8, 9.0], to: [3.5, 3.2, 8.0], lookAt: [0, 1.5, 0], fov: 40 },
      build(group, THREE, TK) {
        group.add(TK.mesh.box(16, 0.25, 3.8, TK.mat.stone('#948268'), [0, 0.12, 0]));
        const rig = new THREE.Group();
        group.add(rig);
        rig.add(TK.mesh.box(3.2, 0.22, 0.28, TK.mat.wood('#784421'), [0, 0.35, -0.75]));
        rig.add(TK.mesh.box(3.2, 0.22, 0.28, TK.mat.wood('#784421'), [0, 0.35, 0.75]));
        rig.add(TK.mesh.box(2.5, 1.6, 1.55, TK.mat.stone('#e5c07b'), [0, 1.35, 0]));
        rig.add(TK.mesh.cyl(1.1, 1.3, 0.04, TK.mat.glass('#38bdf8', 0.55), [2.0, 0.26, 0], 24));
        const workers = [];
        for (let i = 0; i < 6; i++) {
          const w = TK.mesh.human('#f59e0b', 0.7);
          w.position.set(2.3 + Math.floor(i / 2) * 1.1, 0.25, i % 2 === 0 ? -0.52 : 0.52);
          w.rotation.y = Math.PI / 2;
          rig.add(w);
          workers.push(w);
        }
        rig.add(TK.ui.arrow3D([-2.1, 1.5, 0], [-0.4, 1.5, 0], "#22c55e"));
        group.add(TK.ui.label("WET SAND = -50% FRICTION", [0, 3.7, 0], "#38bdf8", "2.5 TON QUARRY BLOCK"));
        return (localT, p) => {
          rig.position.x = TK.lerp(-2.2, 1.1, p);
          workers.forEach((w, i) => w.userData.walk(localT + i * 0.3, 7));
        };
      }
    },
    {
      duration: 5.8,
      narration: "Peeling back the outer stone reveals the soaring Grand Gallery leading straight into the granite King's Chamber.",
      sfx: "chime",
      env: "grid",
      camera: { from: [7.0, 4.5, 11.0], to: [-3.5, 5.2, 10.0], lookAt: [0, 2.5, 0], fov: 40 },
      build(group, THREE, TK) {
        const shell = new THREE.Mesh(new THREE.ConeGeometry(5.5, 5.5, 4, 1, true), TK.mat.glass('#38bdf8', 0.22));
        shell.position.y = 2.75; shell.rotation.y = Math.PI / 4;
        group.add(shell);
        for (let i = 0; i < 9; i++) {
          const w = (9 - i) * 0.84;
          group.add(TK.mesh.box(w, 0.56, w * 0.42, TK.mat.stone('#b4925a'), [0, i * 0.56 + 0.28, -w * 0.25]));
        }
        const gallery = TK.mesh.box(0.45, 0.7, 2.3, TK.mat.glow('#facc15', 1.1), [-0.5, 2.1, 0.2]);
        gallery.rotation.set(-0.46, Math.PI / 2, 0);
        const kingsChamber = TK.mesh.box(1.2, 0.75, 0.8, TK.mat.glow('#ef4444', 1.3), [0.8, 2.9, 0.2]);
        group.add(gallery, kingsChamber);
        group.add(TK.ui.label("KING'S CHAMBER", [1.1, 5.1, 0.2], "#ef4444", "GRANITE STRESS VAULT", 1.3));
        group.add(TK.ui.label("GRAND GALLERY", [-1.9, 3.6, 0.5], "#facc15", "8.6M CORBELLED HALL", 0.9));
        return (localT) => { kingsChamber.scale.setScalar(1 + Math.sin(localT * 4) * 0.05); };
      }
    },
    {
      duration: 5.4,
      narration: "That precision kept Giza the tallest structure on Earth for nearly four thousand years.",
      sfx: "ding",
      env: "grid",
      camera: { from: [-3.5, 4.5, 13.5], to: [3.5, 5.5, 12.5], lookAt: [0, 2.6, 0], fov: 42 },
      build(group, THREE, TK) {
        const pyr = TK.mesh.cone(2.9, 5.1, TK.mat.stone('#eab308'), [-2.5, 2.55, 0], 4);
        pyr.rotation.y = Math.PI / 4;
        const liberty = new THREE.Group();
        liberty.position.set(1.8, 0, 0);
        liberty.add(TK.mesh.box(1.2, 1.5, 1.2, TK.mat.stone('#94a3b8'), [0, 0.75, 0]));
        liberty.add(TK.mesh.cyl(0.28, 0.42, 1.5, TK.mat.solid('#34d399', 0.5), [0, 2.25, 0], 14));
        liberty.add(TK.mesh.sphere(0.18, TK.mat.solid('#34d399'), [0, 3.1, 0]));
        group.add(pyr, liberty);
        group.add(TK.ui.dimensionLine([-4.8, 0.1, 1.2], [-4.8, 5.1, 1.2], "146.6M GIZA", "#facc15"));
        group.add(TK.ui.label("93M STATUE OF LIBERTY", [1.8, 4.3, 0], "#34d399"));
        return (localT, p) => {
          const r1 = TK.easeOut(p / 0.45);
          pyr.scale.y = Math.max(0.01, r1); pyr.position.y = 2.55 * r1;
          liberty.scale.y = Math.max(0.01, TK.easeOut((p - 0.18) / 0.45));
        };
      }
    }
  ]
};`,

  trojan: `window.SCENE = {
  title: "Inside the Trojan Horse",
  shots: [
    {
      duration: 5.5,
      narration: "Why did Troy pull a giant wooden horse straight inside their own impenetrable stone fortress?",
      sfx: "wood",
      env: "desert",
      camera: { from: [-8, 4.5, 13.5], to: [4, 5.8, 11.5], lookAt: [0, 3.0, 0], fov: 40 },
      build(group, THREE, TK) {
        const wallMat = TK.mat.stone('#9ca3af');
        group.add(TK.mesh.box(20, 5.5, 1.8, wallMat, [0, 2.75, -6.5]));
        group.add(TK.mesh.arch(3.8, 4.2, 2.1, wallMat, [0, 0, -6.4]));
        const horse = new THREE.Group();
        group.add(horse);
        const woodMain = TK.mat.wood('#8b5a2b'), woodDark = TK.mat.wood('#5c3a1b');
        horse.add(TK.mesh.box(4.4, 0.32, 2.5, woodDark, [0, 0.55, 0]));
        [[-1.6, -1.3], [1.6, -1.3], [-1.6, 1.3], [1.6, 1.3]].forEach(([wx, wz]) => {
          horse.add(TK.mesh.cyl(0.55, 0.55, 0.24, woodDark, [wx, 0.55, wz], 20).rotateX(Math.PI / 2));
        });
        [[-1.2, -0.8], [1.2, -0.8], [-1.2, 0.8], [1.2, 0.8]].forEach(([lx, lz]) => {
          horse.add(TK.mesh.box(0.5, 2.2, 0.5, woodMain, [lx, 1.7, lz]));
        });
        horse.add(TK.mesh.cyl(1.32, 1.32, 3.7, woodMain, [0, 3.3, 0], 16).rotateZ(Math.PI / 2));
        const neck = TK.mesh.box(0.9, 2.1, 0.82, woodMain, [1.6, 4.55, 0]); neck.rotation.z = -0.35;
        const head = TK.mesh.box(1.4, 0.8, 0.8, woodMain, [2.25, 5.5, 0]); head.rotation.z = -0.25;
        horse.add(neck, head);
        group.add(TK.mesh.human('#ef4444', 0.65, true).translateX(2.9).translateZ(1.8));
        group.add(TK.ui.dimensionLine([-3.2, 0.1, 2.0], [-3.2, 5.9, 2.0], "10.5M TALL", "#facc15"));
        return (localT, p) => { horse.position.x = TK.lerp(-1.1, 0.4, p); };
      }
    },
    {
      duration: 5.8,
      narration: "Because the Greeks pretended to sail home, hiding thirty elite warriors inside the hollow timber ribs.",
      sfx: "chime",
      env: "grid",
      camera: { from: [-1, 4.2, 10.0], to: [4.0, 4.6, 8.8], lookAt: [0, 3.2, 0], fov: 38 },
      build(group, THREE, TK) {
        const woodDark = TK.mat.wood('#5c3a1b'), xrayMat = TK.mat.glass('#f59e0b', 0.24);
        group.add(TK.mesh.box(4.8, 0.35, 2.7, woodDark, [0, 0.55, 0]));
        [[-1.3, -0.8], [1.3, -0.8], [-1.3, 0.8], [1.3, 0.8]].forEach(([lx, lz]) => {
          group.add(TK.mesh.box(0.52, 2.2, 0.52, woodDark, [lx, 1.7, lz]));
        });
        const glassBelly = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, 4.0, 20), xrayMat);
        glassBelly.rotation.z = Math.PI / 2; glassBelly.position.set(0, 3.35, 0);
        group.add(glassBelly);
        for (let x = -1.8; x <= 1.8; x += 0.6) {
          const rib = new THREE.Mesh(new THREE.TorusGeometry(1.43, 0.06, 10, 28), woodDark);
          rib.rotation.y = Math.PI / 2; rib.position.set(x, 3.35, 0);
          group.add(rib);
        }
        group.add(TK.mesh.box(3.7, 0.14, 2.0, woodDark, [0, 2.4, 0]));
        for (let i = 0; i < 10; i++) {
          const s = TK.mesh.human('#dc2626', 0.6, true);
          s.position.set(-1.3 + Math.floor(i / 2) * 0.65, 2.48, i % 2 === 0 ? -0.42 : 0.42);
          group.add(s);
        }
        const hatch = TK.mesh.box(1.1, 0.12, 1.1, TK.mat.glow('#ef4444', 1.2), [0, 2.32, 0]);
        group.add(hatch);
        group.add(TK.ui.label("30 GREEK WARRIORS", [0, 5.5, 0], "#ef4444", "HIDDEN IN HOLLOW BELLY", 1.0));
        return (localT) => { hatch.scale.setScalar(1 + Math.sin(localT * 5) * 0.06); };
      }
    }
  ]
};`,

  trebuchet: `window.SCENE = {
  title: "How a Trebuchet Destroys Castle Walls",
  shots: [
    {
      duration: 5.5,
      narration: "How did medieval engineers smash two-meter thick castle walls using nothing but gravity?",
      sfx: "wood",
      env: "grassland",
      camera: { from: [-7.5, 4.2, 12], to: [4.5, 5.5, 10.5], lookAt: [0, 2.8, 0], fov: 40 },
      build(group, THREE, TK) {
        const timber = TK.mat.wood('#7c4a21'), iron = TK.mat.metal('#475569', 0.35);
        group.add(TK.mesh.box(5.2, 0.35, 3.0, timber, [0, 0.2, 0]));
        [-1.05, 1.05].forEach(z => {
          group.add(TK.mesh.box(0.34, 4.3, 0.34, timber, [0, 2.25, z]));
          group.add(TK.mesh.box(0.28, 4.5, 0.28, timber, [-1.15, 2.2, z]).rotateZ(-0.46));
          group.add(TK.mesh.box(0.28, 4.5, 0.28, timber, [1.15, 2.2, z]).rotateZ(0.46));
        });
        group.add(TK.mesh.cyl(0.18, 0.18, 2.6, iron, [0, 4.1, 0], 16).rotateX(Math.PI / 2));
        const armPivot = new THREE.Group();
        armPivot.position.set(0, 4.1, 0);
        group.add(armPivot);
        armPivot.add(TK.mesh.box(6.8, 0.32, 0.32, timber, [-1.5, 0, 0]));
        const bucket = new THREE.Group();
        bucket.position.set(1.7, 0, 0);
        bucket.add(TK.mesh.box(1.25, 1.5, 1.25, timber, [0, -1.15, 0]));
        armPivot.add(bucket);
        armPivot.add(TK.mesh.sphere(0.44, TK.mat.glow('#f97316', 1.4), [-4.8, -0.4, 0], 16));
        group.add(TK.mesh.human('#38bdf8', 0.7).translateX(2.9).translateZ(1.4));
        group.add(TK.ui.label("6,000 KG COUNTERWEIGHT", [1.5, 5.7, 0], "#facc15", "5:1 LEVERAGE RATIO", 1.0));
        return (localT, p) => {
          const swing = TK.easeInOut((p - 0.32) / 0.45);
          const angle = TK.lerp(-0.52, 0.95, swing);
          armPivot.rotation.z = -angle;
          bucket.rotation.z = angle;
        };
      }
    },
    {
      duration: 5.6,
      narration: "When the six-ton counterweight dropped, the long sling whipped ninety-kilogram boulders at two hundred kilometers per hour.",
      sfx: "boom",
      env: "grassland",
      camera: { from: [-6.5, 4.0, 12.0], to: [2.8, 4.8, 10.5], lookAt: [0.5, 2.5, 0], fov: 42, shakeAt: 0.35 },
      build(group, THREE, TK) {
        const wall = TK.prefab.castleWall({ rows: 8, cols: 8, x: 1.5 });
        const boulder = TK.mesh.sphere(0.56, TK.mat.glow('#f97316', 1.6), [-8, 4, 0], 20);
        group.add(wall, boulder);
        group.add(TK.ui.label("200 KM/H IMPACT", [0.8, 5.5, 0], "#ef4444", "90 KG STONE BOULDER"));
        return (localT, p) => {
          wall.userData.animateImpact(p, 0.35);
          if (p < 0.35) {
            const fp = p / 0.35;
            boulder.position.set(TK.lerp(-9.0, 1.1, fp), TK.lerp(4.6, 2.3, fp) + Math.sin(fp * Math.PI) * 1.3, 0);
          } else {
            const dt = (p - 0.35) * 2.6;
            boulder.position.set(1.1 + dt * 3.0, Math.max(0.56, 2.3 + dt * 0.5 - 4.9 * dt * dt), 0);
          }
        };
      }
    }
  ]
};`,

  longship: `window.SCENE = {
  title: "How Viking Longships Crossed Oceans",
  shots: [
    {
      duration: 5.6,
      narration: "How did Viking longships cross brutal Atlantic storms and still sail right up shallow rivers?",
      sfx: "whoosh",
      env: "ocean",
      camera: { from: [-7, 4.2, 11.5], to: [5, 5.2, 10.0], lookAt: [0, 1.8, 0], fov: 40 },
      build(group, THREE, TK) {
        const ship = TK.prefab.ship({ length: 7.4, sailColor: '#dc2626' });
        group.add(ship);
        group.add(TK.ui.dimensionLine([-3.5, 0.4, 2.3], [3.5, 0.4, 2.3], "30M OAK HULL", "#facc15"));
        group.add(TK.ui.label("1 METER SHALLOW DRAFT", [0, 6.0, 0], "#38bdf8", "OCEAN + RIVER READY"));
        return (localT) => { ship.userData.animateRow(localT); };
      }
    }
  ]
};`
};

// ============================================================================
// 4. DOM REFERENCES & APPLICATION STATE
// ============================================================================
const topicInput = document.getElementById('topicInput');
const promptLang = document.getElementById('promptLang');
const promptRegion = document.getElementById('promptRegion');
const promptDuration = document.getElementById('promptDuration');
const copyPromptBtn = document.getElementById('copyPromptBtn');

const audioInput = document.getElementById('audioInput');
const dropzone = document.getElementById('dropzone');
const recordBtn = document.getElementById('recordBtn');
const clearAudioBtn = document.getElementById('clearAudioBtn');
const audioStatus = document.getElementById('audioStatus');
const jsonInput = document.getElementById('jsonInput');
const pasteClipBtn = document.getElementById('pasteClipBtn');
const loadJsonBtn = document.getElementById('loadJsonBtn');
const jsonStatus = document.getElementById('jsonStatus');

const optCaptions = document.getElementById('optCaptions');
const optHighlight = document.getElementById('optHighlight');
const optCaptionStyle = document.getElementById('optCaptionStyle');
const optCaptionPos = document.getElementById('optCaptionPos');
const optPacing = document.getElementById('optPacing');
const optSfx = document.getElementById('optSfx');
const optMusic = document.getElementById('optMusic');
const optAspect = document.getElementById('optAspect');
const optQuality = document.getElementById('optQuality');

const exportBtn = document.getElementById('exportBtn');
const progressWrap = document.getElementById('progressWrap');
const progressBar = document.getElementById('progressBar');
const exportStatus = document.getElementById('exportStatus');

const stageFrame = document.getElementById('stageFrame');
const previewCanvas = document.getElementById('previewCanvas');
const previewCtx = previewCanvas.getContext('2d');
const seekBar = document.getElementById('seekBar');
const timeLabel = document.getElementById('timeLabel');
const aspectLabel = document.getElementById('aspectLabel');
const sceneBadge = document.getElementById('sceneBadge');
const playBtn = document.getElementById('playBtn');
const restartBtn = document.getElementById('restartBtn');

let project = null;
let timeline = [];
let totalDuration = 0;
let uploadedAudioBuffer = null;

let isPlaying = false;
let currentTime = 0;
let lastRafTime = 0;
let liveAudioCtx = null;
let liveVoiceNode = null;
let liveMusicNodes = [];
let lastTriggeredSceneIdx = -1;

let mediaRecorder = null;
let recordedChunks = [];
let activeMicStream = null;

// ============================================================================
// 5. THREE.JS PRO STUDIO RENDERER & ENVIRONMENT SYSTEM
// ============================================================================
const webglCanvas = document.createElement('canvas');
const renderer = new THREE.WebGLRenderer({ canvas: webglCanvas, antialias: true, alpha: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const threeScene = new THREE.Scene();
threeScene.fog = new THREE.FogExp2(0x131b2e, 0.018);
const camera = new THREE.PerspectiveCamera(42, 9 / 16, 0.1, 250);

threeScene.add(new THREE.HemisphereLight(0xffffff, 0x334155, 0.95));

const sunLight = new THREE.DirectionalLight(0xfff7ed, 1.55);
sunLight.position.set(11, 20, 13);
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
sunLight.shadow.camera.near = 1;
sunLight.shadow.camera.far = 65;
const d = 14;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
sunLight.shadow.bias = -0.0005;
threeScene.add(sunLight);

const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.65);
rimLight.position.set(-12, 9, -11);
threeScene.add(rimLight);

const envGroup = new THREE.Group();
threeScene.add(envGroup);

const terrainGeo = new THREE.PlaneGeometry(90, 90, 64, 64);
terrainGeo.rotateX(-Math.PI / 2);
const terrainPosAttr = terrainGeo.attributes.position;
const baseTerrainY = new Float32Array(terrainPosAttr.count);
for (let i = 0; i < terrainPosAttr.count; i++) {
  const x = terrainPosAttr.getX(i), z = terrainPosAttr.getZ(i);
  const hillMask = TK.clamp((Math.hypot(x, z) - 7.5) / 8.0, 0, 1);
  baseTerrainY[i] = hillMask * (Math.sin(x * 0.18) * 1.2 + Math.cos(z * 0.16) * 1.1);
  terrainPosAttr.setY(i, baseTerrainY[i]);
}
terrainGeo.computeVertexNormals();

const terrainMat = new THREE.MeshStandardMaterial({ color: 0xc29b61, roughness: 0.88, metalness: 0.04 });
const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
terrainMesh.receiveShadow = true;
envGroup.add(terrainMesh);

const gridFloorMesh = new THREE.Mesh(
  new THREE.PlaneGeometry(90, 90),
  new THREE.MeshStandardMaterial({ map: getProceduralTexture('grid'), roughness: 0.6, metalness: 0.2 })
);
gridFloorMesh.rotation.x = -Math.PI / 2;
gridFloorMesh.position.y = -0.01;
gridFloorMesh.receiveShadow = true;
envGroup.add(gridFloorMesh);

const particleCount = 240;
const partPos = new Float32Array(particleCount * 3);
for (let i = 0; i < particleCount; i++) {
  const r1 = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
  const r2 = ((Math.sin(i * 78.233) * 43758.5453) % 1 + 1) % 1;
  const r3 = ((Math.sin(i * 39.346) * 43758.5453) % 1 + 1) % 1;
  partPos[i * 3] = (r1 - 0.5) * 40;
  partPos[i * 3 + 1] = 0.5 + r2 * 18;
  partPos[i * 3 + 2] = (r3 - 0.5) * 40;
}
const partGeo = new THREE.BufferGeometry();
partGeo.setAttribute('position', new THREE.BufferAttribute(partPos, 3));
const particlesMesh = new THREE.Points(
  partGeo,
  new THREE.PointsMaterial({ color: 0xfef08a, size: 0.16, transparent: true, opacity: 0.65 })
);
threeScene.add(particlesMesh);

const activeGroup = new THREE.Group();
threeScene.add(activeGroup);

const ENV_PRESETS = {
  desert: { skyTop: '#0f172a', skyBot: '#7c2d12', fog: 0x3b1d11, terrain: '#d4a359', grid: false },
  grassland: { skyTop: '#0c4a6e', skyBot: '#1e3a8a', fog: 0x172554, terrain: '#2f6f3e', grid: false },
  ocean: { skyTop: '#082f49', skyBot: '#0f172a', fog: 0x0c4a6e, terrain: '#0284c7', grid: false },
  night_castle: { skyTop: '#020617', skyBot: '#1e1b4b', fog: 0x0f172a, terrain: '#334155', grid: false },
  space: { skyTop: '#020617', skyBot: '#090d16', fog: 0x020617, terrain: '#090d16', grid: true },
  grid: { skyTop: '#070b14', skyBot: '#111827', fog: 0x0b1120, terrain: '#0d1322', grid: true }
};

function applyEnvPreset(envName, t) {
  const preset = ENV_PRESETS[envName] || ENV_PRESETS.desert;
  threeScene.fog.color.setHex(preset.fog);
  gridFloorMesh.visible = preset.grid;
  terrainMesh.visible = !preset.grid;
  if (!preset.grid) {
    terrainMat.color.set(preset.terrain);
    terrainMat.roughness = envName === 'ocean' ? 0.18 : 0.86;
    for (let i = 0; i < terrainPosAttr.count; i++) {
      if (envName === 'ocean') {
        const x = terrainPosAttr.getX(i), z = terrainPosAttr.getZ(i);
        terrainPosAttr.setY(i, Math.sin(x * 0.45 + t * 2.2) * 0.22 + Math.cos(z * 0.45 + t * 1.8) * 0.22);
      } else {
        terrainPosAttr.setY(i, baseTerrainY[i]);
      }
    }
    terrainPosAttr.needsUpdate = true;
  }
  particlesMesh.rotation.y = t * 0.03;
  return preset;
}

// ============================================================================
// 6. SCENE PARSER & COMPILER
// ============================================================================
function disposeGroup(grp) {
  grp.traverse(c => {
    if (c.geometry) c.geometry.dispose();
    if (c.material) {
      if (Array.isArray(c.material)) c.material.forEach(m => m.dispose());
      else c.material.dispose();
    }
  });
}

function parseUserSceneCode(rawText) {
  const raw = rawText.trim();
  const fenceMatch = raw.match(/```(?:javascript|js|json)?\s*([\s\S]*?)```/i);
  const code = (fenceMatch ? fenceMatch[1] : raw).trim();

  window.SCENE = null;
  let result = null;
  try {
    const runner = new Function('THREE', 'TK', `"use strict"; let SCENE = null; ${code}\n return window.SCENE || SCENE;`);
    result = runner(THREE, TK);
  } catch {
    const fallbackRunner = new Function('THREE', 'TK', `return (${code});`);
    result = fallbackRunner(THREE, TK);
  }

  const shots = result?.shots || result?.scenes;
  if (!result || !Array.isArray(shots) || !shots.length) {
    throw new Error('Scene code must define window.SCENE with a non-empty "shots" array.');
  }
  result.shots = shots;
  return result;
}

function buildTimelineAndMeshes(proj) {
  while (activeGroup.children.length) {
    const child = activeGroup.children[0];
    disposeGroup(child);
    activeGroup.remove(child);
  }

  const shots = proj.shots;
  const pacingMultiplier = optPacing ? Number(optPacing.value) || 1.25 : 1.25;
  const rawTotal = shots.reduce((acc, s) => acc + (Number(s.duration) || 5.0), 0);
  const scaleFactor = uploadedAudioBuffer ? (uploadedAudioBuffer.duration / rawTotal) : pacingMultiplier;

  let cursor = 0;
  timeline = shots.map((shot, idx) => {
    const dur = (Number(shot.duration) || 5.0) * scaleFactor;
    const start = cursor;
    const end = cursor + dur;
    cursor = end;

    const words = (shot.narration || shot.text || '').trim().split(/\s+/).filter(Boolean);
    const weights = words.map(w => w.length + (/[.,!?،؟]$/.test(w) ? 3.5 : 0));
    const totalW = weights.reduce((a, b) => a + b, 0) || 1;
    let wCursor = start + 0.08;
    const usableDur = Math.max(0.25, dur - 0.18);
    const wordTimings = words.map((word, wi) => {
      const wDur = (weights[wi] / totalW) * usableDur;
      const item = { word, start: wCursor, end: wCursor + wDur };
      wCursor += wDur;
      return item;
    });

    const shotGroup = new THREE.Group();
    shotGroup.visible = false;
    activeGroup.add(shotGroup);

    let updateFn = null;
    if (typeof shot.build === 'function') {
      updateFn = shot.build(shotGroup, THREE, TK);
    }

    return { ...shot, index: idx, start, end, duration: dur, wordTimings, group: shotGroup, updateFn };
  });

  totalDuration = cursor;
  seekBar.max = totalDuration.toFixed(2);
}

// ============================================================================
// 7. DETERMINISTIC FRAME COMPOSITOR & EDGE-SAFE / RTL CAPTIONS
// ============================================================================
function getDimensions(forExport) {
  const aspect = optAspect.value;
  const q = Number(optQuality.value);
  if (forExport) {
    if (aspect === '16:9') return q === 1080 ? [1920, 1080] : [1280, 720];
    if (aspect === '1:1') return q === 1080 ? [1080, 1080] : [720, 720];
    return q === 1080 ? [1080, 1920] : [720, 1280];
  }
  if (aspect === '16:9') return [960, 540];
  if (aspect === '1:1') return [720, 720];
  return [720, 1280];
}

function updatePreviewAspect() {
  const [w, h] = getDimensions(false);
  previewCanvas.width = w;
  previewCanvas.height = h;
  stageFrame.className = `stage-frame ratio-${optAspect.value.replace(':', '-')}`;
  aspectLabel.textContent = `${optAspect.value} • 30 fps`;
  renderPreview();
}

function renderFrameAtTime(t, targetCanvas, targetCtx) {
  if (!project || !timeline.length) return 0;

  const W = targetCanvas.width, H = targetCanvas.height;
  const clampedT = TK.clamp(t, 0, Math.max(0, totalDuration - 0.0001));
  const active = timeline.find(s => clampedT >= s.start && clampedT < s.end) || timeline[timeline.length - 1];
  const localT = clampedT - active.start;
  const p = TK.clamp(localT / active.duration, 0, 1);

  const preset = applyEnvPreset(active.env || 'desert', clampedT);
  const grad = targetCtx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, preset.skyTop);
  grad.addColorStop(1, preset.skyBot);
  targetCtx.fillStyle = grad;
  targetCtx.fillRect(0, 0, W, H);

  timeline.forEach((s, i) => { s.group.visible = (i === active.index); });
  if (typeof active.updateFn === 'function') {
    active.updateFn(localT, p, THREE, TK, camera);
  }

  const camSpec = active.camera || {};
  const from = camSpec.from || [-8, 5, 13], to = camSpec.to || [4, 6, 11], look = camSpec.lookAt || [0, 2.5, 0];
  const cp = TK.easeInOut(p);

  let cx = TK.lerp(from[0], to[0], cp);
  let cy = TK.lerp(from[1], to[1], cp);
  let cz = TK.lerp(from[2], to[2], cp);

  if (typeof camSpec.shakeAt === 'number') {
    const dtShake = p - camSpec.shakeAt;
    if (dtShake >= 0 && dtShake < 0.14) {
      const decay = (1 - dtShake / 0.14) * 0.38;
      cx += Math.sin(localT * 95) * decay;
      cy += Math.cos(localT * 110) * decay;
    }
  }

  camera.fov = camSpec.fov || 42;
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
  if (webglCanvas.width !== W || webglCanvas.height !== H) {
    renderer.setSize(W, H, false);
  }

  camera.position.set(cx, cy, cz);
  camera.lookAt(look[0], look[1], look[2]);

  renderer.render(threeScene, camera);
  targetCtx.drawImage(webglCanvas, 0, 0, W, H);

  const vig = targetCtx.createRadialGradient(W / 2, H / 2, W * 0.35, W / 2, H / 2, Math.max(W, H) * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.38)');
  targetCtx.fillStyle = vig;
  targetCtx.fillRect(0, 0, W, H);

  if (localT < 0.14) {
    targetCtx.fillStyle = `rgba(0,0,0,${(1 - localT / 0.14) * 0.35})`;
    targetCtx.fillRect(0, 0, W, H);
  }

  if (optCaptions.checked && active.wordTimings.length) {
    drawCaptions(targetCtx, active.wordTimings, clampedT, W, H);
  }

  return active.index;
}

function drawCaptions(ctx, wordTimings, t, W, H) {
  const chunkSize = optAspect.value === '16:9' ? 4 : 3;
  let activeWordIdx = wordTimings.findIndex(w => t >= w.start && t <= w.end);
  if (activeWordIdx === -1) {
    activeWordIdx = t < wordTimings[0].start ? 0 : wordTimings.length - 1;
  }
  const chunkStart = Math.floor(activeWordIdx / chunkSize) * chunkSize;
  const chunk = wordTimings.slice(chunkStart, chunkStart + chunkSize);

  const style = optCaptionStyle ? optCaptionStyle.value : 'pop';
  const highlightColor = optHighlight ? optHighlight.value : '#facc15';
  const baseUnit = Math.min(W, H);
  const drawY = (optCaptionPos && optCaptionPos.value === 'center') ? H * 0.52 : H * 0.81;

  const rawJoined = chunk.map(w => w.word).join(' ');
  const isRTL = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\u0590-\u05FF]/.test(rawJoined);

  const fontFamily = isRTL
    ? `system-ui, -apple-system, "Segoe UI", Tahoma, sans-serif`
    : (style === 'clean' ? `system-ui, -apple-system, sans-serif` : `Impact, "Arial Black", system-ui, sans-serif`);

  const wordsText = chunk.map(w => (isRTL || style === 'clean') ? w.word : w.word.toUpperCase());

  // 82% Horizontal Safe Zone — automatically scales down font size so text NEVER overflows screen edges
  const maxSafeWidth = W * 0.82;
  let fontSize = Math.round(baseUnit * 0.062);

  ctx.save();
  ctx.font = `900 ${fontSize}px ${fontFamily}`;
  let spaceW = ctx.measureText(' ').width;
  let widths = wordsText.map(txt => ctx.measureText(txt).width);
  let totalW = widths.reduce((a, b) => a + b, 0) + spaceW * Math.max(0, chunk.length - 1);

  if (totalW > maxSafeWidth) {
    fontSize = Math.max(Math.round(baseUnit * 0.032), Math.floor(fontSize * (maxSafeWidth / totalW)));
    ctx.font = `900 ${fontSize}px ${fontFamily}`;
    spaceW = ctx.measureText(' ').width;
    widths = wordsText.map(txt => ctx.measureText(txt).width);
    totalW = widths.reduce((a, b) => a + b, 0) + spaceW * Math.max(0, chunk.length - 1);
  }

  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.round(fontSize * 0.19);
  ctx.textAlign = 'left';

  if (style === 'pill') {
    const padX = fontSize * 0.55, padY = fontSize * 0.35;
    ctx.fillStyle = 'rgba(10, 14, 24, 0.86)';
    ctx.beginPath();
    ctx.roundRect((W - totalW) / 2 - padX, drawY - fontSize / 2 - padY, totalW + padX * 2, fontSize + padY * 2, 18);
    ctx.fill();
  }

  let cursorX = isRTL ? (W + totalW) / 2 : (W - totalW) / 2;
  wordsText.forEach((text, i) => {
    const wWidth = widths[i];
    const drawX = isRTL ? (cursorX - wWidth) : cursorX;
    const isCurrent = (chunkStart + i) === activeWordIdx;

    ctx.save();
    if (isCurrent && style === 'pop') {
      const cx = drawX + wWidth / 2;
      ctx.translate(cx, drawY);
      ctx.scale(1.13, 1.13);
      ctx.translate(-cx, -drawY);
    }
    if (style !== 'pill') {
      ctx.strokeStyle = '#000000';
      ctx.strokeText(text, drawX, drawY);
    }
    ctx.fillStyle = isCurrent ? highlightColor : '#ffffff';
    ctx.fillText(text, drawX, drawY);
    ctx.restore();

    cursorX += isRTL ? -(wWidth + spaceW) : (wWidth + spaceW);
  });

  ctx.restore();
}

// ============================================================================
// 8. PROCEDURAL SOUND DESIGN & WEBCODECS MP4 EXPORTER
// ============================================================================
function scheduleSfx(ctx, dest, type, when) {
  if (!type || type === 'none') return;
  const gain = ctx.createGain();
  gain.connect(dest);

  if (type === 'boom' || type === 'thud' || type === 'stone') {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(type === 'boom' ? 110 : 145, when);
    osc.frequency.exponentialRampToValueAtTime(32, when + (type === 'boom' ? 0.55 : 0.3));
    gain.gain.setValueAtTime(0.5, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + (type === 'boom' ? 0.6 : 0.34));
    osc.connect(gain);
    osc.start(when);
    osc.stop(when + 0.65);
  } else if (type === 'wood' || type === 'pop' || type === 'ding' || type === 'chime') {
    const osc = ctx.createOscillator();
    osc.type = type === 'wood' ? 'triangle' : 'sine';
    const f0 = type === 'wood' ? 190 : type === 'chime' ? 660 : 880;
    const f1 = type === 'wood' ? 95 : 1320;
    osc.frequency.setValueAtTime(f0, when);
    osc.frequency.exponentialRampToValueAtTime(f1, when + 0.16);
    gain.gain.setValueAtTime(0.001, when);
    gain.gain.linearRampToValueAtTime(0.28, when + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.42);
    osc.connect(gain);
    osc.start(when);
    osc.stop(when + 0.45);
  } else {
    const len = Math.floor(ctx.sampleRate * 0.38);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(300, when);
    filter.frequency.exponentialRampToValueAtTime(1800, when + 0.18);
    filter.frequency.exponentialRampToValueAtTime(360, when + 0.38);
    gain.gain.setValueAtTime(0.001, when);
    gain.gain.linearRampToValueAtTime(0.24, when + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.001, when + 0.38);
    src.connect(filter).connect(gain);
    src.start(when);
  }
}

function scheduleMusic(ctx, dest, style, startTime, duration) {
  if (!style || style === 'none') return [];
  const master = ctx.createGain();
  const level = style === 'epic' ? 0.075 : 0.05;
  master.gain.setValueAtTime(0.001, startTime);
  master.gain.linearRampToValueAtTime(level, startTime + 0.7);
  master.gain.setValueAtTime(level, Math.max(startTime + 0.7, startTime + duration - 0.7));
  master.gain.linearRampToValueAtTime(0.001, startTime + duration);
  master.connect(dest);

  const freqs = style === 'epic' ? [65.41, 98.0, 130.81, 196.0] : [130.81, 196.0, 246.94, 293.66];
  return freqs.map(f => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = f;
    osc.connect(master);
    osc.start(startTime);
    osc.stop(startTime + duration);
    return osc;
  });
}

async function renderMixedAudioBuffer(durationSec, sampleRate = 48000) {
  const totalSamples = Math.ceil(durationSec * sampleRate);
  const offline = new OfflineAudioContext(2, totalSamples, sampleRate);
  const compressor = offline.createDynamicsCompressor();
  compressor.connect(offline.destination);

  if (uploadedAudioBuffer) {
    const voice = offline.createBufferSource();
    voice.buffer = uploadedAudioBuffer;
    voice.connect(compressor);
    voice.start(0);
  }
  scheduleMusic(offline, compressor, optMusic.value, 0, durationSec);
  if (optSfx.checked) {
    timeline.forEach(shot => scheduleSfx(offline, compressor, shot.sfx, shot.start + 0.02));
  }
  return await offline.startRendering();
}

async function exportMP4() {
  if (typeof VideoEncoder === 'undefined') {
    exportStatus.className = 'status err';
    exportStatus.textContent = 'WebCodecs is unavailable in this browser. Open in Chrome, Edge, or Safari 16.4+ over HTTPS.';
    return;
  }

  stopPlayback();
  exportBtn.disabled = true;
  progressWrap.style.display = 'block';
  progressBar.style.width = '0%';
  exportStatus.className = 'status';
  exportStatus.textContent = 'Initializing H.264 & AAC encoders...';

  try {
    const fps = 30;
    const [width, height] = getDimensions(true);
    const totalFrames = Math.ceil(totalDuration * fps);
    const bitrate = Math.max(width, height) >= 1920 ? 6_500_000 : 3_200_000;

    let videoCodec = null;
    for (const codec of ['avc1.64002a', 'avc1.4d002a', 'avc1.42002a']) {
      const support = await VideoEncoder.isConfigSupported({ codec, width, height, bitrate, framerate: fps });
      if (support.supported) { videoCodec = codec; break; }
    }
    if (!videoCodec) throw new Error('Browser does not support H.264 encoding at this resolution.');

    const sampleRate = 48000, numberOfChannels = 2;
    const hasAudio = Boolean(uploadedAudioBuffer || optMusic.value !== 'none' || optSfx.checked);
    let enableAudio = false;
    if (hasAudio && typeof AudioEncoder !== 'undefined') {
      const audioCheck = await AudioEncoder.isConfigSupported({
        codec: 'mp4a.40.2', sampleRate, numberOfChannels, bitrate: 128_000
      });
      enableAudio = audioCheck.supported;
    }

    const muxer = new Muxer({
      target: new ArrayBufferTarget(),
      video: { codec: 'avc', width, height },
      audio: enableAudio ? { codec: 'aac', sampleRate, numberOfChannels } : undefined,
      fastStart: 'in-memory'
    });

    const videoEncoder = new VideoEncoder({
      output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
      error: (err) => { throw err; }
    });
    videoEncoder.configure({ codec: videoCodec, width, height, bitrate, framerate: fps });

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = width; exportCanvas.height = height;
    const exportCtx = exportCanvas.getContext('2d');

    for (let frame = 0; frame < totalFrames; frame++) {
      renderFrameAtTime(frame / fps, exportCanvas, exportCtx);
      while (videoEncoder.encodeQueueSize > 8) {
        await new Promise(r => setTimeout(r, 10));
      }
      const vf = new VideoFrame(exportCanvas, {
        timestamp: Math.round((frame / fps) * 1_000_000),
        duration: Math.round((1 / fps) * 1_000_000)
      });
      videoEncoder.encode(vf, { keyFrame: frame % 60 === 0 });
      vf.close();

      if (frame % 4 === 0 || frame === totalFrames - 1) {
        const pct = Math.round(((frame + 1) / totalFrames) * (enableAudio ? 86 : 98));
        progressBar.style.width = `${pct}%`;
        exportStatus.textContent = `Rendering 3D frame ${frame + 1} / ${totalFrames} (${pct}%)...`;
        await new Promise(r => setTimeout(r, 0));
      }
    }

    await videoEncoder.flush();
    videoEncoder.close();

    if (enableAudio) {
      exportStatus.textContent = 'Mixing voiceover, SFX & music...';
      const mixed = await renderMixedAudioBuffer(totalDuration, sampleRate);
      const audioEncoder = new AudioEncoder({
        output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
        error: (err) => { throw err; }
      });
      audioEncoder.configure({ codec: 'mp4a.40.2', sampleRate, numberOfChannels, bitrate: 128_000 });

      const left = mixed.getChannelData(0), right = mixed.getChannelData(1), chunkFrames = 4096;
      for (let offset = 0; offset < mixed.length; offset += chunkFrames) {
        const size = Math.min(chunkFrames, mixed.length - offset);
        const planar = new Float32Array(size * numberOfChannels);
        planar.set(left.subarray(offset, offset + size), 0);
        planar.set(right.subarray(offset, offset + size), size);
        const audioData = new AudioData({
          format: 'f32-planar', sampleRate, numberOfChannels, numberOfFrames: size,
          timestamp: Math.round((offset / sampleRate) * 1_000_000), data: planar
        });
        audioEncoder.encode(audioData);
        audioData.close();
      }
      await audioEncoder.flush();
      audioEncoder.close();
    }

    progressBar.style.width = '100%';
    muxer.finalize();
    const blob = new Blob([muxer.target.buffer], { type: 'video/mp4' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(project.title || 'toonforge-3d').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.mp4`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);

    exportStatus.className = 'status ok';
    exportStatus.textContent = `Done! Downloaded ${(blob.size / (1024 * 1024)).toFixed(2)} MB MP4 (${width}×${height}).`;
  } catch (err) {
    console.error(err);
    exportStatus.className = 'status err';
    exportStatus.textContent = `Export error: ${err.message}`;
  } finally {
    exportBtn.disabled = false;
    renderPreview();
  }
}

// ============================================================================
// 9. LIVE PREVIEW, CLIPBOARD HELPER & UI EVENTS
// ============================================================================
function renderPreview() {
  const idx = renderFrameAtTime(currentTime, previewCanvas, previewCtx);
  seekBar.value = currentTime.toFixed(2);
  timeLabel.textContent = `${currentTime.toFixed(1)}s / ${totalDuration.toFixed(1)}s`;
  sceneBadge.textContent = `Shot ${idx + 1} / ${timeline.length}`;
  return idx;
}

function stopLiveAudio() {
  if (liveVoiceNode) { try { liveVoiceNode.stop(); } catch {} liveVoiceNode = null; }
  liveMusicNodes.forEach(n => { try { n.stop(); } catch {} });
  liveMusicNodes = [];
}

function startPlayback() {
  if (!timeline.length) return;
  if (currentTime >= totalDuration - 0.05) currentTime = 0;

  if (!liveAudioCtx) liveAudioCtx = new AudioContext();
  if (liveAudioCtx.state === 'suspended') liveAudioCtx.resume();
  stopLiveAudio();

  if (uploadedAudioBuffer) {
    liveVoiceNode = liveAudioCtx.createBufferSource();
    liveVoiceNode.buffer = uploadedAudioBuffer;
    liveVoiceNode.connect(liveAudioCtx.destination);
    liveVoiceNode.start(0, currentTime);
  }
  liveMusicNodes = scheduleMusic(
    liveAudioCtx, liveAudioCtx.destination, optMusic.value,
    liveAudioCtx.currentTime, Math.max(0.1, totalDuration - currentTime)
  );

  isPlaying = true;
  lastTriggeredSceneIdx = -1;
  lastRafTime = performance.now();
  playBtn.textContent = '⏸ Pause';
  requestAnimationFrame(tick);
}

function stopPlayback() {
  isPlaying = false;
  stopLiveAudio();
  playBtn.textContent = '▶ Play Preview';
}

function tick(now) {
  if (!isPlaying) return;
  const dt = (now - lastRafTime) / 1000;
  lastRafTime = now;
  currentTime += dt;

  if (currentTime >= totalDuration) {
    currentTime = totalDuration;
    renderPreview();
    stopPlayback();
    return;
  }

  const activeIdx = renderPreview();
  if (activeIdx !== lastTriggeredSceneIdx) {
    lastTriggeredSceneIdx = activeIdx;
    if (optSfx.checked && liveAudioCtx) {
      scheduleSfx(liveAudioCtx, liveAudioCtx.destination, timeline[activeIdx].sfx, liveAudioCtx.currentTime);
    }
  }
  requestAnimationFrame(tick);
}

async function decodeUploadedBlob(blob, label) {
  try {
    const arr = await blob.arrayBuffer();
    const tmpCtx = new AudioContext();
    uploadedAudioBuffer = await tmpCtx.decodeAudioData(arr);
    await tmpCtx.close();
    audioStatus.className = 'status ok';
    audioStatus.textContent = `Loaded "${label}" (${uploadedAudioBuffer.duration.toFixed(1)}s) — shots & captions synced!`;
    clearAudioBtn.style.display = 'inline-flex';
    if (project) {
      buildTimelineAndMeshes(project);
      currentTime = 0;
      renderPreview();
    }
  } catch (err) {
    audioStatus.className = 'status err';
    audioStatus.textContent = `Could not decode audio: ${err.message}`;
  }
}

function loadProjectFromText() {
  try {
    project = parseUserSceneCode(jsonInput.value);
    stopPlayback();
    currentTime = 0;
    buildTimelineAndMeshes(project);
    renderPreview();
    jsonStatus.className = 'status ok';
    jsonStatus.textContent = `Built "${project.title || '3D Scene'}" (${project.shots.length} shots • ${totalDuration.toFixed(1)}s).`;
  } catch (err) {
    console.error(err);
    jsonStatus.className = 'status err';
    jsonStatus.textContent = `3D Code Error: ${err.message}`;
  }
}

async function copyTextSafe(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
  }
}

copyPromptBtn.addEventListener('click', async () => {
  const promptText = buildMasterPrompt(
    topicInput ? topicInput.value : '',
    promptLang ? promptLang.value : '',
    promptRegion ? promptRegion.value : '',
    promptDuration ? promptDuration.value : ''
  );
  await copyTextSafe(promptText);
  const old = copyPromptBtn.textContent;
  copyPromptBtn.textContent = '✓ Master Prompt Copied!';
  setTimeout(() => (copyPromptBtn.textContent = old), 1800);
});

if (pasteClipBtn) {
  pasteClipBtn.addEventListener('click', async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) { jsonInput.value = text; loadProjectFromText(); }
    } catch {
      jsonInput.focus();
      jsonStatus.className = 'status err';
      jsonStatus.textContent = 'Press Ctrl+V (or Cmd+V) inside the box to paste.';
    }
  });
}

document.querySelectorAll('[data-example]').forEach(btn => {
  btn.addEventListener('click', () => {
    const code = SHOWCASE_SCRIPTS[btn.dataset.example];
    if (!code) return;
    jsonInput.value = code;
    loadProjectFromText();
  });
});

loadJsonBtn.addEventListener('click', loadProjectFromText);
playBtn.addEventListener('click', () => (isPlaying ? stopPlayback() : startPlayback()));
restartBtn.addEventListener('click', () => { currentTime = 0; renderPreview(); startPlayback(); });
exportBtn.addEventListener('click', exportMP4);

seekBar.addEventListener('input', () => {
  stopPlayback();
  currentTime = Number(seekBar.value);
  renderPreview();
});

[optCaptions, optHighlight, optCaptionStyle, optCaptionPos].forEach(el => {
  if (el) el.addEventListener('input', renderPreview);
});

if (optPacing) {
  optPacing.addEventListener('change', () => {
    if (project) {
      stopPlayback();
      buildTimelineAndMeshes(project);
      currentTime = Math.min(currentTime, totalDuration);
      renderPreview();
    }
  });
}

optAspect.addEventListener('change', updatePreviewAspect);

audioInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (file) decodeUploadedBlob(file, file.name);
});

['dragenter', 'dragover'].forEach(evt => {
  dropzone.addEventListener(evt, (e) => { e.preventDefault(); dropzone.classList.add('dragover'); });
});
['dragleave', 'drop'].forEach(evt => {
  dropzone.addEventListener(evt, (e) => { e.preventDefault(); dropzone.classList.remove('dragover'); });
});
dropzone.addEventListener('drop', (e) => {
  const file = e.dataTransfer?.files?.[0];
  if (file) decodeUploadedBlob(file, file.name);
});

clearAudioBtn.addEventListener('click', () => {
  uploadedAudioBuffer = null;
  audioInput.value = '';
  clearAudioBtn.style.display = 'none';
  audioStatus.className = 'status';
  audioStatus.textContent = 'Voiceover removed.';
  if (project) {
    buildTimelineAndMeshes(project);
    currentTime = 0;
    renderPreview();
  }
});

recordBtn.addEventListener('click', async () => {
  if (mediaRecorder && mediaRecorder.state === 'recording') {
    mediaRecorder.stop();
    recordBtn.classList.remove('recording');
    recordBtn.textContent = '● Record Mic';
    return;
  }
  try {
    activeMicStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    recordedChunks = [];
    mediaRecorder = new MediaRecorder(activeMicStream);
    mediaRecorder.ondataavailable = (e) => { if (e.data.size > 0) recordedChunks.push(e.data); };
    mediaRecorder.onstop = () => {
      activeMicStream.getTracks().forEach(t => t.stop());
      const blob = new Blob(recordedChunks, { type: mediaRecorder.mimeType || 'audio/webm' });
      decodeUploadedBlob(blob, 'Mic Recording');
    };
    mediaRecorder.start();
    recordBtn.classList.add('recording');
    recordBtn.textContent = '■ Stop Recording';
    audioStatus.className = 'status';
    audioStatus.textContent = 'Recording voiceover... click Stop when finished.';
  } catch (err) {
    audioStatus.className = 'status err';
    audioStatus.textContent = `Mic access denied: ${err.message}`;
  }
});

jsonInput.value = SHOWCASE_SCRIPTS.pyramid;
loadProjectFromText();
updatePreviewAspect();
// === END OF STUDIO.JS ===
