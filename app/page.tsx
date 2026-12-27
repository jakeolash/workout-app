"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { Play, Dumbbell, TrendingUp, LogOut, Sun, Moon, Scale } from "lucide-react";

export default function HomePage() {
  const router = useRouter();
  const supabase = createClient();
  const [loading, setLoading] = useState(true);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [isLight, setIsLight] = useState(false);

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    if (savedTheme === "light") {
      document.documentElement.classList.add("light");
      setIsLight(true);
    }

    async function checkUser() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push("/login");
        return;
      }
      setUserEmail(user.email ?? null);
      setLoading(false);
    }
    checkUser();
  }, [router, supabase]);

  function toggleTheme() {
    const nextLight = !isLight;
    setIsLight(nextLight);
    if (nextLight) {
      document.documentElement.classList.add("light");
      localStorage.setItem("theme", "light");
    } else {
      document.documentElement.classList.remove("light");
      localStorage.setItem("theme", "dark");
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center">
        <p className="text-zinc-400 animate-pulse">Loading...</p>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 p-5">
      <div className="max-w-md mx-auto flex flex-col justify-between min-h-[90vh]">
        <div>
          <header className="flex items-center justify-between pt-2 pb-8">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Workout Tracker</h1>
              {userEmail && <p className="text-xs text-zinc-500 mt-0.5">{userEmail}</p>}
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={toggleTheme}
                className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-100"
                title="Toggle light/dark mode"
                aria-label="Toggle light/dark mode"
              >
                {isLight ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
              </button>
              <button
                onClick={handleSignOut}
                className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-100"
                title="Sign out"
              >
                <LogOut className="w-5 h-5" />
              </button>
            </div>
          </header>

          <div className="space-y-4">
            <Link
              href="/workout"
              className="flex items-center gap-4 p-6 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] transition shadow-lg shadow-emerald-950/30"
            >
              <div className="p-3.5 rounded-xl bg-emerald-950/40">
                <Play className="w-7 h-7 text-white fill-white" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-white">Start a Workout</h2>
                <p className="text-sm text-emerald-100/80">
                  Pick a routine or start a one-off
                </p>
              </div>
            </Link>

            <Link
              href="/routines"
              className="flex items-center gap-4 p-6 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 active:scale-[0.99] transition"
            >
              <div className="p-3.5 rounded-xl bg-zinc-800">
                <Dumbbell className="w-7 h-7 text-blue-400" />
              </div>
              <div>
                <h2 className="text-xl font-bold">Add / Edit Workouts</h2>
                <p className="text-sm text-zinc-400">Build routines &amp; update weights</p>
              </div>
            </Link>

            <Link
              href="/progress"
              className="flex items-center gap-4 p-6 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 active:scale-[0.99] transition"
            >
              <div className="p-3.5 rounded-xl bg-zinc-800">
                <TrendingUp className="w-7 h-7 text-purple-400" />
              </div>
              <div>
                <h2 className="text-xl font-bold">View Progress</h2>
                <p className="text-sm text-zinc-400">Streaks, rest days &amp; strength charts</p>
              </div>
            </Link>

            <Link
              href="/weight"
              className="flex items-center gap-4 p-6 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 active:scale-[0.99] transition"
            >
              <div className="p-3.5 rounded-xl bg-zinc-800">
                <Scale className="w-7 h-7 text-amber-400" />
              </div>
              <div>
                <h2 className="text-xl font-bold">Body Weight Tracker</h2>
                <p className="text-sm text-zinc-400">Log &amp; chart your weight over time</p>
              </div>
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}