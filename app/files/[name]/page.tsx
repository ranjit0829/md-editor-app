import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import Editor from "@/components/Editor";
import { getFile, StorageError, versionOf } from "@/lib/storage";

export default async function FilePage({
  params,
}: {
  params: Promise<{ name: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/");

  let file;
  try {
    // Page params arrive percent-encoded (spaces, non-English letters).
    file = await getFile(session.user.id, decodeURIComponent((await params).name));
  } catch (error) {
    if (error instanceof StorageError || error instanceof URIError) notFound();
    throw error;
  }

  return (
    <Editor
      key={file.name}
      name={file.name}
      initialText={file.data.toString("utf8")}
      initialVersion={versionOf(file.data)}
    />
  );
}
