
"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { BriefcaseBusiness, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.message || "Unable to sign in. Check your details.");
        return;
      }

      const mustChangePassword =
      result.user?.mustChangePassword ?? result.mustChangePassword ?? false;

    router.replace(
      mustChangePassword ? "/change-password" : "/dashboard"
    );
    router.refresh();
    } catch {
      setError("Unable to connect to the server. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen bg-stone-50">
      <section className="hidden w-1/2 flex-col justify-between bg-stone-900 p-12 text-white lg:flex">
        <Link href="/login" className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-600">
            <BriefcaseBusiness size={23} />
          </div>
          <span className="text-2xl font-bold">HRFlow</span>
        </Link>

        <div className="max-w-lg">
          <div className="mb-6 h-1 w-14 rounded-full bg-amber-500" />
          <h1 className="text-5xl font-bold leading-tight tracking-tight">
            People first.
            <br />
            Work flows better.
          </h1>
          <p className="mt-6 max-w-md text-lg leading-8 text-stone-300">
            Bring your people, processes and workplace communication together
            in one simple HR management platform.
          </p>
        </div>

        <p className="text-sm text-stone-400">
          HRFlow Workforce Management Platform © 2026
        </p>
      </section>

      <section className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <div className="mb-10 lg:hidden">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-600 text-white">
                <BriefcaseBusiness size={22} />
              </div>
              <span className="text-2xl font-bold text-stone-900">
                HRFlow
              </span>
            </div>
          </div>

          <div className="mb-8">
            <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-teal-700">
              Welcome back
            </p>
            <h2 className="text-3xl font-bold tracking-tight text-stone-900">
              Sign in to your account
            </h2>
            <p className="mt-2 text-sm text-stone-500">
              Enter your account details to continue.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-semibold text-stone-700"
              >
                Email address
              </label>

              <div className="flex items-center gap-3 rounded-xl border border-stone-200 bg-white px-4 transition focus-within:border-teal-500 focus-within:ring-4 focus-within:ring-teal-500/10">
                <Mail size={18} className="text-stone-400" />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="you@company.com"
                  className="h-12 w-full bg-transparent text-sm text-stone-800 outline-none placeholder:text-stone-400"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-2 block text-sm font-semibold text-stone-700"
              >
                Password
              </label>

              <div className="flex items-center gap-3 rounded-xl border border-stone-200 bg-white px-4 transition focus-within:border-teal-500 focus-within:ring-4 focus-within:ring-teal-500/10">
                <LockKeyhole size={18} className="text-stone-400" />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  className="h-12 w-full bg-transparent text-sm text-stone-800 outline-none placeholder:text-stone-400"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="text-stone-400 hover:text-stone-700"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-600">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex h-12 w-full items-center justify-center rounded-xl bg-teal-600 text-sm font-semibold text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <p className="mt-8 text-center text-xs text-stone-400">
            Secure access to your organization's HR workspace.
          </p>
        </div>
      </section>
    </main>
  );
}
