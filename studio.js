import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import { Muxer, ArrayBufferTarget } from 'https://cdn.jsdelivr.net/npm/mp4-muxer@5.2.2/build/mp4-muxer.mjs';

// ============================================================================
// 1. MASTER PROMPT GENERATOR & BUILT-IN EXAMPLES
// ============================================================================
function buildMasterPrompt(topic) {
    const cleanTopic = (topic || '').trim() || '[INSERT YOUR TOPIC HERE]';
    return `You are an expert 3D Explainer Shorts Director. Create a fast-paced 15–30 second animated video about: "${cleanTopic}".

    Return TWO things:
    1. VOICEOVER SCRIPT: Clean spoken narration for me to record or paste into ElevenLabs.
    2. 3D SCENE JSON: A single valid JSON code block matching this EXACT schema:

    {
        "title": "Short catchy title",
        "theme": {
            "skyTop": "#0f172a",
            "skyBottom": "#1e1b4b",
            "groundColor": "#334155",
            "stars": true
        },
        "scenes": [
            {
                "duration": 4.0,
                "narration": "Exact spoken words for this scene (8 to 15 words)",
                "sfx": "whoosh",
                "camera": {
                    "from": [-6, 5, 14],
                    "to": [4, 7, 11],
                    "lookAt": [0, 2.2, 0]
                },
                "objects": [
                    {
                        "type": "pyramid",
                        "position": [0, 0, 0],
                        "scale": [1, 1, 1],
                        "color": "#eab308",
                        "animation": "stack"
                    },
                    {
                        "type": "text_badge",
                        "text": "2,300,000 BLOCKS",
                        "position": [0, 5.2, 0],
                        "scale": [1, 1, 1],
                        "color": "#facc15",
                        "animation": "float"
                    }
                ]
            }
        ]
    }

    ALLOWED sfx: "whoosh" | "pop" | "thud" | "ding" | "laser" | "chime" | "none"
    ALLOWED object.type: "pyramid" | "box" | "sphere" | "cylinder" | "torus" | "rocket" | "tower" | "planet" | "earth" | "sun" | "arrow" | "coin" | "bar_chart" | "atom" | "ship" | "tree" | "crown" | "text_badge"
    ALLOWED object.animation: "pop" | "rise" | "drop" | "spin" | "float" | "stack" | "launch" | "pulse" | "orbit" | "none"

    RULES:
    - Use 4 to 6 visual scenes with smooth, varied camera angles.
    - Use "text_badge" with short stats or labels (2-3 words max) to boost retention.
    - Keep objects above y = 0 so they rest on or float above the ground.
    - Output ONLY valid JSON inside the json code fence (no trailing commas or comments).`;
}

