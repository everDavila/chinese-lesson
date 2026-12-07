// npm run test:unit
// Cada pose aprobada del manifest tiene su maestro y sus dos WebP; cada
// movimiento apunta a una pose que existe.
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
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

// Política de peso: el manifest declara el peso de cada WebP animado y los que
// pesaban más de 600 KB (el original aprobado, antes de comprimir) deben figurar como
// "specific" (no se cargan sin allowHeavy). Los originales viven en design/.
type Frame = { src: string; bytes: number; originalBytes?: number; usage: string; cssFallback?: string | null };
const frames = (manifest as unknown as { motion: { frameAnimations: Record<string, Frame> } }).motion.frameAnimations;

test("WebP animados: bytes del manifest = archivo real, y los pesados son «specific»", () => {
  for (const [name, f] of Object.entries(frames)) {
    const real = statSync(`public${f.src}`).size;
    assert.equal(f.bytes, real, `${name}: el manifest dice ${f.bytes} B y el archivo pesa ${real} B`);
    if (f.originalBytes !== undefined) {
      const orig = statSync(`design/xiaomo/motion-originals/${name}.webp`).size;
      assert.equal(f.originalBytes, orig, `${name}: originalBytes ${f.originalBytes} B ≠ original en design/ ${orig} B`);
      assert.ok(real < orig, `${name}: la versión de producción no es más ligera que el original`);
    }
    const approved = f.originalBytes ?? real;
    assert.equal(f.usage === "specific", approved > 600 * 1024, `${name}: ${Math.round(approved / 1024)} KB, usage ${f.usage}`);
    if (f.usage === "specific") assert.ok("cssFallback" in f, `${name}: falta cssFallback (puede ser null)`);
  }
});

test("la alternativa CSS de una pesada existe entre las animaciones CSS", () => {
  const css = (manifest as unknown as { motion: { animations: Record<string, unknown> } }).motion.animations;
  for (const [name, f] of Object.entries(frames)) {
    if (f.cssFallback) assert.ok(f.cssFallback in css, `${name}: cssFallback «${f.cssFallback}» no es una animación CSS`);
  }
});
