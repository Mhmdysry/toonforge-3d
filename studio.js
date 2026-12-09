import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { Muxer, ArrayBufferTarget } from 'https://cdn.jsdelivr.net/npm/mp4-muxer@5.2.2/build/mp4-muxer.mjs';

// ============================================================================
// 1. PROCEDURAL PBR TEXTURES & TOONKIT (TK) 3D HELPER ENGINE
// ============================================================================
const textureCache = new Map();

function getProceduralTexture(kind, baseHex = '#d6b87c') {
  const key = `${kind}:${baseHex}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  if (kind === 'stone') {
    // Realistic masonry courses + stone grain speckle
    for (let i = 0; i < 4500; i++) {
      const x = (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1 * 512;
      const y = (Math.sin(i * 78.233) * 43758.5453 % 1 + 1) % 1 * 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.09)' : 'rgba(255,255,255,0.08)';
      ctx.fillRect(x, y, 4, 4);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.32)';
    ctx.lineWidth = 4;
    const rows = 8;
    const rowH = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * rowH;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
      const offset = (r % 2) * 64;
      for (let x = offset; x < 512; x += 128) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rowH);
        ctx.stroke();
      }
    }
  } else if (kind === 'wood') {
    // Rich timber planks + wood grain streaks
    for (let i = 0; i < 160; i++) {
      const y = (i / 160) * 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.05)';
      ctx.fillRect(0, y, 512, 3);
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.38)';
    ctx.lineWidth = 3;
    for (let p = 0; p < 512; p += 64) {
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(512, p);
      ctx.stroke();
    }
  } else if (kind === 'grid') {
    // Zack-D-Films style dark engineering blueprint floor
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
  if (kind === 'grid') tex.repeat.set(14, 14);
  else tex.repeat.set(2, 2);
  textureCache.set(key, tex);
  return tex;
}

// The ToonKit (TK) API exposed to both built-in examples and Claude's Three.js code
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
    if (x === 0 || x === 1) return x;
    return Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
  },

  mat: {
    stone(color = '#d9b372', repeat = 2) {
      const tex = getProceduralTexture('stone', color);
      return new THREE.MeshStandardMaterial({
        map: tex,
        bumpMap: tex,
        bumpScale: 0.04,
        roughness: 0.78,
        metalness: 0.05
      });
    },
    wood(color = '#8b5a2b') {
      const tex = getProceduralTexture('wood', color);
      return new THREE.MeshStandardMaterial({
        map: tex,
        bumpMap: tex,
        bumpScale: 0.03,
        roughness: 0.72,
        metalness: 0.05
      });
    },
    metal(color = '#94a3b8', roughness = 0.28) {
      return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.82 });
    },
    gold(color = '#facc15') {
      return new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.15,
        roughness: 0.18,
        metalness: 0.92
      });
    },
    solid(color = '#e2e8f0', roughness = 0.45) {
      return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.1 });
    },
    glass(color = '#38bdf8', opacity = 0.24) {
      return new THREE.MeshPhysicalMaterial({
        color,
        transparent: true,
        opacity,
        roughness: 0.1,
        metalness: 0.1,
        depthWrite: false,
        side: THREE.DoubleSide
      });
    },
    glow(color = '#f97316', intensity = 1.2) {
      return new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: intensity,
        roughness: 0.2
      });
    }
  },

  mesh: {
    shadow(m) {
      m.traverse(c => {
        if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; }
      });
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

    // Articulated miniature human figure (for scale crowds, workers, soldiers!)
    human(color = '#38bdf8', scale = 1, hasShield = false) {
      const g = new THREE.Group();
      const bodyMat = TK.mat.solid(color, 0.4);
      const skinMat = TK.mat.solid('#f1c27d', 0.5);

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
        leaf.rotation.y = (i * Math.PI) / 3;
        leaf.rotation.z = -0.35;
        leaf.position.x = Math.cos((i * Math.PI) / 3) * 0.55;
        leaf.position.z = Math.sin((i * Math.PI) / 3) * 0.55;
        g.add(leaf);
      }
      g.scale.setScalar(scale);
      return g;
    }
  },

  ui: {
    // High-DPI 3D floating callout card with optional pointer stem line
    label(text, pos = [0, 4, 0], color = '#facc15', subtext = '', stemHeight = 0) {
      const g = new THREE.Group();
      const c = document.createElement('canvas');
      c.width = 640;
      c.height = subtext ? 180 : 130;
      const ctx = c.getContext('2d');

      ctx.fillStyle = 'rgba(11, 15, 27, 0.92)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.roundRect(12, 12, c.width - 24, c.height - 24, 24);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 46px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(text).toUpperCase(), c.width / 2, subtext ? 64 : c.height / 2 + 2);

      if (subtext) {
        ctx.fillStyle = color;
        ctx.font = '700 30px system-ui, -apple-system, sans-serif';
        ctx.fillText(String(subtext), c.width / 2, 124);
      }

      const tex = new THREE.CanvasTexture(c);
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
      const aspect = c.width / c.height;
      sprite.scale.set(1.1 * aspect, 1.1, 1);
      sprite.renderOrder = 999;
      g.add(sprite);

      if (stemHeight > 0) {
        const stem = TK.mesh.cyl(0.03, 0.03, stemHeight, TK.mat.glow(color, 1), [0, -stemHeight / 2 - 0.5, 0], 8);
        const dot = TK.mesh.sphere(0.11, TK.mat.glow(color, 1.5), [0, -stemHeight - 0.5, 0], 10);
        g.add(stem, dot);
      }

      g.position.copy(TK.v3(pos));
      return g;
    },

    // Zack-D-Films style 3D engineering measurement line (<--- 146.6 METERS --->)
    dimensionLine(from, to, text = '100M', color = '#facc15') {
      const p1 = TK.v3(from);
      const p2 = TK.v3(to);
      const dir = p2.clone().sub(p1);
      const len = dir.length() || 1;
      const mid = p1.clone().add(p2).multiplyScalar(0.5);

      const g = new THREE.Group();
      const mat = TK.mat.glow(color, 1.1);

      // Main bar
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, len, 10), mat);
      bar.position.copy(mid);
      bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
      g.add(bar);

      // End caps
      [p1, p2].forEach(pt => {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.07, 0.45), mat);
        cap.position.copy(pt);
        cap.quaternion.copy(bar.quaternion);
        g.add(cap);
      });

      const badge = TK.ui.label(text, mid.clone().add(new THREE.Vector3(0, 0.35, 0.4)), color);
      badge.scale.setScalar(0.82);
      g.add(badge);
      return g;
    },

    arrow3D(from, to, color = '#38bdf8') {
      const p1 = TK.v3(from);
      const p2 = TK.v3(to);
      const dir = p2.clone().sub(p1);
      const len = Math.max(0.5, dir.length());
      const g = new THREE.Group();
      const mat = TK.mat.glow(color, 1.0);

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
// 2. MASTER PROMPT FOR CLAUDE (FULL THREE.JS + TOONKIT 3D ENGINE)
// ============================================================================
function buildMasterPrompt(topic) {
  const cleanTopic = (topic || '').trim();
  const topicInstruction = cleanTopic
    ? `MY TOPIC: "${cleanTopic}" (Target length: ~22 seconds, 5 shots). Generate the VOICEOVER SCRIPT and the 3D SCENE CODE right now.`
    : `If I did not include a topic below, reply in 2 short lines asking me for my topic (or offer 8 viral 3D topic ideas like Trojan Horse, Great Pyramid, Titanic, Trebuchet, Viking Longship, Saturn V, Panama Canal, Roman Colosseum) and wait for my reply.`;

  return `You are the Lead 3D Technical Director for a viral 3D Explainer Shorts studio (style of Zack D. Films / fern / Toon Studio 3D).

When given a topic, you reply with TWO things in one message:
1. VOICEOVER SCRIPT: A gripping, factual 18–25 second script (45–65 words total, split into 4 to 6 short punchy sentences—one sentence per shot). Plain text so I can read it into a mic.
2. 3D SCENE CODE: A single \`\`\`javascript code block assigning \`window.SCENE = { ... }\` that builds rich, multi-part, textured 3D dioramas using Three.js (\`THREE\`) and our built-in ToonKit library (\`TK\`).

STRICT ARCHITECTURE FOR THE JAVASCRIPT CODE BLOCK:
\`\`\`javascript
window.SCENE = {
  title: "Short Title",
  shots: [
    {
      duration: 4.2,
      narration: "Exact spoken sentence for this shot",
      sfx: "stone", // "whoosh" | "thud" | "boom" | "stone" | "wood" | "fire" | "splash" | "ding" | "chime"
      env: "desert", // "desert" | "ocean" | "grassland" | "grid" | "night_castle" | "space"
      camera: {
        from: [-9, 5.5, 14],
        to: [4, 7, 11],
        lookAt: [0, 2.5, 0],
        fov: 42,
        shakeAt: 0.7 // optional 0..1 normalized time for impact camera shake
      },
      build(group, THREE, TK) {
        // Construct rich 3D multi-mesh objects and add to \`group\`
        // Return an update function: (localT, p) => { ... } where localT is seconds and p is 0..1 progress
        return (localT, p) => {
          // Deterministic animations driven ONLY by localT and p (never Date.now())
        };
      }
    }
  ]
};
\`\`\`

BUILT-IN TOONKIT (\`TK\`) HELPERS AVAILABLE INSIDE \`build(group, THREE, TK)\`:
- Vectors & Math:
  - \`TK.v3(x, y, z)\` or \`TK.v3([x,y,z])\`, \`TK.clamp(v, min, max)\`, \`TK.lerp(a, b, t)\`, \`TK.easeOut(t)\`, \`TK.easeInOut(t)\`, \`TK.elastic(t)\`
- Procedural PBR & Cutaway Materials:
  - \`TK.mat.stone(hexColor)\` (carved masonry bump texture)
  - \`TK.mat.wood(hexColor)\` (timber plank grain bump texture)
  - \`TK.mat.metal(hexColor, roughness)\` (brushed steel/iron/bronze)
  - \`TK.mat.gold(hexColor)\` (gleaming metallic gold)
  - \`TK.mat.solid(hexColor, roughness)\`
  - \`TK.mat.glass(hexColor, opacity)\` (X-RAY CUTAWAY material—use this to show interiors of pyramids, Trojan horses, ships, rockets, engines!)
  - \`TK.mat.glow(hexColor, intensity)\` (fire, lasers, neon highlights)
- Fast Shadow-Enabled Meshes:
  - \`TK.mesh.box(w, h, d, mat, [x,y,z])\`
  - \`TK.mesh.cyl(rTop, rBot, h, mat, [x,y,z], segs)\`
  - \`TK.mesh.cone(r, h, mat, [x,y,z], segs)\`
  - \`TK.mesh.sphere(r, mat, [x,y,z], segs)\`
  - \`TK.mesh.human(hexColor, scale, hasShieldAndSpear)\` (articulated 3D human figure for scale! Call \`human.userData.walk(localT)\` to animate walking)
  - \`TK.mesh.palmTree(scale)\`
- 3D Explainer Callouts & Engineering Overlays:
  - \`TK.ui.label(titleText, [x,y,z], hexColor, subText, stemHeight)\`
  - \`TK.ui.dimensionLine([x1,y1,z1], [x2,y2,z2], "146.6 METERS", hexColor)\`
  - \`TK.ui.arrow3D([x1,y1,z1], [x2,y2,z2], hexColor)\`

VISUAL QUALITY RULES (CRITICAL):
1. NEVER build lazy single-primitive objects. Every hero object (ship, trebuchet, pyramid, Trojan horse, rocket, landmark) MUST be assembled from 20+ sub-meshes or \`THREE.InstancedMesh\` blocks with realistic proportions, wheels, ribs, planks, towers, or internal chambers.
2. Include at least ONE X-Ray cutaway shot (\`TK.mat.glass\`) or cross-section revealing the hidden interior mechanism.
3. Include \`TK.ui.dimensionLine\` or \`TK.ui.label\` callouts and miniature \`TK.mesh.human\` figures for dramatic scale.
4. Output the complete, valid JavaScript block down to the very last bracket with no placeholders.

${topicInstruction}`;
}

