export const MAX_FILE_BYTES = 1024 * 1024; // 1 MB per file
export const MAX_FILES = 100; // per user
export const ALLOWED_EXTENSIONS = [".txt", ".md", ".markdown", ".csv", ".json", ".log"];
export const isMarkdown = (name: string) => /\.(md|markdown)$/i.test(name);
