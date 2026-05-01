"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { LoginForm } from "@/components/auth/LoginForm";

export default function LoginPage() {
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl");
  const registerHref = callbackUrl ? `/register?callbackUrl=${encodeURIComponent(callbackUrl)}` : "/register";

  return (
    <main className="stack-lg">
      <section className="card stack-md">
        <p className="eyebrow">Welcome back</p>
        <h1>Sign in</h1>
        <p className="muted">Sign in with your email and password. After login, you will return to the folder link you opened.</p>
        <LoginForm />
        <p className="muted small">
          No account yet? <Link href={registerHref}>Create one</Link>
        </p>
      </section>
    </main>
  );
}
