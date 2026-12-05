// Leads Michalak: jedna scena, jedna historia.
// Zasięg (sfera punktów) → lejek (spirala) → klient (rdzeń z orbitami), sterowane scrollem.
// Tekst i formularz żyją w HTML; canvas stoi w miejscu za treścią.
import * as THREE from 'three';

const root = document.documentElement;
root.classList.add('js');

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isNarrow = () => innerWidth < 860;

/* ---------------------------------------------------------------- UI (działa też bez WebGL) */

// Wejścia elementów przy przewijaniu, z lekkim przesunięciem w obrębie grupy.
document.querySelectorAll('.pains, .steps, .cards').forEach((group) => {
  [...group.children].forEach((el, i) => el.style.setProperty('--d', `${i * 0.08}s`));
});
const revealIO = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); }
  });
}, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
document.querySelectorAll('.reveal').forEach((el) => revealIO.observe(el));

// Pasek nawigacji dostaje tło po zjechaniu z góry.
const nav = document.querySelector('.nav');
const onScrollNav = () => nav.classList.toggle('scrolled', scrollY > 24);
addEventListener('scroll', onScrollNav, { passive: true });
onScrollNav();

// Formularz: bez serwera, składa gotową wiadomość e-mail.
const form = document.querySelector('#lead-form');
const formError = document.querySelector('#form-error');
form.addEventListener('submit', (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  const missing = ['name', 'company', 'contact'].filter((k) => !String(data[k] || '').trim());
  form.querySelectorAll('input').forEach((el) => el.toggleAttribute('aria-invalid', missing.includes(el.name)));
  formError.hidden = missing.length === 0;
  if (missing.length) { form.querySelector(`[name="${missing[0]}"]`).focus(); return; }

  const subject = `Bezpłatna analiza: ${data.company}`;
  const body = [
    `Imię: ${data.name}`,
    `Firma i branża: ${data.company}`,
    `Kontakt: ${data.contact}`,
    `Budżet na reklamy: ${data.budget}`,
    '',
    data.message || '',
  ].join('\n');
  location.href = `mailto:nikodemmichalak2007@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
});

/* ---------------------------------------------------------------- WebGL */

function hasWebGL() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}
if (hasWebGL()) initScene();
else root.classList.add('no-webgl');

function initScene() {
  const canvas = document.querySelector('#webgl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.1, 100);
  camera.position.set(0, 0, 8);

  // rig: przesuwa się między sekcjami i pochyla za kursorem; spin: wolny obrót w spoczynku.
  const rig = new THREE.Group();
  const spin = new THREE.Group();
  rig.add(spin);
  scene.add(rig);

  const ACCENT = new THREE.Color('#ff5a36');
  const R = 1.65;

  /* ---- Cząsteczki z trzema kształtami docelowymi ---- */
  const COUNT = isNarrow() ? 1500 : 2800;
  const posA = new Float32Array(COUNT * 3); // sfera: zasięg
  const posB = new Float32Array(COUNT * 3); // lejek
  const posC = new Float32Array(COUNT * 3); // rdzeń i orbity: klient
  const rand = new Float32Array(COUNT);
  const scale = new Float32Array(COUNT);
  const golden = Math.PI * (3 - Math.sqrt(5));
  const tiltA = new THREE.Euler(1.15, 0, 0.35);
  const tiltB = new THREE.Euler(-0.9, 0, -0.6);
  const v = new THREE.Vector3();

  for (let i = 0; i < COUNT; i++) {
    const r = Math.random();
    rand[i] = r;
    scale[i] = r > 0.97 ? 2.6 : 0.55 + Math.random() * 1.0;

    // A: 72% na powierzchni sfery (rozkład Fibonacciego), reszta to pył dookoła.
    if (i < COUNT * 0.72) {
      const k = i / (COUNT * 0.72);
      const y = 1 - k * 2;
      const rad = Math.sqrt(1 - y * y);
      const th = golden * i;
      v.set(Math.cos(th) * rad, y, Math.sin(th) * rad).multiplyScalar(R + (Math.random() - 0.5) * 0.04);
    } else {
      v.randomDirection().multiplyScalar(2.3 + Math.random() * 3.2);
    }
    posA.set([v.x, v.y, v.z], i * 3);

    // B: lejek ze spiralnych ramion, szeroki u góry, wąski na dole.
    const t = Math.pow(Math.random(), 0.85);
    const arm = i % 5;
    const fr = 0.1 + Math.pow(1 - t, 1.35) * 1.95;
    const fa = t * 13 + arm * ((Math.PI * 2) / 5) + (Math.random() - 0.5) * 0.45;
    posB.set([
      Math.cos(fa) * fr + (Math.random() - 0.5) * 0.05,
      1.7 - t * 3.6,
      Math.sin(fa) * fr + (Math.random() - 0.5) * 0.05,
    ], i * 3);

    // C: gęsty rdzeń i dwie przechylone orbity.
    const q = Math.random();
    if (q < 0.5) {
      v.randomDirection().multiplyScalar(Math.cbrt(Math.random()) * 0.42);
    } else {
      const ang = Math.random() * Math.PI * 2;
      const orR = (q < 0.75 ? 1.3 : 1.65) + (Math.random() - 0.5) * 0.06;
      v.set(Math.cos(ang) * orR, (Math.random() - 0.5) * 0.03, Math.sin(ang) * orR);
      v.applyEuler(q < 0.75 ? tiltA : tiltB);
    }
    posC.set([v.x, v.y, v.z], i * 3);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(posA, 3));
  geo.setAttribute('aB', new THREE.BufferAttribute(posB, 3));
  geo.setAttribute('aC', new THREE.BufferAttribute(posC, 3));
  geo.setAttribute('aRand', new THREE.BufferAttribute(rand, 1));
  geo.setAttribute('aScale', new THREE.BufferAttribute(scale, 1));

  const uniforms = {
    uTime: { value: 0 },
    uProgress: { value: 0 },
    uSize: { value: 30 },
    uPR: { value: 1 },
    uColA: { value: new THREE.Vector3(1.0, 0.35, 0.21) },
    uColB: { value: new THREE.Vector3(1.0, 0.86, 0.78) },
    uOpacity: { value: 0.95 },
  };

  const points = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      uniform float uTime, uProgress, uSize, uPR;
      attribute vec3 aB;
      attribute vec3 aC;
      attribute float aRand;
      attribute float aScale;
      varying float vRand;
      varying float vCore;
      mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
      void main() {
        // Każda cząstka rusza z lekkim opóźnieniem, więc przejście płynie, a nie przeskakuje.
        float p1 = smoothstep(0.0, 1.0, clamp(uProgress * 1.3 - aRand * 0.3, 0.0, 1.0));
        float p2 = smoothstep(0.0, 1.0, clamp((uProgress - 1.0) * 1.3 - aRand * 0.3, 0.0, 1.0));

        vec3 b = aB;
        b.xz = rot(uTime * (0.22 + (1.7 - aB.y) * 0.12)) * b.xz;   // im niżej w lejku, tym szybciej
        vec3 c = aC;
        c.xz = rot(uTime * 0.35) * c.xz;

        vec3 pos = mix(position, b, p1);
        pos = mix(pos, c, p2);

        // Oddech i lekkie rozdmuchanie w trakcie przejścia.
        pos += 0.03 * vec3(sin(uTime * 0.9 + aRand * 40.0), cos(uTime * 0.7 + aRand * 23.0), sin(uTime * 0.8 + aRand * 31.0));
        float mid = sin(p1 * 3.14159) + sin(p2 * 3.14159);
        pos += normalize(pos + 1e-4) * mid * 0.35 * (aRand - 0.35);

        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * aScale * uPR / -mv.z * (1.0 + p2 * 0.25);
        vRand = aRand;
        vCore = p2 * (1.0 - smoothstep(0.3, 0.6, length(aC)));
      }`,
    fragmentShader: /* glsl */`
      uniform vec3 uColA, uColB;
      uniform float uOpacity;
      varying float vRand;
      varying float vCore;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = pow(smoothstep(0.5, 0.0, d), 1.7);
        vec3 col = mix(uColA, uColB, clamp(step(0.8, vRand) + vCore * 0.7, 0.0, 1.0));
        gl_FragColor = vec4(col, a * uOpacity);
      }`,
  }));
  spin.add(points);

  /* ---- Geodezyjna siatka: widoczna tylko na etapie „zasięgu” ---- */
  const ico = new THREE.IcosahedronGeometry(R, 3);
  const wire = new THREE.LineSegments(
    new THREE.WireframeGeometry(ico),
    new THREE.LineBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  spin.add(wire);

  // Węzły siatki (bez duplikatów) jako jaśniejsze kropki.
  const seen = new Set();
  const nodes = [];
  const ip = ico.attributes.position;
  for (let i = 0; i < ip.count; i++) {
    const key = `${ip.getX(i).toFixed(3)},${ip.getY(i).toFixed(3)},${ip.getZ(i).toFixed(3)}`;
    if (!seen.has(key)) { seen.add(key); nodes.push(ip.getX(i), ip.getY(i), ip.getZ(i)); }
  }
  const nodeGeo = new THREE.BufferGeometry();
  nodeGeo.setAttribute('position', new THREE.Float32BufferAttribute(nodes, 3));
  const nodeMat = new THREE.PointsMaterial({
    color: 0xffe2d6, size: 0.05, sizeAttenuation: true, transparent: true, opacity: 0.9,
    map: makeGlowTexture('#ffffff'), blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const nodePoints = new THREE.Points(nodeGeo, nodeMat);
  spin.add(nodePoints);

  /* ---- Poświata w środku ---- */
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeGlowTexture('#ff5a36'), transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  glow.scale.setScalar(5.2);
  rig.add(glow);

  /* ---- Scroll: kotwice sekcji → postęp historii, położenie i skala obiektu ---- */
  // [data-stage] = etap kształtu (0 sfera, 1 lejek, 2 klient); położenie zależy od tego, po której stronie jest tekst.
  const sections = [...document.querySelectorAll('[data-stage]')];
  let anchors = [];
  function layoutFor(section) {
    const narrow = isNarrow();
    if (narrow) return { x: 0, y: section.classList.contains('hero') ? 1.15 : 0.6, s: 0.72 };
    if (section.classList.contains('hero')) return { x: 1.85, y: 0, s: 1 };
    if (section.classList.contains('contact')) return { x: 2.25, y: 0, s: 1.05 };
    if (section.classList.contains('wide')) return { x: 0, y: 0, s: 0.95 };
    return { x: section.classList.contains('right') ? -1.95 : 1.95, y: 0, s: 1 };
  }
  function measure() {
    anchors = sections.map((s) => {
      const top = s.getBoundingClientRect().top + scrollY;
      const center = s.classList.contains('hero') ? top + innerHeight / 2 : top + s.offsetHeight / 2;
      return { at: center, stage: parseFloat(s.dataset.stage), ...layoutFor(s) };
    });
  }
  function sample() {
    const y = scrollY + innerHeight / 2;
    if (y <= anchors[0].at) return anchors[0];
    for (let i = 1; i < anchors.length; i++) {
      const a = anchors[i - 1], b = anchors[i];
      if (y <= b.at) {
        const t = THREE.MathUtils.smoothstep((y - a.at) / (b.at - a.at), 0, 1);
        const l = THREE.MathUtils.lerp;
        return { stage: l(a.stage, b.stage, t), x: l(a.x, b.x, t), y: l(a.y, b.y, t), s: l(a.s, b.s, t) };
      }
    }
    return anchors[anchors.length - 1];
  }

  /* ---- Kursor: paralaksa z wygładzaniem (to ono daje wrażenie „premium”) ---- */
  const pointer = { x: 0, y: 0 };
  if (!reduceMotion) {
    addEventListener('pointermove', (e) => {
      pointer.x = (e.clientX / innerWidth) * 2 - 1;
      pointer.y = -(e.clientY / innerHeight) * 2 + 1;
    }, { passive: true });
  }

  /* ---- Rozmiar ---- */
  function resize() {
    const pr = Math.min(devicePixelRatio, isNarrow() ? 1.5 : 2);
    renderer.setPixelRatio(pr);
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    uniforms.uPR.value = pr;
    measure();
  }
  addEventListener('resize', resize);
  new ResizeObserver(measure).observe(document.body);
  document.fonts?.ready.then(measure);
  resize();

  /* ---- Pętla ---- */
  const { damp } = THREE.MathUtils;
  const state = { ...sample() };
  let time = 0;
  let last = performance.now();
  let first = true;

  function tick(now) {
    const dt = Math.min((now - last) / 1000, 0.1); // sekundy od poprzedniej klatki
    last = now;
    time += dt * (reduceMotion ? 0.2 : 1);

    const target = sample();
    state.stage = damp(state.stage, target.stage, 3, dt);
    state.x = damp(state.x, target.x, 3, dt);
    state.y = damp(state.y, target.y, 3, dt);
    state.s = damp(state.s, target.s, 3, dt);

    uniforms.uTime.value = time;
    uniforms.uProgress.value = state.stage;
    // Na telefonie scena leży pod tekstem, więc po hero przygasa.
    uniforms.uOpacity.value = isNarrow() ? 0.95 - THREE.MathUtils.clamp(state.stage / 0.4, 0, 1) * 0.45 : 0.95;

    const sphereVis = 1 - THREE.MathUtils.clamp(state.stage / 0.55, 0, 1);
    wire.material.opacity = 0.22 * sphereVis;
    nodeMat.opacity = 0.9 * sphereVis;
    wire.visible = nodePoints.visible = sphereVis > 0.01;
    const core = THREE.MathUtils.clamp(state.stage - 1, 0, 1);
    glow.material.opacity = 0.32 + core * 0.45;
    glow.scale.setScalar(5.2 - core * 1.2);

    rig.position.set(state.x, state.y, 0);
    rig.scale.setScalar(state.s);
    rig.rotation.y = damp(rig.rotation.y, pointer.x * 0.35, 4, dt);
    rig.rotation.x = damp(rig.rotation.x, -pointer.y * 0.22, 4, dt);
    if (!reduceMotion) spin.rotation.y += dt * 0.07;
    spin.rotation.z = damp(spin.rotation.z, state.stage > 0.6 && state.stage < 1.4 ? 0 : 0.18, 2, dt);

    camera.position.x = damp(camera.position.x, pointer.x * 0.25, 3, dt);
    camera.position.y = damp(camera.position.y, pointer.y * 0.15, 3, dt);
    camera.lookAt(0, 0, 0);

    renderer.render(scene, camera);
    if (first) { first = false; requestAnimationFrame(() => root.classList.add('is-ready')); }
  }

  // Nie rysujemy, gdy karta jest w tle.
  const play = () => { last = performance.now(); renderer.setAnimationLoop(tick); };
  document.addEventListener('visibilitychange', () => (document.hidden ? renderer.setAnimationLoop(null) : play()));
  canvas.addEventListener('webglcontextlost', () => { renderer.setAnimationLoop(null); root.classList.remove('is-ready'); });
  play();
}

function makeGlowTexture(color) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, color);
  grd.addColorStop(0.25, color + 'aa');
  grd.addColorStop(1, color + '00');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
