// Limit repeated street renders to geometry near the camera. Keep the original
// vertex buffers and rebuild a small index only when leaving the padded area.
export function nearby(mesh, x, z, radius, active) {
  const g = mesh.geometry,
    old = g.userData.region;
  if (!active) {
    if (old) {
      const idx = g.index;
      for (let i = 0; i < idx.count; i++) idx.array[i] = i;
      idx.clearUpdateRanges();
      idx.needsUpdate = true;
      g.setDrawRange(0, Infinity);
      delete g.userData.region;
    }
    return;
  }
  if (old && Math.hypot(old.x - x, old.z - z) + radius < old.radius) return;
  const reach = radius + 45;
  const p = g.attributes.position.data.array;
  const minX = (x - mesh.position.x - reach) * 50,
    maxX = minX + reach * 100;
  const minZ = (z - mesh.position.z - reach) * 50,
    maxZ = minZ + reach * 100;
  const indices = [];
  for (let a = 0; a < p.length; a += 12) {
    if (
      Math.max(p[a], p[a + 4], p[a + 8]) < minX ||
      Math.min(p[a], p[a + 4], p[a + 8]) > maxX ||
      Math.max(p[a + 2], p[a + 6], p[a + 10]) < minZ ||
      Math.min(p[a + 2], p[a + 6], p[a + 10]) > maxZ
    )
      continue;
    const i = a / 4;
    indices.push(i, i + 1, i + 2);
  }
  // Reuse a single index for the tile, including the return to overview.
  if (!g.index) g.setIndex(new Uint32BufferAttribute(p.length / 4, 1));
  g.index.array.set(indices);
  g.index.clearUpdateRanges();
  if (indices.length) g.index.addUpdateRange(0, indices.length);
  g.index.needsUpdate = true;
  g.setDrawRange(0, indices.length);
  g.userData.region = { x, z, radius: reach };
}
import { Uint32BufferAttribute } from "three";
