import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TONES, INK, givenName, randomIndex } from './members';
import { getImage } from './image';
import { clack } from './sound';

const R = 1.6; // bán kính lồng
const FLOOR = -2.45;
const GRAVITY = 13;
const STEP = 1 / 120;
const MAX_BALLS = 120;
const GATE = new THREE.Vector3(0, -1.72, 0.45);
const CHUTE_END = new THREE.Vector3(0, -2.12, 2.55);
const RAIL = 0.15;

/* ---------- Dựng khung thép ---------- */

function tube(points, radius, { closed = false, tension = 0.5, segments = 64 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points, closed, 'catmullrom', tension);
  return new THREE.TubeGeometry(curve, segments, radius, 8, closed);
}

function rod(a, b, radius) {
  return new THREE.TubeGeometry(new THREE.LineCurve3(a, b), 1, radius, 10);
}

const v = (x, y, z) => new THREE.Vector3(x, y, z);

function cageWires() {
  const parts = [];
  const rings = 15;
  for (let i = 1; i < rings; i++) {
    const a = (i / rings) * Math.PI;
    const ring = new THREE.TorusGeometry(R * Math.sin(a), 0.014, 6, 72);
    ring.rotateY(Math.PI / 2);
    ring.translate(R * Math.cos(a), 0, 0);
    parts.push(ring);
  }
  for (let i = 0; i < 12; i++) {
    const rib = new THREE.TorusGeometry(R + 0.018, 0.017, 6, 48, Math.PI);
    rib.rotateX((i / 12) * Math.PI * 2);
    parts.push(rib);
  }
  for (const side of [-1, 1]) {
    const hub = new THREE.CylinderGeometry(0.13, 0.13, 0.08, 24);
    hub.rotateZ(Math.PI / 2);
    hub.translate(side * (R + 0.02), 0, 0);
    parts.push(hub);
  }
  return mergeGeometries(parts.map((g) => g.toNonIndexed()));
}

function standWires() {
  const parts = [];
  for (const s of [-1, 1]) {
    const x = s * 1.86;
    const w = 0.34;
    // Chân đế: vòng thép bo tròn hai đầu, đặt sát sàn
    parts.push(
      tube(
        [
          v(x - w, FLOOR, -1.5), v(x - w, FLOOR, 0), v(x - w, FLOOR, 1.5),
          v(x - w * 0.6, FLOOR, 1.86), v(x + w * 0.6, FLOOR, 1.86),
          v(x + w, FLOOR, 1.5), v(x + w, FLOOR, 0), v(x + w, FLOOR, -1.5),
          v(x + w * 0.6, FLOOR, -1.86), v(x - w * 0.6, FLOOR, -1.86),
        ],
        0.045,
        { closed: true, segments: 140 }
      )
    );
    // Chân chữ A
    for (const z of [-1.05, 1.05]) {
      parts.push(rod(v(x, 0.05, z * 0.04), v(x - s * w, FLOOR, z), 0.04));
    }
    parts.push(rod(v(x - s * w * 0.62, -1.5, -0.65), v(x - s * w * 0.62, -1.5, 0.65), 0.028));
    const collar = new THREE.TorusGeometry(0.1, 0.035, 10, 28);
    collar.rotateY(Math.PI / 2);
    collar.translate(x, 0.05, 0);
    parts.push(collar);
  }
  // Hai thanh ngang nối chân
  for (const z of [-1.05, 1.05]) {
    parts.push(rod(v(-1.52, FLOOR, z), v(1.52, FLOOR, z), 0.035));
  }
  // Máng hứng bóng
  for (const s of [-1, 1]) {
    parts.push(
      tube(
        [
          v(s * RAIL, -1.62, -0.35),
          v(s * RAIL, GATE.y - 0.02, GATE.z),
          v(s * RAIL, -1.94, 1.5),
          v(s * RAIL, CHUTE_END.y, CHUTE_END.z),
          v(s * RAIL, CHUTE_END.y + 0.04, CHUTE_END.z + 0.32),
          v(s * RAIL, CHUTE_END.y + 0.3, CHUTE_END.z + 0.4),
        ],
        0.026,
        { segments: 80 }
      )
    );
    // Thành máng
    parts.push(rod(v(s * 0.36, -1.52, 0.2), v(s * 0.36, CHUTE_END.y + 0.22, CHUTE_END.z + 0.36), 0.02));
  }
  parts.push(rod(v(-0.36, CHUTE_END.y + 0.22, CHUTE_END.z + 0.36), v(0.36, CHUTE_END.y + 0.22, CHUTE_END.z + 0.36), 0.02));
  // Chân đỡ máng, hàn vào hai thanh ray
  for (const s of [-1, 1]) {
    const x = s * RAIL;
    parts.push(rod(v(x, -1.87, 1.05), v(s * 0.3, FLOOR, 1.05), 0.024));
    parts.push(rod(v(x, CHUTE_END.y, CHUTE_END.z), v(s * 0.3, FLOOR, CHUTE_END.z), 0.024));
    parts.push(rod(v(s * 0.36, CHUTE_END.y + 0.22, CHUTE_END.z + 0.36), v(x, CHUTE_END.y + 0.04, CHUTE_END.z + 0.32), 0.02));
  }
  parts.push(rod(v(-0.3, FLOOR, CHUTE_END.z), v(0.3, FLOOR, CHUTE_END.z), 0.024));
  return mergeGeometries(parts.map((g) => g.toNonIndexed()));
}

