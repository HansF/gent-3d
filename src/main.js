import { soundtrack, mute, tramBell } from "./ambience.js";
import { nearby } from "./nearby.js";
import { buildLife, stops } from "./life.js";
import { surfaces } from "./surfaces.js";
import kuip from "./kuip.json";
import * as T from "three";
const $ = (id) => document.getElementById(id),
  canvas = document.querySelector("canvas"),
  scene = new T.Scene(),
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 1, 40000);
const lite = innerWidth <= 680 || navigator.deviceMemory <= 4;
const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, lite ? 1.25 : 1.6));
const places = [
  ["Stadshal", -140, -1157, 180],
  ["De Krook", 174, -594, 330],
  ["Boekentoren", -95, -105, 420],
  ["Citadelpark", -427, 630, 850],
  ["Gent-Sint-Pieters", -1101, 794, 950],
  ["Gent-Zuid", 419, -380, 760],
  ["Rabot", -1050, -2100],
  ["Watersportbaan", -2430, -666],
  ["Brugse Poort", -1860, -1590],
  ["Coupure", -991, -860],
  ["Ledeberg", 1200, 410],
  ["Muide", 315, -3370],
  ["Gentbrugge", 2340, 315],
  ["Moscou–Flora", 2110, 2220],
  ["Sint-Amandsberg", 1700, -1920],
  ["Wondelgem", -1230, -4480],
  ["The Loop", -2560, 1840],
  ["Schoonmeersen", -1770, 1530],
  ["Krijgslaan", -609, 1460],
  ["Blandijnberg", -121, 0, 500],
  ["Sint-Pietersnieuwstraat", -5, -286, 520],
  ["Wintercircus", 99, -572, 220],
  ["Heirnis", 1300, -790],
  ["Centrum", -207, -1250],
  ["Sint-Pietersplein", -16, 141, 490],
];
let x = -150,
  z = -1070,
  angle = -0.28,
  tilted = true,
  show = true,
  ppm = 1,
  dirty = true,
  W,
  H,
  pitch,
  detail,
  overview = false;
let saved = null,
  stop = 0,
  playing = !matchMedia("(prefers-reduced-motion: reduce)").matches;
let life,
  loading = false,
  stamp = 0,
  drawn = 0;
const clock = { value: 0 },
  dusk = { value: 0 },
  closeup = { value: 0 };

function visit(i) {
  if (!saved) saved = { x, z, ppm, angle, tilted, show };
  clearSelection();
  input.value = "";
  closeList();
  stop = (i + stops.length) % stops.length;
  const [title, a, b, rotation, width] = stops[stop];
  soundtrack(stop);
  $("stopName").textContent = title;
  $("streetNav").hidden = false;
  document.body.classList.add("walking");
  $("street").textContent = "Terug";
  $("street").setAttribute("aria-pressed", "true");
  show = false;
  tilted = true;
  angle = rotation;
  fly(
    a,
    b,
    Math.min(W / width, H / 32) * (mobile() ? (stop >= 3 ? 1.39 : 1.7) : 1.14),
  );
}
function leave(back = true) {
  if (!saved) return;
  const prev = saved;
  saved = null;
  mute();
  show = prev.show;
  $("streetNav").hidden = true;
  document.body.classList.remove("walking");
  $("street").textContent = "Straatleven";
  $("street").setAttribute("aria-pressed", "false");
  dusk.value = 0;
  $("dusk").setAttribute("aria-pressed", "false");
  if (back) {
    tilted = prev.tilted;
    angle = prev.angle;
    fly(prev.x, prev.z, prev.ppm);
  }
  dirty = true;
}
function updateLife() {
  const near =
    stops.some(([, a, b]) => Math.hypot(x - a, z - b) < 155) &&
    ppm > 2 &&
    !flight;
  if (near && !paving.value) loadPaving();
  if (near && !loading && !life) {
    loading = true;
    buildLife(scene, clock, dusk, (failed) => {
      dirty = true;
      if (failed) notify("Sommige details ontbreken");
    })
      .then((obj) => {
        life = obj;
        dirty = true;
      })
      .catch((e) => {
        console.warn(e);
        notify("Straatleven niet geladen. Probeer opnieuw.");
        $("street").addEventListener("click", () => (loading = false), {
          once: true,
        });
      });
  }
  closeup.value = clamp((ppm - 2) / 4, 0, 1);
  if (life) {
    life.root.visible = near;
    if (near) {
      life.focus(x, z);
      life.update(clock.value, x, z);
    }
  }
}
function tick() {
  const now = performance.now();
  if (
    saved &&
    life?.root.visible &&
    playing &&
    !document.hidden &&
    !$("guide").open &&
    !$("info").open
  ) {
    clock.value += Math.min(0.1, (now - stamp) / 1000);
    if (!dirty && !flight && now - drawn > 1000 / (lite ? 20 : 30)) {
      life.update(clock.value, x, z);
      if (stop === 0) tramBell(clock.value);
      renderer.render(scene, camera);
      drawn = now;
    }
  }
  stamp = now;
}

