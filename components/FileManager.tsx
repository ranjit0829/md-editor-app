"use client";

import { useState } from "react";
import { ALLOWED_EXTENSIONS, isMarkdown, MAX_FILE_BYTES } from "@/lib/limits";
import type { StoredFile } from "@/lib/storage";

const size = (bytes: number) =>
  bytes < 1024 ? `${bytes} B` : `${(bytes / 1024).toFixed(1)} KB`;

async function errorFrom(response: Response) {
  const body = await response.json().catch(() => null);
  return body?.error ?? `Request failed (${response.status})`;
}

export default function FileManager({ initialFiles }: { initialFiles: StoredFile[] }) {
  const [files, setFiles] = useState(initialFiles);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  async function refresh() {
    const response = await fetch("/api/files");
    if (!response.ok) throw new Error(await errorFrom(response));
    setFiles((await response.json()).files);
  }

  async function run(task: () => Promise<string[]>) {
    setBusy(true);
    setErrors([]);
    try {
      const problems = await task();
      await refresh();
      setErrors(problems);
    } catch (error) {
      setErrors([(error as Error).message]);
    } finally {
      setBusy(false);
    }
  }

  function upload(selected: File[]) {
    run(async () => {
      const problems: string[] = [];
      for (const file of selected) {
        if (file.size > MAX_FILE_BYTES) {
          problems.push(`${file.name}: larger than 1 MB.`);
          continue;
        }
        const form = new FormData();
        form.append("file", file);
        const response = await fetch("/api/files", { method: "POST", body: form });
        if (!response.ok) problems.push(`${file.name}: ${await errorFrom(response)}`);
      }
      return problems;
    });
  }

  async function createNote() {
    let name = prompt("Name of the new note", "untitled.md")?.trim();
    if (!name) return;
    if (!isMarkdown(name)) name += ".md";
    setBusy(true);
    setErrors([]);
    try {
      const form = new FormData();
      form.append("file", new File([""], name));
      const response = await fetch("/api/files", { method: "POST", body: form });
      if (!response.ok) throw new Error(await errorFrom(response));
      const saved = (await response.json()).name;
      location.assign(`/files/${encodeURIComponent(saved)}`);
    } catch (error) {
      setErrors([(error as Error).message]);
      setBusy(false);
    }
  }

  function remove(name: string) {
    if (!confirm(`Delete ${name}?`)) return;
    run(async () => {
      const response = await fetch(`/api/files/${encodeURIComponent(name)}`, {
        method: "DELETE",
      });
      return response.ok ? [] : [await errorFrom(response)];
    });
  }

  return (
    <section className="card">
      <h2>Your files</h2>
      <button onClick={createNote} disabled={busy}>New Markdown note</button>{" "}
      <label className="upload">
        <span>{busy ? "Working…" : "Upload text files"}</span>
        <input
          type="file"
          multiple
          accept={ALLOWED_EXTENSIONS.join(",")}
          disabled={busy}
          onChange={(event) => {
            upload(Array.from(event.target.files ?? []));
            event.target.value = "";
          }}
        />
      </label>
      <p className="hint">{ALLOWED_EXTENSIONS.join(", ")} — up to 1 MB each.</p>

      {errors.length > 0 && (
        <ul className="errors" role="alert">
          {errors.map((message) => (
            <li key={message}>{message}</li>
          ))}
        </ul>
      )}

      {files.length === 0 ? (
        <p className="hint">No files yet.</p>
      ) : (
        <ul className="files">
          {files.map((file) => {
            const url = `/api/files/${encodeURIComponent(file.name)}`;
            return (
              <li key={file.name}>
                <div>
                  <strong>{file.name}</strong>
                  <small>
                    {size(file.size)} · {file.modified.slice(0, 10)}
                  </small>
                </div>
                <nav>
                  <a href={`/files/${encodeURIComponent(file.name)}`}>
                    {isMarkdown(file.name) ? "View / Edit" : "Open"}
                  </a>
                  <a href={`${url}?download`}>Download</a>
                  <button onClick={() => remove(file.name)} disabled={busy}>
                    Delete
                  </button>
                </nav>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
