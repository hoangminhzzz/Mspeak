"use client";

import Link from "next/link";
import { signOut, useSession } from "next-auth/react";

export function AuthNav() {
  const { data: session, status } = useSession();

  if (status === "loading") {
    return (
      <div className="auth-nav">
        <span className="user-badge">Loading account...</span>
      </div>
    );
  }

  if (!session?.user) {
    return (
      <div className="auth-nav">
        <Link className="button secondary" href="/login">
          Login
        </Link>
        <Link className="button primary" href="/register">
          Register
        </Link>
      </div>
    );
  }

  return (
    <div className="auth-nav">

      <Link className="button secondary" href="/">
        Home
      </Link>

      <Link className="button secondary" href="/practice">
        Practice
      </Link>

      {session.user.role === "ADMIN" ? (
        <Link className="button secondary" href="/manage">
          Manage folders
        </Link>
      ) : null}
      
      <div className="user-badge">
        <span className="user-name">{session.user.name || session.user.email}</span>
        <span className="user-role">{session.user.role}</span>
      </div>
      <button
        className="button primary"
        type="button"
        onClick={() => signOut({ callbackUrl: "/login" })}
      >
        Logout
      </button>
    </div>
  );
}