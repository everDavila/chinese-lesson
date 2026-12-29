import { Suspense } from "react";
import { cacheLife } from "next/cache";
import { getLocale, setRequestLocale } from "next-intl/server";
import { LandingAudiences } from "@/components/landing/landing-audiences";
import { HomeSkeleton, StudentHome } from "@/components/student/student-home";
import { TeacherDashboard } from "@/components/manage/teacher-dashboard";
import { redirect } from "@/i18n/navigation";
import { getDemoLesson } from "@/lib/demo-lesson";
import { heroWords } from "@/lib/hero-words";
import { HOME_MEMORY } from "@/lib/home-memory";
import { getProfile, listTeacherLessons, listTeacherPins } from "@/lib/content";
import { inPrivateCache } from "@/lib/supabase/server";

// Inicio. Sin sesión: la portada pública con tres botones (estudiantes, profesores y
// Laboratorio; con la Lección de ejemplo). Con sesión: /admin o el espacio de preparación docente. Lo que lee la sesión va dentro de <Suspense> (Cache
// Components: el resto es estático).
export default async function Home({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeContent />
    </Suspense>
  );
}

// El perfil, recordado por el navegador como la foto del inicio (student-home-data): si
// algo de la página se leyera sin caché, el navegador no podría reusar el inicio al volver.
async function sessionProfile() {
  "use cache: private";
  cacheLife(HOME_MEMORY);
  return inPrivateCache(getProfile);
}

async function HomeContent() {
  // Con sesión: el admin a la base común; la docente prepara desde aquí.
  const profile = await sessionProfile();
  if (profile?.role === "admin") redirect({ href: "/admin", locale: await getLocale() });
  // El alumno no tiene el panel de docente: tiene el suyo (ver StudentHome).
  if (profile?.role === "student") return <StudentHome name={profile.displayName} userId={profile.id} />;
  if (profile) {
    const [lessons, pins] = await Promise.all([listTeacherLessons(), listTeacherPins()]);
    return <TeacherDashboard isAdmin={false} name={profile.displayName} lessons={lessons} pins={pins} />;
  }
  return <Guest />;
}

async function Guest() {
  // La portada muestra 认识 de la Lección de ejemplo (la demo de la base) y, en el inicio,
  // 学生 o 老师 según el público.
  const lesson = await getDemoLesson();
  const item = lesson?.items.find((it) => it.word.hanzi === "认识") ?? lesson?.items[0] ?? null;
  return <LandingAudiences item={item} {...heroWords()} noteTerms={lesson?.noteTerms} />;
}