// ============================================================================
// 3. THREE CINEMATIC 3D SHOWCASE EXAMPLES (BUILT WITH REAL THREE.JS + TK)
// ============================================================================
const SHOWCASE_SCRIPTS = {
  // --------------------------------------------------------------------------
  // SHOWCASE 1: THE GREAT PYRAMID OF GIZA (550 Instanced Blocks + X-Ray Cutaway)
  // --------------------------------------------------------------------------
  pyramid: `window.SCENE = {
  title: "How the Great Pyramid Was Built",
  shots: [
    {
      duration: 4.5,
      narration: "Over four thousand years ago builders stacked two point three million limestone blocks in the Egyptian desert",
      sfx: "stone",
      env: "desert",
      camera: { from: [-12, 6.5, 15], to: [5, 8.5, 12], lookAt: [0, 2.8, 0], fov: 42, shakeAt: 0.86 },
      build(group, THREE, TK) {
        // Build pyramid out of 506 individual textured limestone blocks using InstancedMesh!
        const layers = 11;
        const blocks = [];
        const blockH = 0.46;
        const blockW = 0.72;
        for (let y = 0; y < layers; y++) {
          const side = layers - y;
          for (let ix = 0; ix < side; ix++) {
            for (let iz = 0; iz < side; iz++) {
              // Keep outer shell + top layers solid (saves fill while looking 100% solid)
              if (ix === 0 || ix === side - 1 || iz === 0 || iz === side - 1 || y >= layers - 3) {
                const px = (ix - (side - 1) / 2) * blockW;
                const py = y * blockH + blockH / 2;
                const pz = (iz - (side - 1) / 2) * blockW;
                blocks.push({ px, py, pz, layer: y, order: y * 50 + ix * 4 + iz });
              }
            }
          }
        }

        const geo = new THREE.BoxGeometry(blockW * 0.96, blockH * 0.94, blockW * 0.96);
        const inst = new THREE.InstancedMesh(geo, TK.mat.stone('#dfb873'), blocks.length);
        inst.castShadow = true;
        inst.receiveShadow = true;
        group.add(inst);

        // Gleaming solid gold Pyramidion capstone at the peak
        const capstone = TK.mesh.cone(0.62, 0.75, TK.mat.gold('#facc15'), [0, layers * blockH + 0.35, 0], 4);
        capstone.rotation.y = Math.PI / 4;
        group.add(capstone);

        // 24 miniature human workers at the base + palm trees for monumental scale
        for (let i = 0; i < 20; i++) {
          const angle = (i / 20) * Math.PI * 2;
          const worker = TK.mesh.human(i % 2 ? '#e2e8f0' : '#f59e0b', 0.28);
          worker.position.set(Math.cos(angle) * 5.6, 0, Math.sin(angle) * 5.6);
          worker.rotation.y = -angle;
          group.add(worker);
        }
        group.add(TK.mesh.palmTree(0.9).translateX(-6.5).translateZ(3.5));
        group.add(TK.mesh.palmTree(0.75).translateX(6.2).translateZ(-4.2));

        // 3D engineering dimension line + stat callout
        group.add(TK.ui.dimensionLine([4.6, 0.1, 4.6], [4.6, 5.6, 4.6], "146.6 METERS", "#facc15"));
        const badge = TK.ui.label("2,300,000 BLOCKS", [-3.8, 5.8, 0], "#38bdf8", "6.5 MILLION TONS", 1.6);
        group.add(badge);

        const dummy = new THREE.Object3D();
        return (localT, p) => {
          const stackProgress = TK.clamp(p / 0.82);
          blocks.forEach((b, i) => {
            const threshold = i / blocks.length;
            const bp = TK.easeOut((stackProgress - threshold * 0.78) / 0.22);
            const scale = bp > 0.01 ? 1 : 0.0001;
            dummy.position.set(b.px, b.py + (1 - bp) * 5.5, b.pz);
            dummy.scale.setScalar(scale);
            dummy.updateMatrix();
            inst.setMatrixAt(i, dummy.matrix);
          });
          inst.instanceMatrix.needsUpdate = true;

          const capP = TK.easeOut((p - 0.78) / 0.12);
          capstone.visible = capP > 0.01;
          capstone.position.y = (layers * blockH + 0.35) + (1 - capP) * 6;
          badge.position.y = 5.8 + Math.sin(localT * 3) * 0.18;
        };
      }
    },
    {
      duration: 4.2,
      narration: "Workers hauled two point five ton quarry stones on wooden sledges over wet desert sand",
      sfx: "whoosh",
      env: "desert",
      camera: { from: [-5, 2.8, 8.5], to: [4, 3.2, 7.5], lookAt: [0, 1.4, 0], fov: 40 },
      build(group, THREE, TK) {
        // Causeway stone road
        group.add(TK.mesh.box(16, 0.25, 3.8, TK.mat.stone('#948268'), [0, 0.12, 0]));

        // Moving sledge + massive limestone block + pulling ropes + 8 workers
        const rig = new THREE.Group();
        group.add(rig);

        // Wooden sledge runners & crossbeams
        rig.add(TK.mesh.box(3.4, 0.22, 0.28, TK.mat.wood('#784421'), [0, 0.35, -0.8]));
        rig.add(TK.mesh.box(3.4, 0.22, 0.28, TK.mat.wood('#784421'), [0, 0.35, 0.8]));
        for (let x = -1.3; x <= 1.3; x += 0.65) {
          rig.add(TK.mesh.box(0.28, 0.14, 1.9, TK.mat.wood('#5c3317'), [x, 0.5, 0]));
        }

        // Giant 2.5-ton carved limestone block with binding ropes
        rig.add(TK.mesh.box(2.7, 1.65, 1.65, TK.mat.stone('#e5c07b'), [0, 1.4, 0]));
        rig.add(TK.mesh.box(2.76, 0.12, 1.72, TK.mat.wood('#a16207'), [0, 1.5, 0]));

        // Wet sand puddle poured directly in front of sledge runners
        const waterPatch = TK.mesh.cyl(1.1, 1.3, 0.04, TK.mat.glass('#38bdf8', 0.55), [2.1, 0.26, 0], 24);
        rig.add(waterPatch);

        // Pulling ropes & 6 hauling workers
        const workers = [];
        for (let i = 0; i < 6; i++) {
          const row = Math.floor(i / 2);
          const side = (i % 2 === 0 ? -0.55 : 0.55);
          const w = TK.mesh.human('#f59e0b', 0.72);
          w.position.set(2.4 + row * 1.15, 0.25, side);
          w.rotation.y = Math.PI / 2;
          rig.add(w);
          workers.push(w);
        }
        rig.add(TK.mesh.cyl(0.04, 0.04, 3.8, TK.mat.wood('#d97706'), [3.1, 0.85, -0.55], 8).rotateZ(Math.PI / 2));
        rig.add(TK.mesh.cyl(0.04, 0.04, 3.8, TK.mat.wood('#d97706'), [3.1, 0.85, 0.55], 8).rotateZ(Math.PI / 2));

        // Force arrow & label
        rig.add(TK.ui.arrow3D([-2.2, 1.5, 0], [-0.4, 1.5, 0], "#22c55e"));
        group.add(TK.ui.label("WET SAND = -50% FRICTION", [0, 3.7, 0], "#38bdf8", "2.5 TON QUARRY BLOCK"));

        return (localT, p) => {
          rig.position.x = TK.lerp(-2.4, 1.2, p);
          workers.forEach((w, i) => w.userData.walk(localT + i * 0.3, 8));
        };
      }
    },
    {
      duration: 4.5,
      narration: "Inside the solid stone mountain lies a hidden network of chambers and the soaring Grand Gallery",
      sfx: "chime",
      env: "grid",
      camera: { from: [7.5, 4.5, 10.5], to: [-3.5, 5.2, 9.5], lookAt: [0, 2.5, 0], fov: 40 },
      build(group, THREE, TK) {
        // X-RAY CUTAWAY PYRAMID: Translucent outer hologram shell + glowing internal chambers!
        const shellGeo = new THREE.ConeGeometry(5.6, 5.6, 4, 1, true);
        const shell = new THREE.Mesh(shellGeo, TK.mat.glass('#38bdf8', 0.22));
        shell.position.y = 2.8;
        shell.rotation.y = Math.PI / 4;
        group.add(shell);

        // Wireframe structural edges for high-tech cutaway look
        const edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(new THREE.ConeGeometry(5.62, 5.62, 4)),
          new THREE.LineBasicMaterial({ color: 0x38bdf8 })
        );
        edges.position.y = 2.8;
        edges.rotation.y = Math.PI / 4;
        group.add(edges);

        // Half back-wall cutaway in solid textured limestone so you see the cross-section slice
        for (let i = 0; i < 9; i++) {
          const w = (9 - i) * 0.85;
          const slice = TK.mesh.box(w, 0.58, w * 0.45, TK.mat.stone('#b4925a'), [0, i * 0.58 + 0.29, -w * 0.25]);
          group.add(slice);
        }

        // Internal Passages: Ascending passage + Grand Gallery + King's Chamber + Queen's Chamber
        const galleryMat = TK.mat.glow('#facc15', 1.1);
        const kingMat = TK.mat.glow('#ef4444', 1.3);
        const queenMat = TK.mat.glow('#38bdf8', 1.1);

        // Grand Gallery (sloped corbelled hall)
        const gallery = TK.mesh.box(0.45, 0.7, 2.4, galleryMat, [-0.5, 2.1, 0.2]);
        gallery.rotation.y = Math.PI / 2;
        gallery.rotation.x = -0.46;
        group.add(gallery);

        // King's Chamber with red granite sarcophagus & 5 relieving stress chambers above it
        const kingsChamber = TK.mesh.box(1.2, 0.75, 0.8, kingMat, [0.8, 2.9, 0.2]);
        group.add(kingsChamber);
        for (let r = 0; r < 4; r++) {
          group.add(TK.mesh.box(1.1, 0.1, 0.75, galleryMat, [0.8, 3.45 + r * 0.2, 0.2]));
        }

        // Queen's Chamber below
        const queensChamber = TK.mesh.box(0.85, 0.6, 0.7, queenMat, [0.1, 1.45, 0.2]);
        group.add(queensChamber);

        // Star alignment air shafts
        const shaftL = TK.mesh.cyl(0.04, 0.04, 3.2, TK.mat.glow('#38bdf8', 1.2), [-0.4, 3.9, 0.2]);
        shaftL.rotation.z = 0.68;
        const shaftR = TK.mesh.cyl(0.04, 0.04, 3.0, TK.mat.glow('#38bdf8', 1.2), [2.0, 3.9, 0.2]);
        shaftR.rotation.z = -0.62;
        group.add(shaftL, shaftR);

        // 3D Pointer Labels
        group.add(TK.ui.label("KING'S CHAMBER", [1.3, 5.1, 0.2], "#ef4444", "RED GRANITE VAULT", 1.4));
        group.add(TK.ui.label("GRAND GALLERY", [-2.2, 3.9, 0.5], "#facc15", "8.6M HIGH CORBELLED HALL", 1.2));

        return (localT) => {
          kingsChamber.scale.setScalar(1 + Math.sin(localT * 5) * 0.05);
        };
      }
    },
    {
      duration: 4.0,
      narration: "For thirty eight hundred years it stood taller than any human structure on the planet",
      sfx: "ding",
      env: "grid",
      camera: { from: [-4, 4.5, 13.5], to: [4, 5.5, 12.5], lookAt: [0, 2.6, 0], fov: 42 },
      build(group, THREE, TK) {
        // Landmark height comparison on engineering blueprint floor
        // 1. Great Pyramid (146.6m -> 5.2 units)
        const pyr = TK.mesh.cone(3.1, 5.2, TK.mat.stone('#eab308'), [-3.2, 2.6, 0], 4);
        pyr.rotation.y = Math.PI / 4;
        group.add(pyr);

        // 2. Statue of Liberty (93m -> 3.3 units)
        const liberty = new THREE.Group();
        liberty.position.set(1.2, 0, 0);
        liberty.add(TK.mesh.box(1.3, 1.5, 1.3, TK.mat.stone('#94a3b8'), [0, 0.75, 0]));
        liberty.add(TK.mesh.cyl(0.28, 0.42, 1.5, TK.mat.solid('#34d399', 0.5), [0, 2.25, 0], 14));
        liberty.add(TK.mesh.sphere(0.18, TK.mat.solid('#34d399'), [0, 3.1, 0]));
        liberty.add(TK.mesh.cyl(0.04, 0.05, 0.65, TK.mat.gold(), [0.22, 3.35, 0]));
        group.add(liberty);

        // 3. Leaning Tower of Pisa (56m -> 2.0 units)
        const pisa = new THREE.Group();
        pisa.position.set(4.1, 0, 0);
        pisa.rotation.z = -0.09;
        for (let t = 0; t < 6; t++) {
          pisa.add(TK.mesh.cyl(0.45, 0.45, 0.32, TK.mat.stone('#f1f5f9'), [0, t * 0.33 + 0.16, 0], 18));
        }
        group.add(pisa);

        group.add(TK.ui.dimensionLine([-6.0, 0.1, 1.5], [-6.0, 5.2, 1.5], "146.6M (GIZA)", "#facc15"));
        group.add(TK.ui.label("93M LIBERTY", [1.2, 4.3, 0], "#34d399"));
        group.add(TK.ui.label("56M PISA", [4.1, 2.9, 0], "#e2e8f0"));

        return (localT, p) => {
          const r1 = TK.easeOut(p / 0.45);
          const r2 = TK.easeOut((p - 0.15) / 0.45);
          const r3 = TK.easeOut((p - 0.3) / 0.45);
          pyr.scale.y = Math.max(0.01, r1);
          pyr.position.y = 2.6 * r1;
          liberty.scale.y = Math.max(0.01, r2);
          pisa.scale.y = Math.max(0.01, r3);
        };
      }
    }
  ]
};`,

  // --------------------------------------------------------------------------
  // SHOWCASE 2: THE TROJAN HORSE (Multi-Timber Horse + X-Ray Greek Soldiers)
  // --------------------------------------------------------------------------
  trojan: `window.SCENE = {
  title: "Inside the Trojan Horse",
  shots: [
    {
      duration: 4.5,
      narration: "After ten years of failed siege the Greeks left a giant wooden horse outside the walls of Troy",
      sfx: "wood",
      env: "desert",
      camera: { from: [-9, 4.5, 13], to: [5, 6, 11], lookAt: [0, 3.0, 0], fov: 40 },
      build(group, THREE, TK) {
        // Massive stone walls and towers of Troy in background
        const wallMat = TK.mat.stone('#9ca3af');
        group.add(TK.mesh.box(22, 5.5, 1.8, wallMat, [0, 2.75, -6.5]));
        group.add(TK.mesh.cyl(1.8, 2.0, 7.2, wallMat, [-5.5, 3.6, -5.8], 16));
        group.add(TK.mesh.cyl(1.8, 2.0, 7.2, wallMat, [5.5, 3.6, -5.8], 16));
        // Gate arch
        group.add(TK.mesh.box(3.6, 3.8, 2.0, TK.mat.wood('#451a03'), [0, 1.9, -6.4]));

        // Detailed Multi-Part 3D Wooden Trojan Horse on a wheeled platform
        const horse = new THREE.Group();
        group.add(horse);
        const woodMain = TK.mat.wood('#8b5a2b');
        const woodDark = TK.mat.wood('#5c3a1b');

        // Wheeled base platform + 4 spoked wooden wheels
        horse.add(TK.mesh.box(4.6, 0.32, 2.6, woodDark, [0, 0.55, 0]));
        [[-1.7, -1.35], [1.7, -1.35], [-1.7, 1.35], [1.7, 1.35]].forEach(([wx, wz]) => {
          const wheel = TK.mesh.cyl(0.55, 0.55, 0.24, woodDark, [wx, 0.55, wz], 20);
          wheel.rotation.x = Math.PI / 2;
          horse.add(wheel);
        });

        // 4 sturdy timber legs
        [[-1.3, -0.8], [1.3, -0.8], [-1.3, 0.8], [1.3, 0.8]].forEach(([lx, lz]) => {
          horse.add(TK.mesh.box(0.52, 2.2, 0.52, woodMain, [lx, 1.7, lz]));
        });

        // Ribbed barrel belly
        const belly = TK.mesh.cyl(1.35, 1.35, 3.8, woodMain, [0, 3.3, 0], 16);
        belly.rotation.z = Math.PI / 2;
        horse.add(belly);

        // Arched neck, head, snout, ears & wooden mane
        const neck = TK.mesh.box(0.95, 2.2, 0.85, woodMain, [1.65, 4.6, 0]);
        neck.rotation.z = -0.35;
        const head = TK.mesh.box(1.45, 0.82, 0.82, woodMain, [2.35, 5.55, 0]);
        head.rotation.z = -0.25;
        const earL = TK.mesh.cone(0.16, 0.45, woodDark, [1.95, 6.1, -0.28], 6);
        const earR = TK.mesh.cone(0.16, 0.45, woodDark, [1.95, 6.1, 0.28], 6);
        const tail = TK.mesh.box(0.35, 1.8, 0.45, woodDark, [-2.1, 2.7, 0]);
        tail.rotation.z = 0.35;
        horse.add(neck, head, earL, earR, tail);

        // Scale Trojans standing below + dimension line
        group.add(TK.mesh.human('#ef4444', 0.65, true).translateX(3.3).translateZ(1.8));
        group.add(TK.mesh.human('#3b82f6', 0.65, true).translateX(-3.1).translateZ(2.1));
        group.add(TK.ui.dimensionLine([-3.4, 0.1, 2.2], [-3.4, 6.1, 2.2], "10.5M TALL", "#facc15"));

        return (localT, p) => {
          horse.position.x = TK.lerp(-1.2, 0.4, p);
        };
      }
    },
    {
      duration: 4.5,
      narration: "Hidden inside the hollow timber belly thirty elite Greek warriors waited in total silence",
      sfx: "chime",
      env: "grid",
      camera: { from: [0, 4.2, 9.2], to: [4.5, 4.6, 8.0], lookAt: [0, 3.2, 0], fov: 38 },
      build(group, THREE, TK) {
        // X-RAY CUTAWAY TROJAN HORSE: Translucent timber ribs revealing 10 armed Greek soldiers inside!
        const woodDark = TK.mat.wood('#5c3a1b');
        const xrayMat = TK.mat.glass('#f59e0b', 0.24);

        group.add(TK.mesh.box(5.0, 0.35, 2.8, woodDark, [0, 0.55, 0]));
        [[-1.4, -0.85], [1.4, -0.85], [-1.4, 0.85], [1.4, 0.85]].forEach(([lx, lz]) => {
          group.add(TK.mesh.box(0.55, 2.2, 0.55, woodDark, [lx, 1.7, lz]));
        });

        // Translucent X-Ray belly cylinder + wooden structural ribs
        const glassBelly = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 4.1, 20), xrayMat);
        glassBelly.rotation.z = Math.PI / 2;
        glassBelly.position.set(0, 3.35, 0);
        group.add(glassBelly);

        for (let x = -1.8; x <= 1.8; x += 0.6) {
          const rib = new THREE.Mesh(new THREE.TorusGeometry(1.46, 0.06, 10, 28), woodDark);
          rib.rotation.y = Math.PI / 2;
          rib.position.set(x, 3.35, 0);
          group.add(rib);
        }

        // Translucent head & neck
        const neck = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.3, 0.9), xrayMat);
        neck.position.set(1.75, 4.7, 0);
        neck.rotation.z = -0.35;
        const head = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.85, 0.85), xrayMat);
        head.position.set(2.45, 5.65, 0);
        head.rotation.z = -0.25;
        group.add(neck, head);

        // Floor plank inside belly + 10 armed Greek soldiers with bronze shields & spears!
        group.add(TK.mesh.box(3.8, 0.14, 2.1, woodDark, [0, 2.4, 0]));
        const soldiers = [];
        for (let i = 0; i < 10; i++) {
          const row = Math.floor(i / 2);
          const side = i % 2 === 0 ? -0.45 : 0.45;
          const s = TK.mesh.human('#dc2626', 0.62, true);
          s.position.set(-1.35 + row * 0.68, 2.48, side);
          group.add(s);
          soldiers.push(s);
        }

        // Belly trapdoor highlight
        const hatch = TK.mesh.box(1.1, 0.12, 1.1, TK.mat.glow('#ef4444', 1.2), [0, 2.32, 0]);
        group.add(hatch);

        group.add(TK.ui.label("30 ELITE WARRIORS", [0, 5.8, 0], "#ef4444", "HIDDEN IN HOLLOW BELLY", 1.2));
        group.add(TK.ui.label("SECRET TRAPDOOR", [-1.6, 1.2, 1.4], "#facc15"));

        return (localT) => {
          hatch.scale.setScalar(1 + Math.sin(localT * 6) * 0.06);
        };
      }
    },
    {
      duration: 4.0,
      narration: "At midnight the belly trapdoor swung open and the hidden soldiers dropped down to unlock the city gates",
      sfx: "thud",
      env: "night_castle",
      camera: { from: [-5, 2.2, 9.5], to: [3, 3.8, 8.5], lookAt: [0, 2.4, 0], fov: 42 },
      build(group, THREE, TK) {
        const woodMain = TK.mat.wood('#6b4226');
        const woodDark = TK.mat.wood('#3e2723');

        // Horse in dark courtyard with glowing torches
        group.add(TK.mesh.box(4.6, 0.32, 2.6, woodDark, [0, 0.55, 0]));
        [[-1.3, -0.8], [1.3, -0.8], [-1.3, 0.8], [1.3, 0.8]].forEach(([lx, lz]) => {
          group.add(TK.mesh.box(0.52, 2.2, 0.52, woodMain, [lx, 1.7, lz]));
        });
        const belly = TK.mesh.cyl(1.35, 1.35, 3.8, woodMain, [0, 3.3, 0], 16);
        belly.rotation.z = Math.PI / 2;
        group.add(belly);

        // Swinging trapdoor hatch + climbing rope
        const hatch = TK.mesh.box(1.1, 0.12, 1.1, TK.mat.wood('#b45309'), [0, 2.1, 0.5]);
        hatch.rotation.x = 0.95;
        const rope = TK.mesh.cyl(0.05, 0.05, 2.4, TK.mat.gold('#facc15'), [0, 1.2, 0]);
        group.add(hatch, rope);

        // Descending soldier on rope + soldiers running out
        const climber = TK.mesh.human('#ef4444', 0.68, true);
        group.add(climber);

        const runners = [];
        for (let i = 0; i < 4; i++) {
          const r = TK.mesh.human('#ef4444', 0.68, true);
          r.position.set(1.2 + i * 1.1, 0, 1.2 + (i % 2) * 0.8);
          r.rotation.y = Math.PI / 2;
          group.add(r);
          runners.push(r);
        }

        group.add(TK.ui.label("MIDNIGHT AMBUSH", [0, 5.4, 0], "#f97316", "TROY FALLS IN ONE NIGHT"));

        return (localT, p) => {
          climber.position.set(0, TK.lerp(2.1, 0.1, p), 0.15);
          runners.forEach((r, i) => {
            r.position.x = 0.8 + i * 0.9 + p * 2.8;
            r.userData.walk(localT + i * 0.4, 10);
          });
        };
      }
    }
  ]
};`,

  // --------------------------------------------------------------------------
  // SHOWCASE 3: MEDIEVAL COUNTERWEIGHT TREBUCHET (Physics Brick Wall Smash!)
  // --------------------------------------------------------------------------
  trebuchet: `window.SCENE = {
  title: "How a Trebuchet Destroys Castle Walls",
  shots: [
    {
      duration: 4.2,
      narration: "The medieval counterweight trebuchet used pure gravity to hurl ninety kilogram boulders across battlefields",
      sfx: "wood",
      env: "grassland",
      camera: { from: [-8, 4.2, 11], to: [5, 5.5, 10], lookAt: [0, 2.8, 0], fov: 40 },
      build(group, THREE, TK) {
        const timber = TK.mat.wood('#7c4a21');
        const iron = TK.mat.metal('#475569', 0.35);

        // Heavy timber base frame & A-frame trestles
        group.add(TK.mesh.box(5.4, 0.35, 3.2, timber, [0, 0.2, 0]));
        [-1.1, 1.1].forEach(z => {
          group.add(TK.mesh.box(0.35, 4.4, 0.35, timber, [0, 2.3, z]));
          const braceL = TK.mesh.box(0.28, 4.6, 0.28, timber, [-1.2, 2.2, z]);
          braceL.rotation.z = -0.46;
          const braceR = TK.mesh.box(0.28, 4.6, 0.28, timber, [1.2, 2.2, z]);
          braceR.rotation.z = 0.46;
          group.add(braceL, braceR);
        });

        // Main steel pivot axle at y = 4.1
        const axle = TK.mesh.cyl(0.18, 0.18, 2.8, iron, [0, 4.1, 0], 16);
        axle.rotation.x = Math.PI / 2;
        group.add(axle);

        // Pivoting throwing arm (short counterweight side + long throwing side)
        const armPivot = new THREE.Group();
        armPivot.position.set(0, 4.1, 0);
        group.add(armPivot);

        const beam = TK.mesh.box(7.2, 0.34, 0.34, timber, [-1.6, 0, 0]);
        armPivot.add(beam);

        // Hinged 6-ton Counterweight Bucket on the short end (x = +1.8)
        const bucket = new THREE.Group();
        bucket.position.set(1.8, 0, 0);
        bucket.add(TK.mesh.box(1.3, 1.6, 1.3, timber, [0, -1.2, 0]));
        bucket.add(TK.mesh.box(1.36, 0.18, 1.36, iron, [0, -0.5, 0]));
        bucket.add(TK.mesh.box(1.36, 0.18, 1.36, iron, [0, -1.8, 0]));
        armPivot.add(bucket);

        // Flaming boulder at sling tip
        const fireball = TK.mesh.sphere(0.45, TK.mat.glow('#f97316', 1.4), [-5.1, -0.4, 0], 16);
        armPivot.add(fireball);

        // Scale human engineers + labels
        group.add(TK.mesh.human('#38bdf8', 0.72).translateX(3.2).translateZ(1.4));
        group.add(TK.ui.label("6,000 KG COUNTERWEIGHT", [2.4, 5.8, 0], "#facc15", "5:1 LEVERAGE RATIO", 1.1));
        group.add(TK.ui.dimensionLine([-5.2, 4.8, 1.4], [1.8, 4.8, 1.4], "18M THROWING ARM", "#38bdf8"));

        return (localT, p) => {
          // Cocked at -0.55 rad, then swings violently when triggered at p > 0.35
          const swing = TK.easeInOut((p - 0.3) / 0.45);
          const angle = TK.lerp(-0.52, 0.95, swing);
          armPivot.rotation.z = -angle;
          bucket.rotation.z = angle; // Bucket stays vertical via gravity!
        };
      }
    },
    {
      duration: 4.5,
      narration: "Flying at two hundred kilometers per hour a single impact could shatter two meter thick stone ramparts",
      sfx: "boom",
      env: "grassland",
      camera: { from: [-7, 4.0, 11.5], to: [3, 4.8, 10.0], lookAt: [0.5, 2.5, 0], fov: 42, shakeAt: 0.36 },
      build(group, THREE, TK) {
        // Physics-animated stone castle wall built from 64 individual limestone bricks!
        const bricks = [];
        const rows = 8;
        const cols = 8;
        const bw = 0.88;
        const bh = 0.52;
        const bd = 0.75;
        const wallMat = TK.mat.stone('#cbd5e1');

        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const x0 = 1.5;
            const y0 = r * bh + bh / 2;
            const z0 = (c - (cols - 1) / 2) * bw;
            const distFromImpact = Math.hypot(y0 - 2.3, z0);
            const m = TK.mesh.box(bd, bh * 0.95, bw * 0.95, wallMat, [x0, y0, z0]);
            group.add(m);

            // Deterministic explosion velocity for bricks inside the blast radius
            const hit = distFromImpact < 2.25;
            const force = Math.max(0, (2.4 - distFromImpact) * 4.2);
            const vx = hit ? (2.5 + force * 1.4 + ((r * 7 + c * 13) % 5) * 0.4) : 0;
            const vy = hit ? (1.8 + (y0 - 1.5) * 1.6) : 0;
            const vz = hit ? (z0 * 1.9) : 0;
            bricks.push({ mesh: m, x0, y0, z0, hit, vx, vy, vz, rx: (r % 3 - 1) * 4, rz: (c % 3 - 1) * 5 });
          }
        }

        // Incoming blazing boulder
        const boulder = TK.mesh.sphere(0.58, TK.mat.glow('#f97316', 1.6), [-8, 4, 0], 20);
        const shockRing = new THREE.Mesh(
          new THREE.RingGeometry(0.2, 0.6, 32),
          TK.mat.glow('#facc15', 1.8)
        );
        shockRing.rotation.y = Math.PI / 2;
        shockRing.position.set(1.1, 2.3, 0);
        shockRing.visible = false;
        group.add(boulder, shockRing);

        group.add(TK.ui.label("200 KM/H IMPACT", [1.5, 5.6, 0], "#ef4444", "90 KG STONE PROJECTILE"));

        const impactP = 0.35;
        return (localT, p) => {
          if (p < impactP) {
            const fp = p / impactP;
            boulder.position.set(TK.lerp(-9.5, 1.1, fp), TK.lerp(4.8, 2.3, fp) + Math.sin(fp * Math.PI) * 1.4, 0);
            shockRing.visible = false;
            bricks.forEach(b => {
              b.mesh.position.set(b.x0, b.y0, b.z0);
              b.mesh.rotation.set(0, 0, 0);
            });
          } else {
            const dt = (p - impactP) * 2.8;
            boulder.position.set(1.1 + dt * 3.2, Math.max(0.58, 2.3 + dt * 0.5 - 4.9 * dt * dt), 0);

            // Shockwave ring expansion
            const sp = (p - impactP) / 0.25;
            shockRing.visible = sp < 1;
            shockRing.scale.setScalar(1 + sp * 7);

            // Physics debris trajectory with gravity & ground bounce
            bricks.forEach(b => {
              if (!b.hit) return;
              const bx = b.x0 + b.vx * dt;
              let by = b.y0 + b.vy * dt - 6.8 * dt * dt;
              if (by < bh / 2) by = bh / 2;
              const bz = b.z0 + b.vz * dt;
              b.mesh.position.set(bx, by, bz);
              b.mesh.rotation.set(b.rx * dt, b.rz * dt * 0.5, b.rz * dt);
            });
          }
        };
      }
    }
  ]
};`
};

