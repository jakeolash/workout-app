"use client";

import { Suspense, useEffect, useState, useRef, useCallback } from "react";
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
  target_sets: number;
  target_weight: number;
  target_reps: number;
  sets: SetEntry[];
};

function ActiveWorkoutContent() {
  const params = useParams();
  const router = useRouter();
  const supabase = createClient();
  const routineId = (params?.id as string) ?? "";

  const [routineName, setRoutineName] = useState("Workout");
  const [exercises, setExercises] = useState<ActiveExercise[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [loading, setLoading] = useState(true);
  const [finishing, setFinishing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [usesTargetPrefix, setUsesTargetPrefix] = useState(true);

  const wakeLockRef = useRef<any>(null);
  const startTimeRef = useRef<number | null>(null);

  function formatDuration(totalSec: number) {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (hrs > 0) {
      return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
    }
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  const getExactElapsedSeconds = useCallback(() => {
    if (!routineId || typeof window === "undefined") return 0;
    const key = `workout_start_${routineId}`;

    let startMs = Number(window.localStorage.getItem(key));
    if (!startMs || Number.isNaN(startMs)) {
      startMs = startTimeRef.current ?? Date.now();
      try {
        window.localStorage.setItem(key, String(startMs));
      } catch {}
    }

    startTimeRef.current = startMs;
    return Math.max(0, Math.floor((Date.now() - startMs) / 1000));
  }, [routineId]);

  useEffect(() => {
    if (!routineId) return;

    const syncClock = () => {
      setElapsedSeconds(getExactElapsedSeconds());
    };

    syncClock();
    const interval = setInterval(syncClock, 1000);

    const handleResume = () => {
      if (document.visibilityState === "visible") {
        syncClock();
      }
    };

    document.addEventListener("visibilitychange", handleResume);
    window.addEventListener("focus", syncClock);
    window.addEventListener("pageshow", syncClock);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleResume);
      window.removeEventListener("focus", syncClock);
      window.removeEventListener("pageshow", syncClock);
    };
  }, [routineId, getExactElapsedSeconds]);

  useEffect(() => {
    async function requestWakeLock() {
      try {
        if ("wakeLock" in navigator) {
          wakeLockRef.current = await (navigator as any).wakeLock.request("screen");
        }
      } catch {}
    }
    requestWakeLock();

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        requestWakeLock();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
      }
    };
  }, []);

  useEffect(() => {
    if (!routineId) return;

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

      const { data: exData, error: exError } = await (
        supabase.from("exercises") as any
      )
        .select("*")
        .eq("routine_id", routineId);

      if (exError) {
        setLoadError(exError.message);
        setLoading(false);
        return;
      }

      if (exData && exData.length > 0) {
        const sorted = [...exData].sort((a: any, b: any) => {
          if (a.order_index !== undefined && b.order_index !== undefined) {
            return a.order_index - b.order_index;
          }
          if (a.created_at && b.created_at) {
            return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          }
          return 0;
        });

        const hasTargetPrefix = sorted[0].target_sets !== undefined;
        setUsesTargetPrefix(hasTargetPrefix);

        const mapped: ActiveExercise[] = sorted.map((ex: any) => {
          const rawSets = hasTargetPrefix ? ex.target_sets : ex.sets;
          const rawWeight = hasTargetPrefix ? ex.target_weight : ex.weight;
          const rawReps = hasTargetPrefix ? ex.target_reps : ex.reps;

          const count = Math.max(1, Number(rawSets) || 3);
          const defaultWeight = rawWeight ? String(rawWeight) : "";
          const defaultReps = rawReps ? String(rawReps) : "";

          return {
            id: ex.id,
            name: ex.name,
            target_sets: count,
            target_weight: Number(rawWeight) || 0,
            target_reps: Number(rawReps) || 0,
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

  async function syncExerciseTargetsAcrossRoutines(
    exerciseName: string,
    updates: { sets?: number; weight?: number; reps?: number }
  ) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const dbPayload: Record<string, number> = {};
    if (updates.sets !== undefined) {
      dbPayload[usesTargetPrefix ? "target_sets" : "sets"] = updates.sets;
    }
    if (updates.weight !== undefined) {
      dbPayload[usesTargetPrefix ? "target_weight" : "weight"] = updates.weight;
    }
    if (updates.reps !== undefined) {
      dbPayload[usesTargetPrefix ? "target_reps" : "reps"] = updates.reps;
    }

    await (supabase.from("exercises") as any)
      .update(dbPayload)
      .eq("user_id", user.id)
      .ilike("name", exerciseName.trim());
  }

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
      const payload: { weight?: number; reps?: number } = {};
      if (w > 0) payload.weight = w;
      if (r > 0) payload.reps = r;
      await syncExerciseTargetsAcrossRoutines(targetEx.name, payload);
    }
  }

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
              weight:
                lastSet?.weight ?? (ex.target_weight ? String(ex.target_weight) : ""),
              reps: lastSet?.reps ?? (ex.target_reps ? String(ex.target_reps) : ""),
              completed: false,
            },
          ],
        };
      })
    );

    await syncExerciseTargetsAcrossRoutines(targetEx.name, {
      sets: newSetCount,
    });
  }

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
      sets: newSetCount,
    });
  }

  async function handleFinishWorkout() {
    setFinishing(true);
    const finalDurationSeconds = getExactElapsedSeconds();
    const timerStorageKey = `workout_start_${routineId}`;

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
      startTimeRef.current = null;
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
        duration_seconds: finalDurationSeconds,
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

    localStorage.removeItem(timerStorageKey);
    startTimeRef.current = null;
    router.push("/");
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 p-5 pb-28">
      <div className="max-w-md mx-auto space-y-6">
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

        {loading ? (
          <p className="text-center text-zinc-500 py-10 animate-pulse">
            Loading workout...
          </p>
        ) : loadError ? (
          <div className="p-5 rounded-2xl bg-red-950/40 border border-red-800 text-sm text-red-300">
            Database query error: {loadError}
          </div>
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

                <div className="grid grid-cols-12 gap-2 text-[11px] font-semibold text-zinc-500 px-1">
                  <div className="col-span-2">SET</div>
                  <div className="col-span-4">LBS</div>
                  <div className="col-span-4">REPS</div>
                  <div className="col-span-2 text-center">DONE</div>
                </div>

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

export default function ActiveWorkoutPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-zinc-950 text-zinc-100 p-5 flex items-center justify-center">
          <p className="text-zinc-500 animate-pulse">Loading workout...</p>
        </main>
      }
    >
      <ActiveWorkoutContent />
    </Suspense>
  );
}