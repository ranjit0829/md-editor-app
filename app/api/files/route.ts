import { withUser } from "@/lib/api";
import { readLimited } from "@/lib/body";
import { MAX_FILE_BYTES } from "@/lib/limits";
import { listFiles, saveFile, StorageError } from "@/lib/storage";

export function GET(request: Request) {
  return withUser(request, async (userId) =>
    Response.json({ files: await listFiles(userId) }),
  );
}

export function POST(request: Request) {
  return withUser(request, async (userId) => {
    // Allow some room for the multipart wrapper around the file.
    const body = await readLimited(request, MAX_FILE_BYTES + 16 * 1024);
    const form = await new Response(body, {
      headers: { "content-type": request.headers.get("content-type") ?? "" },
    })
      .formData()
      .catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) throw new StorageError("No file was sent.", 400);

    const data = new Uint8Array(await file.arrayBuffer());
    const name = await saveFile(userId, file.name, data);
    return Response.json({ name }, { status: 201 });
  });
}
