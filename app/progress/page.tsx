"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowLeft,
  Flame,
  Coffee,
  Check,
  TrendingUp,
  Dumbbell,
} from "lucide-react";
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

type Timeframe = "30d" | "90d" | "all";
type MuscleFilter =
  | "All"
  | "Legs"
  | "Biceps"
  | "Triceps"
  | "Back"
  | "Shoulders"
  | "Chest";

const MUSCLE_GROUPS: MuscleFilter[] = [
  "All",
  "Legs",
  "Biceps",
  "Triceps",
  "Back",
  "Shoulders",
  "Chest",
];

type Exercise = {
  id: string;
  name: string;
  muscle_group: string;
};

type WorkoutSession = {
  id: string;
  started_at: string;
  duration_seconds: number | null;
};

type WorkoutSet = {
  id: string;
  session_id: string;
  exercise_id: string;
  set_number: number;
  weight: number;
  reps: number;
};

type DailyLog = {
  log_date: string;
  type: string;
};

function normalizeMuscleGroup(
  raw?: string | null
): Exclude<MuscleFilter, "All"> | null {
  if (!raw) return null;
  const cleaned = raw.trim().toLowerCase();
  if (cleaned.startsWith("leg")) return "Legs";
  if (cleaned.startsWith("bicep")) return "Biceps";
  if (cleaned.startsWith("tricep")) return "Triceps";
  if (cleaned.startsWith("back")) return "Back";
  if (cleaned.startsWith("shoulder")) return "Shoulders";
  if (cleaned.startsWith("chest")) return "Chest";
  return null;
}