function crank(steel, wood) {
  const group = new THREE.Group();
  const arm = mergeGeometries(
    [
      rod(v(-2.0, 0, 0), v(-R, 0, 0), 0.05),
      tube(
        [v(R, 0, 0), v(2.12, 0, 0), v(2.24, 0.08, 0.02), v(2.28, 0.5, 0.06), v(2.36, 0.62, 0.07), v(2.5, 0.64, 0.07)],
        0.045,
        { segments: 60 }
      ),
    ].map((g) => g.toNonIndexed())
  );
  group.add(new THREE.Mesh(arm, steel));
  const profile = [
    [0, 0], [0.085, 0.01], [0.115, 0.07], [0.1, 0.22], [0.13, 0.45], [0.135, 0.6], [0.1, 0.72], [0, 0.76],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const grip = new THREE.Mesh(
    new THREE.LatheGeometry(new THREE.SplineCurve(profile).getPoints(40), 32),
    wood
  );
  grip.rotation.z = -Math.PI / 2;
  grip.position.set(2.46, 0.64, 0.07);
  group.add(grip);
  return group;
}

/* ---------- Hoa văn trên bóng ---------- */

function drawBall(canvas, member, tone, photo) {
  const ctx = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  ctx.fillStyle = tone;
  ctx.fillRect(0, 0, w, h);
  if (!member) return;
  const label = givenName(member.name).slice(0, 9);
  for (const cx of [w * 0.25, w * 0.75]) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, h / 2, h * 0.29, 0, Math.PI * 2);
    ctx.fillStyle = '#fff';
    ctx.fill();
    if (photo) {
      ctx.beginPath();
      ctx.arc(cx, h / 2, h * 0.265, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(photo, cx - h * 0.27, h * 0.23, h * 0.54, h * 0.54);
    } else {
      let size = h * 0.3;
      ctx.font = `${size}px "Paytone One", sans-serif`;
      size = Math.min(size, (size * h * 0.48) / ctx.measureText(label).width);
      ctx.font = `${size}px "Paytone One", sans-serif`;
      ctx.fillStyle = INK;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, h / 2 + size * 0.04);
    }
    ctx.restore();
  }
}

/* ---------- Cảnh ---------- */

