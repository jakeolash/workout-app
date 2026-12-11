import { Suspense } from "react"
import { AuthForm } from "@/app/login/auth-form"

export const metadata = {
  title: "Log in",
}

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col px-5 py-8 sm:justify-center">
      <Suspense fallback={<AuthFormFallback />}>
        <AuthForm />
      </Suspense>
    </main>
  )
}

function AuthFormFallback() {
  return (
    <div className="flex flex-1 flex-col gap-4 pt-2" aria-hidden="true">
      <div className="size-12 rounded-2xl bg-zinc-200 dark:bg-zinc-800" />
      <div className="h-9 w-48 rounded-lg bg-zinc-200 dark:bg-zinc-800" />
      <div className="h-5 w-64 rounded bg-zinc-100 dark:bg-zinc-900" />
      <div className="mt-6 h-12 rounded-xl bg-zinc-100 dark:bg-zinc-900" />
      <div className="h-12 rounded-xl bg-zinc-100 dark:bg-zinc-900" />
      <div className="h-12 rounded-xl bg-zinc-100 dark:bg-zinc-900" />
    </div>
  )
}