const EXAMPLES = {
    pyramid: {
        title: "How the Great Pyramid Was Built",
        theme: { skyTop: "#0c1222", skyBottom: "#422006", groundColor: "#855e32", stars: true },
        scenes: [
            {
                duration: 4.0,
                narration: "Over four thousand years ago builders stacked two million giant limestone blocks",
                sfx: "thud",
                camera: { from: [-9, 5, 15], to: [4, 7.5, 11], lookAt: [0, 2.4, 0] },
                objects: [
                    { type: "pyramid", position: [0, 0, 0], scale: [1.15, 1.15, 1.15], color: "#eab308", animation: "stack" },
                    { type: "sun", position: [-6, 9, -9], scale: [1.2, 1.2, 1.2], color: "#fde047", animation: "pulse" },
                    { type: "text_badge", text: "2.3M BLOCKS", position: [0, 5.6, 0], scale: [1, 1, 1], color: "#facc15", animation: "float" }
                ]
            },
            {
                duration: 4.0,
                narration: "Each stone weighed as much as two cars and aligned with true north",
                sfx: "whoosh",
                camera: { from: [0, 4, 12], to: [6, 4.5, 8], lookAt: [0, 1.8, 0] },
                objects: [
                    { type: "box", position: [0, 1.5, 0], scale: [3, 3, 3], color: "#d97706", animation: "pop" },
                    { type: "arrow", position: [0, 4.8, 0], scale: [1.2, 1.2, 1.2], color: "#38bdf8", animation: "spin" },
                    { type: "text_badge", text: "TRUE NORTH", position: [0, 6.8, 0], scale: [1, 1, 1], color: "#38bdf8", animation: "float" }
                ]
            },
            {
                duration: 4.0,
                narration: "For thirty eight hundred years it stood taller than any structure on Earth",
                sfx: "ding",
                camera: { from: [9, 6, 14], to: [-6, 8, 13], lookAt: [0, 3, 0] },
                objects: [
                    { type: "pyramid", position: [-2.4, 0, 0], scale: [0.95, 0.95, 0.95], color: "#eab308", animation: "rise" },
                    { type: "tower", position: [2.8, 0, 0], scale: [0.9, 1.1, 0.9], color: "#60a5fa", animation: "rise" },
                    { type: "crown", position: [-2.4, 4.8, 0], scale: [0.9, 0.9, 0.9], color: "#facc15", animation: "float" }
                ]
            },
            {
                duration: 3.5,
                narration: "Even today engineers still marvel at its ancient mathematical precision",
                sfx: "chime",
                camera: { from: [0, 3, 13], to: [0, 8, 9], lookAt: [0, 2.5, 0] },
                objects: [
                    { type: "earth", position: [0, 3.0, 0], scale: [1.3, 1.3, 1.3], color: "#2563eb", animation: "spin" },
                    { type: "torus", position: [0, 3.0, 0], scale: [2.1, 2.1, 2.1], color: "#facc15", animation: "spin" }
                ]
            }
        ]
    },

    rocket: {
        title: "How Rockets Reach Orbit",
        theme: { skyTop: "#020617", skyBottom: "#1e1b4b", groundColor: "#1e293b", stars: true },
        scenes: [
            {
                duration: 4.0,
                narration: "Getting to space is not just about going up it is about going sideways fast",
                sfx: "whoosh",
                camera: { from: [6, 3, 13], to: [-4, 8, 12], lookAt: [0, 3.5, 0] },
                objects: [
                    { type: "rocket", position: [0, 0.2, 0], scale: [1.15, 1.15, 1.15], color: "#f8fafc", animation: "launch" },
                    { type: "text_badge", text: "LIFTOFF!", position: [0, 6.5, 0], scale: [1, 1, 1], color: "#fb923c", animation: "pop" }
                ]
            },
            {
                duration: 4.0,
                narration: "Rockets burn fuel at extreme speed to blast past Earths heavy gravity",
                sfx: "laser",
                camera: { from: [-7, 5, 11], to: [7, 6, 11], lookAt: [0, 3, 0] },
                objects: [
                    { type: "atom", position: [0, 3.2, 0], scale: [1.35, 1.35, 1.35], color: "#38bdf8", animation: "spin" },
                    { type: "text_badge", text: "28,000 KM/H", position: [0, 6.2, 0], scale: [1, 1, 1], color: "#38bdf8", animation: "float" }
                ]
            },
            {
                duration: 4.0,
                narration: "Once sideways speed matches Earths curve the spacecraft falls around the planet forever",
                sfx: "chime",
                camera: { from: [0, 8, 14], to: [5, 5, 10], lookAt: [0, 3, 0] },
                objects: [
                    { type: "earth", position: [0, 3, 0], scale: [1.45, 1.45, 1.45], color: "#2563eb", animation: "spin" },
                    { type: "planet", position: [3.6, 3.2, 0], scale: [0.35, 0.35, 0.35], color: "#facc15", animation: "orbit" }
                ]
            }
        ]
    },

    bitcoin: {
        title: "Why Only 21 Million Bitcoin Exist",
        theme: { skyTop: "#090d16", skyBottom: "#1e1b4b", groundColor: "#1f2937", stars: true },
        scenes: [
            {
                duration: 4.0,
                narration: "Unlike paper cash Bitcoin has a strict supply cap written directly into code",
                sfx: "ding",
                camera: { from: [-6, 4, 12], to: [5, 5.5, 10], lookAt: [0, 2.6, 0] },
                objects: [
                    { type: "coin", position: [0, 2.8, 0], scale: [1.4, 1.4, 1.4], color: "#f59e0b", animation: "spin" },
                    { type: "text_badge", text: "21,000,000 MAX", position: [0, 5.8, 0], scale: [1, 1, 1], color: "#facc15", animation: "float" }
                ]
            },
            {
                duration: 4.0,
                narration: "Every four years the new coin reward gets cut in half reducing supply",
                sfx: "pop",
                camera: { from: [0, 4.5, 13], to: [4, 6, 11], lookAt: [0, 2.5, 0] },
                objects: [
                    { type: "bar_chart", position: [0, 0, 0], scale: [1.2, 1.2, 1.2], color: "#22c55e", animation: "rise" },
                    { type: "text_badge", text: "THE HALVING", position: [0, 5.6, 0], scale: [1, 1, 1], color: "#4ade80", animation: "float" }
                ]
            },
            {
                duration: 4.0,
                narration: "That programmed scarcity is why millions call it digital gold",
                sfx: "chime",
                camera: { from: [7, 5, 12], to: [-5, 6, 10], lookAt: [0, 2.6, 0] },
                objects: [
                    { type: "crown", position: [0, 3.6, 0], scale: [1.2, 1.2, 1.2], color: "#facc15", animation: "float" },
                    { type: "coin", position: [-2.8, 2.0, 1], scale: [0.85, 0.85, 0.85], color: "#f59e0b", animation: "spin" },
                    { type: "coin", position: [2.8, 2.0, -1], scale: [0.85, 0.85, 0.85], color: "#f59e0b", animation: "spin" }
                ]
            }
        ]
    }
};