export function createCageScene(host, { onDrawn, onTap }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.03);
  scene.environment = envTarget.texture;
  scene.environmentIntensity = 0.75;

  const sun = new THREE.DirectionalLight('#fff6e6', 2.1);
  sun.position.set(-3.5, 8, 4.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 });
  scene.add(sun);

  const steel = new THREE.MeshStandardMaterial({ color: '#1d1b26', metalness: 0.45, roughness: 0.34 });
  const wood = new THREE.MeshPhysicalMaterial({ color: '#e0a765', roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.4 });

  const drum = new THREE.Group();
  drum.add(new THREE.Mesh(cageWires(), steel), crank(steel, wood));
  const clasp = new THREE.Mesh(
    new THREE.TorusGeometry(0.1, 0.03, 10, 24),
    new THREE.MeshStandardMaterial({ color: '#e8b43c', metalness: 0.9, roughness: 0.25 })
  );
  clasp.position.set(0.18, 0, R + 0.05);
  drum.add(clasp);
  scene.add(drum, new THREE.Mesh(standWires(), steel));

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.ShadowMaterial({ color: '#4a3a10', opacity: 0.2 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = FLOOR - 0.045;
  scene.add(floor);
  scene.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = o !== floor;
      o.receiveShadow = true;
    }
  });

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0.1, -0.62, 0.2);
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.minPolarAngle = 0.9;
  controls.maxPolarAngle = 1.62;
  const viewDir = new THREE.Vector3(-0.56, 0.3, 0.86).normalize();
  camera.position.copy(controls.target).addScaledVector(viewDir, 11);
  // Trên điện thoại, vuốt dọc vẫn cuộn trang
  renderer.domElement.style.touchAction = 'pan-y';

  /* Bóng */
  const sphere = new THREE.SphereGeometry(1, 40, 28);
  let balls = [];
  let drawn = null;
  let members = [];
  let made = 0;

  function paint(ball) {
    const { member, canvas, texture, tone } = ball;
    ball.painted = `${member.name}|${member.photo ?? ''}`;
    drawBall(canvas, member, tone, null);
    texture.needsUpdate = true;
    if (member.photo) {
      getImage(member.photo)
        .then((img) => {
          if (ball.gone || ball.member !== member) return;
          drawBall(canvas, member, tone, img);
          texture.needsUpdate = true;
          wake();
        })
        .catch(() => {});
    }
  }

  function makeBall(member, radius) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const mesh = new THREE.Mesh(
      sphere,
      new THREE.MeshPhysicalMaterial({ map: texture, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.12 })
    );
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.scale.setScalar(radius);
    mesh.quaternion.random();
    const a = Math.random() * Math.PI * 2;
    const spread = Math.sqrt(Math.random()) * (R - radius) * 0.6;
    mesh.position.set(Math.cos(a) * spread, -0.5 + Math.random() * 1.2, Math.sin(a) * spread);
    scene.add(mesh);
    const ball = {
      member, mesh, canvas, texture, r: radius,
      tone: TONES[made++ % TONES.length],
      p: mesh.position,
      vel: new THREE.Vector3(),
      spin: new THREE.Vector3(),
    };
    paint(ball);
    return ball;
  }

  function dropBall(ball) {
    ball.gone = true;
    scene.remove(ball.mesh);
    ball.texture.dispose();
    ball.mesh.material.dispose();
  }

  const radiusFor = (n) => Math.min(0.37, Math.max(0.17, R * Math.cbrt(0.17 / Math.max(n, 1))));

  function setMembers(next) {
    members = next;
    const byId = new Map(next.map((m) => [m.id, m]));
    const limit = Math.min(next.length, MAX_BALLS);
    const radius = radiusFor(limit);
    const kept = [];
    for (const b of balls) {
      const m = byId.get(b.member.id);
      if (!m || kept.length >= limit) {
        dropBall(b);
        continue;
      }
      b.member = m;
      if (b.painted !== `${m.name}|${m.photo ?? ''}`) paint(b);
      b.r = radius;
      b.mesh.scale.setScalar(radius);
      kept.push(b);
    }
    const inside = new Set(kept.map((b) => b.member.id));
    if (drawn) inside.add(drawn.member.id);
    for (const m of next) {
      if (kept.length >= limit) break;
      if (!inside.has(m.id)) kept.push(makeBall(m, radius));
    }
    balls = kept;
    wake();
  }

  /* Vật lý: các quả cầu trong một vỏ cầu đang quay quanh trục x */
  const n = new THREE.Vector3();
  const rel = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  let omega = 0;
  let lastClack = 0;

  function step(dt) {
    for (const b of balls) {
      b.vel.y -= GRAVITY * dt;
      b.vel.multiplyScalar(1 - 0.12 * dt);
      b.p.addScaledVector(b.vel, dt);
    }
    for (let i = 0; i < balls.length; i++) {
      const a = balls[i];
      for (let j = i + 1; j < balls.length; j++) {
        const b = balls[j];
        n.subVectors(b.p, a.p);
        const min = a.r + b.r;
        const d2 = n.lengthSq();
        if (d2 >= min * min || d2 < 1e-9) continue;
        const d = Math.sqrt(d2);
        n.divideScalar(d);
        const push = (min - d) * 0.42;
        a.p.addScaledVector(n, -push);
        b.p.addScaledVector(n, push);
        rel.subVectors(b.vel, a.vel);
        const closing = rel.dot(n);
        if (closing < 0) {
          const bounce = closing < -0.6 ? 0.45 : 0;
          const impulse = (-(1 + bounce) * closing) / 2;
          a.vel.addScaledVector(n, -impulse);
          b.vel.addScaledVector(n, impulse);
          const now = performance.now();
          if (omega > 0.3 && closing < -1.6 && now - lastClack > 45) {
            lastClack = now;
            clack(-closing);
          }
        }
      }
    }
    for (const b of balls) {
      const dist = b.p.length();
      const limit = R - 0.03 - b.r;
      if (dist > limit) {
        n.copy(b.p).divideScalar(dist);
        b.p.copy(n).multiplyScalar(limit);
        const out = b.vel.dot(n);
        const normal = Math.max(out, 0) * (out > 0.8 ? 1.4 : 1);
        b.vel.addScaledVector(n, -normal);
        // Ma sát với thành lồng: kéo bóng đi theo chiều quay
        tmp.set(0, -omega * n.z * R, omega * n.y * R);
        rel.crossVectors(b.spin, n).multiplyScalar(b.r).add(b.vel).sub(tmp);
        rel.addScaledVector(n, -rel.dot(n));
        const slip = rel.length();
        if (slip > 1e-4) {
          const grip = Math.min(slip * 0.2857, 0.85 * (normal + GRAVITY * dt));
          rel.multiplyScalar(grip / slip);
          b.vel.sub(rel);
          tmp.crossVectors(n, rel).multiplyScalar(-2.5 / b.r);
          b.spin.add(tmp);
        }
        // Gân lồng hất bóng lên khi quay nhanh
        if (omega > 1.5 && Math.random() < dt * 2.2) {
          b.vel.addScaledVector(n, -(2.5 + Math.random() * 3.5));
        }
      }
      b.spin.multiplyScalar(1 - 0.9 * dt);
      const w = b.spin.length();
      if (w > 1e-3) {
        quat.setFromAxisAngle(tmp.copy(b.spin).divideScalar(w), w * dt);
        b.mesh.quaternion.premultiply(quat);
      }
    }
  }

  /* Diễn biến một lượt quay */
  let run = null;

  function speedAt(t, length) {
    const up = Math.min(t / 0.7, 1);
    const down = Math.min(Math.max((length - t) / 1.1, 0), 1);
    const smooth = (x) => x * x * (3 - 2 * x);
    return 5.2 * smooth(up) * smooth(down) * (1 + 0.18 * Math.sin(t * 2.3));
  }

  function returnDrawn() {
    if (!drawn) return;
    const m = members.find((x) => x.id === drawn.member.id);
    if (m && balls.length < MAX_BALLS) {
      drawn.member = m;
      drawn.r = radiusFor(balls.length + 1);
      drawn.mesh.scale.setScalar(drawn.r);
      drawn.p.set(0, 0.9, 0);
      drawn.vel.set(0, 0, 0);
      drawn.spin.set(0, 0, 0);
      paint(drawn);
      balls.push(drawn);
    } else {
      dropBall(drawn);
    }
    drawn = null;
  }

  function spin(winner, quick) {
    returnDrawn();
    zoomGoal = 0;
    zoomWait = 0;
    // Danh sách dài hơn số bóng trong lồng thì đổi một quả thành người trúng
    if (!balls.some((b) => b.member.id === winner.id)) {
      const b = balls[randomIndex(balls.length)];
      b.member = winner;
      paint(b);
    }
    run = { phase: 'mix', t: 0, length: quick ? 1.2 : 4.6 + Math.random() * 0.8, winner };
    wake();
  }

  const smooth = (x) => x * x * (3 - 2 * x);
  const faceCamera = new THREE.Quaternion();
  const helper = new THREE.Object3D();

  function advance(dt) {
    if (!run) return;
    run.t += dt;
    if (run.phase === 'mix') {
      omega = speedAt(run.t, run.length);
      if (run.t >= run.length + 0.35) {
        omega = 0;
        drawn = balls.find((b) => b.member.id === run.winner.id);
        balls = balls.filter((b) => b !== drawn);
        const seat = Math.sqrt(Math.max(drawn.r ** 2 - RAIL ** 2, 0.001)) + 0.026;
        const at = (p, dy = 0) => p.clone().setY(p.y + dy);
        run.path = new THREE.CatmullRomCurve3([
          drawn.p.clone(),
          v(0, -R + drawn.r + 0.06, 0.2),
          at(GATE, seat + 0.03),
          at(v(0, -1.94, 1.5), seat),
          at(CHUTE_END, seat).setZ(CHUTE_END.z + 0.3 - drawn.r),
        ], false, 'centripetal');
        zoomIn();
        run.phase = 'roll';
        run.t = 0;
      }
    } else if (run.phase === 'roll') {
      const k = Math.min(run.t / 1.5, 1);
      const before = drawn.p.z;
      run.path.getPointAt(Math.min(k * k * 0.75 + k * 0.25, 1), drawn.p);
      quat.setFromAxisAngle(tmp.set(1, 0, 0), (drawn.p.z - before) / drawn.r);
      drawn.mesh.quaternion.premultiply(quat);
      if (k === 1) {
        clack(3);
        run.phase = 'show';
        run.t = 0;
        run.from = drawn.mesh.quaternion.clone();
      }
    } else {
      // Quả bóng xoay mặt có tên về phía người xem
      helper.position.copy(drawn.p);
      helper.lookAt(camera.position);
      faceCamera.copy(helper.quaternion);
      const k = Math.min(run.t / 0.55, 1);
      drawn.mesh.quaternion.slerpQuaternions(run.from, faceCamera, smooth(k));
      if (run.t > 1.1) {
        const { winner } = run;
        const { tone } = drawn;
        run = null;
        onDrawn(winner, tone, drawnOnScreen());
        zoomGoal = 0;
        zoomWait = 1;
      }
    }
  }

  /* Máy quay tiến lại gần quả bóng trúng, rồi lùi về chỗ cũ */
  const home = { position: new THREE.Vector3(), target: new THREE.Vector3() };
  const near = { position: new THREE.Vector3(), target: new THREE.Vector3() };
  let zoom = 0;
  let zoomGoal = 0;
  let zoomWait = 0; // đợi màn chúc mừng che kín rồi mới lùi máy

  function zoomIn() {
    if (zoom === 0) {
      home.position.copy(camera.position);
      home.target.copy(controls.target);
    }
    near.target.copy(CHUTE_END).add(tmp.set(0, 0.35, 0));
    tmp.subVectors(home.position, home.target).multiplyScalar(0.52);
    near.position.copy(near.target).add(tmp);
    controls.enabled = false;
    zoomGoal = 1;
  }

  function moveCamera(dt) {
    if (zoomWait > 0) {
      zoomWait -= dt;
      return;
    }
    if (zoom === zoomGoal) return;
    const change = dt / (zoomGoal ? 2.1 : 0.9);
    zoom = zoomGoal ? Math.min(1, zoom + change) : Math.max(0, zoom - change);
    const k = smooth(zoom);
    camera.position.lerpVectors(home.position, near.position, k);
    controls.target.lerpVectors(home.target, near.target, k);
    camera.lookAt(controls.target);
    if (zoom === 0) controls.enabled = true;
  }

  // Vị trí quả bóng trúng trên màn hình
  function drawnOnScreen() {
    const box = renderer.domElement.getBoundingClientRect();
    tmp.copy(drawn.p).project(camera);
    return { x: box.left + ((tmp.x + 1) / 2) * box.width, y: box.top + ((1 - tmp.y) / 2) * box.height };
  }

  /* Vòng lặp vẽ, tự dừng khi mọi thứ đã nằm yên */
  let frame = 0;
  let last = 0;
  let debt = 0;
  let restUntil = 0;

  function loop(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    advance(dt);
    debt += dt;
    while (debt >= STEP) {
      step(STEP);
      drum.rotation.x += omega * STEP;
      debt -= STEP;
    }
    moveCamera(dt);
    if (controls.enabled) controls.update();
    renderer.render(scene, camera);
    if (run || zoom !== zoomGoal || balls.some((b) => b.vel.lengthSq() > 0.02)) restUntil = Math.max(restUntil, now + 500);
    frame = now < restUntil ? requestAnimationFrame(loop) : 0;
  }

  function wake() {
    restUntil = Math.max(restUntil, performance.now() + 1500);
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }
  }

  function resize() {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    // Lùi máy quay để cả khung luôn nằm trọn trong hình
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const distance = Math.max(3.05 / tanV, 3.25 / (tanV * (Math.min(w, host.parentElement.clientWidth) / h)));
    const place = controls.enabled
      ? { position: camera.position, target: controls.target }
      : home;
    tmp.subVectors(place.position, place.target).setLength(distance);
    place.position.copy(place.target).add(tmp);
    camera.updateProjectionMatrix();
    wake();
  }

  const observer = new ResizeObserver(resize);
  observer.observe(host);
  controls.addEventListener('change', wake);
  controls.addEventListener('start', wake);

  let press = null;
  const down = (e) => (press = [e.clientX, e.clientY]);
  const up = (e) => {
    if (press && Math.hypot(e.clientX - press[0], e.clientY - press[1]) < 5) onTap();
    press = null;
  };
  renderer.domElement.addEventListener('pointerdown', down);
  renderer.domElement.addEventListener('pointerup', up);

  // Font tải xong sau khi bóng đã vẽ thì vẽ lại chữ
  document.fonts.load('40px "Paytone One"', 'Aăđêơư').then(() => {
    balls.forEach(paint);
    wake();
  });

  resize();

  return {
    setMembers,
    spin,
    dispose() {
      cancelAnimationFrame(frame);
      frame = -1; // chặn wake() từ các ảnh tải muộn
      observer.disconnect();
      controls.dispose();
      [...balls, drawn].filter(Boolean).forEach(dropBall);
      scene.traverse((o) => o.geometry?.dispose());
      steel.dispose();
      wood.dispose();
      envTarget.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
