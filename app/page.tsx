import { redirect } from "next/navigation";
import { auth, signIn } from "@/auth";

const providers = [
  { id: "github", label: "GitHub", enabled: () => !!process.env.AUTH_GITHUB_ID },
  { id: "google", label: "Google", enabled: () => !!process.env.AUTH_GOOGLE_ID },
];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await auth();
  if (session?.user?.id) redirect("/profile");

  const { error } = await searchParams;
  const available = providers.filter((provider) => provider.enabled());

  return (
    <section className="card login">
      <h1>My Text Files</h1>
      <p>Sign in to upload and manage your text files.</p>
      {error && <p className="errors" role="alert">Sign-in failed. Please try again.</p>}
      {available.map((provider) => (
        <form
          key={provider.id}
          action={async () => {
            "use server";
            await signIn(provider.id, { redirectTo: "/profile" });
          }}
        >
          <button className="primary">Continue with {provider.label}</button>
        </form>
      ))}
      {available.length === 0 && (
        <p className="errors">
          No login provider is configured. Add the keys to <code>.env.local</code> (see README).
        </p>
      )}
    </section>
  );
}
