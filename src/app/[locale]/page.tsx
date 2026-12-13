import { Suspense } from "react";
import { getLocale, setRequestLocale } from "next-intl/server";
import { LandingAudiences } from "@/components/landing/landing-audiences";
import { StudentHome } from "@/components/student/student-home";
import { TeacherDashboard } from "@/components/manage/teacher-dashboard";
import { redirect } from "@/i18n/navigation";
import { getDemoLesson } from "@/lib/demo-lesson";
import { heroWords } from "@/lib/hero-words";
import { getStreak } from "@/lib/student-progress";
import { listThemesWithProgress } from "@/lib/student-practice";
import { getDueWords, getStudentStats } from "@/lib/student-stats";
import { getProfile, listTeacherLessons, listTeacherPins } from "@/lib/content";

// Inicio. Sin sesión: la portada pública con tres botones (estudiantes, profesores y
// Laboratorio; con la Lección de ejemplo). Con sesión: /admin o el espacio de preparación docente. Lo que lee la sesión va dentro de <Suspense> (Cache
// Components: el resto es estático).
export default async function Home({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <Suspense fallback={<main className="flex-1" aria-busy />}>
      <HomeContent />
    </Suspense>
  );
}

async function HomeContent() {
  // Con sesión: el admin a la base común; la docente prepara desde aquí.
  const profile = await getProfile();
  if (profile?.role === "admin") redirect({ href: "/admin", locale: await getLocale() });
  // El alumno no tiene el panel de docente: tiene el suyo.
  if (profile?.role === "student") {
    const [stats, dueCards, dueWrite, streak, themes] = await Promise.all([getStudentStats(), getDueWords("recognize"), getDueWords("write"), getStreak(), listThemesWithProgress()]);
    return <StudentHome name={profile.displayName} userId={profile.id} stats={stats} dueCards={dueCards} dueWrite={dueWrite} streak={streak} themes={themes} />;
  }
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
