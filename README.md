# My Text Files (ranjit)

Next.js (App Router) + React app: sign in with GitHub or Google, see your
profile, and upload, view, download and delete your own text files.

## Run it

Needs Node.js 20.9 or newer.

    npm install
    cp .env.example .env.local     # then fill it in
    npm run dev                    # http://localhost:3000

`AUTH_SECRET`: `openssl rand -base64 32`. You only need one provider; a login
button appears for each one that has keys.

### GitHub
1. GitHub → Settings → Developer settings → OAuth Apps → New OAuth App.
2. Homepage URL: `http://localhost:3000`
3. Authorization callback URL: `http://localhost:3000/api/auth/callback/github`
4. Copy the client ID and a new client secret into `.env.local`.

### Google
1. Google Cloud Console → set up the OAuth consent screen (Google Auth Platform).
2. Create an OAuth client of type *Web application*.
3. Authorised redirect URI: `http://localhost:3000/api/auth/callback/google`
4. Copy the client ID and secret into `.env.local`.

## Storage

Files are written to `data/uploads/<hash of user id>/` (change with `UPLOAD_DIR`).
Limits are in `lib/limits.ts`: 1 MB per file, 100 files per user,
.txt .md .markdown .csv .json .log, UTF-8 only.

### Returning users
Files stay on disk across sign-outs, restarts and rebuilds, and reappear when
the user signs in again with the same provider account. To keep them when you
replace the app folder or redeploy, set `UPLOAD_DIR` to a folder outside it
(or move `data/` across).

## Markdown viewer and editor
Opening a `.md` or `.markdown` file shows Read, Split and Edit views (GitHub
style tables and task lists). Raw HTML in Markdown is not rendered. Save with
the button or Ctrl/Cmd+S. "New Markdown note" creates an empty file.

The GitHub and Google logins of the same person are separate accounts with
separate files.

## Production

    npm run build && npm start

- `npm start` rejects every sign-in unless `AUTH_URL` is set (for a local test
  use `http://localhost:3000`).
- Set `AUTH_URL` to your public `https://` address and register that callback
  URL with the providers.
- Use a host with a **persistent disk** (a VM, or a container with a volume).
  Serverless hosts such as Vercel do not keep files written to disk; there you
  would swap `lib/storage.ts` for object storage.
- Back up the upload folder. Consider rate limiting at your reverse proxy.
- `next-auth` v5 is still published as a beta, so the version is pinned.

## Layout

    auth.ts                      social login setup
    app/page.tsx                 sign-in page
    app/profile/page.tsx         profile + file list
    app/api/files/               list, upload, view/download, save, delete
    app/files/[name]/page.tsx    viewer and editor page
    components/FileManager.tsx   upload UI (React client component)
    lib/storage.ts               filesystem access and validation