// ============================================================================
// 4. DOM REFERENCES & APPLICATION STATE
// ============================================================================
const topicInput = document.getElementById('topicInput');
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

// Studio 3-Point Lighting Rig with 2048x2048 Crisp Shadows
const hemiLight = new THREE.HemisphereLight(0xffffff, 0x334155, 0.95);
threeScene.add(hemiLight);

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

// Environment ground meshes (Desert dunes, Ocean waves, Grassland, Engineering Grid)
const envGroup = new THREE.Group();
threeScene.add(envGroup);

const terrainGeo = new THREE.PlaneGeometry(90, 90, 64, 64);
terrainGeo.rotateX(-Math.PI / 2);
const terrainPosAttr = terrainGeo.attributes.position;
const baseTerrainY = new Float32Array(terrainPosAttr.count);
for (let i = 0; i < terrainPosAttr.count; i++) {
  const x = terrainPosAttr.getX(i);
  const z = terrainPosAttr.getZ(i);
  const dist = Math.hypot(x, z);
  // Keep center stage flat (r < 7.5) so buildings/pyramids sit cleanly, roll hills outside!
  const hillMask = TK.clamp((dist - 7.5) / 8.0, 0, 1);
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

// Atmospheric dust / star particles
const particleCount = 240;
const partPos = new Float32Array(particleCount * 3);
for (let i = 0; i < particleCount; i++) {
  const r1 = (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1;
  const r2 = (Math.sin(i * 78.233) * 43758.5453 % 1 + 1) % 1;
  const r3 = (Math.sin(i * 39.346) * 43758.5453 % 1 + 1) % 1;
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
    if (envName === 'ocean') {
      for (let i = 0; i < terrainPosAttr.count; i++) {
        const x = terrainPosAttr.getX(i);
        const z = terrainPosAttr.getZ(i);
        terrainPosAttr.setY(i, Math.sin(x * 0.45 + t * 2.5) * 0.22 + Math.cos(z * 0.45 + t * 2.0) * 0.22);
      }
      terrainPosAttr.needsUpdate = true;
    } else {
      for (let i = 0; i < terrainPosAttr.count; i++) {
        terrainPosAttr.setY(i, baseTerrainY[i]);
      }
      terrainPosAttr.needsUpdate = true;
    }
  }
  particlesMesh.rotation.y = t * 0.04;
  return preset;
}

// ============================================================================
// 6. SCENE PARSER & COMPILER (SUPPORTS THREE.JS CODE + LEGACY JSON)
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

  // Execute inside controlled function scope with THREE and TK injected
  window.SCENE = null;
  const runner = new Function('THREE', 'TK', `
    "use strict";
    let SCENE = null;
    ${code}
    return window.SCENE || SCENE;
  `);

  let result = null;
  try {
    result = runner(THREE, TK);
  } catch (err) {
    // Fallback if user pasted a bare object literal `{ title: ... }`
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
  const rawTotal = shots.reduce((acc, s) => acc + (Number(s.duration) || 4.0), 0);
  const scaleFactor = uploadedAudioBuffer ? (uploadedAudioBuffer.duration / rawTotal) : 1;

  let cursor = 0;
  timeline = shots.map((shot, idx) => {
    const dur = (Number(shot.duration) || 4.0) * scaleFactor;
    const start = cursor;
    const end = cursor + dur;
    cursor = end;

    // Punctuation-weighted word timings for captions
    const words = (shot.narration || shot.text || '').trim().split(/\s+/).filter(Boolean);
    const weights = words.map(w => w.length + (/[.,!?]$/.test(w) ? 3 : 0));
    const totalW = weights.reduce((a, b) => a + b, 0) || 1;
    let wCursor = start + 0.06;
    const usableDur = Math.max(0.2, dur - 0.12);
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

    return {
      ...shot,
      index: idx,
      start,
      end,
      duration: dur,
      wordTimings,
      group: shotGroup,
      updateFn
    };
  });

  totalDuration = cursor;
  seekBar.max = totalDuration.toFixed(2);
}

// ============================================================================
// 7. DETERMINISTIC FRAME COMPOSITOR (SHARED BY PREVIEW & WEBCODECS EXPORT)
// ============================================================================
function getDimensions(forExport) {
  const aspect = optAspect.value;
  const q = Number(optQuality.value);
  if (forExport) {
    if (aspect === '16:9') return q === 1080 ? [1920, 1080] : [1280, 720];
    if (aspect === '1:1') return q === 1080 ? [1080, 1080] : [720, 720];
    return q === 1080 ? [1080, 1920] : [720, 1280];
  } else {
    if (aspect === '16:9') return [960, 540];
    if (aspect === '1:1') return [720, 720];
    return [720, 1280];
  }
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

  const W = targetCanvas.width;
  const H = targetCanvas.height;

  const clampedT = TK.clamp(t, 0, Math.max(0, totalDuration - 0.0001));
  const active = timeline.find(s => clampedT >= s.start && clampedT < s.end) || timeline[timeline.length - 1];
  const localT = clampedT - active.start;
  const p = TK.clamp(localT / active.duration, 0, 1);

  // 1. Apply environment & sky gradient
  const preset = applyEnvPreset(active.env || 'desert', clampedT);
  const grad = targetCtx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, preset.skyTop);
  grad.addColorStop(1, preset.skyBot);
  targetCtx.fillStyle = grad;
  targetCtx.fillRect(0, 0, W, H);

  // 2. Toggle active shot group & run deterministic update(localT, p)
  timeline.forEach((s, i) => { s.group.visible = (i === active.index); });
  if (typeof active.updateFn === 'function') {
    active.updateFn(localT, p, THREE, TK, camera);
  }

  // 3. Camera choreography + optional impact camera shake
  const camSpec = active.camera || {};
  const from = camSpec.from || [-8, 5, 13];
  const to = camSpec.to || [4, 6, 11];
  const look = camSpec.lookAt || [0, 2.5, 0];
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

  // 4. Render WebGL & composite onto 2D target canvas
  renderer.render(threeScene, camera);
  targetCtx.drawImage(webglCanvas, 0, 0, W, H);

  // 5. Cinematic vignette + quick shot transition fade
  const vig = targetCtx.createRadialGradient(W / 2, H / 2, W * 0.35, W / 2, H / 2, Math.max(W, H) * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.38)');
  targetCtx.fillStyle = vig;
  targetCtx.fillRect(0, 0, W, H);

  if (localT < 0.12) {
    targetCtx.fillStyle = `rgba(0,0,0,${(1 - localT / 0.12) * 0.4})`;
    targetCtx.fillRect(0, 0, W, H);
  }

  // 6. Animated word-by-word captions
  if (optCaptions.checked && active.wordTimings.length) {
    drawCaptions(targetCtx, active.wordTimings, clampedT, W, H);
  }

  return active.index;
}

