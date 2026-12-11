"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  Dumbbell,
  Flame,
  CalendarCheck,
  TrendingUp,
  ListChecks,
  LogOut,
  Scale,
} from "lucide-react";

export default function HomePage() {
  const router = useRouter();
  const supabase = createClient();

  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [streak, setStreak] = useState<number>(0);
  const [restLoggedToday, setRestLoggedToday] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  function getLocalDateString(dateObj = new Date()) {
    const year = dateObj.getFullYear();
    const month = String(dateObj.getMonth() + 1).padStart(2, "0");
    const day = String(dateObj.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  async function loadDashboard() {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.push("/login");
      return;
    }

    setUserEmail(user.email ?? null);

    const { data: logs } = await supabase
      .from("daily_logs")
      .select("log_date, type")
      .eq("user_id", user.id)
      .order("log_date", { ascending: false });

    if (logs) {
      const todayStr = getLocalDateString();
      const loggedDates = new Set(logs.map((l) => l.log_date));

      setRestLoggedToday(
        logs.some((l) => l.log_date === todayStr && l.type === "rest")
      );

      // Calculate consecutive days (counting today or starting from yesterday if not logged yet today)
      let currentStreak = 0;
      const cursor = new Date();

      if (!loggedDates.has(todayStr)) {
        cursor.setDate(cursor.getDate() - 1);
      }

      while (loggedDates.has(getLocalDateString(cursor))) {
        currentStreak++;
        cursor.setDate(cursor.getDate() - 1);
      }

      setStreak(currentStreak);
    }

    setLoading(false);
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function handleLogRestDay() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const todayStr = getLocalDateString();

    const { error } = await supabase.from("daily_logs").upsert(
      {
        user_id: user.id,
        log_date: todayStr,
        type: "rest",
      },
      { onConflict: "user_id,log_date,type" }
    );

    if (!error) {
      await loadDashboard();
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 p-5">
      <div className="max-w-md mx-auto space-y-6">
        {/* Header */}
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Workout Tracker</h1>
            {userEmail && (
              <p className="text-xs text-zinc-500 truncate max-w-[220px]">
                {userEmail}
              </p>
            )}
          </div>
          <button
            onClick={handleSignOut}
            className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-zinc-200 transition"
            aria-label="Sign out"
          >
            <LogOut className="w-5 h-5" />
          </button>
        </header>

        {/* Streak Card */}
        <section className="p-5 rounded-3xl bg-zinc-900 border border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-orange-500/15 text-orange-400 flex items-center justify-center">
              <Flame className="w-7 h-7" />
            </div>
            <div>
              <p className="text-xs text-zinc-400">Current Streak</p>
              <p className="text-2xl font-bold">
                {loading ? "..." : `${streak} ${streak === 1 ? "Day" : "Days"}`}
              </p>
            </div>
          </div>

          <button
            onClick={handleLogRestDay}
            disabled={restLoggedToday}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition ${
              restLoggedToday
                ? "bg-emerald-950/60 border border-emerald-800/50 text-emerald-400"
                : "bg-zinc-950 border border-zinc-800 hover:border-zinc-700 text-zinc-200"
            }`}
          >
            <CalendarCheck className="w-4 h-4" />
            {restLoggedToday ? "Rest Logged" : "Log Rest Day"}
          </button>
        </section>

        {/* Primary Action: Start Workout */}
        <Link
          href="/workout"
          className="flex items-center justify-center gap-3 w-full h-16 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] font-bold text-lg shadow-lg transition"
        >
          <Dumbbell className="w-6 h-6" />
          Start Workout
        </Link>

        {/* Secondary Navigation Grid */}
        <div className="grid grid-cols-2 gap-3">
          <Link
            href="/routines"
            className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-blue-500 transition space-y-2"
          >
            <ListChecks className="w-6 h-6 text-blue-400" />
            <p className="font-bold">Routines</p>
            <p className="text-xs text-zinc-500">Edit workouts &amp; sets</p>
          </Link>

          <Link
            href="/progress"
            className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-purple-500 transition space-y-2"
          >
            <TrendingUp className="w-6 h-6 text-purple-400" />
            <p className="font-bold">Progress</p>
            <p className="text-xs text-zinc-500">Strength &amp; volume charts</p>
          </Link>

          <Link
            href="/weight"
            className="col-span-2 p-4 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-cyan-500 transition flex items-center justify-between"
          >
            <div className="flex items-center gap-3">
              <Scale className="w-6 h-6 text-cyan-400" />
              <div>
                <p className="font-bold">Body Weight</p>
                <p className="text-xs text-zinc-500">Log &amp; track daily weigh-ins</p>
              </div>
            </div>
            <span className="text-xs font-semibold text-cyan-400">Open &rarr;</span>
          </Link>
        </div>
      </div>
    </main>
  );
}