const bg = new T.MeshBasicMaterial({ color: 0xffffff }),
  base = new T.Mesh(new T.PlaneGeometry(8000, 9000), bg);
base.rotation.x = -Math.PI / 2;
base.position.set(40, -13, -1300);
scene.add(base);
const loader = new T.TextureLoader();
function texture(file) {
  loader.load(
    file,
    (t) => {
      t.colorSpace = T.SRGBColorSpace;
      bg.map?.dispose();
      document.body.style.backgroundImage = "none";
      bg.map = t;
      bg.needsUpdate = true;
      dirty = true;
      if (!lite && file.startsWith("preview")) texture("map.webp");
    },
    undefined,
    () => {
      if (!bg.map) notify("Overzicht niet geladen · vernieuw de pagina");
    },
  );
}
texture("preview.jpg");
const shade = loader.load(lite ? "small.webp" : "shade.webp", () => {
  dirty = true;
});
const paving = { value: null };
function loadPaving() {
  const t = loader.load("gent/kasseien.webp", () => {
    dirty = true;
  });
  t.wrapS = t.wrapT = T.RepeatWrapping;
  paving.value = t;
}
const mat = new T.ShaderMaterial({
  uniforms: { paving, time: clock, dusk, closeup, shade: { value: shade } },
  side: T.DoubleSide,
  vertexShader: `
attribute float tint;attribute float wall;varying float facade;
varying vec3 col;varying vec3 world;
void main(){
 facade=wall;world=(modelMatrix*vec4(position,1.)).xyz;
 float f=tint<0.?tint+65536.:tint;
 col=vec3(floor(f/2048.)/31.,mod(floor(f/32.),64.)/63.,mod(f,32.)/31.);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`,
  fragmentShader: `varying vec3 col;varying vec3 world;uniform sampler2D shade;
${surfaces}
void main(){
 vec2 uv=vec2((world.x+3960.)/8000.,(3200.-world.z)/9000.);
 float h=texture2D(shade,uv).r*85.-10.;
 gl_FragColor=vec4(finish(col,1.-.26*smoothstep(.8,4.,h-world.y)),1.);
}`,
});
const tiles = new Map(),
  pending = new Map(),
  failed = new Set();
