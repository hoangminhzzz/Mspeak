import { auth } from "@/auth";
import { AdminManager } from "@/components/AdminManager";

export default async function ManagePage() {
  const session = await auth();

  if (!session?.user) {
    return null;
  }

  if (session.user.role !== "ADMIN") {
    return (
      <main className="stack-lg">
        <section className="card stack-md">
          <p className="eyebrow">Access denied</p>
          <h1>Admin only</h1>
          <p className="muted">Only admin accounts can manage folders and vocabulary.</p>
        </section>
      </main>
    );
  }

  return <AdminManager />;
}
