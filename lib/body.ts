import { StorageError } from "./storage";

/**
 * Reads the body but stops keeping it past the limit, so a huge upload can't
 * fill up memory. The rest is drained so the connection isn't reset.
 */
export async function readLimited(request: Request, limit: number) {
  const chunks: Uint8Array[] = [];
  let total = 0;
  const reader = request.body?.getReader();
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total <= limit) chunks.push(value);
  }
  if (total > limit) throw new StorageError("File is larger than 1 MB.", 413);
  return Buffer.concat(chunks);
}
