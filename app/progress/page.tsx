"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft, Flame, Coffee, Check, TrendingUp, Dumbbell } from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

type Exercise = {
  id: string;
  name: string;
  muscle_group: string;
};

type SessionRow = {
  id: string;
  started_at: string;
  workout_sets: {
    exercise_id: string;
    weight: number;
    reps: number;
  }[];
};

function toLocalDateStr(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function ProgressPage() {
  const supabase = createClient();
  const [loading, setLoading] = useState(true);
  const [streak, setStreak] = useState(0);
  const [todayLoggedType, setTodayLoggedType] = useState<string | null>(null);
  const [loggingRest, setLoggingRest] = useState(false);

  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>("");
  const [timeRange, setTimeRange] = useState<"30d" | "90d" | "all">("all");

  const loadProgressData = useCallback(async () => {
    const [{ data: logsData }, { data: sessionsData }, { data: exData }] =
      await Promise.all([
        supabase
          .from("daily_logs")
          .select("log_date, type")
          .order("log_date", { ascending: false }),
        supabase
          .from("workout_sessions")
          .select("id, started_at, workout_sets(exercise_id, weight, reps)")
          .order("started_at", { ascending: true }),
        supabase.from("exercises").select("id, name, muscle_group").order("name"),
      ]);

    // 1. Calculate consecutive-day streak (workouts + rest days)
    if (logsData) {
      const dateSet = new Set(logsData.map((l) => l.log_date));
      const today = new Date();
      const todayStr = toLocalDateStr(today);

      const todayEntries = logsData.filter((l) => l.log_date === todayStr);
      if (todayEntries.some((e) => e.type === "workout")) {
        setTodayLoggedType("workout");
      } else if (todayEntries.some((e) => e.type === "rest")) {
        setTodayLoggedType("rest");
      } else {
        setTodayLoggedType(null);
      }

      // Start counting from today if logged, otherwise from yesterday so active streaks don't break mid-day
      const cursor = new Date(today);
      if (!dateSet.has(todayStr)) {
        cursor.setDate(cursor.getDate() - 1);
      }

      let count = 0;
      while (dateSet.has(toLocalDateStr(cursor))) {
        count++;
        cursor.setDate(cursor.getDate() - 1);
      }
      setStreak(count);
    }

    if (sessionsData) {
      setSessions(sessionsData as unknown as SessionRow[]);
    }

    if (exData && exData.length > 0) {
      setExercises(exData);
      setSelectedExerciseId((prev) => prev || exData[0].id);
    }

    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    loadProgressData();
  }, [loadProgressData]);

  async function handleLogRestDay() {
    setLoggingRest(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      alert("Please sign in first.");
      setLoggingRest(false);
      return;
    }

    const todayStr = toLocalDateStr(new Date());
    await supabase
      .from("daily_logs")
      .upsert(
        { user_id: user.id, log_date: todayStr, type: "rest" },
        { onConflict: "user_id,log_date,type" }
      );

    await loadProgressData();
    setLoggingRest(false);
  }

  // Filter sessions based on selected time range (30D, 90D, or All Time)
  const filteredSessions = useMemo(() => {
    if (timeRange === "all") return sessions;
    const days = timeRange === "30d" ? 30 : 90;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days);
    return sessions.filter((s) => new Date(s.started_at) >= cutoff);
  }, [sessions, timeRange]);

  // Full-Body Gains Chart & Stats
  const fullBodyMetrics = useMemo(() => {
    const chartData = filteredSessions
      .filter((s) => s.workout_sets && s.workout_sets.length > 0)
      .map((s) => {
        const volume = s.workout_sets.reduce(
          (acc, set) => acc + Number(set.weight) * set.reps,
          0
        );
        const dateLabel = new Date(s.started_at).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        });
        return { date: dateLabel, volume: Math.round(volume) };
      });

    const totalVolume = chartData.reduce((sum, d) => sum + d.volume, 0);
    const totalWorkouts = chartData.length;

    let growthPct = 0;
    if (chartData.length >= 2) {
      const first = chartData[0].volume;
      const latest = chartData[chartData.length - 1].volume;
      if (first > 0) {
        growthPct = Math.round(((latest - first) / first) * 100);
      }
    }

    return { chartData, totalVolume, totalWorkouts, growthPct };
  }, [filteredSessions]);

  // Per-Exercise Chart & Stats (Epley 1RM + Top Weight)
  const exerciseMetrics = useMemo(() => {
    if (!selectedExerciseId) {
      return { chartData: [], prWeight: 0, prReps: 0, strengthGainPct: 0 };
    }

    let prWeight = 0;
    let prReps = 0;
    const chartData: { date: string; est1RM: number; topWeight: number }[] = [];

    filteredSessions.forEach((s) => {
      const matchingSets = (s.workout_sets || []).filter(
        (set) => set.exercise_id === selectedExerciseId
      );
      if (matchingSets.length === 0) return;

      let sessionTopWeight = 0;
      let sessionBest1RM = 0;

      matchingSets.forEach((set) => {
        const w = Number(set.weight);
        const r = set.reps;
        if (w > sessionTopWeight) sessionTopWeight = w;
        if (w > prWeight) prWeight = w;
        if (r > prReps) prReps = r;

        // Epley formula for Estimated 1-Rep Max
        const e1rm = r === 1 ? w : w * (1 + r / 30);
        if (e1rm > sessionBest1RM) sessionBest1RM = e1rm;
      });

      const dateLabel = new Date(s.started_at).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });

      chartData.push({
        date: dateLabel,
        est1RM: Math.round(sessionBest1RM),
        topWeight: sessionTopWeight,
      });
    });

    let strengthGainPct = 0;
    if (chartData.length >= 2 && chartData[0].est1RM > 0) {
      const first = chartData[0].est1RM;
      const latest = chartData[chartData.length - 1].est1RM;
      strengthGainPct = Math.round(((latest - first) / first) * 100);
    }

    return { chartData, prWeight, prReps, strengthGainPct };
  }, [filteredSessions, selectedExerciseId]);

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 p-5 pb-16">
      <div className="max-w-md mx-auto space-y-6">
        <header className="flex items-center gap-3">
          <Link href="/" className="p-2 rounded-xl bg-zinc-900 border border-zinc-800">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="text-2xl font-bold">Progress &amp; Streaks</h1>
        </header>

        {loading ? (
          <p className="text-zinc-500 text-center py-8 animate-pulse">Loading stats...</p>
        ) : (
          <>
            {/* Streak & Rest Day Card */}
            <section className="p-5 rounded-2xl bg-gradient-to-br from-orange-950/50 to-zinc-900 border border-orange-800/40 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="p-3 rounded-2xl bg-orange-500/20 text-orange-400">
                  <Flame className="w-8 h-8 fill-orange-400" />
                </div>
                <div>
                  <p className="text-3xl font-extrabold leading-none">
                    {streak} <span className="text-base font-medium text-zinc-400">days</span>
                  </p>
                  <p className="text-xs text-zinc-400 mt-1">Current active streak</p>
                </div>
              </div>

              {todayLoggedType ? (
                <div className="px-3.5 py-2.5 rounded-xl bg-zinc-900/90 border border-zinc-700 text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                  <Check className="w-4 h-4" />
                  <span>{todayLoggedType === "workout" ? "Workout Logged" : "Rest Logged"}</span>
                </div>
              ) : (
                <button
                  onClick={handleLogRestDay}
                  disabled={loggingRest}
                  className="px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-sm font-semibold flex items-center gap-2 shrink-0"
                >
                  <Coffee className="w-4 h-4 text-amber-400" />
                  <span>{loggingRest ? "Saving..." : "Log Rest Day"}</span>
                </button>
              )}
            </section>

            {/* Time Range Toggle */}
            <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-zinc-900 border border-zinc-800">
              {(["30d", "90d", "all"] as const).map((range) => (
                <button
                  key={range}
                  onClick={() => setTimeRange(range)}
                  className={`py-2 rounded-lg text-xs font-bold uppercase transition ${
                    timeRange === range
                      ? "bg-zinc-800 text-white"
                      : "text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  {range === "all" ? "All Time" : `Last ${range.toUpperCase()}`}
                </button>
              ))}
            </div>

            {/* Section 1: Full-Body Overall Gains */}
            <section className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-emerald-400" />
                <h2 className="font-bold text-lg">Full-Body Volume Gains</h2>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                  <p className="text-[11px] text-zinc-500">Total Lifted</p>
                  <p className="text-base font-bold mt-0.5">
                    {fullBodyMetrics.totalVolume >= 1000
                      ? `${(fullBodyMetrics.totalVolume / 1000).toFixed(1)}k`
                      : fullBodyMetrics.totalVolume}{" "}
                    lb
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                  <p className="text-[11px] text-zinc-500">Workouts</p>
                  <p className="text-base font-bold mt-0.5">{fullBodyMetrics.totalWorkouts}</p>
                </div>
                <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                  <p className="text-[11px] text-zinc-500">Volume Growth</p>
                  <p
                    className={`text-base font-bold mt-0.5 ${
                      fullBodyMetrics.growthPct >= 0 ? "text-emerald-400" : "text-red-400"
                    }`}
                  >
                    {fullBodyMetrics.growthPct >= 0 ? "+" : ""}
                    {fullBodyMetrics.growthPct}%
                  </p>
                </div>
              </div>

              {fullBodyMetrics.chartData.length < 2 ? (
                <p className="text-xs text-zinc-500 text-center py-8 bg-zinc-950/60 rounded-xl">
                  Complete at least 2 workouts in this timeframe to see your volume chart!
                </p>
              ) : (
                <div className="h-52 w-full pt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={fullBodyMetrics.chartData}>
                      <defs>
                        <linearGradient id="volGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                      <XAxis dataKey="date" stroke="#71717a" fontSize={11} />
                      <YAxis stroke="#71717a" fontSize={11} width={45} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#18181b",
                          borderColor: "#27272a",
                          borderRadius: "12px",
                          fontSize: "12px",
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="volume"
                        name="Session Volume (lbs)"
                        stroke="#10b981"
                        strokeWidth={2.5}
                        fill="url(#volGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            {/* Section 2: Per-Exercise Progress */}
            <section className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Dumbbell className="w-5 h-5 text-purple-400" />
                  <h2 className="font-bold text-lg">Exercise Growth</h2>
                </div>
              </div>

              {exercises.length === 0 ? (
                <p className="text-xs text-zinc-500">Add exercises to a routine first.</p>
              ) : (
                <>
                  <select
                    value={selectedExerciseId}
                    onChange={(e) => setSelectedExerciseId(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-zinc-950 border border-zinc-800 font-semibold text-sm"
                  >
                    {exercises.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name} ({ex.muscle_group})
                      </option>
                    ))}
                  </select>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                      <p className="text-[11px] text-zinc-500">PR Weight</p>
                      <p className="text-base font-bold mt-0.5">{exerciseMetrics.prWeight} lb</p>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                      <p className="text-[11px] text-zinc-500">Best Reps</p>
                      <p className="text-base font-bold mt-0.5">{exerciseMetrics.prReps}</p>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                      <p className="text-[11px] text-zinc-500">Est. 1RM Gain</p>
                      <p
                        className={`text-base font-bold mt-0.5 ${
                          exerciseMetrics.strengthGainPct >= 0
                            ? "text-purple-400"
                            : "text-red-400"
                        }`}
                      >
                        {exerciseMetrics.strengthGainPct >= 0 ? "+" : ""}
                        {exerciseMetrics.strengthGainPct}%
                      </p>
                    </div>
                  </div>

                  {exerciseMetrics.chartData.length < 2 ? (
                    <p className="text-xs text-zinc-500 text-center py-8 bg-zinc-950/60 rounded-xl">
                      Log this exercise in at least 2 workouts in this timeframe to chart progress!
                    </p>
                  ) : (
                    <div className="h-52 w-full pt-2">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={exerciseMetrics.chartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                          <XAxis dataKey="date" stroke="#71717a" fontSize={11} />
                          <YAxis stroke="#71717a" fontSize={11} width={40} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: "#18181b",
                              borderColor: "#27272a",
                              borderRadius: "12px",
                              fontSize: "12px",
                            }}
                          />
                          <Line
                            type="monotone"
                            dataKey="est1RM"
                            name="Est. 1RM (lbs)"
                            stroke="#a855f7"
                            strokeWidth={2.5}
                            dot={{ r: 3 }}
                          />
                          <Line
                            type="monotone"
                            dataKey="topWeight"
                            name="Top Weight (lbs)"
                            stroke="#3b82f6"
                            strokeWidth={2}
                            dot={{ r: 3 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}