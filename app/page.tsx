import { auth } from "@/auth";
import { FolderLibrary } from "@/components/home/FolderLibrary";

export default async function HomePage() {
  const session = await auth();

  if (!session?.user) {
    return (
      <section className="card stack-md">
        <p className="eyebrow">Welcome</p>
        <h2>Login or register</h2>
        <p className="muted">Sign in to add folders to your account and start practising.</p>
        <div className="inline-actions wrap">
          <a className="button primary" href="/login">
            Login
          </a>
          <a className="button secondary" href="/register">
            Register
          </a>
        </div>
      </section>
    );
  }

  return (
    <div className="stack-lg">
      <section className="card stack-md">
        <p className="eyebrow">Home</p>
        <h1>Hello, {session.user.name || session.user.email}</h1>
        <p className="muted">
          Add folders to your account here, then open practice from each folder link. Your practice history and folder
          summaries remain private to your account.
        </p>
      </section>

      <FolderLibrary />
    </div>
  );
}
