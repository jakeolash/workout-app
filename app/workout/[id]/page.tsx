"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowLeft,
  Check,
  Clock,
  Plus,
  Trash2,
  CheckCircle2,
} from "lucide-react";

type SetEntry = {
  setNumber: number;
  weight: string;
  reps: string;
  completed: boolean;
};

type ActiveExercise = {
  id: string;
  name: string;
  order_index: number;
  target_sets: number;
  target_weight: number;
  target_reps: number;
  sets: SetEntry[];
};

export default function ActiveWorkoutPage() {
  const params = useParams();
  const router = useRouter();
  const supabase = createClient();
  const routineId = params.id as string;

  const [routineName, setRoutineName] = useState("Workout");
  const [exercises, setExercises] = useState<ActiveExercise[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [loading, setLoading] = useState(true);
  const [finishing, setFinishing] = useState(false);

  const wakeLockRef = useRef<any>(null);
  const timerStorageKey = `workout_start_${routineId}`;

  // Format elapsed seconds into MM:SS or HH:MM:SS
  function formatDuration(totalSec: number) {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hrs > 0) {
      return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  // Keep screen awake during workout if supported
  useEffect(() => {
    async function requestWakeLock() {
      try {
        if ("wakeLock" in navigator) {
          wakeLockRef.current = await (navigator as any).wakeLock.request("screen");
        }
      } catch {
        // Ignore if battery saver blocks wake lock
      }
    }
    requestWakeLock();

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        requestWakeLock();
        // Immediately recalculate wall-clock time on return
        const savedStart = localStorage.getItem(timerStorageKey);
        if (savedStart) {
          setElapsedSeconds(Math.max(0, Math.floor((Date.now() - Number(savedStart)) / 1000)));
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
      }
    };
  }, [timerStorageKey]);

  // Wall-clock persistent timer (never pauses when app is backgrounded)
  useEffect(() => {
    let startTimestamp = Number(localStorage.getItem(timerStorageKey));
    if (!startTimestamp || Number.isNaN(startTimestamp)) {
      startTimestamp = Date.now();
      localStorage.setItem(timerStorageKey, String(startTimestamp));
    }

    const updateClock = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startTimestamp) / 1000)));
    };

    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, [timerStorageKey]);

  // Load routine and exercises
  useEffect(() => {
    async function loadWorkout() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push("/login");
        return;
      }

      const { data: routine } = await (supabase.from("routines") as any)
        .select("name")
        .eq("id", routineId)
        .single();

      if (routine) setRoutineName(routine.name);

      const { data: exData } = await (supabase.from("exercises") as any)
        .select("*")
        .eq("routine_id", routineId)
        .order("order_index", { ascending: true });

      if (exData) {
        const mapped: ActiveExercise[] = exData.map((ex: any) => {
          const count = Math.max(1, Number(ex.target_sets) || 3);
          const defaultWeight = ex.target_weight ? String(ex.target_weight) : "";
          const defaultReps = ex.target_reps ? String(ex.target_reps) : "";

          return {
            id: ex.id,
            name: ex.name,
            order_index: ex.order_index,
            target_sets: count,
            target_weight: Number(ex.target_weight) || 0,
            target_reps: Number(ex.target_reps) || 0,
            sets: Array.from({ length: count }, (_, i) => ({
              setNumber: i + 1,
              weight: defaultWeight,
              reps: defaultReps,
              completed: false,
            })),
          };
        });
        setExercises(mapped);
      }

      setLoading(false);
    }

    loadWorkout();
  }, [routineId, router, supabase]);

  // Sync updated targets across all routines sharing this exercise name
  async function syncExerciseTargetsAcrossRoutines(
    exerciseName: string,
    updates: { target_sets?: number; target_weight?: number; target_reps?: number }
  ) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    await (supabase.from("exercises") as any)
      .update(updates)
      .eq("user_id", user.id)
      .ilike("name", exerciseName.trim());
  }

  // Update weight or reps input for a specific set
  function handleSetInputChange(
    exIndex: number,
    setIndex: number,
    field: "weight" | "reps",
    value: string
  ) {
    setExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIndex) return ex;
        const updatedSets = ex.sets.map((s, j) =>
          j === setIndex ? { ...s, [field]: value } : s
        );
        return { ...ex, sets: updatedSets };
      })
    );
  }

  // Toggle set completion & sync progressive overload targets if weight/reps changed
  async function handleToggleSetComplete(exIndex: number, setIndex: number) {
    const targetEx = exercises[exIndex];
    const targetSet = targetEx.sets[setIndex];
    const nextCompleted = !targetSet.completed;

    const w = parseFloat(targetSet.weight) || 0;
    const r = parseInt(targetSet.reps, 10) || 0;

    setExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIndex) return ex;
        const updatedSets = ex.sets.map((s, j) => {
          if (j === setIndex) {
            return { ...s, completed: nextCompleted };
          }
          // Auto-fill subsequent uncompleted sets with the new pushed weight/reps
          if (nextCompleted && j > setIndex && !s.completed && w > 0 && r > 0) {
            return {
              ...s,
              weight: String(w),
              reps: String(r),
            };
          }
          return s;
        });

        return {
          ...ex,
          target_weight: nextCompleted && w > 0 ? w : ex.target_weight,
          target_reps: nextCompleted && r > 0 ? r : ex.target_reps,
          sets: updatedSets,
        };
      })
    );

    if (nextCompleted && (w > 0 || r > 0)) {
      const payload: { target_weight?: number; target_reps?: number } = {};
      if (w > 0) payload.target_weight = w;
      if (r > 0) payload.target_reps = r;
      await syncExerciseTargetsAcrossRoutines(targetEx.name, payload);
    }
  }

  // Add a set mid-workout and sync new set count
  async function handleAddSet(exIndex: number) {
    const targetEx = exercises[exIndex];
    const lastSet = targetEx.sets[targetEx.sets.length - 1];
    const newSetCount = targetEx.sets.length + 1;

    setExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIndex) return ex;
        return {
          ...ex,
          target_sets: newSetCount,
          sets: [
            ...ex.sets,
            {
              setNumber: newSetCount,
              weight: lastSet?.weight ?? (ex.target_weight ? String(ex.target_weight) : ""),
              reps: lastSet?.reps ?? (ex.target_reps ? String(ex.target_reps) : ""),
              completed: false,
            },
          ],
        };
      })
    );

    await syncExerciseTargetsAcrossRoutines(targetEx.name, {
      target_sets: newSetCount,
    });
  }

  // Remove the last set mid-workout and sync new set count
  async function handleRemoveLastSet(exIndex: number) {
    const targetEx = exercises[exIndex];
    if (targetEx.sets.length <= 1) return;

    const newSetCount = targetEx.sets.length - 1;

    setExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIndex) return ex;
        return {
          ...ex,
          target_sets: newSetCount,
          sets: ex.sets.slice(0, -1),
        };
      })
    );

    await syncExerciseTargetsAcrossRoutines(targetEx.name, {
      target_sets: newSetCount,
    });
  }

  // Finish Workout: save session + completed sets, log streak, clear timer, redirect home
  async function handleFinishWorkout() {
    setFinishing(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      alert("Session expired. Please log in again.");
      setFinishing(false);
      return;
    }

    const completedSetsPayload: {
      exercise_name: string;
      set_number: number;
      weight: number;
      reps: number;
    }[] = [];

    exercises.forEach((ex) => {
      ex.sets.forEach((s) => {
        if (s.completed) {
          completedSetsPayload.push({
            exercise_name: ex.name,
            set_number: s.setNumber,
            weight: parseFloat(s.weight) || 0,
            reps: parseInt(s.reps, 10) || 0,
          });
        }
      });
    });

    if (completedSetsPayload.length === 0) {
      const confirmEmpty = window.confirm(
        "No sets are checked off yet. Finish and discard this workout?"
      );
      if (!confirmEmpty) {
        setFinishing(false);
        return;
      }
      localStorage.removeItem(timerStorageKey);
      router.push("/");
      return;
    }

    const { data: sessionData, error: sessionErr } = await (
      supabase.from("workout_sessions") as any
    )
      .insert({
        user_id: user.id,
        routine_id: routineId,
        routine_name: routineName,
        duration_seconds: elapsedSeconds,
      })
      .select("id")
      .single();

    if (sessionErr || !sessionData) {
      alert("Error saving workout session: " + sessionErr?.message);
      setFinishing(false);
      return;
    }

    const setsToInsert = completedSetsPayload.map((item) => ({
      session_id: sessionData.id,
      user_id: user.id,
      exercise_name: item.exercise_name,
      set_number: item.set_number,
      weight: item.weight,
      reps: item.reps,
    }));

    const { error: setsErr } = await (supabase.from("workout_sets") as any).insert(
      setsToInsert
    );

    if (setsErr) {
      alert("Error saving sets: " + setsErr.message);
      setFinishing(false);
      return;
    }

    // Record workout day for streak tracking
    const today = new Date();
    const localDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
      2,
      "0"
    )}-${String(today.getDate()).padStart(2, "0")}`;

    await (supabase.from("daily_logs") as any).upsert(
      {
        user_id: user.id,
        log_date: localDate,
        type: "workout",
      },
      { onConflict: "user_id,log_date,type" }
    );

    // Clear persistent timer only when Finish Workout is pressed
    localStorage.removeItem(timerStorageKey);
    router.push("/");
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 p-5 pb-28">
      <div className="max-w-md mx-auto space-y-6">
        {/* Sticky Top Timer Bar */}
        <header className="sticky top-0 z-10 bg-zinc-950/90 backdrop-blur py-3 border-b border-zinc-900 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link
              href="/workout"
              className="p-2 rounded-xl bg-zinc-900 border border-zinc-800"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="font-bold text-lg leading-tight truncate max-w-[170px]">
                {routineName}
              </h1>
              <p className="text-xs text-emerald-400 flex items-center gap-1 font-mono">
                <Clock className="w-3.5 h-3.5" />
                {formatDuration(elapsedSeconds)}
              </p>
            </div>
          </div>

          <button
            onClick={handleFinishWorkout}
            disabled={finishing}
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 font-bold text-sm flex items-center gap-1.5 shadow-lg"
          >
            <CheckCircle2 className="w-4 h-4" />
            {finishing ? "Saving..." : "Finish"}
          </button>
        </header>

        {/* Exercises List */}
        {loading ? (
          <p className="text-center text-zinc-500 py-10 animate-pulse">
            Loading workout...
          </p>
        ) : exercises.length === 0 ? (
          <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 text-center space-y-3">
            <p className="text-zinc-400 text-sm">
              This routine has no exercises yet.
            </p>
            <Link
              href="/routines"
              className="inline-block px-4 py-2 rounded-xl bg-blue-600 text-sm font-semibold"
            >
              Edit Routine
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {exercises.map((ex, exIndex) => (
              <section
                key={ex.id}
                className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-base text-zinc-100">{ex.name}</h2>
                  <span className="text-xs text-zinc-500">
                    {ex.sets.filter((s) => s.completed).length}/{ex.sets.length} sets
                  </span>
                </div>

                {/* Column Headers */}
                <div className="grid grid-cols-12 gap-2 text-[11px] font-semibold text-zinc-500 px-1">
                  <div className="col-span-2">SET</div>
                  <div className="col-span-4">LBS</div>
                  <div className="col-span-4">REPS</div>
                  <div className="col-span-2 text-center">DONE</div>
                </div>

                {/* Set Rows */}
                <div className="space-y-2">
                  {ex.sets.map((s, setIndex) => (
                    <div
                      key={s.setNumber}
                      className={`grid grid-cols-12 gap-2 items-center p-1.5 rounded-xl border transition ${
                        s.completed
                          ? "bg-emerald-950/30 border-emerald-800/50"
                          : "bg-zinc-950 border-zinc-800/80"
                      }`}
                    >
                      <div className="col-span-2 text-center font-bold text-sm text-zinc-400">
                        {s.setNumber}
                      </div>

                      <div className="col-span-4">
                        <input
                          type="number"
                          step="0.5"
                          inputMode="decimal"
                          value={s.weight}
                          onChange={(e) =>
                            handleSetInputChange(
                              exIndex,
                              setIndex,
                              "weight",
                              e.target.value
                            )
                          }
                          placeholder="0"
                          className="w-full h-10 px-2.5 rounded-lg bg-zinc-900 border border-zinc-800 text-center font-bold text-sm focus:border-blue-500 focus:outline-none"
                        />
                      </div>

                      <div className="col-span-4">
                        <input
                          type="number"
                          inputMode="numeric"
                          value={s.reps}
                          onChange={(e) =>
                            handleSetInputChange(
                              exIndex,
                              setIndex,
                              "reps",
                              e.target.value
                            )
                          }
                          placeholder="0"
                          className="w-full h-10 px-2.5 rounded-lg bg-zinc-900 border border-zinc-800 text-center font-bold text-sm focus:border-blue-500 focus:outline-none"
                        />
                      </div>

                      <div className="col-span-2 flex justify-center">
                        <button
                          type="button"
                          onClick={() => handleToggleSetComplete(exIndex, setIndex)}
                          className={`w-10 h-10 rounded-lg flex items-center justify-center transition ${
                            s.completed
                              ? "bg-emerald-600 text-white"
                              : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700"
                          }`}
                          aria-label={`Complete set ${s.setNumber}`}
                        >
                          <Check className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Add / Remove Set Controls */}
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleAddSet(exIndex)}
                    className="flex-1 py-2 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-zinc-700 text-xs font-semibold text-zinc-300 flex items-center justify-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5 text-blue-400" /> Add Set
                  </button>

                  {ex.sets.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveLastSet(exIndex)}
                      className="px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 hover:border-red-900/60 text-xs font-semibold text-zinc-500 hover:text-red-400 flex items-center justify-center gap-1"
                      aria-label="Remove last set"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}