let wanted = [];
async function load(id) {
  const controller = new AbortController();
  pending.set(id, controller);
  try {
    const r = await fetch("tiles/" + id + ".bin", {
      signal: controller.signal,
    });
    if (!r.ok) throw Error(r.status);
    let raw = await r.arrayBuffer();
    if (new Uint8Array(raw)[0] == 31 && new Uint8Array(raw)[1] == 139)
      raw = await new Response(
        new Blob([raw]).stream().pipeThrough(new DecompressionStream("gzip")),
      ).arrayBuffer();
    const a = new Int16Array(raw),
      v = new Int16Array(a.length * 1.2);
    const wall = new Uint8Array(a.length * 0.3);
    for (let i = 0, j = 0; i < a.length; i += 10) {
      if (
        Math.min(a[i + 1], a[i + 4], a[i + 7]) === -10 &&
        Math.max(a[i + 1], a[i + 4], a[i + 7]) > 110
      )
        wall.fill(1, j / 4, j / 4 + 3);
      for (let k = 0; k < 9; k += 3) {
        v[j++] = a[i + k];
        v[j++] = a[i + k + 1];
        v[j++] = a[i + k + 2];
        v[j++] = a[i + 9];
      }
    }
    const g = new T.BufferGeometry(),
      b = new T.InterleavedBuffer(v, 4);
    g.setAttribute("position", new T.InterleavedBufferAttribute(b, 3, 0));
    g.setAttribute("wall", new T.BufferAttribute(wall, 1));
    g.setAttribute("tint", new T.InterleavedBufferAttribute(b, 1, 3));
    const mesh = new T.Mesh(g, mat);
    mesh.scale.setScalar(0.02);
    mesh.position.set(
      (id % 20) * 400 - 3760,
      0,
      Math.floor(id / 20) * 400 - 5600,
    );
    tiles.set(id, mesh);
    scene.add(mesh);
  } catch (e) {
    if (e.name === "AbortError") return;
    failed.add(id);
    console.warn(id, e);
  } finally {
    pending.delete(id);
    dirty = true;
  }
}
const clamp = (v, l, h) => Math.max(l, Math.min(v, h));
function fit() {
  return Math.min(W / 8400, H / 9550);
}
function resize() {
  const fitted = W && Math.abs(ppm - fit()) < 0.00001;
  W = innerWidth;
  H = innerHeight;
  if (fitted) ppm = fit();
  renderer.setSize(W, H);
  dirty = true;
}
resize();
ppm = Math.max(Math.max(W, H) / 1450, Math.min(W / 1200, H / 945));
window.onresize = resize;
const input = $("search"),
  list = $("results"),
  mobile = () => W <= 680;
const types = {
  museum: "Museum",
  library: "Bibliotheek",
  attraction: "Bezienswaardigheid",
  castle: "Kasteel",
  bridge: "Brug",
  cathedral: "Kathedraal",
  university: "Universiteit",
  school: "School",
  park: "Park",
  theatre: "Theater",
  place_of_worship: "Gebedshuis",
  parking: "Parking",
  hospital: "Ziekenhuis",
  place: "Plek",
  station: "Station",
};
const street = new Set(
  "residential living_street tertiary path cycleway pedestrian unclassified footway service primary secondary trunk track steps".split(
    " ",
  ),
);
const normalize = (t) =>
  t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\bsint/g, "st")
    .replace(/[^a-z0-9]/g, "");
const lookup = new Map();
function register(p) {
  lookup.set(normalize(p[0]), p);
  return p;
}
places.forEach((p) => {
  p[4] = p[3] ? "Herkenningspunt" : "Buurt";
  register(p);
});
const popular = [
  "Gravensteen",
  "De Krook",
  "Belfort",
  "Sint-Baafskathedraal",
  "Sint-Niklaaskerk",
  "Sint-Michielskerk",
  "Sint-Jacobskerk",
  "Graslei",
  "Citadelpark",
  "Gent-Sint-Pieters",
  "Stadshal",
  "Vrijdagmarkt",
];
const highlights = new Set([
  ...popular,
  "Korenmarkt",
  "Sint-Baafskathedraal",
  "Sint-Michielsbrug",
  "Sint-Niklaaskerk",
  "Museum voor Schone Kunsten",
  "Sint-Pietersabdij",
  "Dampoort",
]);
let chosen = null,
  results = [],
  active = -1,
  flight = null,
  ready = false;
