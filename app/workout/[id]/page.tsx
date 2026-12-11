"use client";

import { useEffect, useState, use, Suspense } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft, Check, Timer, Trophy } from "lucide-react";

type SetLog = {
  setNumber: number;
  weight: number;
  reps: number;
  completed: boolean;
};

type ActiveExercise = {
  id: string;
  name: string;
  muscle_group: string;
  sets: SetLog[];
};

function ActiveWorkoutContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: routineId } = use(params);
  const router = useRouter();
  const supabase = createClient();

  const [routineName, setRoutineName] = useState("");
  const [exercises, setExercises] = useState<ActiveExercise[]>([]);
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [startedAt, setStartedAt] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [summary, setSummary] = useState<{
    duration: string;
    totalVolume: number;
    completedSets: number;
  } | null>(null);

  useEffect(() => {
    setStartedAt(new Date().toISOString());
  }, []);

  // 1. Live workout timer
  useEffect(() => {
    if (summary) return;
    const interval = setInterval(() => {
      setSecondsElapsed((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [summary]);

  // 2. Keep phone screen awake during the workout
  useEffect(() => {
    let wakeLock: WakeLockSentinel | null = null;
    async function requestWakeLock() {
      try {
        if ("wakeLock" in navigator) {
          wakeLock = await navigator.wakeLock.request("screen");
        }
      } catch {
        // Ignore if battery saver or browser blocks wake lock
      }
    }
    requestWakeLock();
    return () => {
      if (wakeLock) wakeLock.release();
    };
  }, []);

  // 3. Load routine & master exercise targets
  useEffect(() => {
    async function loadWorkout() {
      const { data: routine } = await supabase
        .from("routines")
        .select("name")
        .eq("id", routineId)
        .single();

      if (routine) setRoutineName(routine.name);

      const { data: rows } = await supabase
        .from("routine_exercises")
        .select("order_index, exercises(*)")
        .eq("routine_id", routineId)
        .order("order_index");

      if (rows) {
        const mapped: ActiveExercise[] = rows.map((row: unknown) => {
          const r = row as {
            exercises: {
              id: string;
              name: string;
              muscle_group: string;
              target_sets: number;
              target_reps: number;
              target_weight: number;
            };
          };
          const ex = r.exercises;
          return {
            id: ex.id,
            name: ex.name,
            muscle_group: ex.muscle_group,
            sets: Array.from({ length: ex.target_sets }, (_, i) => ({
              setNumber: i + 1,
              weight: Number(ex.target_weight),
              reps: ex.target_reps,
              completed: false,
            })),
          };
        });
        setExercises(mapped);
      }
      setLoading(false);
    }
    loadWorkout();
  }, [routineId, supabase]);

  function formatTime(totalSec: number) {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  // Updates active set AND mirrors the new weight/reps to the master exercise table
  async function handleSetValueChange(
    exerciseId: string,
    setIndex: number,
    field: "weight" | "reps",
    rawValue: string
  ) {
    const parsed =
      field === "weight"
        ? Math.max(0, parseFloat(rawValue) || 0)
        : Math.max(0, parseInt(rawValue) || 0);

    setExercises((prev) =>
      prev.map((ex) => {
        if (ex.id !== exerciseId) return ex;
        const updatedSets = ex.sets.map((s, idx) =>
          idx === setIndex ? { ...s, [field]: parsed } : s
        );
        return { ...ex, sets: updatedSets };
      })
    );

    // Sync to master exercises table so ALL routines get the updated preset
    if (parsed > 0 || field === "weight") {
      if (field === "weight") {
        await supabase
          .from("exercises")
          .update({ target_weight: parsed })
          .eq("id", exerciseId);
      } else {
        await supabase
          .from("exercises")
          .update({ target_reps: parsed })
          .eq("id", exerciseId);
      }
    }
  }

  function toggleSetCompleted(exerciseId: string, setIndex: number) {
    setExercises((prev) =>
      prev.map((ex) => {
        if (ex.id !== exerciseId) return ex;
        const updatedSets = ex.sets.map((s, idx) =>
          idx === setIndex ? { ...s, completed: !s.completed } : s
        );
        return { ...ex, sets: updatedSets };
      })
    );
  }

  async function handleFinishWorkout() {
    setSaving(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      alert("Please sign in first.");
      setSaving(false);
      return;
    }

    // Gather all checked-off sets
    const completedRows: {
      exercise_id: string;
      set_number: number;
      weight: number;
      reps: number;
    }[] = [];

    exercises.forEach((ex) => {
      ex.sets.forEach((s) => {
        if (s.completed) {
          completedRows.push({
            exercise_id: ex.id,
            set_number: s.setNumber,
            weight: s.weight,
            reps: s.reps,
          });
        }
      });
    });

    if (completedRows.length === 0) {
      alert("Check off at least one set before finishing!");
      setSaving(false);
      return;
    }

    // 1. Insert workout session
    const { data: session, error: sessionErr } = await supabase
      .from("workout_sessions")
      .insert({
        user_id: user.id,
        routine_id: routineId,
        started_at: startedAt || new Date().toISOString(),
        duration_seconds: secondsElapsed,
      })
      .select()
      .single();

    if (sessionErr || !session) {
      alert("Error saving workout: " + (sessionErr?.message ?? "Unknown error"));
      setSaving(false);
      return;
    }

    // 2. Insert completed sets
    await supabase.from("workout_sets").insert(
      completedRows.map((row) => ({
        session_id: session.id,
        ...row,
      }))
    );

    // 3. Log today in daily_logs for the streak counter (YYYY-MM-DD in local time)
    const today = new Date();
    const localDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
      2,
      "0"
    )}-${String(today.getDate()).padStart(2, "0")}`;

    await supabase
      .from("daily_logs")
      .upsert(
        { user_id: user.id, log_date: localDate, type: "workout" },
        { onConflict: "user_id,log_date,type" }
      );

    const totalVolume = completedRows.reduce(
      (sum, r) => sum + r.weight * r.reps,
      0
    );

    setSummary({
      duration: formatTime(secondsElapsed),
      totalVolume,
      completedSets: completedRows.length,
    });
    setSaving(false);
  }

  // Completion Summary Screen
  if (summary) {
    return (
      <main className="min-h-screen bg-zinc-950 text-zinc-100 p-5 flex items-center justify-center">
        <div className="max-w-md w-full p-6 rounded-3xl bg-zinc-900 border border-zinc-800 text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-emerald-600/20 text-emerald-400 flex items-center justify-center mx-auto">
            <Trophy className="w-9 h-9" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">Workout Complete!</h1>
            <p className="text-sm text-zinc-400 mt-1">{routineName} logged &amp; streak updated</p>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800">
              <p className="text-xs text-zinc-500">Time</p>
              <p className="text-lg font-bold mt-0.5">{summary.duration}</p>
            </div>
            <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800">
              <p className="text-xs text-zinc-500">Sets</p>
              <p className="text-lg font-bold mt-0.5">{summary.completedSets}</p>
            </div>
            <div className="p-3 rounded-2xl bg-zinc-950 border border-zinc-800">
              <p className="text-xs text-zinc-500">Volume</p>
              <p className="text-lg font-bold mt-0.5">{summary.totalVolume.toLocaleString()} lb</p>
            </div>
          </div>

          <button
            onClick={() => router.push("/")}
            className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-bold"
          >
            Back to Home
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 p-5 pb-28">
      <div className="max-w-md mx-auto space-y-6">
        {/* Sticky Top Header with Live Timer */}
        <header className="sticky top-0 z-10 bg-zinc-950/90 backdrop-blur py-3 flex items-center justify-between border-b border-zinc-900">
          <div className="flex items-center gap-3">
            <Link href="/workout" className="p-2 rounded-xl bg-zinc-900 border border-zinc-800">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <h1 className="font-bold text-lg truncate max-w-[170px]">{routineName}</h1>
          </div>
          <div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-950/60 border border-emerald-800/50 text-emerald-400 font-mono font-bold">
            <Timer className="w-4 h-4" />
            <span>{formatTime(secondsElapsed)}</span>
          </div>
        </header>

        {loading ? (
          <p className="text-zinc-500 text-center py-8 animate-pulse">Loading workout...</p>
        ) : (
          <div className="space-y-5">
            {exercises.map((ex) => (
              <div
                key={ex.id}
                className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3"
              >
                <div>
                  <h2 className="font-bold text-lg">{ex.name}</h2>
                  <p className="text-xs text-zinc-500">{ex.muscle_group}</p>
                </div>

                <div className="grid grid-cols-12 gap-2 text-[11px] text-zinc-400 px-1">
                  <span className="col-span-2 text-center">Set</span>
                  <span className="col-span-4 text-center">Weight (lbs)</span>
                  <span className="col-span-4 text-center">Reps</span>
                  <span className="col-span-2 text-center">Done</span>
                </div>

                <div className="space-y-2">
                  {ex.sets.map((set, idx) => (
                    <div
                      key={set.setNumber}
                      className={`grid grid-cols-12 gap-2 items-center p-1.5 rounded-xl transition ${
                        set.completed ? "bg-emerald-950/30 border border-emerald-900/50" : ""
                      }`}
                    >
                      <span className="col-span-2 text-center font-semibold text-sm text-zinc-400">
                        {set.setNumber}
                      </span>
                      <div className="col-span-4">
                        <input
                          type="number"
                          step="0.5"
                          inputMode="decimal"
                          value={set.weight}
                          onChange={(e) =>
                            handleSetValueChange(ex.id, idx, "weight", e.target.value)
                          }
                          className="w-full h-11 rounded-xl bg-zinc-950 border border-zinc-800 text-center font-semibold"
                        />
                      </div>
                      <div className="col-span-4">
                        <input
                          type="number"
                          inputMode="numeric"
                          value={set.reps}
                          onChange={(e) =>
                            handleSetValueChange(ex.id, idx, "reps", e.target.value)
                          }
                          className="w-full h-11 rounded-xl bg-zinc-950 border border-zinc-800 text-center font-semibold"
                        />
                      </div>
                      <div className="col-span-2 flex justify-center">
                        <button
                          type="button"
                          onClick={() => toggleSetCompleted(ex.id, idx)}
                          className={`w-11 h-11 rounded-xl flex items-center justify-center transition ${
                            set.completed
                              ? "bg-emerald-600 text-white"
                              : "bg-zinc-950 border border-zinc-800 text-zinc-600"
                          }`}
                        >
                          <Check className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Bottom Finish Button */}
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-zinc-950/90 backdrop-blur border-t border-zinc-900">
          <div className="max-w-md mx-auto">
            <button
              onClick={handleFinishWorkout}
              disabled={saving}
              className="w-full h-13 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 font-bold text-lg shadow-lg"
            >
              {saving ? "Saving..." : "Finish Workout"}
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}

export default function ActiveWorkoutPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-zinc-950 text-zinc-100 p-5 flex items-center justify-center">
          <p className="text-zinc-500 animate-pulse">Loading workout...</p>
        </main>
      }
    >
      <ActiveWorkoutContent params={params} />
    </Suspense>
  );
}