// ============================================================================
// 2. DOM REFERENCES & APPLICATION STATE
// ============================================================================
const topicInput = document.getElementById('topicInput');
const copyPromptBtn = document.getElementById('copyPromptBtn');
const audioInput = document.getElementById('audioInput');
const dropzone = document.getElementById('dropzone');
const recordBtn = document.getElementById('recordBtn');
const clearAudioBtn = document.getElementById('clearAudioBtn');
const audioStatus = document.getElementById('audioStatus');
const jsonInput = document.getElementById('jsonInput');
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

// Live playback state
let isPlaying = false;
let currentTime = 0;
let lastRafTime = 0;
let liveAudioCtx = null;
let liveVoiceNode = null;
let liveMusicNodes = [];
let lastTriggeredSceneIdx = -1;

// Mic recording state
let mediaRecorder = null;
let recordedChunks = [];
let activeMicStream = null;

// ============================================================================
// 3. THREE.JS 3D SCENE ENGINE
// ============================================================================
const webglCanvas = document.createElement('canvas');
const renderer = new THREE.WebGLRenderer({ canvas: webglCanvas, antialias: true, alpha: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const threeScene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 9 / 16, 0.1, 250);

// Lighting
threeScene.add(new THREE.HemisphereLight(0xffffff, 0x334155, 0.95));
const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
keyLight.position.set(9, 18, 12);
keyLight.castShadow = true;
threeScene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x818cf8, 0.55);
rimLight.position.set(-10, 8, -10);
threeScene.add(rimLight);

// Ground platform
const groundMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85, metalness: 0.05 });
const groundMesh = new THREE.Mesh(new THREE.CylinderGeometry(30, 30, 0.6, 56), groundMat);
groundMesh.position.y = -0.3;
groundMesh.receiveShadow = true;
threeScene.add(groundMesh);

// Subtle deterministic starfield
const starCount = 260;
const starPositions = new Float32Array(starCount * 3);
for (let i = 0; i < starCount; i++) {
    // Deterministic pseudo-random distribution
    const s1 = Math.sin(i * 12.9898) * 43758.5453;
    const s2 = Math.sin(i * 78.233) * 43758.5453;
    const s3 = Math.sin(i * 39.346) * 43758.5453;
    const r1 = s1 - Math.floor(s1);
    const r2 = s2 - Math.floor(s2);
    const r3 = s3 - Math.floor(s3);
    const radius = 38 + r1 * 45;
    const theta = r2 * Math.PI * 2;
    const phi = Math.acos(0.15 + r3 * 0.85);
    starPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = radius * Math.cos(phi) + 4;
    starPositions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
const starPoints = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xffffff, size: 0.35, transparent: true, opacity: 0.85 })
);
threeScene.add(starPoints);

const activeGroup = new THREE.Group();
threeScene.add(activeGroup);
let builtSceneGroups = [];

function easeOutCubic(x) { return 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3); }
function easeInOutQuad(x) {
    const t = Math.min(1, Math.max(0, x));
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function createTextBadgeSprite(text, colorHex) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 140;
    const ctx = c.getContext('2d');

    // Rounded dark badge with bright border
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = colorHex || '#facc15';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.roundRect(14, 14, 484, 112, 26);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 48px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(text || 'FACT').slice(0, 20), 256, 72);

    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    sprite.scale.set(4.6, 1.25, 1);
    return sprite;
}