const pins = new Map();
function pin(p) {
  if (pins.has(p)) return pins.get(p);
  const b = document.createElement("button");
  b.textContent = p[0];
  b.className = "pin";
  b.onclick = () => jump(p);
  b.hidden = true;
  $("labels").append(b);
  pins.set(p, b);
  return b;
}
places.forEach(pin);
const tour = [
  "Gravensteen",
  "Sint-Michielskerk",
  "Sint-Niklaaskerk",
  "Belfort",
  "Sint-Baafskathedraal",
  "Sint-Jacobskerk",
];
for (const [name, [a, b, type, note, alias, top]] of Object.entries(kuip)) {
  const p =
    lookup.get(normalize(name)) ||
    register([
      name,
      a,
      b,
      top ? 230 : type === "Brug" ? 280 : 460,
      type,
      alias,
    ]);
  p[6] = note;
  p[7] = top;
  if (top) {
    pin(p);
    highlights.add(name);
  }
}
$("next").onclick = () =>
  jump(
    lookup.get(normalize(tour[(tour.indexOf(chosen[0]) + 1) % tour.length])),
  );

fetch("places.json")
  .then((r) => r.json())
  .then((data) => {
    for (const [name, a, b, type, alias] of data) {
      const key = normalize(name);
      if (!key || lookup.has(key)) continue;
      const p = register([
        name,
        a,
        b,
        street.has(type) ? 430 : 315,
        types[type] || (street.has(type) ? "Straat" : "Plek"),
        alias || "",
      ]);
      if (
        highlights.has(name) ||
        ["museum", "theatre", "castle"].includes(type)
      )
        pin(p);
    }
    ready = true;
    dirty = true;
    if (!list.hidden) search();
  })
  .catch(() => notify("Straatnamen niet geladen"));
