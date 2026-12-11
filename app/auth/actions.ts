"use server"

import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"

export type AuthFormState = {
  error?: string
  message?: string
}

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function authenticate(
  _state: AuthFormState,
  formData: FormData,
): Promise<AuthFormState> {
  const mode = formData.get("mode") === "signup" ? "signup" : "login"
  const email = String(formData.get("email") ?? "").trim().toLowerCase()
  const password = String(formData.get("password") ?? "")

  if (!emailPattern.test(email)) {
    return { error: "Enter a valid email address." }
  }

  if (password.length < 8) {
    return { error: "Use a password with at least 8 characters." }
  }

  const supabase = await createClient()

  if (mode === "signup") {
    const origin = (await headers()).get("origin")
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: origin
        ? { emailRedirectTo: `${origin}/auth/callback` }
        : undefined,
    })

    if (error) {
      return { error: error.message }
    }

    if (!data.session) {
      return {
        message: "Check your email for a confirmation link, then come back to log in.",
      }
    }

    redirect("/")
  }

  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    return { error: error.message }
  }

  redirect("/")
}

export async function signOut() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect("/login")
}