function createPrimitive(spec) {
    const color = new THREE.Color(spec.color || '#facc15');
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.32, metalness: 0.18 });
    const group = new THREE.Group();

    switch (spec.type) {
        case 'pyramid': {
            const layers = 7;
            for (let i = 0; i < layers; i++) {
                const w = (layers - i) * 0.82;
                const h = 0.55;
                const tier = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mat);
                tier.position.y = i * h + h / 2;
                tier.castShadow = true;
                tier.receiveShadow = true;
                tier.userData.tierIndex = i;
                tier.userData.targetY = tier.position.y;
                group.add(tier);
            }
            break;
        }
        case 'tower': {
            const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 5.2, 1.6), mat);
            body.position.y = 2.6;
            body.castShadow = true;
            const spire = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.6, 4), mat);
            spire.position.y = 6.0;
            group.add(body, spire);
            break;
        }
        case 'rocket': {
            const body = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.78, 3.4, 24), mat);
            body.position.y = 2.1;
            const nose = new THREE.Mesh(
                new THREE.ConeGeometry(0.65, 1.35, 24),
                                        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 })
            );
            nose.position.y = 4.45;
            const finMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 });
            for (let i = 0; i < 3; i++) {
                const fin = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.1, 0.9), finMat);
                const angle = (i * Math.PI * 2) / 3;
                fin.position.set(Math.sin(angle) * 0.85, 0.9, Math.cos(angle) * 0.85);
                fin.rotation.y = angle;
                group.add(fin);
            }
            const flame = new THREE.Mesh(
                new THREE.ConeGeometry(0.55, 1.5, 16),
                                         new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xf97316, emissiveIntensity: 0.9 })
            );
            flame.rotation.x = Math.PI;
            flame.position.y = -0.2;
            group.add(body, nose, flame);
            break;
        }
        case 'planet': {
            const core = new THREE.Mesh(new THREE.SphereGeometry(1.4, 32, 32), mat);
            const ring = new THREE.Mesh(
                new THREE.TorusGeometry(2.25, 0.14, 14, 48),
                                        new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.35 })
            );
            ring.rotation.x = Math.PI / 2.6;
            group.add(core, ring);
            break;
        }
        case 'earth': {
            const ocean = new THREE.Mesh(
                new THREE.SphereGeometry(1.5, 32, 32),
                                         new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 })
            );
            const landMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.7 });
            const patches = [
                [0.85, 0.45, 0.95, 0.55],
                [-0.9, 0.2, 0.85, 0.5],
                [0.2, -0.8, 0.9, 0.45],
                [-0.4, 0.9, -0.7, 0.55],
                [0.7, -0.3, -1.0, 0.5]
            ];
            group.add(ocean);
            patches.forEach(([x, y, z, r]) => {
                const land = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 16), landMat);
                land.position.set(x, y, z).normalize().multiplyScalar(1.22);
                group.add(land);
            });
            break;
        }
        case 'sun': {
            const sunMat = new THREE.MeshStandardMaterial({
                color,
                emissive: color,
                emissiveIntensity: 0.75,
                roughness: 0.2
            });
            group.add(new THREE.Mesh(new THREE.SphereGeometry(1.3, 32, 32), sunMat));
            break;
        }
        case 'coin': {
            const disc = new THREE.Mesh(
                new THREE.CylinderGeometry(1.4, 1.4, 0.28, 36),
                                        new THREE.MeshStandardMaterial({ color, roughness: 0.22, metalness: 0.75 })
            );
            disc.rotation.x = Math.PI / 2;
            const rim = new THREE.Mesh(
                new THREE.TorusGeometry(1.38, 0.12, 12, 36),
                                       new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.2, metalness: 0.8 })
            );
            group.add(disc, rim);
            break;
        }
        case 'bar_chart': {
            const heights = [1.4, 2.3, 3.2, 4.4];
            heights.forEach((h, i) => {
                const bar = new THREE.Mesh(new THREE.BoxGeometry(0.85, h, 0.85), mat);
                bar.position.set((i - 1.5) * 1.15, h / 2, 0);
                bar.castShadow = true;
                group.add(bar);
            });
            break;
        }
        case 'atom': {
            const core = new THREE.Mesh(
                new THREE.SphereGeometry(0.55, 24, 24),
                                        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xfacc15, emissiveIntensity: 0.4 })
            );
            group.add(core);
            for (let i = 0; i < 3; i++) {
                const ring = new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.08, 12, 48), mat);
                ring.rotation.x = Math.PI / 3;
                ring.rotation.y = (i * Math.PI) / 3;
                group.add(ring);
            }
            break;
        }
        case 'ship': {
            const hull = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.8, 1.2), mat);
            hull.position.y = 0.5;
            const mast = new THREE.Mesh(
                new THREE.CylinderGeometry(0.08, 0.08, 2.8, 12),
                                        new THREE.MeshStandardMaterial({ color: 0x78350f })
            );
            mast.position.y = 2.0;
            const sail = new THREE.Mesh(
                new THREE.BoxGeometry(0.08, 1.8, 1.4),
                                        new THREE.MeshStandardMaterial({ color: 0xf8fafc })
            );
            sail.position.set(0.15, 2.1, 0);
            group.add(hull, mast, sail);
            break;
        }
        case 'tree': {
            const trunk = new THREE.Mesh(
                new THREE.CylinderGeometry(0.28, 0.36, 1.6, 12),
                                         new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
            );
            trunk.position.y = 0.8;
            const leaves = new THREE.Mesh(new THREE.ConeGeometry(1.3, 2.6, 12), mat);
            leaves.position.y = 2.6;
            group.add(trunk, leaves);
            break;
        }
        case 'crown': {
            const base = new THREE.Mesh(
                new THREE.CylinderGeometry(1.1, 0.95, 0.55, 24),
                                        new THREE.MeshStandardMaterial({ color, roughness: 0.2, metalness: 0.8 })
            );
            group.add(base);
            for (let i = 0; i < 5; i++) {
                const angle = (i * Math.PI * 2) / 5;
                const spike = new THREE.Mesh(
                    new THREE.ConeGeometry(0.25, 0.75, 12),
                                             new THREE.MeshStandardMaterial({ color, roughness: 0.2, metalness: 0.8 })
                );
                spike.position.set(Math.sin(angle) * 0.9, 0.55, Math.cos(angle) * 0.9);
                group.add(spike);
            }
            break;
        }
        case 'arrow': {
            const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.8, 16), mat);
            const head = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.0, 16), mat);
            head.position.y = 1.3;
            group.add(shaft, head);
            break;
        }
        case 'text_badge': {
            group.add(createTextBadgeSprite(spec.text || 'FACT', spec.color || '#facc15'));
            break;
        }
        case 'sphere':
            group.add(new THREE.Mesh(new THREE.SphereGeometry(1, 32, 32), mat));
            break;
        case 'cylinder':
            group.add(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 2.2, 28), mat));
            break;
        case 'torus':
            group.add(new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.24, 18, 48), mat));
            break;
        case 'box':
        default:
            group.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat));
            break;
    }

    const [px, py, pz] = spec.position || [0, 1, 0];
    const [sx, sy, sz] = spec.scale || [1, 1, 1];
    group.position.set(px, py, pz);
    group.scale.set(sx, sy, sz);
    group.userData = {
        basePos: new THREE.Vector3(px, py, pz),
        baseScale: new THREE.Vector3(sx, sy, sz),
        animation: spec.animation || 'pop'
    };
    return group;
}

