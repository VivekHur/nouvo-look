import * as THREE from "three";

/**
 * 3D Mimi, built from simple shapes with cartoon (toon) shading: black hair
 * with bangs and pigtails, round sunglasses on her head, white tee, denim
 * overalls, white sneakers. She sits on a cushion and plays with a ball.
 * This module (and three.js) is loaded only when the corner Mimi is shown.
 */

export type Mimi3D = { wave: () => void; setPaused: (paused: boolean) => void; dispose: () => void };

const COLORS = {
  skin: 0xf7d9c4,
  cheek: 0xf4a7a3,
  hair: 0x1f1a1c,
  tee: 0xfbfaf7,
  denim: 0x5b7fae,
  denimDark: 0x46668f,
  button: 0xe8b84a,
  shoe: 0xffffff,
  sole: 0xd9d4cf,
  tie: 0xe86f8a,
  glasses: 0x2b2627,
  lens: 0x3c4a5c,
  cushion: 0xf2b8c6,
  ball: 0xff8fab,
  eye: 0x1b1416,
  mouth: 0xb5524f,
  santa: 0xc62828,
};

function toonGradient() {
  const data = new Uint8Array([90, 90, 90, 255, 180, 180, 180, 255, 255, 255, 255, 255]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

/** Striped beach-ball texture drawn on a canvas. */
function ballTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 64;
  const g = c.getContext("2d")!;
  const stripes = ["#ff8fab", "#ffffff", "#ffd166", "#ffffff", "#7cc6fe", "#ffffff"];
  stripes.forEach((s, i) => {
    g.fillStyle = s;
    g.fillRect((i * c.width) / stripes.length, 0, c.width / stripes.length + 1, c.height);
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft round shadow under her. */
function shadowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(60,40,50,0.35)");
  grd.addColorStop(1, "rgba(60,40,50,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

export function createMimi3D(canvas: HTMLCanvasElement, opts: { costume?: string | null } = {}): Mimi3D {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const resize = () => renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  resize();

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, canvas.clientWidth / canvas.clientHeight, 0.1, 50);
  camera.position.set(1.1, 1.6, 6.2);
  camera.lookAt(0, 1.05, 0);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xf3d6dc, 1.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(2.5, 4, 3);
  scene.add(sun);

  const gradientMap = toonGradient();
  const mats = new Map<number, THREE.MeshToonMaterial>();
  const mat = (color: number) => {
    if (!mats.has(color)) mats.set(color, new THREE.MeshToonMaterial({ color, gradientMap }));
    return mats.get(color)!;
  };
  const mesh = (geo: THREE.BufferGeometry, color: number | THREE.Material, parent: THREE.Object3D, pos?: [number, number, number], scale?: [number, number, number]) => {
    const m = new THREE.Mesh(geo, typeof color === "number" ? mat(color) : color);
    if (pos) m.position.set(...pos);
    if (scale) m.scale.set(...scale);
    parent.add(m);
    return m;
  };
  const sphere = (r: number, seg = 24) => new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75));
  const capsule = (r: number, len: number) => new THREE.CapsuleGeometry(r, len, 6, 14);

  // ---------------------------------------------------------------- Ground
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  scene.add(shadow);
  const cushion = mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.22, 32), COLORS.cushion, scene, [0, 0.11, 0]);
  mesh(new THREE.TorusGeometry(0.62, 0.07, 10, 40), COLORS.cushion, cushion, [0, 0.1, 0]).rotation.x = Math.PI / 2;

  // Whole character; turned a little towards the page.
  const mimi = new THREE.Group();
  mimi.position.y = 0.22;
  mimi.rotation.y = 0.35;
  scene.add(mimi);

  // ---------------------------------------------------------------- Body
  const body = new THREE.Group();
  mimi.add(body);
  mesh(capsule(0.3, 0.12), COLORS.denim, body, [0, 0.3, 0], [1.05, 1, 0.9]); // overalls (lower)
  mesh(capsule(0.27, 0.12), COLORS.tee, body, [0, 0.58, 0], [1, 1, 0.88]); // tee
  mesh(new THREE.BoxGeometry(0.34, 0.24, 0.06), COLORS.denim, body, [0, 0.5, 0.22]); // bib
  for (const x of [-0.13, 0.13]) {
    const strap = mesh(new THREE.BoxGeometry(0.06, 0.36, 0.05), COLORS.denimDark, body, [x, 0.66, 0.08]);
    strap.rotation.x = -0.55;
    mesh(sphere(0.03, 10), COLORS.button, body, [x, 0.6, 0.255]);
  }

  // ---------------------------------------------------------------- Legs (sitting, feet forward)
  const legs: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.15, 0.2, 0.08);
    body.add(hip);
    const thigh = mesh(capsule(0.12, 0.28), COLORS.denim, hip, [0, 0, 0.2]);
    thigh.rotation.x = Math.PI / 2;
    const knee = new THREE.Group();
    knee.position.set(0, 0, 0.36);
    hip.add(knee);
    const shin = mesh(capsule(0.1, 0.2), COLORS.skin, knee, [0, -0.12, 0.04]);
    shin.rotation.x = 0.35;
    mesh(capsule(0.112, 0.04), COLORS.denim, knee, [0, -0.02, 0.01]); // rolled cuff
    const shoe = mesh(sphere(0.12), COLORS.shoe, knee, [0, -0.28, 0.12], [0.9, 0.7, 1.35]);
    mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 20), COLORS.sole, shoe, [0, -0.1, 0], [1, 1, 1]);
    legs.push(knee);
  }

  // ---------------------------------------------------------------- Arms
  const arms: THREE.Group[] = [];
  const hands: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.29, 0.66, 0.02);
    body.add(shoulder);
    mesh(sphere(0.1), COLORS.tee, shoulder, [0, -0.03, 0]); // sleeve
    const arm = mesh(capsule(0.065, 0.2), COLORS.skin, shoulder, [0, -0.17, 0]);
    hands.push(mesh(sphere(0.08), COLORS.skin, arm, [0, -0.15, 0])); // hand
    shoulder.rotation.z = side * 0.25;
    arms.push(shoulder);
  }

  // ---------------------------------------------------------------- Head
  const head = new THREE.Group();
  head.position.set(0, 1.12, 0);
  body.add(head);
  mesh(sphere(0.48, 32), COLORS.skin, head, [0, 0, 0], [1.05, 0.98, 1]);
  // Hair: back of the head, a cap on top that ends in straight bangs.
  mesh(sphere(0.5, 32), COLORS.hair, head, [0, 0.02, -0.06], [1.07, 1.02, 1]);
  const cap = mesh(new THREE.SphereGeometry(0.515, 32, 20, 0, Math.PI * 2, 0, 1.12), COLORS.hair, head, [0, 0.02, 0.01], [1.05, 1, 1.02]);
  cap.rotation.x = 0.28;
  // Fringe bumps along the bangs line.
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.2;
    mesh(sphere(0.085, 12), COLORS.hair, head, [Math.sin(a) * 0.43, 0.2 - Math.abs(i) * 0.012, Math.cos(a) * 0.38], [1, 0.75, 0.6]);
  }
  // Pigtails with pink ties.
  const tails: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const root = new THREE.Group();
    root.position.set(side * 0.47, 0.08, -0.08);
    head.add(root);
    mesh(sphere(0.07, 12), COLORS.tie, root);
    const tail = mesh(capsule(0.1, 0.26), COLORS.hair, root, [side * 0.06, -0.2, 0]);
    tail.rotation.z = side * 0.25;
    mesh(sphere(0.1, 14), COLORS.hair, tail, [0, -0.19, 0], [0.8, 0.9, 0.8]);
    tails.push(root);
  }

  // Face (on the front of the head).
  const eyes: THREE.Mesh[] = [];
  for (const side of [-1, 1]) {
    const eye = mesh(sphere(0.085, 16), COLORS.eye, head, [side * 0.17, -0.03, 0.42], [0.85, 1.15, 0.5]);
    mesh(sphere(0.028, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), eye, [0.025, 0.035, 0.06]);
    eyes.push(eye);
    mesh(sphere(0.065, 12), new THREE.MeshBasicMaterial({ color: COLORS.cheek, transparent: true, opacity: 0.55 }), head, [side * 0.29, -0.13, 0.36], [1, 0.6, 0.4]);
  }
  const mouth = mesh(new THREE.TorusGeometry(0.05, 0.014, 8, 16, Math.PI), COLORS.mouth, head, [0, -0.15, 0.455]);
  mouth.rotation.z = Math.PI;

  // Round sunglasses pushed up on her head (or a Santa hat at Christmas).
  if (opts.costume === "christmas") {
    const hat = new THREE.Group();
    hat.position.set(0.05, 0.42, -0.02);
    hat.rotation.z = -0.3;
    head.add(hat);
    mesh(new THREE.ConeGeometry(0.36, 0.55, 28), COLORS.santa, hat, [0, 0.25, 0]);
    mesh(new THREE.TorusGeometry(0.34, 0.07, 10, 32), COLORS.tee, hat, [0, 0, 0]).rotation.x = Math.PI / 2;
    mesh(sphere(0.08, 12), COLORS.tee, hat, [0, 0.54, 0]);
  } else {
    const glasses = new THREE.Group();
    glasses.position.set(0, 0.36, 0.22);
    glasses.rotation.x = -0.75;
    head.add(glasses);
    for (const side of [-1, 1]) {
      mesh(new THREE.TorusGeometry(0.1, 0.022, 8, 24), COLORS.glasses, glasses, [side * 0.13, 0, 0]);
      mesh(new THREE.CircleGeometry(0.09, 20), COLORS.lens, glasses, [side * 0.13, 0, -0.005]);
    }
    mesh(new THREE.BoxGeometry(0.08, 0.02, 0.02), COLORS.glasses, glasses, [0, 0.03, 0]);
  }

  // ---------------------------------------------------------------- Ball
  const ball = new THREE.Mesh(sphere(0.13, 20), new THREE.MeshToonMaterial({ map: ballTexture(), gradientMap }));
  scene.add(ball);

  // ---------------------------------------------------------------- Animation
  const clock = new THREE.Clock();
  let waveUntil = 0;
  let paused = false;
  let nextBlink = 1.5;
  const handPos = new THREE.Vector3();

  function frame() {
    const t = clock.getElapsedTime();

    // Breathing and a gentle sway.
    body.position.y = Math.sin(t * 2) * 0.012;
    body.rotation.z = Math.sin(t * 0.9) * 0.03;

    // Swinging feet.
    legs[0].rotation.x = Math.sin(t * 2.4) * 0.22;
    legs[1].rotation.x = Math.sin(t * 2.4 + Math.PI) * 0.22;

    // Toss the ball with her right hand, beside her head (never in front of her face):
    // up for ~1 s, caught, a short pause.
    const cycle = 1.7;
    const p = (t % cycle) / cycle;
    const flying = p < 0.6;
    const k = flying ? p / 0.6 : 0;
    const height = flying ? Math.sin(k * Math.PI) * 0.8 : 0;
    const catchDip = flying ? 0 : Math.sin(((p - 0.6) / 0.4) * Math.PI);

    // Right arm: raised to the side, flicks up on the throw and dips on the catch.
    const waving = t < waveUntil;
    arms[1].rotation.x = -0.75 - (flying ? Math.max(0, 1 - k * 4) * 0.35 : 0) + catchDip * 0.2;
    arms[1].rotation.z = 1.0;
    // Left arm: waves when clicked, otherwise rests and bobs along.
    if (waving) {
      arms[0].rotation.x = -0.3;
      arms[0].rotation.z = -2.5 - Math.sin(t * 14) * 0.35;
    } else {
      arms[0].rotation.x = -0.5 + Math.sin(t * 2) * 0.06;
      arms[0].rotation.z = -0.3;
    }

    // The ball rests just above her right hand and flies straight up from there.
    mimi.updateMatrixWorld(true);
    hands[1].getWorldPosition(handPos);
    ball.position.set(handPos.x, handPos.y + 0.17 + height, handPos.z + 0.02);
    ball.rotation.x = t * 3;
    ball.rotation.z = t * 1.3;

    // She watches the ball (looks up and to her right); pigtails swing behind.
    head.rotation.x = -height * 0.35 + Math.sin(t * 1.3) * 0.03;
    head.rotation.y = -0.25 * (height / 0.8);
    head.rotation.z = Math.sin(t * 1.1) * 0.06 - 0.08 * (height / 0.8) + (waving ? 0.15 : 0);
    tails[0].rotation.z = -0.1 + Math.sin(t * 2.2) * 0.12;
    tails[1].rotation.z = 0.1 - Math.sin(t * 2.2 + 0.4) * 0.12;

    // Blink every few seconds.
    if (t > nextBlink) {
      const b = (t - nextBlink) / 0.15;
      const s = b < 1 ? 1.15 * Math.max(0.1, Math.abs(1 - 2 * b)) : 1.15;
      for (const e of eyes) e.scale.y = s;
      if (b >= 1) nextBlink = t + 2 + Math.random() * 3;
    }

    renderer.render(scene, camera);
  }

  renderer.setAnimationLoop(frame);
  const ro = new ResizeObserver(() => {
    resize();
    camera.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    camera.updateProjectionMatrix();
  });
  ro.observe(canvas);

  return {
    wave() {
      waveUntil = clock.getElapsedTime() + 1.6;
    },
    setPaused(p) {
      if (p === paused) return;
      paused = p;
      if (p) {
        clock.stop();
        renderer.setAnimationLoop(null);
      } else {
        clock.start(); // restarts at 0
        nextBlink = 1;
        waveUntil = 0;
        renderer.setAnimationLoop(frame);
      }
    },
    dispose() {
      ro.disconnect();
      renderer.setAnimationLoop(null);
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          const m = o.material as THREE.Material & { map?: THREE.Texture | null };
          m.map?.dispose();
          m.dispose();
        }
      });
      gradientMap.dispose();
      renderer.dispose();
    },
  };
}
