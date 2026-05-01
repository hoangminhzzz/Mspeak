"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { signIn } from "next-auth/react";

export function RegisterForm() {
  const searchParams = useSearchParams();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const callbackUrl = searchParams.get("callbackUrl") || "/";

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");

    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") || "");
    const email = String(formData.get("email") || "");
    const password = String(formData.get("password") || "");

    const response = await fetch("/api/auth/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ name, email, password })
    });

    const data = await response.json();

    if (!response.ok) {
      setSubmitting(false);
      setError(data.error || "Unable to create account.");
      return;
    }

    const login = await signIn("credentials", {
      email,
      password,
      redirect: false,
      callbackUrl
    });

    setSubmitting(false);

    if (login?.error) {
      window.location.href = `/login?callbackUrl=${encodeURIComponent(callbackUrl)}`;
      return;
    }

    window.location.href = login?.url || callbackUrl;
  }

  return (
    <form className="stack-md" onSubmit={onSubmit}>
      <label className="field">
        <span>Name</span>
        <input name="name" type="text" required minLength={2} placeholder="Your name" />
      </label>

      <label className="field">
        <span>Email</span>
        <input name="email" type="email" required placeholder="you@example.com" />
      </label>

      <label className="field">
        <span>Password</span>
        <input name="password" type="password" required minLength={6} placeholder="At least 6 characters" />
      </label>

      {error ? <p className="notice error">{error}</p> : null}

      <button className="button primary" type="submit" disabled={submitting}>
        {submitting ? "Creating account..." : "Create account"}
      </button>
    </form>
  );
}
