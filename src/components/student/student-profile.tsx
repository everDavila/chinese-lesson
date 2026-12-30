import { Suspense } from "react";
import type { Activity, Period } from "@/lib/student-activity";
import type { LevelProgress, Streak } from "@/lib/student-progress";
import type { StudentStats } from "@/lib/student-stats";
import { AccountBlock, HskBlock, ImproveBlock, LabLink, LearningBlock, LibraryLink, ProfileHeader, ProfileSkeleton, RhythmBlock, type Loaded } from "./profile-blocks";
import { StudentShell } from "./student-shell";

// Perfil del alumno: ¿cómo estoy evolucionando? Primero lo que ha avanzado (aprendizaje, ritmo,
// camino HSK), después lo que puede reforzar y al final su cuenta. Las pantallas de esta página
// resumen; el detalle vive en vistas secundarias (rastreador HSK, diagnóstico). Móvil: una columna;
// escritorio (lg): aprendizaje a todo el ancho y dos columnas debajo. Cada bloque pide sus datos
// por separado: si uno falla, avisa solo él.
export function StudentProfile({
  name,
  period,
  stats,
  streak,
  activity,
  levels,
  firstSeen,
  saved,
}: {
  name: string;
  period: Period;
  stats: Promise<Loaded<StudentStats>>;
  streak: Promise<Loaded<Streak>>;
  activity: Promise<Loaded<Activity>>;
  levels: Promise<Loaded<LevelProgress[]>>;
  firstSeen: Promise<Loaded<string[]>>;
  saved: Promise<Loaded<{ words: number; sentences: number }>>;
}) {
  return (
    <StudentShell name={name}>
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-5 sm:px-6 sm:py-8">
        <ProfileHeader name={name} />
        {/* Móvil: una columna en el orden A→G (los `order` ordenan a través de los contenedores `contents`).
            Escritorio: aprendizaje a todo el ancho y dos columnas equilibradas debajo. */}
        <div className="flex flex-col gap-6 lg:grid lg:grid-cols-2 lg:items-start">
          <div className="order-1 lg:order-none lg:col-span-2">
            <Suspense fallback={<ProfileSkeleton className="h-72" />}><LearningBlock stats={stats} streak={streak} /></Suspense>
          </div>
          <div className="contents lg:flex lg:flex-col lg:gap-6">
            <div className="order-2 lg:order-none"><Suspense fallback={<ProfileSkeleton className="h-80" />}><RhythmBlock activity={activity} streak={streak} period={period} /></Suspense></div>
            <div className="order-6 lg:order-none"><Suspense fallback={<ProfileSkeleton className="h-56" />}><AccountBlock streak={streak} /></Suspense></div>
          </div>
          <div className="contents lg:flex lg:flex-col lg:gap-6">
            <div className="order-3 lg:order-none"><Suspense fallback={<ProfileSkeleton className="h-80" />}><HskBlock levels={levels} firstSeen={firstSeen} /></Suspense></div>
            <div className="order-4 lg:order-none"><Suspense fallback={<ProfileSkeleton className="h-96" />}><ImproveBlock stats={stats} /></Suspense></div>
            <div className="order-5 lg:order-none"><Suspense fallback={<ProfileSkeleton className="h-16" />}><LibraryLink saved={saved} /></Suspense></div>
            <div className="order-5 lg:hidden"><Suspense fallback={<ProfileSkeleton className="h-16" />}><LabLink /></Suspense></div>
          </div>
        </div>
      </main>
    </StudentShell>
  );
}
