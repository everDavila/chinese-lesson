// node --experimental-strip-types --test tests/unit/  (npm run test:unit)
import assert from "node:assert/strict";
import { test } from "node:test";
import { buildActivity, parsePeriod } from "../../src/lib/student-activity.ts";

const at = (day: string) => `${day}T15:00:00Z`; // 10:00 en Lima: el mismo día local

test("el periodo solo acepta 7 o 30; lo demás es 7", () => {
  assert.equal(parsePeriod("30"), 30);
  assert.equal(parsePeriod("7"), 7);
  assert.equal(parsePeriod("90"), 7);
  assert.equal(parsePeriod(undefined), 7);
});

test("suma por día, cuenta días activos y promedia solo los días con práctica", () => {
  const a = buildActivity(
    [
      { started_at: at("2026-12-08"), active_ms: 60_000 },
      { started_at: at("2026-12-08"), active_ms: 120_000 },
      { started_at: at("2026-12-06"), active_ms: 180_000 },
    ],
    "2026-12-09",
    7,
    "2026-11-01",
  );
  assert.equal(a.days.length, 7);
  assert.equal(a.days.at(-1)?.today, true);
  assert.equal(a.days.at(-2)?.ms, 180_000);
  assert.equal(a.totalMs, 360_000);
  assert.equal(a.activeDays, 2);
  assert.equal(a.avgMs, 180_000);
  assert.equal(a.hasData, true);
  assert.equal(a.limited, false);
});

test("sin sesiones: cero real, sin datos y sin dividir entre cero", () => {
  const a = buildActivity([], "2026-12-09", 30, null);
  assert.equal(a.days.length, 30);
  assert.equal(a.totalMs, 0);
  assert.equal(a.avgMs, 0);
  assert.equal(a.hasData, false);
  assert.equal(a.limited, false);
});

test("historial más corto que el periodo se marca como limitado", () => {
  const a = buildActivity([{ started_at: at("2026-12-07"), active_ms: 60_000 }], "2026-12-09", 30, "2026-12-07");
  assert.equal(a.limited, true);
  assert.equal(buildActivity([{ started_at: at("2026-12-07"), active_ms: 60_000 }], "2026-12-09", 7, "2026-12-03").limited, false);
});

test("las sesiones sin tiempo activo no cuentan como día de estudio", () => {
  const a = buildActivity([{ started_at: at("2026-12-09"), active_ms: 0 }], "2026-12-09", 7, "2026-12-09");
  assert.equal(a.activeDays, 0);
  assert.equal(a.hasData, false);
});
