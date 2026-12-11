"use client"

import { useActionState, useState } from "react"
import { useSearchParams } from "next/navigation"
import { Dumbbell, Eye, EyeOff, Lock, Mail } from "lucide-react"
import { authenticate, type AuthFormState } from "@/app/auth/actions"

const initialState: AuthFormState = {}

export function AuthForm() {
  const [mode, setMode] = useState<"login" | "signup">("login")
  const params = useSearchParams()
  const callbackError =
    params.get("error") === "callback"
      ? "That confirmation link is invalid or expired. Try logging in again."
      : null

  return (
    <div className="flex flex-1 flex-col">
      <div className="mb-8 flex size-12 items-center justify-center rounded-2xl bg-foreground text-background">
        <Dumbbell className="size-6" aria-hidden="true" />
      </div>
      <h1 className="text-3xl font-semibold tracking-tight">
        {mode === "login" ? "Welcome back" : "Create your account"}
      </h1>
      <p className="mt-2 text-base leading-6 text-zinc-500 dark:text-zinc-400">
        {mode === "login"
          ? "Log in to pick up your routines and sessions."
          : "Sign up with email to start logging workouts."}
      </p>

      <div
        className="mt-8 grid grid-cols-2 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-900"
        role="tablist"
        aria-label="Account"
      >
        <ModeButton
          selected={mode === "login"}
          onClick={() => setMode("login")}
        >
          Log in
        </ModeButton>
        <ModeButton
          selected={mode === "signup"}
          onClick={() => setMode("signup")}
        >
          Sign up
        </ModeButton>
      </div>

      {callbackError ? (
        <p
          className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300"
          role="alert"
        >
          {callbackError}
        </p>
      ) : null}

      <AuthFields key={mode} mode={mode} />
    </div>
  )
}

function ModeButton({
  selected,
  onClick,
  children,
}: {
  selected: boolean
  onClick: () => void
  children: string
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onClick}
      className={`h-10 rounded-lg text-sm font-medium transition-colors ${
        selected
          ? "bg-background text-foreground shadow-sm"
          : "text-zinc-500 dark:text-zinc-400"
      }`}
    >
      {children}
    </button>
  )
}

function AuthFields({ mode }: { mode: "login" | "signup" }) {
  const [state, formAction, pending] = useActionState(authenticate, initialState)
  const [showPassword, setShowPassword] = useState(false)

  return (
    <form action={formAction} className="mt-6 flex flex-1 flex-col gap-4">
      <input type="hidden" name="mode" value={mode} />

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">Email</span>
        <span className="relative block">
          <Mail
            className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-zinc-400"
            aria-hidden="true"
          />
          <input
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            placeholder="you@email.com"
            className="h-12 w-full rounded-xl border border-zinc-200 bg-background pr-3 pl-11 text-base outline-none focus:border-foreground dark:border-zinc-800"
          />
        </span>
      </label>

      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">Password</span>
        <span className="relative block">
          <Lock
            className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-zinc-400"
            aria-hidden="true"
          />
          <input
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            required
            minLength={8}
            placeholder="At least 8 characters"
            className="h-12 w-full rounded-xl border border-zinc-200 bg-background pr-12 pl-11 text-base outline-none focus:border-foreground dark:border-zinc-800"
          />
          <button
            type="button"
            onClick={() => setShowPassword((current) => !current)}
            className="absolute top-1/2 right-2 flex size-9 -translate-y-1/2 items-center justify-center rounded-lg text-zinc-500"
            aria-label={showPassword ? "Hide password" : "Show password"}
          >
            {showPassword ? (
              <EyeOff className="size-5" aria-hidden="true" />
            ) : (
              <Eye className="size-5" aria-hidden="true" />
            )}
          </button>
        </span>
      </label>

      {state.error ? (
        <p
          className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/50 dark:text-red-300"
          role="alert"
        >
          {state.error}
        </p>
      ) : null}

      {state.message ? (
        <p
          className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200"
          role="status"
        >
          {state.message}
        </p>
      ) : null}

      <div className="mt-auto pt-4 pb-2">
        <button
          type="submit"
          disabled={pending}
          className="h-12 w-full rounded-xl bg-foreground text-base font-medium text-background disabled:opacity-60"
        >
          {pending
            ? mode === "signup"
              ? "Creating account…"
              : "Logging in…"
            : mode === "signup"
              ? "Create account"
              : "Log in"}
        </button>
      </div>
    </form>
  )
}
