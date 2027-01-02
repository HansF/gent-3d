import { createDistricts } from "./gent.js";
import * as T from "three";
import props from "./props.json";
export const stops = [
  ["Korenmarkt", -315, -1210, -0.32, 54],
  ["Graslei", -403, -1216, -0.52, 48],
  ["Vrijdagmarkt", -47, -1493, 0.56, 58],
  ["Kouter", -183, -729, -0.12, 53],
  ["Gent-Sint-Pieters", -1101, 794, 2.79, 79],
  ["Watersportbaan", -2430, -666, -0.33, 61],
];
const pi = Math.PI;
const vertex = `
attribute vec3 paint;
attribute float limb;
uniform float time;
uniform bool shadow;
varying vec3 tint;varying float lamp;
void main(){
 vec3 v=position;
 if(limb>0.){
  float t=time*6.+instanceMatrix[3].x*2.;
  if(limb<5.){
   bool arm=limb>2.;
   float a=sin(t)*(arm?-.38:.34)*(mod(limb,2.)<.5?1.:-1.);
   float pivot=arm?1.34:.86;
   v.y-=pivot;
   v.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*v.yz;
   v.y+=pivot;
  }else{
   float side=sign(limb-10.);
   float y=clamp((.88-v.y)/.76,0.,1.);
   v.z+=side*.19*sin(time*5.)*y-.19*sin(y*3.14159);
   v.y+=y*(.14+side*.13*cos(time*5.));
  }
 }
 vec4 p=instanceMatrix*vec4(v,1.);
 if(shadow){
  p.xz+=vec2(.52,.46)*(p.y-.09);
  p.y=.112;
 }
 vec3 n=normalize(mat3(instanceMatrix)*normal);
 vec3 base=paint;
 // Vary awning fabric while retaining each stall's striped pattern.
 float variant=fract(instanceMatrix[3].x*.37+instanceMatrix[3].z*.13);
 if(position.y>1.92 && paint.g>.5 && paint.r<.25 && paint.b>.4){
   base=variant<.28?vec3(.86,.43,.20):variant<.62?vec3(.15,.43,.61):paint;
 }
 lamp=step(3.12,position.y)*step(.91,paint.r)*step(.75,paint.g)*step(paint.b,.74);
 tint=base*(.82+.24*dot(n,normalize(vec3(-.6,1.,-.45))));
 gl_Position=projectionMatrix*viewMatrix*modelMatrix*p;
}`;
const fragment = `
varying vec3 tint;varying float lamp;
uniform bool shadow;
uniform float dusk;
void main(){gl_FragColor=vec4(shadow?vec3(.09,.11,.14):mix(tint*mix(vec3(1.),vec3(.72,.66,.72),dusk),vec3(1.,.82,.4),lamp*dusk),1.);}`;

