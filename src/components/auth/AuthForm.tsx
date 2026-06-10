"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ApiError } from "@/lib/types";

interface AuthFormProps {
  mode: "login" | "register";
}

const COPY = {
  login: {
    heading: "Sign in to FableCode",
    submit: "Sign in",
    submitting: "Signing in...",
    endpoint: "/api/auth/login",
    altPrompt: "Don't have an account?",
    altLabel: "Sign up",
    altHref: "/register",
  },
  register: {
    heading: "Create your account",
    submit: "Sign up",
    submitting: "Signing up...",
    endpoint: "/api/auth/register",
    altPrompt: "Already have an account?",
    altLabel: "Sign in",
    altHref: "/login",
  },
} as const;

export default function AuthForm({ mode }: AuthFormProps) {
  const copy = COPY[mode];
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // `submitting` stays true through the success navigation. If the browser
  // later restores this page from the back/forward cache the live state
  // comes back with it, so un-stick the button on bfcache restore.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setSubmitting(false);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch(copy.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      if (!res.ok) {
        let message = "Something went wrong. Please try again.";
        try {
          const body = (await res.json()) as ApiError;
          if (body.error) message = body.error;
        } catch {
          // keep the fallback message
        }
        setError(message);
        setSubmitting(false);
        return;
      }

      // Full navigation so the navbar refetches the session.
      window.location.assign("/problems");
    } catch {
      setError("Network error. Please try again.");
      setSubmitting(false);
    }
  }

  const inputClasses =
    "w-full rounded border border-lc-border bg-lc-surface2 px-3 py-2 text-sm text-lc-text placeholder:text-lc-muted outline-none transition-shadow focus:border-lc-orange focus:ring-1 focus:ring-lc-orange";

  return (
    <div className="flex min-h-full items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm rounded-lg border border-lc-border bg-lc-surface p-8 shadow-lg">
        <div className="mb-2 text-center text-2xl font-bold tracking-tight text-lc-text">
          Fable
          <span className="text-lc-orange">Code</span>
        </div>
        <p className="mb-6 text-center text-sm text-lc-muted">{copy.heading}</p>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label
              htmlFor="username"
              className="mb-1.5 block text-xs font-medium text-lc-muted"
            >
              Username
            </label>
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              required
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username"
              className={inputClasses}
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-xs font-medium text-lc-muted"
            >
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className={inputClasses}
            />
          </div>

          {error && (
            <p className="text-sm text-lc-red" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded bg-lc-orange px-4 py-2 text-sm font-semibold text-black transition-colors hover:bg-lc-orange/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? copy.submitting : copy.submit}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-lc-muted">
          {copy.altPrompt}{" "}
          <Link
            href={copy.altHref}
            className="font-medium text-lc-orange hover:underline"
          >
            {copy.altLabel}
          </Link>
        </p>
      </div>
    </div>
  );
}