function disposeGroup(group) {
    group.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
            if (child.material.map) child.material.map.dispose();
            child.material.dispose();
        }
    });
}

function buildTimelineAndMeshes(proj) {
    while (activeGroup.children.length) {
        const child = activeGroup.children[0];
        disposeGroup(child);
        activeGroup.remove(child);
    }
    builtSceneGroups = [];

    groundMat.color.set(proj.theme?.groundColor || '#334155');
    starPoints.visible = proj.theme?.stars !== false;

    const rawTotal = proj.scenes.reduce((acc, s) => acc + (Number(s.duration) || 3.5), 0);
    const scaleFactor = uploadedAudioBuffer ? (uploadedAudioBuffer.duration / rawTotal) : 1;

    let cursor = 0;
    timeline = proj.scenes.map((scene, idx) => {
        const dur = (Number(scene.duration) || 3.5) * scaleFactor;
        const start = cursor;
        const end = cursor + dur;
        cursor = end;

        // Punctuation-aware word timing distribution
        const words = (scene.narration || '').trim().split(/\s+/).filter(Boolean);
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

        const sceneGroup = new THREE.Group();
        sceneGroup.visible = false;
        (scene.objects || []).forEach(objSpec => sceneGroup.add(createPrimitive(objSpec)));
        activeGroup.add(sceneGroup);
        builtSceneGroups.push(sceneGroup);

        return { ...scene, index: idx, start, end, duration: dur, wordTimings };
    });

    totalDuration = cursor;
    seekBar.max = totalDuration.toFixed(2);
}

