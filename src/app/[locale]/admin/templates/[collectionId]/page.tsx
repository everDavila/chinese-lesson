import { ManageLoading } from "@/components/manage/loading";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { CollectionScreen } from "@/components/manage/collections";
import { getCollection, getCollectionIcon } from "@/lib/content";
import { requireAdmin } from "@/lib/guard";

type Params = PageProps<"/[locale]/admin/templates/[collectionId]">["params"];

export default function Page({ params }: { params: Params }) {
  return (
    <Suspense fallback={<ManageLoading />}>
      <Content params={params} />
    </Suspense>
  );
}

async function Content({ params }: { params: Params }) {
  const { collectionId } = await params;
  await requireAdmin();
  const [collection, icon] = await Promise.all([getCollection(collectionId), getCollectionIcon(collectionId)]);
  if (!collection?.template) notFound();
  return <CollectionScreen mode="admin" isAdmin collection={collection} icon={icon} />;
}
