import "server-only";

import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getProfile, type Profile } from "./content";
import type { LoginReturn } from "./login-return";

// Protección de las vistas de docente y admin. RLS ya impide leer o escribir
// lo ajeno; esto evita mostrar pantallas vacías a quien no corresponde.

/** `volver`: la página a la que regresar después de entrar (sin ella, Inicio). */
export async function requireProfile(volver?: LoginReturn): Promise<Profile> {
  const profile = await getProfile();
  if (!profile) return redirect({ href: volver ? { pathname: "/login", query: { volver } } : "/login", locale: await getLocale() });
  return profile;
}

/** Vistas de docente y admin: el alumno no entra (va a su inicio). */
export async function requireTeacher(): Promise<Profile> {
  const profile = await requireProfile();
  if (profile.role === "student") return redirect({ href: "/", locale: await getLocale() });
  return profile;
}

export async function requireAdmin(): Promise<Profile> {
  const profile = await requireProfile();
  if (profile.role === "student") return redirect({ href: "/", locale: await getLocale() });
  if (profile.role !== "admin") return redirect({ href: "/collections", locale: await getLocale() });
  return profile;
}
