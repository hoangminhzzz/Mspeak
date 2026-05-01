"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { RegisterForm } from "@/components/auth/RegisterForm";

export default function RegisterPage() {
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl");
  const loginHref = callbackUrl ? `/login?callbackUrl=${encodeURIComponent(callbackUrl)}` : "/login";

  return (
    <main className="stack-lg">
      <section className="card stack-md">
        <p className="eyebrow">Create account</p>
        <h1>Register</h1>
        <p className="muted">Create your account, then you will be sent back to the folder link you opened.</p>
        <RegisterForm />
        <p className="muted small">
          Already have an account? <Link href={loginHref}>Sign in</Link>
        </p>
      </section>
    </main>
  );
}