function closeList(blur = true) {
  list.hidden = true;
  $("selected").hidden = !chosen;
  input.setAttribute("aria-expanded", "false");
  input.removeAttribute("aria-activedescendant");
  if (blur) input.blur();
  active = -1;
}
function search() {
  list.hidden = false;
  list.replaceChildren();
  active = -1;
  $("selected").hidden = true;
  input.setAttribute("aria-expanded", "true");
  input.removeAttribute("aria-activedescendant");
  const q = normalize(input.value);
  if (!q)
    results = popular.map((n) => lookup.get(normalize(n))).filter(Boolean);
  else {
    const matches = [];
    for (const [key, p] of lookup) {
      const rank =
        key === q
          ? 0
          : key.startsWith(q)
            ? 1
            : p[0].split(/[ -]/).some((s) => normalize(s).startsWith(q))
              ? 2
              : key.includes(q)
                ? 3
                : normalize(p[5] || "").includes(q)
                  ? 4
                  : 5;
      if (rank < 5) matches.push([rank + (p[4] === "Straat" ? 0.1 : 0), p]);
    }
    results = matches
      .sort(([r, a], [s, b]) => r - s || a[0].length - b[0].length)
      .slice(0, 10)
      .map((m) => m[1]);
  }
  if (q && "straatleven".startsWith(q))
    results.unshift(...stops.map(([name]) => [name, 0, 0, 0, "Straatleven"]));
  results.forEach((p, i) => {
    const b = document.createElement("button"),
      t = document.createElement("small");
    b.textContent = p[0];
    t.textContent = p[4];
    b.append(t);
    b.id = "option" + i;
    b.setAttribute("role", "option");
    b.tabIndex = -1;
    b.onclick = () => jump(p);
    list.append(b);
  });
  if (!results.length) {
    const b = document.createElement("button");
    b.disabled = true;
    b.textContent = ready
      ? "Geen resultaat · probeer een andere naam"
      : "Straatnamen laden…";
    list.append(b);
  }
  list.scrollTop = 0;
}
input.onfocus = input.oninput = search;
input.onkeydown = (e) => {
  if (e.key === "Escape" || e.key === "Tab") closeList(e.key !== "Tab");
  if (e.key === "Enter" && results.length) jump(results[Math.max(0, active)]);
  if (!results.length || !["ArrowDown", "ArrowUp"].includes(e.key)) return;
  e.preventDefault();
  active =
    active < 0
      ? e.key === "ArrowDown"
        ? 0
        : results.length - 1
      : (active + (e.key === "ArrowDown" ? 1 : -1) + results.length) %
        results.length;
  Array.from(list.children).forEach((b, i) =>
    b.setAttribute("aria-selected", i === active),
  );
  input.setAttribute("aria-activedescendant", "option" + active);
  list.children[active].scrollIntoView({ block: "nearest" });
};
function fly(a, b, zoom) {
  flight = {
    x,
    z,
    ppm,
    a,
    b,
    zoom,
    start: performance.now(),
    duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 520,
  };
  dirty = true;
}
function jump(p) {
  if (p[4] === "Straatleven") {
    visit(stops.findIndex(([name]) => name === p[0]));
    return;
  }
  leave(false);
  closeList();
  input.value = "";
  clearSelection();
  chosen = p;
  pin(p);
  $("place").textContent = p[0];
  const n = tour.indexOf(p[0]);
  $("kind").textContent = n >= 0 ? "Monumenten · " + (n + 1) + " / 6" : p[4];
  $("note").textContent = p[6] || "";
  $("next").hidden = n < 0;
  if (n >= 0) {
    tilted = true;
    $("next").textContent = "Volgende · " + tour[(n + 1) % tour.length] + " →";
  }
  $("selected").hidden = false;
  const sceneId = stops.findIndex(([name]) => name === p[0]);
  $("localScene").hidden = sceneId < 0;
  if (sceneId >= 0) $("localScene").onclick = () => visit(sceneId);
  fly(
    p[1] + (n >= 0 && mobile() ? 16 : 0),
    p[2] - (p[7] || 0) * 0.35,
    Math.max(Math.max(W, H) / 1520, Math.min(W, H) / (p[3] || 1050)),
  );
}
function clearSelection() {
  chosen = null;
  $("selected").hidden = true;
  dirty = true;
}
$("dismiss").onclick = clearSelection;
function labels() {
  const used = [],
    wide = Math.max(W, H) / ppm > 2900;
  const top = mobile() ? 78 : 90;
  const order = [...pins.keys()].sort((a, b) => score(b) - score(a));
  function score(p) {
    return p === chosen
      ? 100
      : wide && p[4] === "Buurt"
        ? 10
        : p[7]
          ? 7
          : highlights.has(p[0])
            ? 5
            : places.includes(p)
              ? 3
              : 1;
  }
  for (const p of order) {
    const b = pins.get(p),
      sel = p === chosen,
      area = p[4] === "Buurt";
    b.hidden = true;
    if (
      !sel &&
      (!show ||
        (!wide && area && ppm > 1.8) ||
        (wide && !area && p[0] !== "Stadshal") ||
        (!places.includes(p) && !highlights.has(p[0]) && ppm < 1.6))
    )
      continue;
    const v = new T.Vector3(
        p[1],
        detail ? p[7] || (sel ? 0 : 16) : -13,
        p[2],
      ).project(camera),
      u = ((v.x + 1) * W) / 2,
      h = ((1 - v.y) * H) / 2;
    if (sel && p[7]) continue;
    if (chosen?.[7] && Math.abs(u - W / 2) < 155 && Math.abs(h - H / 2) < 152)
      continue;
    const half = Math.min(145, p[0].length * (area ? 5.4 : 3.6) + 19);
    if (u < half || u > W - half || h < 46 || h > H - 25) continue;
    if (
      !sel &&
      ((u < Math.min(W, 440) + half && h < top + (chosen ? 195 : 43)) ||
        (u > W - 120 - half && h < 108) ||
        (u > W - 85 - half && h > H - (mobile() ? 455 : 325)) ||
        (h > H - 110 && Math.abs(u - W / 2) < 185 + half) ||
        (!mobile() && u < 170 + half && h > H - 220) ||
        used.some(
          ([l, t, r]) =>
            Math.abs(u - l) < half + r + 12 && Math.abs(h - t) < 54,
        ))
    )
      continue;
    used.push([u, h, half]);
    b.className = "pin" + (sel ? " active" : area ? " district" : "");
    b.hidden = false;
    b.style.left = u + "px";
    b.style.top = h + "px";
  }
}

