import { auth } from "@/auth";
import { StorageError } from "./storage";

/** Blocks state-changing requests sent from another website. */
function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host = process.env.AUTH_URL
    ? new URL(process.env.AUTH_URL).host
    : request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Runs a handler for the signed-in user and turns errors into JSON. */
export async function withUser(
  request: Request,
  handler: (userId: string) => Promise<Response>,
) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "Please sign in." }, { status: 401 });
  }
  if (!["GET", "HEAD"].includes(request.method) && !sameOrigin(request)) {
    return Response.json({ error: "Cross-site request blocked." }, { status: 403 });
  }
  try {
    return await handler(session.user.id);
  } catch (error) {
    if (error instanceof StorageError) {
      return Response.json({ error: error.message }, { status: error.status });
    }
    console.error(error);
    return Response.json({ error: "Something went wrong." }, { status: 500 });
  }
}
