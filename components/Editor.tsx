"use client";

import { useCallback, useEffect, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { isMarkdown } from "@/lib/limits";

type View = "read" | "split" | "edit";

type Props = { name: string; initialText: string; initialVersion: string };

export default function Editor({ name, initialText, initialVersion }: Props) {
  const markdown = isMarkdown(name);
  // Text boxes turn Windows line endings into "\n"; put them back on save.
  const windows = initialText.includes("\r\n");
  const [text, setText] = useState(() => initialText.replace(/\r\n?/g, "\n"));
  const [saved, setSaved] = useState(text);
  const [version, setVersion] = useState(initialVersion);
  const [view, setView] = useState<View>(
    markdown ? (initialText ? "read" : "split") : "edit",
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const dirty = text !== saved;
  const url = `/api/files/${encodeURIComponent(name)}`;

  const save = useCallback(async () => {
    if (!dirty || saving) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch(url, {
        method: "PUT",
        headers: { "content-type": "text/plain; charset=utf-8", "if-match": version },
        body: windows ? text.replace(/\n/g, "\r\n") : text,
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.error ?? `Save failed (${response.status})`);
      setVersion(body.version);
      setSaved(text);
    } catch (problem) {
      setError((problem as Error).message);
    } finally {
      setSaving(false);
    }
  }, [dirty, saving, text, version, windows, url]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        save();
      }
    };
    const onLeave = (event: BeforeUnloadEvent) => {
      if (dirty) event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onLeave);
    };
  }, [save, dirty]);

  return (
    <div className="editor">
      <div className="toolbar">
        {/* A full page load, so the unsaved-changes warning applies. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/profile">← Files</a>
        <h1>{name}</h1>
        {markdown &&
          (["read", "split", "edit"] as const).map((option) => (
            <button key={option} aria-pressed={view === option} onClick={() => setView(option)}>
              {option[0].toUpperCase() + option.slice(1)}
            </button>
          ))}
        <a href={`${url}?download`}>Download</a>
        <button className="primary" onClick={save} disabled={!dirty || saving}>
          {saving ? "Saving…" : dirty ? "Save" : "Saved"}
        </button>
      </div>

      {error && <p className="errors" role="alert">{error}</p>}

      <div className={view === "split" ? "panes split" : "panes"}>
        {view !== "read" && (
          <textarea
            aria-label={`Contents of ${name}`}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
        )}
        {markdown && view !== "edit" && (
          <article className="card preview">
            <Markdown remarkPlugins={[remarkGfm]}>{text}</Markdown>
          </article>
        )}
      </div>
    </div>
  );
}
