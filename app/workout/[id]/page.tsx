"use client";

import { Suspense, useEffect, useState, useRef, useCallback, useMemo } from "react";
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
  Flag,
  BookOpen,
  History,
  Search,
  X,
  Timer,
  Dumbbell,
} from "lucide-react";

type TrackingType = "reps" | "seconds";

type MasterExercise = {
  id: string;
  name: string;
  muscle_group: string;
  target_sets: number;
  target_reps: number;
  target_weight: number;
  tracking_type?: TrackingType;
};

type SetEntry = {
  setNumber: number;
  weight: string;
  reps: string;
  completed: boolean;
  isCheated: boolean;
};

type ActiveExercise = {
  id: string;
  name: string;
  muscle_group: string;
  tracking_type: TrackingType;
  target_sets: number;
  target_weight: number;
  target_reps: number;
  sets: SetEntry[];
};

type PresetExercise = {
  name: string;
  muscle_group: string;
  target_sets: number;
  target_reps: number;
  target_weight: number;
  tracking_type: TrackingType;
};

const MUSCLE_GROUP_OPTIONS = [
  "Chest",
  "Back",
  "Shoulders",
  "Biceps",
  "Triceps",
  "Legs",
  "Abs",
];

const PRESET_EXERCISES: PresetExercise[] = [
  { name: "Barbell Bench Press", muscle_group: "Chest", target_sets: 3, target_reps: 8, target_weight: 135, tracking_type: "reps" },
  { name: "Incline Dumbbell Press", muscle_group: "Chest", target_sets: 3, target_reps: 10, target_weight: 50, tracking_type: "reps" },
  { name: "Cable Chest Fly", muscle_group: "Chest", target_sets: 3, target_reps: 12, target_weight: 30, tracking_type: "reps" },
  { name: "Machine Chest Press", muscle_group: "Chest", target_sets: 3, target_reps: 10, target_weight: 90, tracking_type: "reps" },
  { name: "Dips", muscle_group: "Chest", target_sets: 3, target_reps: 10, target_weight: 0, tracking_type: "reps" },
  { name: "Lat Pulldown", muscle_group: "Back", target_sets: 3, target_reps: 10, target_weight: 100, tracking_type: "reps" },
  { name: "Seated Cable Row", muscle_group: "Back", target_sets: 3, target_reps: 10, target_weight: 100, tracking_type: "reps" },
  { name: "Barbell Bent-Over Row", muscle_group: "Back", target_sets: 3, target_reps: 8, target_weight: 115, tracking_type: "reps" },
  { name: "Single-Arm Dumbbell Row", muscle_group: "Back", target_sets: 3, target_reps: 10, target_weight: 50, tracking_type: "reps" },
  { name: "Pull-Ups", muscle_group: "Back", target_sets: 3, target_reps: 8, target_weight: 0, tracking_type: "reps" },
  { name: "Dumbbell Shoulder Press", muscle_group: "Shoulders", target_sets: 3, target_reps: 10, target_weight: 40, tracking_type: "reps" },
  { name: "Dumbbell Lateral Raise", muscle_group: "Shoulders", target_sets: 3, target_reps: 15, target_weight: 20, tracking_type: "reps" },
  { name: "Cable Lateral Raise", muscle_group: "Shoulders", target_sets: 3, target_reps: 15, target_weight: 15, tracking_type: "reps" },
  { name: "Reverse Pec Deck Fly", muscle_group: "Shoulders", target_sets: 3, target_reps: 12, target_weight: 70, tracking_type: "reps" },
  { name: "Face Pulls", muscle_group: "Shoulders", target_sets: 3, target_reps: 15, target_weight: 40, tracking_type: "reps" },
  { name: "Dumbbell Bicep Curl", muscle_group: "Biceps", target_sets: 3, target_reps: 10, target_weight: 30, tracking_type: "reps" },
  { name: "Hammer Curl", muscle_group: "Biceps", target_sets: 3, target_reps: 10, target_weight: 30, tracking_type: "reps" },
  { name: "EZ-Bar Curl", muscle_group: "Biceps", target_sets: 3, target_reps: 10, target_weight: 60, tracking_type: "reps" },
  { name: "Preacher Curl", muscle_group: "Biceps", target_sets: 3, target_reps: 10, target_weight: 50, tracking_type: "reps" },
  { name: "Incline Dumbbell Curl", muscle_group: "Biceps", target_sets: 3, target_reps: 10, target_weight: 25, tracking_type: "reps" },
  { name: "Tricep Rope Pushdown", muscle_group: "Triceps", target_sets: 3, target_reps: 12, target_weight: 45, tracking_type: "reps" },
  { name: "Overhead Cable Tricep Extension", muscle_group: "Triceps", target_sets: 3, target_reps: 12, target_weight: 40, tracking_type: "reps" },
  { name: "EZ-Bar Skullcrushers", muscle_group: "Triceps", target_sets: 3, target_reps: 10, target_weight: 55, tracking_type: "reps" },
  { name: "Close-Grip Bench Press", muscle_group: "Triceps", target_sets: 3, target_reps: 8, target_weight: 115, tracking_type: "reps" },
  { name: "Single-Arm Cable Pushdown", muscle_group: "Triceps", target_sets: 3, target_reps: 12, target_weight: 20, tracking_type: "reps" },
  { name: "Barbell Back Squat", muscle_group: "Legs", target_sets: 3, target_reps: 8, target_weight: 155, tracking_type: "reps" },
  { name: "Hack Squat", muscle_group: "Legs", target_sets: 3, target_reps: 8, target_weight: 90, tracking_type: "reps" },
  { name: "Leg Press", muscle_group: "Legs", target_sets: 3, target_reps: 10, target_weight: 180, tracking_type: "reps" },
  { name: "Romanian Deadlift", muscle_group: "Legs", target_sets: 3, target_reps: 8, target_weight: 135, tracking_type: "reps" },
  { name: "Quad Extensions", muscle_group: "Legs", target_sets: 3, target_reps: 12, target_weight: 70, tracking_type: "reps" },
  { name: "Seated Leg Curl", muscle_group: "Legs", target_sets: 3, target_reps: 12, target_weight: 70, tracking_type: "reps" },
  { name: "Standing Calf Raise", muscle_group: "Legs", target_sets: 3, target_reps: 15, target_weight: 90, tracking_type: "reps" },
  { name: "Cable Crunch", muscle_group: "Abs", target_sets: 3, target_reps: 15, target_weight: 50, tracking_type: "reps" },
  { name: "Hanging Leg Raise", muscle_group: "Abs", target_sets: 3, target_reps: 12, target_weight: 0, tracking_type: "reps" },
  { name: "Ab Wheel Rollout", muscle_group: "Abs", target_sets: 3, target_reps: 12, target_weight: 0, tracking_type: "reps" },
  { name: "Decline Sit-Ups", muscle_group: "Abs", target_sets: 3, target_reps: 15, target_weight: 0, tracking_type: "reps" },
  { name: "Russian Twists", muscle_group: "Abs", target_sets: 3, target_reps: 20, target_weight: 20, tracking_type: "reps" },
  { name: "Machine Ab Crunch", muscle_group: "Abs", target_sets: 3, target_reps: 15, target_weight: 70, tracking_type: "reps" },
  { name: "Plank", muscle_group: "Abs", target_sets: 3, target_reps: 60, target_weight: 0, tracking_type: "seconds" },
  { name: "Hollow Body Hold", muscle_group: "Abs", target_sets: 3, target_reps: 45, target_weight: 0, tracking_type: "seconds" },
  { name: "Ab Hold", muscle_group: "Abs", target_sets: 3, target_reps: 45, target_weight: 0, tracking_type: "seconds" },
];