function drawCaptions(ctx, wordTimings, t, W, H) {
  const chunkSize = optAspect.value === '16:9' ? 5 : 3;
  let activeWordIdx = wordTimings.findIndex(w => t >= w.start && t <= w.end);
  if (activeWordIdx === -1) {
    activeWordIdx = t < wordTimings[0].start ? 0 : wordTimings.length - 1;
  }
  const chunkStart = Math.floor(activeWordIdx / chunkSize) * chunkSize;
  const chunk = wordTimings.slice(chunkStart, chunkStart + chunkSize);

  const style = optCaptionStyle.value;
  const highlightColor = optHighlight.value || '#facc15';
  const baseUnit = Math.min(W, H);
  const fontSize = Math.round(baseUnit * 0.068);
  const drawY = optCaptionPos.value === 'center' ? H * 0.52 : H * 0.81;

  ctx.save();
  ctx.font = style === 'clean'
    ? `800 ${fontSize}px system-ui, -apple-system, sans-serif`
    : `900 ${fontSize}px Impact, "Arial Black", system-ui, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.round(fontSize * 0.19);

  const spaceW = ctx.measureText(' ').width;
  const wordsText = chunk.map(w => style === 'clean' ? w.word : w.word.toUpperCase());
  const widths = wordsText.map(txt => ctx.measureText(txt).width);
  const totalW = widths.reduce((a, b) => a + b, 0) + spaceW * (chunk.length - 1);

  if (style === 'pill') {
    const padX = fontSize * 0.55;
    const padY = fontSize * 0.35;
    ctx.fillStyle = 'rgba(10, 14, 24, 0.85)';
    ctx.beginPath();
    ctx.roundRect((W - totalW) / 2 - padX, drawY - fontSize / 2 - padY, totalW + padX * 2, fontSize + padY * 2, 18);
    ctx.fill();
  }

  let drawX = (W - totalW) / 2;
  wordsText.forEach((text, i) => {
    const isCurrent = (chunkStart + i) === activeWordIdx;
    ctx.save();
    if (isCurrent && style === 'pop') {
      const cx = drawX + widths[i] / 2;
      ctx.translate(cx, drawY);
      ctx.scale(1.15, 1.15);
      ctx.translate(-cx, -drawY);
    }
    if (style !== 'pill') {
      ctx.strokeStyle = '#000000';
      ctx.strokeText(text, drawX, drawY);
    }
    ctx.fillStyle = isCurrent ? highlightColor : '#ffffff';
    ctx.fillText(text, drawX, drawY);
    ctx.restore();
    drawX += widths[i] + spaceW;
  });

  ctx.restore();
}

// ============================================================================
// 8. CINEMATIC PROCEDURAL SOUND DESIGN (SFX + BACKGROUND MUSIC MIXER)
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
    // Whoosh / fire / splash filtered noise burst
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

  const nodes = [];
  const freqs = style === 'epic' ? [65.41, 98.0, 130.81, 196.0] : [130.81, 196.0, 246.94, 293.66];
  freqs.forEach(f => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = f;
    osc.connect(master);
    osc.start(startTime);
    osc.stop(startTime + duration);
    nodes.push(osc);
  });
  return nodes;
}

async function renderMixedAudioBuffer(durationSec, sampleRate = 48000) {
  const totalSamples = Math.ceil(duration