// ============================================================================
// 4. DETERMINISTIC FRAME RENDERER (SHARED BY PREVIEW & MP4 EXPORTER)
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

    if (webglCanvas.width !== W || webglCanvas.height !== H) {
        renderer.setSize(W, H, false);
        camera.aspect = W / H;
        camera.updateProjectionMatrix();
    }

    const clampedT = Math.min(Math.max(0, t), Math.max(0, totalDuration - 0.0001));
    const active = timeline.find(s => clampedT >= s.start && clampedT < s.end) || timeline[timeline.length - 1];
    const localT = clampedT - active.start;
    const p = Math.min(1, Math.max(0, localT / active.duration));

    // 1. Sky gradient background
    const grad = targetCtx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, project.theme?.skyTop || '#0f172a');
    grad.addColorStop(1, project.theme?.skyBottom || '#1e293b');
    targetCtx.fillStyle = grad;
    targetCtx.fillRect(0, 0, W, H);

    // Subtle rotating starfield
    starPoints.rotation.y = clampedT * 0.03;

    // 2. Deterministic animations for active scene
    builtSceneGroups.forEach((grp, i) => { grp.visible = (i === active.index); });

    const currentGroup = builtSceneGroups[active.index];
    currentGroup.children.forEach((obj) => {
        const { basePos, baseScale, animation } = obj.userData;
        obj.position.copy(basePos);
        obj.scale.copy(baseScale);
        obj.rotation.set(0, 0, 0);

        if (animation === 'pop') {
            const s = easeOutCubic(Math.min(1, localT / 0.5));
            obj.scale.copy(baseScale).multiplyScalar(Math.max(0.001, s));
            obj.rotation.y = localT * 0.55;
        } else if (animation === 'rise') {
            const r = easeOutCubic(Math.min(1, localT / 0.8));
            obj.position.y = basePos.y - (1 - r) * 5;
        } else if (animation === 'drop') {
            const r = easeOutCubic(Math.min(1, localT / 0.65));
            obj.position.y = basePos.y + (1 - r) * 7;
        } else if (animation === 'spin') {
            obj.rotation.y = localT * 1.45;
            obj.rotation.x = Math.sin(localT * 1.1) * 0.2;
        } else if (animation === 'float') {
            obj.position.y = basePos.y + Math.sin(localT * 2.6) * 0.42;
            obj.rotation.y = localT * 0.45;
        } else if (animation === 'pulse') {
            const k = 1 + Math.sin(localT * 4) * 0.1;
            obj.scale.copy(baseScale).multiplyScalar(k);
        } else if (animation === 'launch') {
            const lift = Math.pow(p, 2.2) * 7.5;
            obj.position.y = basePos.y + lift;
            obj.position.x = basePos.x + Math.sin(localT * 30) * 0.06;
        } else if (animation === 'orbit') {
            const radius = Math.hypot(basePos.x, basePos.z) || 3.4;
            const angle = localT * 1.8;
            obj.position.x = Math.cos(angle) * radius;
            obj.position.z = Math.sin(angle) * radius;
            obj.rotation.y = -angle;
        } else if (animation === 'stack') {
            obj.children.forEach((tier) => {
                const idx = tier.userData.tierIndex ?? 0;
                const tp = easeOutCubic((localT - idx * 0.11) / 0.35);
                tier.visible = tp > 0.01;
                tier.position.y = (tier.userData.targetY ?? 0) + (1 - tp) * 4.5;
            });
            obj.rotation.y = localT * 0.24;
        }
    });

    // 3. Camera interpolation
    const camFrom = active.camera?.from || [0, 5, 14];
    const camTo = active.camera?.to || [3, 6, 11];
    const lookAt = active.camera?.lookAt || [0, 2, 0];
    const cp = easeInOutQuad(p);
    camera.position.set(
        camFrom[0] + (camTo[0] - camFrom[0]) * cp,
                        camFrom[1] + (camTo[1] - camFrom[1]) * cp,
                        camFrom[2] + (camTo[2] - camFrom[2]) * cp
    );
    camera.lookAt(lookAt[0], lookAt[1], lookAt[2]);

    // 4. Composite Three.js WebGL output onto 2D canvas
    renderer.render(threeScene, camera);
    targetCtx.drawImage(webglCanvas, 0, 0, W, H);

    // Subtle fade-in polish at the start of each scene
    if (localT < 0.14) {
        targetCtx.fillStyle = `rgba(0,0,0,${(1 - localT / 0.14) * 0.35})`;
        targetCtx.fillRect(0, 0, W, H);
    }

    // 5. Captions overlay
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
    const drawY = optCaptionPos.value === 'center' ? H * 0.52 : H * 0.80;

    ctx.save();
    ctx.font = style === 'clean'
    ? `800 ${fontSize}px system-ui, -apple-system, sans-serif`
    : `900 ${fontSize}px Impact, "Arial Black", system-ui, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.round(fontSize * 0.18);

    const spaceW = ctx.measureText(' ').width;
    const wordsText = chunk.map(w => style === 'clean' ? w.word : w.word.toUpperCase());
    const widths = wordsText.map(txt => ctx.measureText(txt).width);
    const totalW = widths.reduce((a, b) => a + b, 0) + spaceW * (chunk.length - 1);

    if (style === 'pill') {
        const padX = fontSize * 0.55;
        const padY = fontSize * 0.35;
        ctx.fillStyle = 'rgba(10, 14, 24, 0.82)';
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
            ctx.scale(1.14, 1.14);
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
// 5. PROCEDURAL WEB AUDIO ENGINE (SFX + 3 MUSIC STYLES + MIXER)
// ============================================================================
function scheduleSfx(ctx, dest, type, when) {
    if (!type || type === 'none') return;
    const gain = ctx.createGain();
    gain.connect(dest);

    if (type === 'pop' || type === 'ding' || type === 'chime') {
        const osc = ctx.createOscillator();
        osc.type = type === 'pop' ? 'sine' : 'triangle';
        const f0 = type === 'chime' ? 660 : type === 'ding' ? 880 : 320;
        const f1 = type === 'chime' ? 1320 : type === 'ding' ? 1320 : 720;
        osc.frequency.setValueAtTime(f0, when);
        osc.frequency.exponentialRampToValueAtTime(f1, when + 0.14);
        gain.gain.setValueAtTime(0.001, when);
        gain.gain.linearRampToValueAtTime(0.28, when + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, when + (type === 'pop' ? 0.18 : 0.45));
        osc.connect(gain);
        osc.start(when);
        osc.stop(when + 0.5);
    } else if (type === 'laser') {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(1100, when);
        osc.frequency.exponentialRampToValueAtTime(140, when + 0.28);
        gain.gain.setValueAtTime(0.16, when);
        gain.gain.exponentialRampToValueAtTime(0.001, when + 0.3);
        osc.connect(gain);
        osc.start(when);
        osc.stop(when + 0.32);
    } else if (type === 'thud') {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(145, when);
        osc.frequency.exponentialRampToValueAtTime(42, when + 0.25);
        gain.gain.setValueAtTime(0.45, when);
        gain.gain.exponentialRampToValueAtTime(0.001, when + 0.28);
        osc.connect(gain);
        osc.start(when);
        osc.stop(when + 0.3);
    } else if (type === 'whoosh') {
        const len = Math.floor(ctx.sampleRate * 0.35);
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(280, when);
        filter.frequency.exponentialRampToValueAtTime(1900, when + 0.18);
        filter.frequency.exponentialRampToValueAtTime(380, when + 0.35);
        gain.gain.setValueAtTime(0.001, when);
        gain.gain.linearRampToValueAtTime(0.24, when + 0.12);
        gain.gain.exponentialRampToValueAtTime(0.001, when + 0.35);
        src.connect(filter).connect(gain);
        src.start(when);
    }
}

function scheduleMusic(ctx, dest, style, startTime, duration) {
    if (!style || style === 'none') return [];
    const master = ctx.createGain();
    const level = style === 'epic' ? 0.08 : 0.055;
    master.gain.setValueAtTime(0.001, startTime);
    master.gain.linearRampToValueAtTime(level, startTime + 0.7);
    master.gain.setValueAtTime(level, Math.max(startTime + 0.7, startTime + duration - 0.7));
    master.gain.linearRampToValueAtTime(0.001, startTime + duration);
    master.connect(dest);

    const nodes = [];
    if (style === 'ambient') {
        [130.81, 196.0, 246.94, 293.66].forEach(f => {
            const osc = ctx.createOscillator();
            osc.type = 'sine';
            osc.frequency.value = f;
            osc.connect(master);
            osc.start(startTime);
            osc.stop(startTime + duration);
            nodes.push(osc);
        });
    } else if (style === 'epic') {
        [65.41, 98.0, 130.81, 196.0].forEach((f, idx) => {
            const osc = ctx.createOscillator();
            osc.type = idx === 0 ? 'sawtooth' : 'triangle';
            osc.frequency.value = f;
            const filter = ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.value = 340;
            osc.connect(filter).connect(master);
            osc.start(startTime);
            osc.stop(startTime + duration);
            nodes.push(osc);
        });
    } else if (style === 'lofi') {
        const chords = [
            [261.63, 329.63, 392.0, 493.88], // Cmaj7
            [220.0, 261.63, 329.63, 392.0],  // Am7
            [174.61, 220.0, 261.63, 329.63], // Fmaj7
            [196.0, 246.94, 293.66, 329.63]  // G6
        ];
        const step = 2.0;
        for (let t = 0; t < duration; t += step) {
            const chord = chords[Math.floor(t / step) % chords.length];
            const segDur = Math.min(step, duration - t);
            chord.forEach(f => {
                const osc = ctx.createOscillator();
                osc.type = 'triangle';
                osc.frequency.value = f;
                const g = ctx.createGain();
                g.gain.setValueAtTime(0.001, startTime + t);
                g.gain.linearRampToValueAtTime(0.5, startTime + t + 0.08);
                g.gain.exponentialRampToValueAtTime(0.02, startTime + t + segDur);
                osc.connect(g).connect(master);
                osc.start(startTime + t);
                osc.stop(startTime + t + segDur);
                nodes.push(osc);
            });
        }
    }
    return nodes;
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
        timeline.forEach(scene => scheduleSfx(offline, compressor, scene.sfx, scene.start + 0.02));
    }
    return await offline.startRendering();
}

// ============================================================================
// 6. WEBCODECS DETERMINISTIC MP4 EXPORTER
// ============================================================================
async function exportMP4() {
    if (typeof VideoEncoder === 'undefined') {
        exportStatus.className = 'status err';
        exportStatus.textContent = 'WebCodecs is unavailable in this browser. Please open in Chrome, Edge, or Safari 16.4+ over HTTPS.';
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

        // Pick supported H.264 codec
        const h264Profiles = ['avc1.64002a', 'avc1.4d002a', 'avc1.42002a'];
        let videoCodec = null;
        for (const codec of h264Profiles) {
            const support = await VideoEncoder.isConfigSupported({ codec, width, height, bitrate, framerate: fps });
            if (support.supported) { videoCodec = codec; break; }
        }
        if (!videoCodec) throw new Error('Browser does not support H.264 encoding at this resolution.');

        const sampleRate = 48000;
        const numberOfChannels = 2;
        const hasAudio = Boolean(uploadedAudioBuffer || optMusic.value !== 'none' || optSfx.checked);
        let enableAudio = false;
        if (hasAudio && typeof AudioEncoder !== 'undefined') {
            const audioCheck = await AudioEncoder.isConfigSupported({
                codec: 'mp4a.40.2',
                sampleRate,
                numberOfChannels,
                bitrate: 128_000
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
        exportCanvas.width = width;
        exportCanvas.height = height;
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
                exportStatus.textContent = `Encoding frame ${frame + 1} / ${totalFrames} (${pct}%)...`;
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

            const left = mixed.getChannelData(0);
            const right = mixed.getChannelData(1);
            const chunkFrames = 4096;

            for (let offset = 0; offset < mixed.length; offset += chunkFrames) {
                const size = Math.min(chunkFrames, mixed.length - offset);
                const planar = new Float32Array(size * numberOfChannels);
                planar.set(left.subarray(offset, offset + size), 0);
                planar.set(right.subarray(offset, offset + size), size);

                const audioData = new AudioData({
                    format: 'f32-planar',
                        sampleRate,
                        numberOfChannels,
                        numberOfFrames: size,
                        timestamp: Math.round((offset / sampleRate) * 1_000_000),
                                                data: planar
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
        exportStatus.textContent = `Export complete! Downloaded ${(blob.size / (1024 * 1024)).toFixed(2)} MB MP4 (${width}×${height}).`;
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
// 7. LIVE PREVIEW, MIC RECORDER & UI EVENTS
// ============================================================================
function renderPreview() {
    const idx = renderFrameAtTime(currentTime, previewCanvas, previewCtx);
    seekBar.value = currentTime.toFixed(2);
    timeLabel.textContent = `${currentTime.toFixed(1)}s / ${totalDuration.toFixed(1)}s`;
    sceneBadge.textContent = `Scene ${idx + 1} / ${timeline.length}`;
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
        liveAudioCtx,
        liveAudioCtx.destination,
        optMusic.value,
        liveAudioCtx.currentTime,
        Math.max(0.1, totalDuration - currentTime)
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
        audioStatus.textContent = `Loaded "${label}" (${uploadedAudioBuffer.duration.toFixed(1)}s) — scenes & captions synced!`;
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
        const raw = jsonInput.value.trim();
        const match = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
        const cleaned = (match ? match[1] : raw).trim();
        const parsed = JSON.parse(cleaned);
        if (!Array.isArray(parsed.scenes) || !parsed.scenes.length) {
            throw new Error('JSON must include a non-empty "scenes" array.');
        }
        project = parsed;
        stopPlayback();
        currentTime = 0;
        buildTimelineAndMeshes(project);
        renderPreview();
        jsonStatus.className = 'status ok';
        jsonStatus.textContent = `Loaded "${project.title || 'Untitled'}" (${project.scenes.length} scenes • ${totalDuration.toFixed(1)}s).`;
    } catch (err) {
        jsonStatus.className = 'status err';
        jsonStatus.textContent = `JSON Error: ${err.message}`;
    }
}

// Event listeners
copyPromptBtn.addEventListener('click', async () => {
    await navigator.clipboard.writeText(buildMasterPrompt(topicInput.value));
    const old = copyPromptBtn.textContent;
    copyPromptBtn.textContent = '✓ Prompt Copied!';
    setTimeout(() => (copyPromptBtn.textContent = old), 1800);
});

document.querySelectorAll('[data-example]').forEach(btn => {
    btn.addEventListener('click', () => {
        const ex = EXAMPLES[btn.dataset.example];
        if (!ex) return;
        jsonInput.value = JSON.stringify(ex, null, 2);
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
    el.addEventListener('input', renderPreview);
});
optAspect.addEventListener('change', updatePreviewAspect);

audioInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) decodeUploadedBlob(file, file.name);
});

// Drag and drop audio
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

// Built-in Browser Mic Recorder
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

// Initial Boot
jsonInput.value = JSON.stringify(EXAMPLES.pyramid, null, 2);
loadProjectFromText();
updatePreviewAspect();