type ActiveDrawer = "none" | "presets" | "used" | "custom";

function mapMasterToActive(ex: MasterExercise): ActiveExercise {
  const count = Math.max(1, Number(ex.target_sets) || 3);
  const tracking: TrackingType = ex.tracking_type === "seconds" ? "seconds" : "reps";
  const defaultWeight =
    ex.target_weight !== null && ex.target_weight !== undefined
      ? String(ex.target_weight)
      : "0";
  const defaultReps =
    ex.target_reps !== null && ex.target_reps !== undefined
      ? String(ex.target_reps)
      : tracking === "seconds"
      ? "45"
      : "10";

  return {
    id: ex.id,
    name: ex.name,
    muscle_group: ex.muscle_group || "General",
    tracking_type: tracking,
    target_sets: count,
    target_weight: Number(ex.target_weight) || 0,
    target_reps: Number(ex.target_reps) || 0,
    sets: Array.from({ length: count }, (_, i) => ({
      setNumber: i + 1,
      weight: defaultWeight,
      reps: defaultReps,
      completed: false,
      isCheated: false,
    })),
  };
}

function ActiveWorkoutContent() {
  const params = useParams();
  const router = useRouter();
  const supabase = createClient();
  const routineId = (params?.id as string) ?? "";

  const [routineName, setRoutineName] = useState("Workout");
  const [exercises, setExercises] = useState<ActiveExercise[]>([]);
  const [allExercises, setAllExercises] = useState<MasterExercise[]>([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [loading, setLoading] = useState(true);
  const [finishing, setFinishing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Mid-workout Add Exercise drawer state
  const [activeDrawer, setActiveDrawer] = useState<ActiveDrawer>("none");
  const [saveToRoutine, setSaveToRoutine] = useState(false);
  const [presetMuscleFilter, setPresetMuscleFilter] = useState("All");
  const [presetSearch, setPresetSearch] = useState("");
  const [addingPresetName, setAddingPresetName] = useState<string | null>(null);
  const [usedMuscleFilter, setUsedMuscleFilter] = useState("All");
  const [usedSearch, setUsedSearch] = useState("");

  // Custom exercise form state
  const [exName, setExName] = useState("");
  const [exMuscle, setExMuscle] = useState("Chest");
  const [exTrackingType, setExTrackingType] = useState<TrackingType>("reps");
  const [exSets, setExSets] = useState("3");
  const [exReps, setExReps] = useState("10");
  const [exWeight, setExWeight] = useState("45");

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

    const syncClock = () => setElapsedSeconds(getExactElapsedSeconds());
    syncClock();
    const interval = setInterval(syncClock, 1000);

    const handleResume = () => {
      if (document.visibilityState === "visible") syncClock();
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
      if (document.visibilityState === "visible") requestWakeLock();
    };

    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      if (wakeLockRef.current) wakeLockRef.current.release().catch(() => {});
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

      const [{ data: routine }, { data: reData, error: reError }, { data: masterData }] =
        await Promise.all([
          (supabase.from("routines") as any)
            .select("name")
            .eq("id", routineId)
            .single(),
          (supabase.from("routine_exercises") as any)
            .select("id, order_index, exercise_id, exercises(*)")
            .eq("routine_id", routineId)
            .order("order_index", { ascending: true }),
          (supabase.from("exercises") as any).select("*").order("name"),
        ]);

      if (routine) setRoutineName(routine.name);
      if (masterData) setAllExercises(masterData as MasterExercise[]);

      if (reError) {
        setLoadError(reError.message);
        setLoading(false);
        return;
      }

      if (reData && reData.length > 0) {
        const mapped = reData
          .filter((row: any) => row.exercises)
          .map((row: any) => mapMasterToActive(row.exercises as MasterExercise));
        setExercises(mapped);
      }

      setLoading(false);
    }

    loadWorkout();
  }, [routineId, router, supabase]);

  async function syncMasterExerciseTargets(
    exerciseId: string,
    updates: { target_sets?: number; target_weight?: number; target_reps?: number }
  ) {
    await (supabase.from("exercises") as any).update(updates).eq("id", exerciseId);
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
        return {
          ...ex,
          sets: ex.sets.map((s, j) => (j === setIndex ? { ...s, [field]: value } : s)),
        };
      })
    );
  }

  function handleToggleCheat(exIndex: number, setIndex: number) {
    setExercises((prev) =>
      prev.map((ex, i) => {
        if (i !== exIndex) return ex;
        return {
          ...ex,
          sets: ex.sets.map((s, j) =>
            j === setIndex ? { ...s, isCheated: !s.isCheated } : s
          ),
        };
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
          if (j === setIndex) return { ...s, completed: nextCompleted };
          if (nextCompleted && j > setIndex && !s.completed && (w > 0 || r > 0)) {
            return {
              ...s,
              weight: w > 0 ? String(w) : s.weight,
              reps: r > 0 ? String(r) : s.reps,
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
      await syncMasterExerciseTargets(targetEx.id, payload);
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
              weight: lastSet?.weight ?? String(ex.target_weight || 0),
              reps: lastSet?.reps ?? String(ex.target_reps || 10),
              completed: false,
              isCheated: false,
            },
          ],
        };
      })
    );

    await syncMasterExerciseTargets(targetEx.id, { target_sets: newSetCount });
  }

  async function handleRemoveLastSet(exIndex: number) {
    const targetEx = exercises[exIndex];
    if (targetEx.sets.length <= 1) return;
    const newSetCount = targetEx.sets.length - 1;

    setExercises((prev) =>
      prev.map((ex, i) =>
        i !== exIndex
          ? ex
          : { ...ex, target_sets: newSetCount, sets: ex.sets.slice(0, -1) }
      )
    );

    await syncMasterExerciseTargets(targetEx.id, { target_sets: newSetCount });
  }

  async function appendExerciseToActive(master: MasterExercise) {
    if (!exercises.some((e) => e.id === master.id)) {
      setExercises((prev) => [...prev, mapMasterToActive(master)]);
    }

    if (saveToRoutine && routineId) {
      await (supabase.from("routine_exercises") as any).insert({
        routine_id: routineId,
        exercise_id: master.id,
        order_index: exercises.length,
      });
    }
  }

  async function handleAddPresetMidWorkout(preset: PresetExercise) {
    if (addingPresetName) return;
    setAddingPresetName(preset.name);
    try {
      const existing = allExercises.find(
        (ex) => ex.name.trim().toLowerCase() === preset.name.toLowerCase()
      );
      if (existing) {
        await appendExerciseToActive(existing);
        setActiveDrawer("none");
        return;
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: created, error } = await (supabase.from("exercises") as any)
        .insert({
          user_id: user.id,
          name: preset.name,
          muscle_group: preset.muscle_group,
          tracking_type: preset.tracking_type,
          target_sets: preset.target_sets,
          target_reps: preset.target_reps,
          target_weight: preset.target_weight,
        })
        .select()
        .single();

      if (error || !created) {
        alert("Error adding exercise: " + (error?.message ?? "Unknown"));
        return;
      }

      setAllExercises((prev) => [...prev, created as MasterExercise]);
      await appendExerciseToActive(created as MasterExercise);
      setActiveDrawer("none");
    } finally {
      setAddingPresetName(null);
    }
  }

  async function handleCreateCustomMidWorkout(e: React.FormEvent) {
    e.preventDefault();
    if (!exName.trim()) return;

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data: created, error } = await (supabase.from("exercises") as any)
      .insert({
        user_id: user.id,
        name: exName.trim(),
        muscle_group: exMuscle || "Chest",
        tracking_type: exTrackingType,
        target_sets: Math.max(1, parseInt(exSets) || 3),
        target_reps: Math.max(
          1,
          parseInt(exReps) || (exTrackingType === "seconds" ? 45 : 10)
        ),
        target_weight: Math.max(0, parseFloat(exWeight) || 0),
      })
      .select()
      .single();

    if (error || !created) {
      alert("Error creating exercise: " + (error?.message ?? "Unknown"));
      return;
    }

    setAllExercises((prev) => [...prev, created as MasterExercise]);
    await appendExerciseToActive(created as MasterExercise);
    setExName("");
    setExTrackingType("reps");
    setExReps("10");
    setExWeight("45");
    setActiveDrawer("none");
  }

  const filteredPresets = useMemo(() => {
    const activeNames = new Set(exercises.map((e) => e.name.trim().toLowerCase()));
    const q = presetSearch.trim().toLowerCase();
    return PRESET_EXERCISES.filter((p) => {
      if (activeNames.has(p.name.toLowerCase())) return false;
      if (presetMuscleFilter !== "All" && p.muscle_group !== presetMuscleFilter)
        return false;
      if (q && !p.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [exercises, presetMuscleFilter, presetSearch]);

  const filteredUsed = useMemo(() => {
    const activeIds = new Set(exercises.map((e) => e.id));
    const q = usedSearch.trim().toLowerCase();
    return allExercises.filter((ex) => {
      if (activeIds.has(ex.id)) return false;
      if (usedMuscleFilter !== "All" && ex.muscle_group !== usedMuscleFilter)
        return false;
      if (q && !ex.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allExercises, exercises, usedMuscleFilter, usedSearch]);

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
      exercise_id: string;
      exercise_name: string;
      set_number: number;
      weight: number;
      reps: number;
      is_cheated: boolean;
    }[] = [];

    exercises.forEach((ex) => {
      ex.sets.forEach((s) => {
        if (s.completed) {
          completedSetsPayload.push({
            exercise_id: ex.id,
            exercise_name: ex.name,
            set_number: s.setNumber,
            weight: parseFloat(s.weight) || 0,
            reps: parseInt(s.reps, 10) || 0,
            is_cheated: s.isCheated,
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
      exercise_id: item.exercise_id,
      exercise_name: item.exercise_name,
      set_number: item.set_number,
      weight: item.weight,
      reps: item.reps,
      is_cheated: item.is_cheated,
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
      { user_id: user.id, log_date: localDate, type: "workout" },
      { onConflict: "user_id,log_date,type" }
    );

    localStorage.removeItem(timerStorageKey);
    startTimeRef.current = null;
    router.push("/");
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 p-5 pb-28">
      <div className="max-w-md mx-auto space-y-5">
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
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 font-bold text-sm text-white flex items-center gap-1.5 shadow-lg"
          >
            <CheckCircle2 className="w-4 h-4" />
            {finishing ? "Saving..." : "Finish"}
          </button>
        </header>

        {/* Mid-Workout Add Exercise Controls */}
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() =>
                setActiveDrawer(activeDrawer === "presets" ? "none" : "presets")
              }
              className={`py-2.5 px-2 rounded-xl font-semibold text-xs flex flex-col items-center justify-center gap-1 border transition ${
                activeDrawer === "presets"
                  ? "bg-emerald-600 border-emerald-500 text-white"
                  : "bg-zinc-900 border-zinc-800 text-zinc-200"
              }`}
            >
              <BookOpen className="w-4 h-4 text-emerald-400" />
              <span>Add Preset</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveDrawer(activeDrawer === "used" ? "none" : "used")
              }
              className={`py-2.5 px-2 rounded-xl font-semibold text-xs flex flex-col items-center justify-center gap-1 border transition ${
                activeDrawer === "used"
                  ? "bg-amber-600 border-amber-500 text-white"
                  : "bg-zinc-900 border-zinc-800 text-zinc-200"
              }`}
            >
              <History className="w-4 h-4 text-amber-400" />
              <span>Used</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setActiveDrawer(activeDrawer === "custom" ? "none" : "custom")
              }
              className={`py-2.5 px-2 rounded-xl font-semibold text-xs flex flex-col items-center justify-center gap-1 border transition ${
                activeDrawer === "custom"
                  ? "bg-blue-600 border-blue-500 text-white"
                  : "bg-zinc-900 border-zinc-800 text-zinc-200"
              }`}
            >
              <Plus className="w-4 h-4 text-blue-400" />
              <span>Custom</span>
            </button>
          </div>

          {activeDrawer !== "none" && (
            <label className="flex items-center gap-2 text-xs text-zinc-400 px-1 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={saveToRoutine}
                onChange={(e) => setSaveToRoutine(e.target.checked)}
                className="rounded border-zinc-700"
              />
              <span>Also save added exercise permanently to {routineName}</span>
            </label>
          )}

          {activeDrawer === "presets" && (
            <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm">Add Preset Exercise</h3>
                <button onClick={() => setActiveDrawer("none")} className="p-1 text-zinc-400">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search presets..."
                  value={presetSearch}
                  onChange={(e) => setPresetSearch(e.target.value)}
                  className="w-full h-10 pl-9 pr-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm"
                />
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {["All", ...MUSCLE_GROUP_OPTIONS].map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setPresetMuscleFilter(g)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap ${
                      presetMuscleFilter === g
                        ? "bg-emerald-600 text-white"
                        : "bg-zinc-950 border border-zinc-800 text-zinc-400"
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
              <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                {filteredPresets.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    disabled={addingPresetName === p.name}
                    onClick={() => handleAddPresetMidWorkout(p)}
                    className="w-full p-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 flex items-center justify-between text-left"
                  >
                    <div>
                      <p className="text-sm font-semibold">{p.name}</p>
                      <p className="text-[11px] text-zinc-500">
                        {p.muscle_group} · {p.target_sets}×{p.target_reps}
                        {p.tracking_type === "seconds" ? "s" : ""}
                      </p>
                    </div>
                    <Plus className="w-4 h-4 text-emerald-400" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeDrawer === "used" && (
            <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm">Add Used Exercise</h3>
                <button onClick={() => setActiveDrawer("none")} className="p-1 text-zinc-400">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="relative">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search past exercises..."
                  value={usedSearch}
                  onChange={(e) => setUsedSearch(e.target.value)}
                  className="w-full h-10 pl-9 pr-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm"
                />
              </div>
              <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
                {filteredUsed.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={async () => {
                      await appendExerciseToActive(ex);
                      setActiveDrawer("none");
                    }}
                    className="w-full p-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 flex items-center justify-between text-left"
                  >
                    <div>
                      <p className="text-sm font-semibold">{ex.name}</p>
                      <p className="text-[11px] text-zinc-500">
                        {ex.muscle_group} · {ex.target_sets}×{ex.target_reps}
                        {ex.tracking_type === "seconds" ? "s" : ""}
                      </p>
                    </div>
                    <Plus className="w-4 h-4 text-amber-400" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeDrawer === "custom" && (
            <form
              onSubmit={handleCreateCustomMidWorkout}
              className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm">New Custom Exercise</h3>
                <button type="button" onClick={() => setActiveDrawer("none")} className="p-1 text-zinc-400">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <input
                type="text"
                placeholder="Exercise name"
                value={exName}
                onChange={(e) => setExName(e.target.value)}
                required
                className="w-full h-10 px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setExTrackingType("reps");
                    setExReps("10");
                  }}
                  className={`h-9 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1 ${
                    exTrackingType === "reps"
                      ? "bg-blue-600 border-blue-500 text-white"
                      : "bg-zinc-950 border-zinc-800 text-zinc-400"
                  }`}
                >
                  <Dumbbell className="w-3.5 h-3.5" /> Reps
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExTrackingType("seconds");
                    setExReps("45");
                    setExWeight("0");
                  }}
                  className={`h-9 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1 ${
                    exTrackingType === "seconds"
                      ? "bg-blue-600 border-blue-500 text-white"
                      : "bg-zinc-950 border-zinc-800 text-zinc-400"
                  }`}
                >
                  <Timer className="w-3.5 h-3.5" /> Seconds
                </button>
              </div>
              <select
                value={exMuscle}
                onChange={(e) => setExMuscle(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm"
              >
                {MUSCLE_GROUP_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  placeholder="Sets"
                  value={exSets}
                  onChange={(e) => setExSets(e.target.value)}
                  className="h-10 rounded-xl bg-zinc-950 border border-zinc-800 text-center text-sm"
                />
                <input
                  type="number"
                  inputMode="numeric"
                  placeholder={exTrackingType === "seconds" ? "Secs" : "Reps"}
                  value={exReps}
                  onChange={(e) => setExReps(e.target.value)}
                  className="h-10 rounded-xl bg-zinc-950 border border-zinc-800 text-center text-sm"
                />
                <input
                  type="number"
                  step="0.5"
                  inputMode="decimal"
                  placeholder="Lbs"
                  value={exWeight}
                  onChange={(e) => setExWeight(e.target.value)}
                  className="h-10 rounded-xl bg-zinc-950 border border-zinc-800 text-center text-sm"
                />
              </div>
              <button
                type="submit"
                className="w-full h-10 rounded-xl bg-blue-600 font-semibold text-sm text-white"
              >
                Add to Workout
              </button>
            </form>
          )}
        </div>

        {/* Exercises List */}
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
              No exercises yet. Use the buttons above to add one mid-workout!
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {exercises.map((ex, exIndex) => {
              const isSeconds = ex.tracking_type === "seconds";
              return (
                <section
                  key={ex.id}
                  className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-bold text-base text-zinc-100">{ex.name}</h2>
                      <span className="text-[11px] text-zinc-500">
                        {ex.muscle_group} {isSeconds ? "· Time Hold" : ""}
                      </span>
                    </div>
                    <span className="text-xs text-zinc-500">
                      {ex.sets.filter((s) => s.completed).length}/{ex.sets.length} sets
                    </span>
                  </div>

                  <div className="grid grid-cols-12 gap-1.5 text-[10px] font-semibold text-zinc-500 px-1">
                    <div className="col-span-1 text-center">#</div>
                    <div className="col-span-4 text-center">LBS</div>
                    <div className="col-span-3 text-center">
                      {isSeconds ? "SECS" : "REPS"}
                    </div>
                    <div className="col-span-2 text-center">CHEAT</div>
                    <div className="col-span-2 text-center">DONE</div>
                  </div>

                  <div className="space-y-2">
                    {ex.sets.map((s, setIndex) => (
                      <div
                        key={s.setNumber}
                        className={`grid grid-cols-12 gap-1.5 items-center p-1.5 rounded-xl border transition ${
                          s.isCheated
                            ? "bg-amber-950/30 border-amber-700/60"
                            : s.completed
                            ? "bg-emerald-950/30 border-emerald-800/50"
                            : "bg-zinc-950 border-zinc-800/80"
                        }`}
                      >
                        <div className="col-span-1 text-center font-bold text-xs text-zinc-400">
                          {s.setNumber}
                        </div>

                        <div className="col-span-4">
                          <input
                            type="number"
                            step="0.5"
                            inputMode="decimal"
                            value={s.weight}
                            onChange={(e) =>
                              handleSetInputChange(exIndex, setIndex, "weight", e.target.value)
                            }
                            placeholder="0"
                            className="w-full h-10 px-2 rounded-lg bg-zinc-900 border border-zinc-800 text-center font-bold text-sm focus:border-blue-500 focus:outline-none"
                          />
                        </div>

                        <div className="col-span-3">
                          <input
                            type="number"
                            inputMode="numeric"
                            value={s.reps}
                            onChange={(e) =>
                              handleSetInputChange(exIndex, setIndex, "reps", e.target.value)
                            }
                            placeholder="0"
                            className="w-full h-10 px-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-center font-bold text-sm focus:border-blue-500 focus:outline-none"
                          />
                        </div>

                        <div className="col-span-2 flex justify-center">
                          <button
                            type="button"
                            onClick={() => handleToggleCheat(exIndex, setIndex)}
                            className={`w-9 h-10 rounded-lg flex items-center justify-center transition ${
                              s.isCheated
                                ? "bg-amber-600 text-white"
                                : "bg-zinc-800 text-zinc-500 hover:text-amber-400"
                            }`}
                            title="Mark set as cheated"
                          >
                            <Flag className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="col-span-2 flex justify-center">
                          <button
                            type="button"
                            onClick={() => handleToggleSetComplete(exIndex, setIndex)}
                            className={`w-9 h-10 rounded-lg flex items-center justify-center transition ${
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
              );
            })}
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