import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

const loader = new GLTFLoader(),
  cache = new Map();
async function readBundle(id) {
  const res = await fetch("gent/" + id + ".bin");
  if (!res.ok) throw Error(id);
  const buf = await new Response(
    res.body.pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
  const bytes = new Uint8Array(buf),
    view = new DataView(buf),
    text = new TextDecoder(),
    tasks = [];
  for (let i = 0; i < bytes.length;) {
    const end = bytes.indexOf(0, i);
    if (end < 0) throw Error("Invalid model name");
    const name = text.decode(bytes.subarray(i, end)),
      size = view.getUint32(end + 1, true);
    i = end + 5;
    tasks.push(
      loader
        .parseAsync(buf.slice(i, i + size), "")
        .then((model) => [name, model]),
    );
    i += size;
  }
  return Object.fromEntries(await Promise.all(tasks));
}
function bundle(id) {
  if (!cache.has(id))
    cache.set(
      id,
      readBundle(id).catch((e) => {
        cache.delete(id);
        throw e;
      }),
    );
  return cache.get(id);
}
const pi = Math.PI;
export function createDistricts(root, items, stops, dusk, changed) {
  const sky = new T.HemisphereLight(0xfff8ec, 0xc3b9b1, 1.9);
  const sun = new T.DirectionalLight(0xfff4dd, 2.1);
  sun.position.set(-4, 8, -3);
  root.add(sky, sun);
  const districts = new Map();
  const hidden = new T.Matrix4().makeScale(0, 0, 0);
  const circle = new T.CircleGeometry(1, 14),
    shadow = new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.22,
      color: 0x1d1b26,
      depthWrite: false,
    });
  function build(index, lib) {
    const group = new T.Group(),
      runs = [],
      replaced = [];
    function add(name, x, z, yaw = 0, clip, y = 0.09, scale = 1) {
      const model = lib[name];
      if (!model) throw Error("Missing asset " + name);
      const object = clone(model.scene);
      object.position.set(x, y, z);
      object.rotation.y = yaw;
      object.scale.setScalar(scale);
      group.add(object);
      if (clip) {
        const mixer = new T.AnimationMixer(object);
        const anim = T.AnimationClip.findByName(model.animations, clip);
        if (!anim) throw Error(name + " " + clip);
        const action = mixer.clipAction(anim);
        action.play();
        const offset = runs.length * 0.173;
        runs.push((t) => mixer.setTime(t + offset));
      }
      return object;
    }
    function contact(x, z, w, h) {
      const disk = new T.Mesh(circle, shadow);
      disk.rotation.x = -pi / 2;
      disk.scale.set(w, h, 1);
      disk.position.set(x, 0.127, z);
      group.add(disk);
      return disk;
    }
    function follow(o, name, clip, rotation = 0) {
      const model = add(name, 0, 0, 0, clip);
      replaced.push(o);
      runs.push(() => {
        model.position.copy(o.position);
        model.rotation.y = o.rotation.y + rotation;
        model.scale.copy(o.scale);
      });
    }
    let n = 0;
    for (const [name, objects] of items) {
      for (const o of objects) {
        if (o.userData.stop !== index) continue;
        if (name.startsWith("Wandelaar")) {
          const variants = [
            "Wandelaar",
            "Student-rugzak",
            "Koper",
            "Forens",
            "Toerist",
            "Sjaal",
            "Buurtbewoner",
            "Hondenbaas",
            "Rolstoel",
            "Fotograaf",
          ];
          const kind = o.userData.travels
            ? variants[n++ % variants.length]
            : n++ % 2
              ? "Marktkramer"
              : "Koper";
          follow(
            o,
            kind,
            o.userData.travels
              ? kind === "Rolstoel"
                ? "Roll"
                : "Walk"
              : "Talk",
          );
        } else if (name === "Tram") follow(o, "Hermelijn", null, pi / 2);
        else if (name === "Fietser") follow(o, "Fietser", "Cycle", pi);
        else if (name === "Lantaarn") follow(o, "Nachtlamp");
        else if (name === "Linde") {
          const tree = add(
            "Linde-Zomer",
            o.position.x,
            o.position.z,
            0,
            "Wind",
            0.09,
            0.44,
          );
          contact(tree.position.x, tree.position.z, 2.2, 1.7);
          replaced.push(o);
        } else if (name === "Herfstboom") {
          add(
            "Plataan-Herfst",
            o.position.x,
            o.position.z,
            0,
            "Wind",
            0.09,
            0.47,
          );
          replaced.push(o);
        }
      }
    }
    if (index === 0) {
      const fronts = [
        ["Herenhuis", -1225, 10],
        ["Trapgevel", -1217.9, 17],
        ["Art-Nouveau", -1210.8, 14.4],
        ["Gildehuis", -1203.7, 18],
      ];
      for (const [name, z, h] of fronts) {
        const x = -292.9 - (z + 1216) * 0.197;
        const front = add(name, x, z, -pi / 2 - 0.195);
        front.scale.set(
          0.98,
          h / (name === "Trapgevel" ? 14.1 : name === "Gildehuis" ? 14.7 : 12),
          1,
        );
      }
      add("Fotograaf", -311, -1203, -1.7, "Photo");
      contact(-311, -1203, 0.43, 0.3);
    } else if (index === 1) {
      const row = add("Graslei", -389.14, -1220.5, -pi / 2 - 0.04);
      row.scale.set(0.86, 0.95, 1);
      add("Bord-Graslei", -389.86, -1219, -pi / 2, null, 3.4);
      add("Bezoeker", -399, -1224, -pi / 2, "Idle");
      contact(-399, -1224, 0.42, 0.3);
      for (let j = 0; j < 4; j++) {
        const bird = add(
          j === 0 ? "Zwaan" : "Eend",
          -406,
          -1218,
          0,
          "Swim",
          0.048,
        );
        runs.push((t) => {
          const a = t * 0.105 + 0.42 * j;
          bird.position.x = -407 + Math.sin(a) * 1.7;
          bird.position.z = -1219 + Math.cos(a) * 4.8;
          bird.rotation.y = Math.atan2(4.8 * Math.sin(a), 1.7 * Math.cos(a));
        });
      }
      const kayak = add("Kajak", -419, -1222, 0, "Float", 0.048);
      runs.push((t) => {
        kayak.rotation.y = 0.35 + 0.05 * Math.sin(t * 0.7);
        kayak.position.z = -1222 + 0.55 * Math.sin(t * 0.34);
      });
    } else if (index === 2) {
      add("Artevelde", -47, -1505, pi * 0.82);
      contact(-47, -1505, 3.4, 2.6);
      for (const x of [-55, -39]) {
        add("Bloemperk", x, -1503, 0, null, 0.09, 0.75);
        add("Vlaggenlijn", x, -1498);
      }
    } else if (index === 3) {
      add("Podium", -183, -733);
      for (const [x, color] of [
        [-186, 0xff8844],
        [-180, 0x699eff],
      ]) {
        const light = new T.PointLight(color, 0, 10, 1.4);
        light.position.set(x, 5.9, -733.3);
        group.add(light);
        runs.push((t) => {
          light.intensity = dusk.value * (22 + 6 * Math.cos(t * 1.7 + x));
        });
      }
      add("Muzikant", -183, -733.75, 0.25, "Play", 1.25);
      add("Carrousel", -167, -726, 0, "Spin");
      contact(-167, -726, 4.4, 3.9);
      add("Foodtruck", -197, -732, 0.22);
      add("Biertent", -201, -721, pi / 2);
      add("Paar", -191, -727, -1.8, "Talk");
      for (const x of [-188, -180]) {
        add("Vlaggenlijn", x, -717);
        add("Lampenslinger", x, -717, 0, null, -0.31);
      }
      add("Bloemperk", -175, -721);
      for (let i = 0; i < 13; i++) {
        const x = -188 + (i % 5) * 2.3 + 0.64 * Math.cos(i * 1.83),
          z = -730 + Math.floor(i / 5) * 1.72 + 0.57 * Math.sin(i * 3.4);
        add(
          ["Student-rugzak", "Buurtbewoner", "Koper", "Forens", "Sjaal"][i % 5],
          x,
          z,
          pi + 0.3 * Math.sin(i),
          i % 4 ? "Idle" : "Wave",
        );
        contact(x, z, 0.5, 0.31);
      }
    } else if (index === 4) {
      // The forecourt runs parallel to the station façade.
      const plaza = (u, v) => [
        -1106 + 0.94 * u - 0.34 * v,
        792 + 0.34 * u + 0.94 * v,
      ];
      function commute(name, clip, u, v, speed) {
        const bus = name === "Elektrobus",
          cycle = clip === "Cycle";
        const actor = add(
          name,
          0,
          0,
          (bus ? 0 : pi / 2) - 0.347 + (speed < 0 ? pi : 0),
          clip,
        );
        const shade = contact(
          0,
          0,
          bus ? 7.4 : cycle ? 1.38 : 0.52,
          bus ? 1.55 : 0.36,
        );
        shade.rotation.order = "YXZ";
        shade.rotation.y = -0.347;
        runs.push((t) => {
          const [x, z] = plaza(
            T.MathUtils.euclideanModulo(u + speed * t + 48, 96) - 48,
            v,
          );
          actor.position.set(x, 0.075, z);
          shade.position.set(x, 0.127, z);
        });
      }
      commute("Elektrobus", null, -2, -5, 4.2);
      commute("Bakfietser", "Cycle", 9, 0.65, -3.6);
      commute("Student-fiets", "Cycle", -15, 2.2, 4.4);
      const crowd = [
        "Reiziger",
        "Pendelaar",
        "Student-rugzak",
        "Forens",
        "Toerist",
        "Koper",
      ];
      for (let i = 0; i < 18; i++) {
        commute(
          crowd[i % 6],
          "Walk",
          i * 5.31 - 46,
          3.8 + (i % 4) * 1.22,
          (i % 2 ? 1 : -1) * (1.12 + 0.09 * (i % 5)),
        );
      }
      for (const u of [-21, -7, 4, 17]) {
        for (let i = 0; i < 3; i++) {
          const [x, z] = plaza(u + 1.15 * i, 9.3 + (i % 2));
          add(crowd[(i + Math.abs(u)) % 6], x, z, 1.1 + i * 2, "Talk");
          contact(x, z, 0.48, 0.33);
        }
      }
    } else if (index === 5) {
      const foam = new T.MeshBasicMaterial({
        color: 0xe1ffff,
        transparent: true,
        opacity: 0.65,
        depthWrite: false,
      });
      function lane(name, clip, start, z, speed, rider) {
        const water = z > -680,
          yaw = -0.33 + (speed < 0 ? pi : 0);
        const actor = add(
          name,
          0,
          0,
          yaw + (water ? 0 : pi / 2),
          clip,
          water ? -0.21 : 0.12,
        );
        if (rider) {
          const person = add(
            rider,
            0,
            0,
            name === "Roeiboot" ? -pi / 2 : pi / 2,
            name === "SUP" ? "Idle" : "Sit",
            name === "SUP" ? 0.21 : name === "Kajak" ? 0.27 : 0.45,
          );
          actor.add(person);
          for (const sign of [-1, 1]) {
            const streak = new T.Mesh(circle, foam);
            streak.rotation.order = "YXZ";
            streak.rotation.set(-pi / 2, sign * 0.28, 0);
            streak.position.set(-2, 0.085, sign * 0.9);
            streak.scale.set(2.2, 0.09, 1);
            actor.add(streak);
          }
        }
        runs.push((t) => {
          const dx =
            T.MathUtils.euclideanModulo(start + t * speed + 48, 96) - 48;
          actor.position.x = -2430 + dx;
          actor.position.z = z + dx * 0.344;
        });
      }
      lane("Roeiboot", "Float", -6, -661, 2.6, "Forens");
      lane("Kajak", "Float", 6, -653, -2, "Student-rugzak");
      lane("SUP", "Float", 13, -669, -1.05, "Toerist");
      lane("Kajak", "Float", -17, -645, 1.8, "Sjaal");
      lane("Zwaan", "Swim", -12, -651, 0.42);
      lane("Zwaan", "Swim", -10, -650.5, 0.42);
      lane("Jogger", "Run", 4, -686, 2.7);
      lane("Student-fiets", "Cycle", -8, -694, -4.6);
    }
    root.add(group);
    return { group, runs, replaced };
  }
  return {
    focus(x, z) {
      stops.forEach(([title, a, b], i) => {
        const dist = Math.hypot(a - x, b - z);
        if (dist > 74) {
          if (districts.get(i) === false) districts.delete(i);
          return;
        }
        if (districts.has(i)) return;
        districts.set(i, null);
        Promise.all([bundle("people"), bundle(title.toLowerCase())])
          .then(([people, local]) => {
            const district = build(i, { ...people, ...local });
            districts.set(i, district);
            changed();
          })
          .catch((e) => {
            console.warn("Gent 3D", e);
            districts.set(i, false);
            changed(true);
          });
      });
    },
    update(t, x, z) {
      sky.intensity = dusk.value ? 0.72 : 1.9;
      sun.intensity = dusk.value ? 0.63 : 2.1;
      sky.color.set(dusk.value ? 0x9caaff : 0xfff8ec);
      for (const [i, d] of districts) {
        if (!d) continue;
        const [, a, b] = stops[i];
        const show = Math.hypot(a - x, b - z) < 80;
        d.group.visible = show;
        for (const o of d.replaced) o.userData.upgrade = show ? hidden : null;
        if (show) for (const run of d.runs) run(t);
      }
    },
  };
}