export async function buildLife(scene, clock, dusk, changed) {
  const response = await fetch("street.bin");
  if (!response.ok) throw Error("street.bin");
  const bytes = await new Response(
    response.body.pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
  const view = new DataView(bytes);
  const root = new T.Group(),
    items = new Map(),
    moving = [];
  const models = new Map();
  const pools = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { dusk },
    vertexShader:
      "varying vec2 v;void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      "varying vec2 v;uniform float dusk;void main(){float r=max(0.,1.-length(v-.5)*2.);gl_FragColor=vec4(1.,.61,.21,r*r*dusk*.68);}",
  });
  const lightPlane = new T.PlaneGeometry(10, 10);
  function pool(x, z) {
    const spot = new T.Mesh(lightPlane, pools);
    spot.position.set(x, 0.14, z);
    spot.rotation.x = -pi / 2;
    root.add(spot);
  }
  const mat = (shadow) =>
    new T.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      side: T.DoubleSide,
      uniforms: { time: clock, dusk, shadow: { value: shadow } },
    });
  const main = mat(false),
    silhouette = mat(true);
  // Flattened shadows use strict depth testing to avoid accumulating opacity.
  silhouette.transparent = true;
  silhouette.depthFunc = T.LessDepth;
  silhouette.forceSinglePass = true;
  silhouette.fragmentShader = fragment.replace(",1.);}", ",.24);}");
  let zone = 0;
  function add(name, x, z, yaw = 0, y = 0.09, scale = 1, animate) {
    if (name === "Lantaarn") pool(x, z);
    if (name === "Leiekade") pool(x, z - 2.57);
    if (name === "Marktdag" || name === "Marktkraam") pool(x, z);
    const o = new T.Object3D();
    o.userData.stop = zone;
    o.userData.travels = !!animate;
    o.position.set(x, y, z);
    o.rotation.y = yaw;
    o.scale.setScalar(scale);
    if (!items.has(name)) items.set(name, []);
    items.get(name).push(o);
    if (animate) moving.push((t) => animate(o, t));
    return o;
  }
  function walk(x, z, dx, dz, count, phase = 0) {
    const dist = Math.hypot(dx, dz);
    for (let i = 0; i < count; i++) {
      const k = i + phase;
      add(
        "Wandelaar-" + (1 + (k % 5)),
        x,
        z,
        0,
        0.088,
        0.92 + (i % 4) * 0.04,
        (o, t) => {
          const u =
            ((t * (1.12 + 0.05 * (k % 3))) / dist +
              (2 * i) / count +
              phase * 0.21) %
            2;
          const f = u < 1 ? u : 2 - u;
          const lane =
            ((k % 3) - 1) * 0.52 + Math.tanh(Math.sin(pi * u) * 15) * 0.64;
          o.position.set(
            x + f * dx + (lane * dz) / dist,
            0.089 + 0.022 * Math.abs(Math.sin(t * 6 + o.position.x * 2)),
            z + f * dz - (lane * dx) / dist,
          );
          o.rotation.y = Math.atan2(dx, dz) + (u < 1 ? 0 : pi);
        },
      );
    }
  }
  function beam(a, b, w, h, y, col) {
    const dx = b[0] - a[0],
      dz = b[1] - a[1];
    const o = new T.Mesh(
      new T.BoxGeometry(w, h, Math.hypot(dx, dz) + 0.025),
      new T.MeshBasicMaterial({ color: col }),
    );
    o.position.set(a[0] + dx / 2, y, a[1] + dz / 2);
    o.rotation.y = Math.atan2(dx, dz);
    root.add(o);
  }
  // Tram track centrelines from the Ghent OSM extract, trimmed to the square.
  const tracks = [
    [
      [-314, -1267.5],
      [-314.5, -1264.3],
      [-318.2, -1243.4],
      [-320, -1219.6],
      [-321.1, -1207.9],
      [-323.5, -1181.6],
      [-324.5, -1168],
    ],
    [
      [-311.5, -1267.5],
      [-315.3, -1243.4],
      [-317.4, -1219.5],
      [-318.3, -1207.6],
      [-319.1, -1198.4],
      [-320.6, -1181.3],
      [-320.8, -1166.5],
    ],
  ];
  for (const track of tracks)
    for (let i = 1; i < track.length; i++) {
      const [a, b] = track.slice(i - 1, i + 1);
      for (const off of [-0.5, 0.5]) {
        const l = [a[0] + off, a[1]],
          r = [b[0] + off, b[1]];
        beam(l, r, 0.145, 0.02, 0.095, 0x524e4b);
        beam(l, r, 0.066, 0.013, 0.112, 0xa7a29a);
      }
      beam(a, b, 0.035, 0.035, 5.61, 0x3f4547);
    }
  function route(name, path, speed, start, height, yaw = 0) {
    const curve = new T.CatmullRomCurve3(
      path.map(([x, z]) => new T.Vector3(x, height, z)),
    );
    const length = curve.getLength();
    add(name, 0, 0, 0, height, 1, (o, t) => {
      const u = ((t * speed) / length + start) % 2,
        f = u < 1 ? u : 2 - u;
      const dir = curve.getTangentAt(f);
      o.position.copy(curve.getPointAt(f));
      o.rotation.y =
        Math.atan2(-dir.x, -dir.z) + yaw + (u > 1 && name !== "Tram" ? pi : 0);
    });
  }
  route("Tram", tracks[0].slice(2, 6), 3.6, 0.47, 0.13);
  route(
    "Fietser",
    [
      [-311, -1247],
      [-314, -1210],
      [-317, -1173],
    ],
    4,
    0.3,
    0.095,
  );
  walk(-329, -1237, -1, 63, 12);
  walk(-303, -1213, -5, 41, 9, 2);
  walk(-310, -1239, 7, 23, 5, 4);
  for (let i = 0; i < 5; i++) {
    add("Terras", -332, -1221 + 4 * i, pi / 2);
    add("Terras", -298 - i * 0.44, -1216 + i * 4, pi / 2);
  }
  for (let i = 0; i < 3; i++) {
    add("Bloembak", -333, -1224 + i * 12, pi / 2);
    add("Lantaarn", -326, -1232 + i * 21);
    add("Bank", -325, -1227 + i * 19, pi / 2);
    add("Linde", -301 - i * 1.6, -1235 + 21 * i, 0, 0.09, 0.75);
  }
  add("Fietsenstalling", -325, -1214, pi / 2);
  add("Bakfiets", -325, -1209, pi / 2);
  add("Gezin", -326, -1217);
  add("Krijtbord", -331, -1211);
  add("Geveltuin", -334, -1222, pi / 2);
  zone = 1;
  // East quay of the Leie.
  for (let i = 0; i < 5; i++) {
    add("Leiekade", -401.3, -1236 + 9 * i, -pi / 2);
    add("Terras", -391, -1236 + i * 5, pi / 2);
    add("Bolder", -402.3, -1232 + 9 * i);
    add("Stadsfiets", -399, -1231 + i * 8, 1.4);
  }
  walk(-396, -1237, 0.2, 46, 12, 1);
  walk(-433, -1235, 1, 39, 9, 2);
  add("Gezin", -399, -1214, 1.5);
  add("Sloep", -404.8, -1208, pi / 2, 0.045);
  add("Sloep", -425, -1218, pi / 2, 0.045);
  route(
    "Rondvaart",
    [
      [-411, -1250],
      [-412, -1218],
      [-410, -1180],
    ],
    1.8,
    0.46,
    0.045,
    pi / 2,
  );
  zone = 2;
  // Market stalls are illustrative, arranged in two clear rows.
  for (let j of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const x = -47 + (i - 2) * 5,
        z = -1490 + j * 6;
      add(i % 2 ? "Marktdag" : "Marktkraam", x, z, j === 1 ? 0 : pi);
      add("Wandelaar-" + (i + 1), x, z + j * 1.3, j === 1 ? pi : 0);
      if (!(i % 2))
        add("Wandelaar-" + (5 - i), x + 0.25, z - j * 1.5, j === 1 ? 0 : pi);
    }
  walk(-61, -1490, 29, 0, 9, 2);
  walk(-61, -1481, 28, 0, 6, 3);
  for (const sign of [-1, 1]) {
    add("Lantaarn", -59, -1490 + sign * 10);
    add("Lantaarn", -36, -1490 + sign * 10);
    walk(-59, -1490 + sign * 3.2, 24, 0, 9, sign === 1 ? 1 : 3);
  }
  for (let i = 0; i < 4; i++) {
    add("Boombak", -63, -1501 + i * 7);
    add("Bank", -30, -1500 + i * 7, pi / 2);
  }
  add("Herfstboom", -31, -1488);
  add("Bakfiets", -33, -1493);
  add("Gezin", -44, -1493, 2.1);
  for (let i = 0; i < 8; i++)
    add("Duif", -308 + Math.sin(i * 3) * 2, -1206 + Math.cos(i * 5) * 1.6, i);
  zone = 3;
  walk(-195, -723, 22, 0, 10, 2);
  walk(-193, -719.8, 20, 0, 9, 1);
  for (const a of [-191, -175]) {
    add("Lantaarn", a, -717);
    add("Lantaarn", a, -732);
  }
  pool(-183, -731);
  pool(-167, -726);
  const districts = createDistricts(root, items, stops, dusk, changed);
  const shadows = new Map();
  for (const [name, objects] of items) {
    const [first, n] = props[name],
      g = new T.BufferGeometry(),
      p = new Float32Array(3 * n),
      c = new Uint8Array(3 * n),
      limb = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const a = (first + i) * 10;
      for (let j = 0; j < 3; j++) {
        p[i * 3 + j] = view.getInt16(a + j * 2, true) * 0.001;
        c[i * 3 + j] = view.getUint8(a + 6 + j);
      }
      limb[i] = view.getUint8(a + 9);
    }
    g.setAttribute("position", new T.BufferAttribute(p, 3));
    g.setAttribute("paint", new T.BufferAttribute(c, 3, true));
    g.setAttribute("limb", new T.BufferAttribute(limb, 1));
    g.computeVertexNormals();
    const mesh = new T.InstancedMesh(g, main, objects.length);
    mesh.frustumCulled = false;
    root.add(mesh);
    if (!["Rondvaart", "Sloep"].includes(name)) {
      const shadow = new T.InstancedMesh(g, silhouette, objects.length);
      shadows.set(name, shadow);
      shadow.frustumCulled = false;
      root.add(shadow);
    }
    models.set(name, mesh);
  }
  scene.add(root);
  return {
    root,
    focus: districts.focus,
    update(t, x, z) {
      for (const move of moving) move(t);
      districts.update(t, x, z);
      for (const [name, mesh] of models) {
        const shadow = shadows.get(name);
        items.get(name).forEach((o, i) => {
          o.updateMatrix();
          mesh.setMatrixAt(i, o.userData.upgrade || o.matrix);
          shadow?.setMatrixAt(i, o.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
        if (shadow) shadow.instanceMatrix.needsUpdate = true;
      }
    },
  };
}
