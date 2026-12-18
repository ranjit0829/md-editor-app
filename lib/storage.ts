import { createHash, randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { ALLOWED_EXTENSIONS, MAX_FILE_BYTES, MAX_FILES } from "./limits";

const ROOT = path.resolve(
  /* turbopackIgnore: true */ process.env.UPLOAD_DIR || "data/uploads",
);

export class StorageError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

export type StoredFile = { name: string; size: number; modified: string };

// The folder name is a hash, so nothing from the provider ends up in a path.
function userDir(userId: string) {
  return path.join(ROOT, createHash("sha256").update(userId).digest("hex"));
}

/** Rejects anything that could escape the user's folder or confuse the OS. */
export function safeName(input: string) {
  const name = input.normalize("NFC").trim();
  const valid =
    /^[\p{L}\p{M}\p{N} ._()-]+$/u.test(name) &&
    !name.startsWith(".") &&
    Buffer.byteLength(name) <= 200;
  if (!valid) {
    throw new StorageError(
      "Use only letters, numbers, spaces and . _ - ( ) in file names, not starting with a dot.",
      400,
    );
  }
  if (!ALLOWED_EXTENSIONS.includes(path.extname(name).toLowerCase())) {
    throw new StorageError(`Allowed file types: ${ALLOWED_EXTENSIONS.join(", ")}`, 415);
  }
  return name;
}

function assertText(data: Uint8Array) {
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(data);
  } catch {
    throw new StorageError("File is not valid UTF-8 text.", 415);
  }
  if (data.includes(0)) throw new StorageError("File looks binary, not text.", 415);
}

const code = (error: unknown) => (error as NodeJS.ErrnoException).code;

export async function listFiles(userId: string): Promise<StoredFile[]> {
  const dir = userDir(userId);
  let names: string[];
  try {
    names = await readdir(dir);
  } catch (error) {
    if (code(error) === "ENOENT") return [];
    throw error;
  }
  const files = await Promise.all(
    names.map(async (name) => {
      const info = await stat(path.join(dir, name));
      return { name, size: info.size, modified: info.mtime.toISOString() };
    }),
  );
  return files.sort((a, b) => b.modified.localeCompare(a.modified));
}

export async function saveFile(userId: string, rawName: string, data: Uint8Array) {
  const name = safeName(rawName);
  if (data.byteLength > MAX_FILE_BYTES) {
    throw new StorageError("File is larger than 1 MB.", 413);
  }
  assertText(data);

  // Checked before writing; simultaneous uploads can overshoot slightly.
  if ((await listFiles(userId)).length >= MAX_FILES) {
    throw new StorageError(`You can store at most ${MAX_FILES} files.`, 409);
  }
  const dir = userDir(userId);
  await mkdir(dir, { recursive: true, mode: 0o700 });
  try {
    // "wx" fails if the file exists, so nothing is silently overwritten.
    await writeFile(path.join(dir, name), data, { flag: "wx", mode: 0o600 });
  } catch (error) {
    if (code(error) === "EEXIST") {
      throw new StorageError("A file with that name already exists. Delete it first.", 409);
    }
    throw error;
  }
  return name;
}

/** Identifies one version of a file's contents. */
export const versionOf = (data: Uint8Array) =>
  createHash("sha256").update(data).digest("hex");

/**
 * Replaces an existing file. `version` is the one the editor loaded, so changes
 * made in another tab or on another device aren't silently overwritten.
 */
export async function updateFile(
  userId: string,
  rawName: string,
  data: Uint8Array,
  version: string,
) {
  const current = await getFile(userId, rawName);
  if (data.byteLength > MAX_FILE_BYTES) {
    throw new StorageError("File is larger than 1 MB.", 413);
  }
  assertText(data);
  if (versionOf(current.data) !== version) {
    throw new StorageError(
      "This file changed since you opened it. Copy your text, then reload.",
      412,
    );
  }
  // Write a temporary file first, then swap it in, so a crash can't leave the
  // file half written. It sits outside the user's folder so it's never listed.
  const dir = userDir(userId);
  const temporary = `${dir}.${randomUUID()}.tmp`;
  await writeFile(temporary, data, { mode: 0o600 });
  await rename(temporary, path.join(dir, current.name));
  return versionOf(data);
}

/** Remembers when a user first signed in, to greet returning users. */
export async function recordSignIn(userId: string) {
  await mkdir(ROOT, { recursive: true, mode: 0o700 });
  const record = `${userDir(userId)}.json`;
  const firstSeen = new Date().toISOString();
  try {
    await writeFile(record, JSON.stringify({ firstSeen }), { flag: "wx", mode: 0o600 });
  } catch (error) {
    if (code(error) !== "EEXIST") throw error;
  }
}

export async function memberSince(userId: string): Promise<string | null> {
  try {
    return JSON.parse(await readFile(`${userDir(userId)}.json`, "utf8")).firstSeen;
  } catch (error) {
    if (code(error) === "ENOENT") return null;
    throw error;
  }
}

export async function getFile(userId: string, rawName: string) {
  const name = safeName(rawName);
  try {
    return { name, data: await readFile(path.join(userDir(userId), name)) };
  } catch (error) {
    if (code(error) === "ENOENT") throw new StorageError("File not found.", 404);
    throw error;
  }
}

export async function deleteFile(userId: string, rawName: string) {
  const name = safeName(rawName);
  try {
    await unlink(path.join(userDir(userId), name));
  } catch (error) {
    if (code(error) === "ENOENT") throw new StorageError("File not found.", 404);
    throw error;
  }
}
