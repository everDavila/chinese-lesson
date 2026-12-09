"use client";

import { useState } from "react";
import { LanguageSwitcher } from "@/components/language-switcher";
import { StudentVotePanel } from "@/components/vote/student-vote";

export function VotePreview({ hanzi, initialRating }: { hanzi: string; initialRating?: number }) {
  const [rating, setRating] = useState(initialRating);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-6xl flex-col gap-3 px-3 py-3 sm:gap-5 sm:px-6 sm:py-5 lg:px-8 lg:py-8">
      <header className="flex shrink-0 items-center justify-between gap-3 px-1">
        <span className="font-hanzi text-xl text-primary sm:text-2xl">认识</span>
        <div className="flex items-center gap-3">
          <span className="rounded-full border border-border bg-card/60 px-3 py-1 font-mono text-xs tracking-[0.18em] text-muted-foreground sm:text-sm">DEMO24</span>
          <LanguageSwitcher />
        </div>
      </header>
      <StudentVotePanel
        hanzi={hanzi}
        selectedRating={rating}
        pending={false}
        saved={rating !== undefined}
        error={false}
        onVote={setRating}
      />
    </main>
  );
}