function getLocalDateStr(dateObj: Date) {
  return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(
    2,
    "0"
  )}-${String(dateObj.getDate()).padStart(2, "0")}`;
}

export default function ProgressPage() {
  const supabase = createClient();

  const [loading, setLoading] = useState(true);
  const [timeframe, setTimeframe] = useState<Timeframe>("all");
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleFilter>("All");

  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [sets, setSets] = useState<WorkoutSet[]>([]);
  const [streak, setStreak] = useState(0);
  const [loggedToday, setLoggedToday] = useState(false);

  const [selectedExerciseId, setSelectedExerciseId] = useState<string>("");
  const [loggingRest, setLoggingRest] = useState(false);

  const loadProgressData = useCallback(async () => {
    const [
      { data: exData },
      { data: sessData },
      { data: setData },
      { data: logData },
    ] = await Promise.all([
      supabase.from("exercises").select("id, name, muscle_group").order("name"),
      supabase
        .from("workout_sessions")
        .select("id, started_at, duration_seconds")
        .order("started_at", { ascending: true }),
      supabase
        .from("workout_sets")
        .select("id, session_id, exercise_id, set_number, weight, reps"),
      supabase
        .from("daily_logs")
        .select("log_date, type")
        .order("log_date", { ascending: false }),
    ]);

    if (exData) {
      setExercises(exData);
      if (exData.length > 0) {
        setSelectedExerciseId((prev) => prev || exData[0].id);
      }
    }
    if (sessData) setSessions(sessData);
    if (setData) setSets(setData);

    // Compute streak inside useEffect/callback so new Date() never runs during static prerender
    if (logData) {
      const logs = logData as DailyLog[];
      const uniqueDates = new Set(logs.map((l) => l.log_date));
      const todayStr = getLocalDateStr(new Date());
      const hasToday = uniqueDates.has(todayStr);

      const cursor = new Date();
      if (!hasToday) {
        cursor.setDate(cursor.getDate() - 1);
      }

      let count = 0;
      while (uniqueDates.has(getLocalDateStr(cursor))) {
        count++;
        cursor.setDate(cursor.getDate() - 1);
      }

      setStreak(count);
      setLoggedToday(hasToday);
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

    const todayStr = getLocalDateStr(new Date());
    await (supabase.from("daily_logs") as any).upsert(
      {
        user_id: user.id,
        log_date: todayStr,
        type: "rest",
      },
      { onConflict: "user_id,log_date,type" }
    );

    await loadProgressData();
    setLoggingRest(false);
  }

  // Filter sessions by timeframe
  const filteredSessions = useMemo(() => {
    if (timeframe === "all" || sessions.length === 0) return sessions;
    const days = timeframe === "30d" ? 30 : 90;
    const latestSessionMs = Math.max(
      ...sessions.map((s) => new Date(s.started_at).getTime())
    );
    const cutoff = latestSessionMs - days * 24 * 60 * 60 * 1000;
    return sessions.filter((s) => new Date(s.started_at).getTime() >= cutoff);
  }, [sessions, timeframe]);

  // Map exercise_id -> normalized muscle group
  const exerciseMuscleMap = useMemo(() => {
    const map = new Map<string, Exclude<MuscleFilter, "All"> | null>();
    exercises.forEach((ex) => {
      map.set(ex.id, normalizeMuscleGroup(ex.muscle_group));
    });
    return map;
  }, [exercises]);

  // Full-Body / Muscle-Group Volume Chart & Stats
  const muscleGainsStats = useMemo(() => {
    const setsBySession = new Map<string, WorkoutSet[]>();
    sets.forEach((st) => {
      const list = setsBySession.get(st.session_id) ?? [];
      list.push(st);
      setsBySession.set(st.session_id, list);
    });

    const chartPoints: { date: string; volume: number }[] = [];
    let totalVolume = 0;
    let matchingWorkoutCount = 0;

    filteredSessions.forEach((sess) => {
      const sessSets = setsBySession.get(sess.id) ?? [];
      const matchingSets =
        selectedMuscle === "All"
          ? sessSets
          : sessSets.filter(
              (st) => exerciseMuscleMap.get(st.exercise_id) === selectedMuscle
            );

      if (matchingSets.length === 0) return;

      const sessVolume = matchingSets.reduce(
        (sum, st) => sum + Number(st.weight) * Number(st.reps),
        0
      );

      totalVolume += sessVolume;
      matchingWorkoutCount += 1;

      const d = new Date(sess.started_at);
      const label = d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });

      chartPoints.push({
        date: label,
        volume: Math.round(sessVolume),
      });
    });

    let growthPct = 0;
    if (chartPoints.length >= 2 && chartPoints[0].volume > 0) {
      const first = chartPoints[0].volume;
      const latest = chartPoints[chartPoints.length - 1].volume;
      growthPct = Math.round(((latest - first) / first) * 100);
    }

    return {
      chartPoints,
      totalVolume: Math.round(totalVolume),
      workoutCount: matchingWorkoutCount,
      growthPct,
    };
  }, [filteredSessions, sets, selectedMuscle, exerciseMuscleMap]);

  // Per-Exercise Growth Chart & Stats
  const exerciseProgressStats = useMemo(() => {
    if (!selectedExerciseId) {
      return { chartPoints: [], prWeight: 0, bestReps: 0, gainPct: 0 };
    }

    const setsBySession = new Map<string, WorkoutSet[]>();
    sets.forEach((st) => {
      if (st.exercise_id !== selectedExerciseId) return;
      const list = setsBySession.get(st.session_id) ?? [];
      list.push(st);
      setsBySession.set(st.session_id, list);
    });

    const chartPoints: { date: string; est1RM: number; topWeight: number }[] = [];
    let prWeight = 0;
    let bestReps = 0;

    filteredSessions.forEach((sess) => {
      const exSets = setsBySession.get(sess.id);
      if (!exSets || exSets.length === 0) return;

      let sessionTopWeight = 0;
      let sessionBest1RM = 0;

      exSets.forEach((st) => {
        const w = Number(st.weight) || 0;
        const r = Number(st.reps) || 0;
        if (w > prWeight) prWeight = w;
        if (r > bestReps) bestReps = r;
        if (w > sessionTopWeight) sessionTopWeight = w;

        const est = r === 1 ? w : w * (1 + r / 30);
        if (est > sessionBest1RM) sessionBest1RM = est;
      });

      const d = new Date(sess.started_at);
      chartPoints.push({
        date: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        est1RM: Math.round(sessionBest1RM),
        topWeight: sessionTopWeight,
      });
    });

    let gainPct = 0;
    if (chartPoints.length >= 2 && chartPoints[0].est1RM > 0) {
      const first = chartPoints[0].est1RM;
      const latest = chartPoints[chartPoints.length - 1].est1RM;
      gainPct = Math.round(((latest - first) / first) * 100);
    }

    return { chartPoints, prWeight, bestReps, gainPct };
  }, [filteredSessions, sets, selectedExerciseId]);

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 p-5 pb-20">
      <div className="max-w-md mx-auto space-y-6">
        {/* Header */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="p-2 rounded-xl bg-zinc-900 border border-zinc-800"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <h1 className="text-2xl font-bold">View Progress</h1>
          </div>

          {/* Timeframe Switcher */}
          <div className="flex rounded-xl bg-zinc-900 border border-zinc-800 p-1 text-xs font-semibold">
            {(["30d", "90d", "all"] as Timeframe[]).map((tf) => (
              <button
                key={tf}
                onClick={() => setTimeframe(tf)}
                className={`px-2.5 py-1 rounded-lg uppercase transition ${
                  timeframe === tf
                    ? "bg-zinc-800 text-white"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </header>

        {/* Streak Card + Rest Day Button */}
        <section className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-orange-500/15 text-orange-400 flex items-center justify-center">
              <Flame className="w-7 h-7 fill-orange-400/30" />
            </div>
            <div>
              <p className="text-xs text-zinc-400">Current Streak</p>
              <p className="text-2xl font-extrabold">
                {streak} {streak === 1 ? "Day" : "Days"}
              </p>
            </div>
          </div>

          <button
            onClick={handleLogRestDay}
            disabled={loggedToday || loggingRest}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
              loggedToday
                ? "bg-emerald-950/50 border border-emerald-800/60 text-emerald-400"
                : "bg-zinc-800 hover:bg-zinc-700 text-zinc-100"
            }`}
          >
            {loggedToday ? (
              <>
                <Check className="w-4 h-4" />
                <span>Today Logged</span>
              </>
            ) : (
              <>
                <Coffee className="w-4 h-4 text-amber-400" />
                <span>{loggingRest ? "Logging..." : "Log Rest Day"}</span>
              </>
            )}
          </button>
        </section>

        {loading ? (
          <p className="text-center text-zinc-500 py-10 animate-pulse">
            Loading progress...
          </p>
        ) : (
          <>
            {/* Section 1: Gains Split by Muscle Group */}
            <section className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-emerald-400" />
                  <h2 className="font-bold text-lg">
                    {selectedMuscle === "All"
                      ? "Full-Body Gains"
                      : `${selectedMuscle} Gains`}
                  </h2>
                </div>
              </div>

              {/* Muscle Group Filter Pills */}
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {MUSCLE_GROUPS.map((group) => (
                  <button
                    key={group}
                    onClick={() => setSelectedMuscle(group)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                      selectedMuscle === group
                        ? "bg-emerald-600 text-white"
                        : "bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {group}
                  </button>
                ))}
              </div>

              {/* 3 Stat Boxes */}
              <div className="grid grid-cols-3 gap-2">
                <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/80">
                  <p className="text-[11px] text-zinc-500">Total Lifted</p>
                  <p className="text-base font-bold mt-0.5">
                    {muscleGainsStats.totalVolume >= 1000
                      ? `${(muscleGainsStats.totalVolume / 1000).toFixed(1)}k lb`
                      : `${muscleGainsStats.totalVolume} lb`}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/80">
                  <p className="text-[11px] text-zinc-500">Sessions</p>
                  <p className="text-base font-bold mt-0.5">
                    {muscleGainsStats.workoutCount}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/80">
                  <p className="text-[11px] text-zinc-500">Volume Growth</p>
                  <p
                    className={`text-base font-bold mt-0.5 ${
                      muscleGainsStats.growthPct >= 0
                        ? "text-emerald-400"
                        : "text-red-400"
                    }`}
                  >
                    {muscleGainsStats.growthPct >= 0 ? "+" : ""}
                    {muscleGainsStats.growthPct}%
                  </p>
                </div>
              </div>

              {/* Area Chart */}
              {muscleGainsStats.chartPoints.length < 2 ? (
                <div className="h-44 rounded-xl bg-zinc-950/60 border border-zinc-800/60 flex items-center justify-center p-4 text-center">
                  <p className="text-xs text-zinc-500">
                    Log at least 2{" "}
                    {selectedMuscle === "All"
                      ? "workouts"
                      : `${selectedMuscle} sessions`}{" "}
                    to plot your volume progression chart.
                  </p>
                </div>
              ) : (
                <div className="h-52 w-full pt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={muscleGainsStats.chartPoints}>
                      <defs>
                        <linearGradient id="volFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                      <XAxis
                        dataKey="date"
                        stroke="#71717a"
                        fontSize={11}
                        tickLine={false}
                      />
                      <YAxis
                        stroke="#71717a"
                        fontSize={11}
                        tickLine={false}
                        width={42}
                      />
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
                        name="Volume (lbs)"
                        stroke="#10b981"
                        strokeWidth={2.5}
                        fill="url(#volFill)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            {/* Section 2: Per-Exercise Growth */}
            <section className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Dumbbell className="w-5 h-5 text-purple-400" />
                  <h2 className="font-bold text-lg">Exercise Growth</h2>
                </div>
              </div>

              {exercises.length === 0 ? (
                <p className="text-xs text-zinc-500">
                  No exercises created yet. Add exercises in Add / Edit Workouts.
                </p>
              ) : (
                <>
                  <select
                    value={selectedExerciseId}
                    onChange={(e) => setSelectedExerciseId(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm font-semibold focus:outline-none focus:border-purple-500"
                  >
                    {exercises.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name} ({ex.muscle_group})
                      </option>
                    ))}
                  </select>

                  <div className="grid grid-cols-3 gap-2">
                    <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/80">
                      <p className="text-[11px] text-zinc-500">PR Weight</p>
                      <p className="text-base font-bold mt-0.5">
                        {exerciseProgressStats.prWeight} lb
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/80">
                      <p className="text-[11px] text-zinc-500">Best Reps</p>
                      <p className="text-base font-bold mt-0.5">
                        {exerciseProgressStats.bestReps}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800/80">
                      <p className="text-[11px] text-zinc-500">Est. 1RM Gain</p>
                      <p
                        className={`text-base font-bold mt-0.5 ${
                          exerciseProgressStats.gainPct >= 0
                            ? "text-purple-400"
                            : "text-red-400"
                        }`}
                      >
                        {exerciseProgressStats.gainPct >= 0 ? "+" : ""}
                        {exerciseProgressStats.gainPct}%
                      </p>
                    </div>
                  </div>

                  {exerciseProgressStats.chartPoints.length < 2 ? (
                    <div className="h-44 rounded-xl bg-zinc-950/60 border border-zinc-800/60 flex items-center justify-center p-4 text-center">
                      <p className="text-xs text-zinc-500">
                        Log this exercise in at least 2 workouts to see your Est. 1RM
                        and Top Weight progression.
                      </p>
                    </div>
                  ) : (
                    <div className="h-52 w-full pt-2">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={exerciseProgressStats.chartPoints}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                          <XAxis
                            dataKey="date"
                            stroke="#71717a"
                            fontSize={11}
                            tickLine={false}
                          />
                          <YAxis
                            stroke="#71717a"
                            fontSize={11}
                            tickLine={false}
                            width={42}
                          />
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
                            strokeWidth={2.5}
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