function local(dx, dy) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  dy /= Math.cos(pitch);
  return [(dx * c + dy * s) / ppm, (dy * c - dx * s) / ppm];
}
function zoom(f, u = W / 2, v = H / 2) {
  flight = null;
  let [a, b] = local(u - W / 2, v - H / 2);
  const old = ppm;
  ppm = clamp(ppm * f, fit(), 48);
  x += a * (1 - old / ppm);
  z += b * (1 - old / ppm);
  dirty = true;
}
function frame() {
  requestAnimationFrame(frame);
  tick();
  if (flight) {
    const f = flight,
      t = clamp((performance.now() - f.start) / f.duration, 0, 1),
      k = t * t * (3 - 2 * t);
    x = f.x + (f.a - f.x) * k;
    z = f.z + (f.b - f.z) * k;
    ppm = f.ppm * (f.zoom / f.ppm) ** k;
    if (t === 1) flight = null;
    dirty = true;
  }
  if (!dirty) return;
  dirty = false;
  updateLife();
  ppm = clamp(ppm, fit(), 48);
  x = clamp(x, -3960, 4040);
  z = clamp(z, -5800, 3200);
  const span = Math.max(W, H) / ppm;
  detail = span <= 2450;
  pitch = tilted
    ? clamp((2450 - span) / 900, 0, 1) *
      (0.68 + (saved && stop === 3 ? 0.01 : 0.29) * closeup.value)
    : 0;
  const c = Math.cos(angle),
    s = Math.sin(angle),
    cos = Math.cos(pitch);
  camera.position.set(
    x + 16000 * Math.sin(pitch) * s,
    16000 * cos,
    z + 16000 * Math.sin(pitch) * c,
  );
  camera.up.set(-s * cos, Math.sin(pitch), -c * cos);
  camera.lookAt(x, 0, z);
  camera.left = -W / ppm / 2;
  camera.right = -camera.left;
  camera.top = H / ppm / 2;
  camera.bottom = -camera.top;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const rank = [];
  if (
    detail &&
    (!flight || performance.now() - flight.start > flight.duration * 0.88)
  )
    for (let id = 0; id < 460; id++) {
      const a = (id % 20) * 400 - 3760 - x,
        b = Math.floor(id / 20) * 400 - 5600 - z;
      if (
        Math.abs(a * c - b * s) < camera.right + 465 &&
        Math.abs(a * s + b * c) < camera.top / cos + 465
      )
        rank.push([id, a * a + b * b]);
    }
  wanted = rank.sort((a, b) => a[1] - b[1]).map((p) => p[0]);
  const visible = new Set(wanted);
  for (const [id, m] of tiles) {
    m.visible = visible.has(id);
    if (m.visible)
      nearby(
        m,
        x,
        z,
        Math.hypot(camera.right, camera.top / cos) + 110 * Math.tan(pitch),
        !!life?.root.visible,
      );
    if (
      !m.visible &&
      tiles.size > Math.max(mobile() ? 10 : 22, wanted.length + 5)
    ) {
      scene.remove(m);
      m.geometry.dispose();
      tiles.delete(id);
    }
  }
  if (!flight) for (const [id, c] of pending) if (!visible.has(id)) c.abort();
  const need = wanted.filter((id) => !tiles.has(id) && !failed.has(id));
  for (const id of need)
    if (pending.size < (mobile() ? 3 : 5) && !pending.has(id)) load(id);
  $("status").hidden =
    !need.length && !!bg.map && !wanted.some((i) => failed.has(i));
  $("status").textContent = need.length
    ? "Details laden…"
    : !bg.map
      ? "Kaart laden…"
      : "Enkele delen ontbreken · opnieuw proberen";
  $("status").disabled = !!need.length || !wanted.some((i) => failed.has(i));
  $("north").firstElementChild.style.transform = "rotate(" + angle + "rad)";
  for (const [id, v] of [
    ["flat", !tilted],
    ["tilt", tilted],
    ["names", show],
  ]) {
    $(id).classList.toggle("on", v);
    $(id).setAttribute("aria-pressed", v);
  }
  let meters =
    [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000]
      .filter((n) => n * ppm < Math.min(113, W * 0.21))
      .pop() || 1;
  $("scale").style.width = meters * ppm + "px";
  $("scale").textContent =
    meters >= 1000 ? meters / 1000 + " km" : meters + " m";
  labels();
  $("mini").hidden = span > 6600;
  $("bounds").setAttribute(
    "points",
    [
      [0, 0],
      [W, 0],
      [W, H],
      [0, H],
    ]
      .map(([u, v]) => {
        const [a, b] = local(u - W / 2, v - H / 2);
        return [3960 + x + a, 5800 + z + b].join(",");
      })
      .join(" "),
  );
  $("dot").setAttribute("cx", 3960 + x);
  $("dot").setAttribute("cy", 5800 + z);
  renderer.render(scene, camera);
}
$("plus").onclick = () => zoom(1.6);
$("minus").onclick = () => zoom(1 / 1.6);
$("north").onclick = () => {
  angle = 0;
  dirty = true;
};
$("fit").onclick = () => {
  leave(false);
  flight = null;
  clearSelection();
  x = 40;
  z = -1300;
  angle = 0;
  tilted = false;
  ppm = fit();
  dirty = true;
};
$("tilt").onclick = () => {
  flight = null;
  tilted = true;
  ppm = Math.max(ppm, Math.max(W, H) / 1400);
  dirty = true;
};
$("flat").onclick = () => {
  tilted = false;
  angle = 0;
  dirty = true;
};
$("names").onclick = () => {
  show = !show;
  dirty = true;
};
const captions = [
  "Met de tram",
  "Langs de Leie",
  "Op de markt",
  "Feest op het plein",
  "De ochtendspits",
  "Op het water",
];
$("discover").onclick = () => {
  const gallery = $("scenes");
  if (!gallery.childElementCount)
    stops.forEach(([title], i) => {
      const card = document.createElement("button"),
        photo = new Image(),
        label = document.createElement("strong"),
        caption = document.createElement("small");
      photo.alt = "";
      photo.src = "previews/" + title.toLowerCase() + ".webp";
      label.textContent = title;
      caption.textContent = captions[i];
      card.append(photo, label, caption);
      card.onclick = () => {
        $("guide").close();
        visit(i);
      };
      gallery.append(card);
    });
  Array.from(gallery.children).forEach((el, i) =>
    el.setAttribute("aria-current", String(!!saved && stop === i)),
  );
  $("guide").showModal();
};
$("credit").onclick = () => $("info").showModal();
let timer;
function notify(t) {
  $("toast").hidden = false;
  $("toast").textContent = t;
  clearTimeout(timer);
  timer = setTimeout(() => ($("toast").hidden = true), 3200);
}
$("mini").onclick = (e) => {
  const r = $("mini").firstElementChild.getBoundingClientRect();
  const [a, b] = e.detail
    ? [
        ((e.clientX - r.left) / r.width) * 8000 - 3960,
        ((e.clientY - r.top) / r.height) * 9000 - 5800,
      ]
    : [40, -1300];
  clearSelection();
  fly(a, b, Math.max(ppm, Math.max(W, H) / 1450));
};
$("home").onclick = () => {
  leave(false);
  clearSelection();
  angle = -0.28;
  tilted = true;
  fly(-150, -1070, Math.max(W, H) / 1390);
};
$("share").onclick = async () => {
  const url = new URL(location.href);
  url.hash = [
    Math.round(x),
    Math.round(z),
    Math.round(Math.max(W, H) / ppm),
    angle.toFixed(3),
    +tilted,
    +show,
  ].join(",");
  if (saved) url.hash += ";street=" + stop + ";dusk=" + dusk.value;
  try {
    await navigator.clipboard.writeText(url.href);
    notify("Link naar deze weergave gekopieerd");
  } catch {
    prompt("Kopieer deze link", url.href);
  }
};
function restore() {
  leave(false);
  flight = null;
  clearSelection();
  const placeIndex = stops.findIndex(
    ([name]) => location.hash === "#" + name.toLowerCase(),
  );
  if (placeIndex >= 0) {
    visit(placeIndex);
    return;
  }
  const [pose, mode, lighting] = location.hash.slice(1).split(";");
  const state = pose.split(",").map(Number);
  if (state.length !== 6 || !state.every(Number.isFinite) || state[2] <= 0)
    return;
  if (/^street=[0-9]+$/.test(mode) && Number(mode.slice(7)) < stops.length) {
    visit(Number(mode.slice(7)));
    flight = null;
    dusk.value = lighting === "dusk=1" ? 1 : 0;
    $("dusk").setAttribute("aria-pressed", !!dusk.value);
  }
  x = state[0];
  z = state[1];
  ppm = Math.max(W, H) / state[2];
  angle = state[3];
  tilted = !!state[4];
  show = !!state[5];
  dirty = true;
}
$("street").onclick = () => (saved ? leave() : visit(0));
$("prevStop").onclick = () => visit(stop - 1);
$("nextStop").onclick = () => visit(stop + 1);
$("stopName").onclick = () => visit(stop);
function motionLabel() {
  $("pause").textContent = playing ? "Ⅱ" : "▶";
  $("pause").setAttribute("aria-label", playing ? "Pauzeren" : "Afspelen");
}
motionLabel();
$("pause").onclick = () => {
  playing = !playing;
  motionLabel();
};
$("dusk").onclick = () => {
  dusk.value = 1 - dusk.value;
  $("dusk").setAttribute("aria-pressed", !!dusk.value);
  dirty = true;
};

