import { VotePreview } from "./preview";

export const instant = false;

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ hanzi?: string; state?: string }>;
}) {
  const { hanzi = "朋友", state } = await searchParams;
  return <VotePreview hanzi={hanzi} initialRating={state === "saved" ? 2 : undefined} />;
}
