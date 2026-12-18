import { withUser } from "@/lib/api";
import { readLimited } from "@/lib/body";
import { MAX_FILE_BYTES } from "@/lib/limits";
import { deleteFile, getFile, updateFile } from "@/lib/storage";

type Context = { params: Promise<{ name: string }> };

export function GET(request: Request, { params }: Context) {
  return withUser(request, async (userId) => {
    const { name, data } = await getFile(userId, (await params).name);
    const download = new URL(request.url).searchParams.has("download");
    // Always plain text + nosniff: uploaded content is never run by the browser.
    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(name)}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  });
}

export function PUT(request: Request, { params }: Context) {
  return withUser(request, async (userId) => {
    const data = await readLimited(request, MAX_FILE_BYTES);
    const version = await updateFile(
      userId,
      (await params).name,
      data,
      request.headers.get("if-match") ?? "",
    );
    return Response.json({ version });
  });
}

export function DELETE(request: Request, { params }: Context) {
  return withUser(request, async (userId) => {
    await deleteFile(userId, (await params).name);
    return new Response(null, { status: 204 });
  });
}
