"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { MeResponse, UserInfo } from "@/lib/types";

type AuthState =
  | { status: "loading" }
  | { status: "guest" }
  | { status: "authed"; user: UserInfo };

export default function Navbar() {
  const [auth, setAuth] = useState<AuthState>({ status: "loading" });

  useEffect(() => {
    let cancelled = false;

    async function loadMe() {
      try {
        const res = await fetch("/api/auth/me");
        if (!res.ok) throw new Error("failed");
        const data = (await res.json()) as MeResponse;
        if (cancelled) return;
        setAuth(
          data.user ? { status: "authed", user: data.user } : { status: "guest" }
        );
      } catch {
        if (!cancelled) setAuth({ status: "guest" });
      }
    }

    void loadMe();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSignOut() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.assign("/problems");
    }
  }

  return (
    <nav className="flex h-12 w-full shrink-0 items-center justify-between border-b border-lc-border bg-lc-surface px-4">
      <div className="flex items-center gap-6">
        <Link
          href="/problems"
          className="text-base font-bold tracking-tight text-lc-text"
        >
          Fable
          <span className="text-lc-orange">Code</span>
        </Link>
        <Link
          href="/problems"
          className="text-sm font-medium text-lc-muted transition-colors hover:text-lc-text"
        >
          Problems
        </Link>
      </div>

      <div className="flex items-center gap-4 text-sm">
        {auth.status === "loading" && (
          <div
            className="h-5 w-24 animate-pulse rounded bg-lc-surface2"
            aria-hidden="true"
          />
        )}

        {auth.status === "authed" && (
          <>
            <span className="font-medium text-lc-text">
              {auth.user.username}
            </span>
            <button
              type="button"
              onClick={handleSignOut}
              className="rounded border border-lc-border px-3 py-1 text-lc-muted transition-colors hover:bg-lc-surface2 hover:text-lc-text"
            >
              Sign out
            </button>
          </>
        )}

        {auth.status === "guest" && (
          <>
            <Link
              href="/login"
              className="text-lc-muted transition-colors hover:text-lc-text"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="rounded bg-lc-orange/15 px-3 py-1 font-medium text-lc-orange transition-colors hover:bg-lc-orange/25"
            >
              Sign up
            </Link>
          </>
        )}
      </div>
    </nav>
  );
}
