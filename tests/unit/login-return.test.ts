import assert from "node:assert/strict";
import { test } from "node:test";
import { returnAfterLogin } from "../../src/lib/login-return.ts";

test("tras entrar se vuelve a la clase o a la semana, y a nada más", () => {
  assert.equal(returnAfterLogin("/estudiante/clase"), "/estudiante/clase");
  assert.equal(returnAfterLogin("/estudiante/semana"), "/estudiante/semana");
  for (const v of [null, undefined, "", "/", "//malo.com", "https://malo.com", "/estudiante/clase/../../admin", "/admin", ["/estudiante/clase"]]) assert.equal(returnAfterLogin(v), "/");
});
