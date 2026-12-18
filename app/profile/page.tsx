import { redirect } from "next/navigation";
import { auth, signOut } from "@/auth";
import FileManager from "@/components/FileManager";
import { listFiles, memberSince } from "@/lib/storage";

export default async function ProfilePage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/");
  const { id, name, email, image, provider } = session.user;
  const since = await memberSince(id);

  return (
    <>
      <header className="card profile">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" width={64} height={64} referrerPolicy="no-referrer" />
        ) : (
          <div className="avatar">{(name ?? "?").slice(0, 1)}</div>
        )}
        <div>
          <h1>{name ?? "Unnamed user"}</h1>
          <p>{email ?? "No email shared"}</p>
          <small>
            Signed in with {provider === "github" ? "GitHub" : "Google"}
            {since && ` · member since ${since.slice(0, 10)}`}
          </small>
        </div>
        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/" });
          }}
        >
          <button>Sign out</button>
        </form>
      </header>
      <FileManager initialFiles={await listFiles(id)} />
    </>
  );
}
