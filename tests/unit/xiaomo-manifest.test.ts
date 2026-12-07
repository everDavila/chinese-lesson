// npm run test:unit
// Cada pose aprobada del manifest tiene su maestro y sus dos WebP; cada
// movimiento apunta a una pose que existe.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

type Asset = { status: string; master?: string; src?: Record<string, string> };
type Motion = { expression: string };
const manifest: { assets: Record<string, Asset>; motion: { animations: Record<string, Motion> } } = JSON.parse(
  readFileSync("public/mascot/xiaomo/manifest.json", "utf8"),
);

test("poses aprobadas: maestro y WebP 256/512 existen", () => {
  for (const [pose, a] of Object.entries(manifest.assets)) {
    if (a.status !== "approved") continue;
    assert.ok(a.master && existsSync(a.master), `falta el maestro de ${pose}`);
    for (const size of ["256", "512"]) {
      assert.ok(a.src?.[size] && existsSync(`public${a.src[size]}`), `falta ${pose} a ${size}`);
    }
  }
});

test("movimientos: la pose asociada está aprobada", () => {
  for (const [name, m] of Object.entries(manifest.motion.animations)) {
    assert.equal(manifest.assets[m.expression]?.status, "approved", `${name} usa ${m.expression}`);
  }
});