restore();
window.onhashchange = restore;
$("status").onclick = () => {
  failed.clear();
  dirty = true;
};
document.addEventListener(
  "pointerdown",
  (e) => {
    flight = null;
    if (!list.hidden && !list.contains(e.target) && e.target !== input)
      closeList();
  },
  true,
);
window.onkeydown = (e) => {
  if (
    e.target === input ||
    $("guide").open ||
    $("info").open ||
    e.ctrlKey ||
    e.altKey ||
    e.metaKey
  )
    return;
  const k = e.key.toLowerCase(),
    pan = {
      arrowleft: [-90, 0],
      arrowright: [90, 0],
      arrowup: [0, -90],
      arrowdown: [0, 90],
    };
  if (Object.hasOwn(pan, k)) {
    const [a, b] = local(...pan[k]);
    x += a;
    z += b;
  } else if (k === "q" || k === "e") angle += (k === "q" ? -1 : 1) * 0.18;
  else if (k === "+" || k === "=") zoom(1.45);
  else if (k === "-") zoom(1 / 1.45);
  else if (k === "/") input.focus();
  else if (k === "escape") saved ? leave() : clearSelection();
  else return;
  flight = null;
  dirty = true;
  e.preventDefault();
};

canvas.onwheel = (e) => {
  flight = null;
  e.preventDefault();
  zoom(
    Math.exp(-clamp(e.deltaY * (e.deltaMode ? 18 : 1), -200, 200) * 0.0025),
    e.clientX,
    e.clientY,
  );
};
canvas.ondblclick = (e) => zoom(2, e.clientX, e.clientY);
canvas.oncontextmenu = (e) => e.preventDefault();
const pointers = new Map();
function gesture() {
  const [a, b] = pointers.values();
  return b
    ? [
        (a.clientX + b.clientX) / 2,
        (a.clientY + b.clientY) / 2,
        Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
        Math.atan2(a.clientY - b.clientY, a.clientX - b.clientX),
      ]
    : [a.clientX, a.clientY];
}
canvas.onpointerdown = (e) => {
  closeList();
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, e);
};
canvas.onpointerup = canvas.onpointercancel = (e) =>
  pointers.delete(e.pointerId);
canvas.onpointermove = (e) => {
  if (!pointers.has(e.pointerId)) return;
  const [a, b, d, t] = gesture();
  pointers.set(e.pointerId, e);
  const [u, v, r, q] = gesture();
  if (e.buttons === 2 || e.shiftKey) angle -= (u - a) * 0.008;
  else {
    const [dx, dz] = local(u - a, v - b);
    x -= dx;
    z -= dz;
    if (d && r) {
      zoom(r / d, u, v);
      angle -= q - t;
    }
  }
  dirty = true;
};

frame();
