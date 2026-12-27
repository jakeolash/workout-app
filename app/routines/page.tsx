"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import {
  ArrowLeft,
  Plus,
  Trash2,
  Check,
  ChevronRight,
  X,
  BookOpen,
  Search,
  History,
  Timer,
  Dumbbell,
} from "lucide-react";

type TrackingType = "reps" | "seconds";

type Exercise = {
  id: string;
  name: string;
  muscle_group: string;
  target_sets: number;
  target_reps: number;
  target_weight: number;
  tracking_type?: TrackingType;
};

type Routine = {
  id: string;
  name: string;
};

type RoutineExerciseRow = {
  id: string;
  order_index: number;
  exercise_id: string;
  exercises: Exercise;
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
  // Chest
  { name: "Barbell Bench Press", muscle_group: "Chest", target_sets: 3, target_reps: 8, target_weight: 135, tracking_type: "reps" },
  { name: "Incline Dumbbell Press", muscle_group: "Chest", target_sets: 3, target_reps: 10, target_weight: 50, tracking_type: "reps" },
  { name: "Cable Chest Fly", muscle_group: "Chest", target_sets: 3, target_reps: 12, target_weight: 30, tracking_type: "reps" },
  { name: "Machine Chest Press", muscle_group: "Chest", target_sets: 3, target_reps: 10, target_weight: 90, tracking_type: "reps" },
  { name: "Dips", muscle_group: "Chest", target_sets: 3, target_reps: 10, target_weight: 0, tracking_type: "reps" },

  // Back
  { name: "Lat Pulldown", muscle_group: "Back", target_sets: 3, target_reps: 10, target_weight: 100, tracking_type: "reps" },
  { name: "Seated Cable Row", muscle_group: "Back", target_sets: 3, target_reps: 10, target_weight: 100, tracking_type: "reps" },
  { name: "Barbell Bent-Over Row", muscle_group: "Back", target_sets: 3, target_reps: 8, target_weight: 115, tracking_type: "reps" },
  { name: "Single-Arm Dumbbell Row", muscle_group: "Back", target_sets: 3, target_reps: 10, target_weight: 50, tracking_type: "reps" },
  { name: "Pull-Ups", muscle_group: "Back", target_sets: 3, target_reps: 8, target_weight: 0, tracking_type: "reps" },

  // Shoulders
  { name: "Dumbbell Shoulder Press", muscle_group: "Shoulders", target_sets: 3, target_reps: 10, target_weight: 40, tracking_type: "reps" },
  { name: "Dumbbell Lateral Raise", muscle_group: "Shoulders", target_sets: 3, target_reps: 15, target_weight: 20, tracking_type: "reps" },
  { name: "Cable Lateral Raise", muscle_group: "Shoulders", target_sets: 3, target_reps: 15, target_weight: 15, tracking_type: "reps" },
  { name: "Reverse Pec Deck Fly", muscle_group: "Shoulders", target_sets: 3, target_reps: 12, target_weight: 70, tracking_type: "reps" },
  { name: "Face Pulls", muscle_group: "Shoulders", target_sets: 3, target_reps: 15, target_weight: 40, tracking_type: "reps" },

  // Biceps
  { name: "Dumbbell Bicep Curl", muscle_group: "Biceps", target_sets: 3, target_reps: 10, target_weight: 30, tracking_type: "reps" },
  { name: "Hammer Curl", muscle_group: "Biceps", target_sets: 3, target_reps: 10, target_weight: 30, tracking_type: "reps" },
  { name: "EZ-Bar Curl", muscle_group: "Biceps", target_sets: 3, target_reps: 10, target_weight: 60, tracking_type: "reps" },
  { name: "Preacher Curl", muscle_group: "Biceps", target_sets: 3, target_reps: 10, target_weight: 50, tracking_type: "reps" },
  { name: "Incline Dumbbell Curl", muscle_group: "Biceps", target_sets: 3, target_reps: 10, target_weight: 25, tracking_type: "reps" },

  // Triceps
  { name: "Tricep Rope Pushdown", muscle_group: "Triceps", target_sets: 3, target_reps: 12, target_weight: 45, tracking_type: "reps" },
  { name: "Overhead Cable Tricep Extension", muscle_group: "Triceps", target_sets: 3, target_reps: 12, target_weight: 40, tracking_type: "reps" },
  { name: "EZ-Bar Skullcrushers", muscle_group: "Triceps", target_sets: 3, target_reps: 10, target_weight: 55, tracking_type: "reps" },
  { name: "Close-Grip Bench Press", muscle_group: "Triceps", target_sets: 3, target_reps: 8, target_weight: 115, tracking_type: "reps" },
  { name: "Single-Arm Cable Pushdown", muscle_group: "Triceps", target_sets: 3, target_reps: 12, target_weight: 20, tracking_type: "reps" },

  // Legs
  { name: "Barbell Back Squat", muscle_group: "Legs", target_sets: 3, target_reps: 8, target_weight: 155, tracking_type: "reps" },
  { name: "Hack Squat", muscle_group: "Legs", target_sets: 3, target_reps: 8, target_weight: 90, tracking_type: "reps" },
  { name: "Leg Press", muscle_group: "Legs", target_sets: 3, target_reps: 10, target_weight: 180, tracking_type: "reps" },
  { name: "Romanian Deadlift", muscle_group: "Legs", target_sets: 3, target_reps: 8, target_weight: 135, tracking_type: "reps" },
  { name: "Quad Extensions", muscle_group: "Legs", target_sets: 3, target_reps: 12, target_weight: 70, tracking_type: "reps" },
  { name: "Seated Leg Curl", muscle_group: "Legs", target_sets: 3, target_reps: 12, target_weight: 70, tracking_type: "reps" },
  { name: "Standing Calf Raise", muscle_group: "Legs", target_sets: 3, target_reps: 15, target_weight: 90, tracking_type: "reps" },

  // Abs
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

export default function RoutinesPage() {
  const supabase = createClient();
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [allExercises, setAllExercises] = useState<Exercise[]>([]);
  const [selectedRoutine, setSelectedRoutine] = useState<Routine | null>(null);
  const [routineExercises, setRoutineExercises] = useState<RoutineExerciseRow[]>([]);
  const [newRoutineName, setNewRoutineName] = useState("");
  const [nameError, setNameError] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);

  // Active drawer ("none" | "presets" | "used" | "custom")
  const [activeDrawer, setActiveDrawer] = useState<ActiveDrawer>("none");

  // Preset browser state
  const [presetMuscleFilter, setPresetMuscleFilter] = useState<string>("All");
  const [presetSearch, setPresetSearch] = useState("");
  const [addingPresetName, setAddingPresetName] = useState<string | null>(null);

  // Used exercises browser state
  const [usedMuscleFilter, setUsedMuscleFilter] = useState<string>("All");
  const [usedSearch, setUsedSearch] = useState("");
  const [addingUsedId, setAddingUsedId] = useState<string | null>(null);

  // New custom exercise form state
  const [exName, setExName] = useState("");
  const [exMuscle, setExMuscle] = useState("Chest");
  const [exTrackingType, setExTrackingType] = useState<TrackingType>("reps");
  const [exSets, setExSets] = useState("3");
  const [exReps, setExReps] = useState("10");
  const [exWeight, setExWeight] = useState("45");

  const loadBaseData = useCallback(async () => {
    const [{ data: rData }, { data: eData }] = await Promise.all([
      supabase.from("routines").select("*").order("name"),
      supabase.from("exercises").select("*").order("name"),
    ]);
    if (rData) setRoutines(rData);
    if (eData) setAllExercises(eData as Exercise[]);
  }, [supabase]);

  useEffect(() => {
    loadBaseData();
  }, [loadBaseData]);

  async function openRoutine(routine: Routine) {
    setSelectedRoutine(routine);
    const { data } = await supabase
      .from("routine_exercises")
      .select("id, order_index, exercise_id, exercises(*)")
      .eq("routine_id", routine.id)
      .order("order_index");
    if (data) setRoutineExercises(data as unknown as RoutineExerciseRow[]);
  }

  async function handleCreateRoutine(e: React.FormEvent) {
    e.preventDefault();
    if (!newRoutineName.trim()) {
      setNameError(true);
      return;
    }
    setNameError(false);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      alert("You are not logged in. Please sign in first.");
      return;
    }

    const { data, error } = await supabase
      .from("routines")
      .insert({ name: newRoutineName.trim(), user_id: user.id })
      .select()
      .single();

    if (error) {
      alert("Error creating routine: " + error.message);
      return;
    }

    if (data) {
      setNewRoutineName("");
      await loadBaseData();
      openRoutine(data);
    }
  }

  async function handleDeleteRoutine(id: string) {
    await supabase.from("routines").delete().eq("id", id);
    if (selectedRoutine?.id === id) setSelectedRoutine(null);
    loadBaseData();
  }

  async function handleAddExistingExercise(exerciseId: string) {
    if (!selectedRoutine || addingUsedId) return;
    const alreadyIn = routineExercises.some((re) => re.exercise_id === exerciseId);
    if (alreadyIn) return;

    setAddingUsedId(exerciseId);
    try {
      await supabase.from("routine_exercises").insert({
        routine_id: selectedRoutine.id,
        exercise_id: exerciseId,
        order_index: routineExercises.length,
      });
      await openRoutine(selectedRoutine);
    } finally {
      setAddingUsedId(null);
    }
  }

  async function handleAddPresetExercise(preset: PresetExercise) {
    if (!selectedRoutine || addingPresetName) return;
    setAddingPresetName(preset.name);

    try {
      const existingMaster = allExercises.find(
        (ex) => ex.name.trim().toLowerCase() === preset.name.toLowerCase()
      );

      if (existingMaster) {
        const alreadyIn = routineExercises.some(
          (re) => re.exercise_id === existingMaster.id
        );
        if (!alreadyIn) {
          await supabase.from("routine_exercises").insert({
            routine_id: selectedRoutine.id,
            exercise_id: existingMaster.id,
            order_index: routineExercises.length,
          });
          await openRoutine(selectedRoutine);
        }
        return;
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        alert("You are not logged in. Please sign in first.");
        return;
      }

      const { data: created, error } = await (supabase.from("exercises") as any)
        .insert({
          user_id: user.id,
          name: preset.name,
          muscle_group: preset.muscle_group,
          target_sets: preset.target_sets,
          target_reps: preset.target_reps,
          target_weight: preset.target_weight,
          tracking_type: preset.tracking_type,
        })
        .select()
        .single();

      if (error) {
        alert("Error adding preset exercise: " + error.message);
        return;
      }

      if (created) {
        await supabase.from("routine_exercises").insert({
          routine_id: selectedRoutine.id,
          exercise_id: created.id,
          order_index: routineExercises.length,
        });
        await loadBaseData();
        await openRoutine(selectedRoutine);
      }
    } finally {
      setAddingPresetName(null);
    }
  }

  async function handleDeleteMasterExercise(exercise: Exercise) {
    if (!confirm(`Permanently delete "${exercise.name}" from your used exercises?`)) {
      return;
    }

    const { error } = await supabase.from("exercises").delete().eq("id", exercise.id);

    if (error) {
      alert(
        `Could not delete "${exercise.name}" because it has logged workout history. Delete its test workout session in Supabase Table Editor first.`
      );
      return;
    }

    await loadBaseData();
  }

  async function handleCreateAndAddExercise(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedRoutine || !exName.trim()) return;

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      alert("You are not logged in. Please sign in first.");
      return;
    }

    const { data: created, error } = await (supabase.from("exercises") as any)
      .insert({
        user_id: user.id,
        name: exName.trim(),
        muscle_group: exMuscle || "Chest",
        tracking_type: exTrackingType,
        target_sets: Math.max(1, parseInt(exSets) || 3),
        target_reps: Math.max(1, parseInt(exReps) || (exTrackingType === "seconds" ? 45 : 10)),
        target_weight: Math.max(0, parseFloat(exWeight) || 0),
      })
      .select()
      .single();

    if (error) {
      alert("Error creating exercise: " + error.message);
      return;
    }

    if (created) {
      await supabase.from("routine_exercises").insert({
        routine_id: selectedRoutine.id,
        exercise_id: created.id,
        order_index: routineExercises.length,
      });
      setExName("");
      setExTrackingType("reps");
      setExReps("10");
      setExWeight("45");
      setActiveDrawer("none");
      await loadBaseData();
      openRoutine(selectedRoutine);
    }
  }

  async function handleUpdateExerciseTargets(
    exerciseId: string,
    field: "target_sets" | "target_reps" | "target_weight" | "tracking_type",
    rawValue: string
  ) {
    const parsed =
      field === "tracking_type"
        ? (rawValue as TrackingType)
        : field === "target_weight"
        ? Math.max(0, parseFloat(rawValue) || 0)
        : Math.max(1, parseInt(rawValue) || 1);

    setRoutineExercises((prev) =>
      prev.map((row) =>
        row.exercise_id === exerciseId
          ? { ...row, exercises: { ...row.exercises, [field]: parsed } }
          : row
      )
    );

    setSavingId(exerciseId);
    await (supabase.from("exercises") as any)
      .update({ [field]: parsed })
      .eq("id", exerciseId);
    await loadBaseData();
    setTimeout(() => setSavingId(null), 600);
  }

  async function handleRemoveFromRoutine(rowId: string) {
    if (!selectedRoutine) return;
    await supabase.from("routine_exercises").delete().eq("id", rowId);
    openRoutine(selectedRoutine);
  }

  const filteredPresets = useMemo(() => {
    const inRoutineNames = new Set(
      routineExercises.map((re) => re.exercises.name.trim().toLowerCase())
    );
    const q = presetSearch.trim().toLowerCase();

    return PRESET_EXERCISES.filter((p) => {
      if (inRoutineNames.has(p.name.toLowerCase())) return false;
      if (presetMuscleFilter !== "All" && p.muscle_group !== presetMuscleFilter) {
        return false;
      }
      if (q && !p.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [routineExercises, presetMuscleFilter, presetSearch]);

  const filteredUsedExercises = useMemo(() => {
    const inRoutineIds = new Set(routineExercises.map((re) => re.exercise_id));
    const q = usedSearch.trim().toLowerCase();

    return allExercises.filter((ex) => {
      if (inRoutineIds.has(ex.id)) return false;
      if (usedMuscleFilter !== "All" && ex.muscle_group !== usedMuscleFilter) {
        return false;
      }
      if (q && !ex.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allExercises, routineExercises, usedMuscleFilter, usedSearch]);

  // DETAIL VIEW: Editing a specific routine
  if (selectedRoutine) {
    return (
      <main className="min-h-screen bg-zinc-950 text-zinc-100 p-5 pb-20">
        <div className="max-w-md mx-auto space-y-6">
          <header className="flex items-center justify-between">
            <button
              onClick={() => {
                setSelectedRoutine(null);
                setActiveDrawer("none");
              }}
              className="flex items-center gap-2 text-zinc-400 hover:text-white py-2"
            >
              <ArrowLeft className="w-5 h-5" />
              <span>All Routines</span>
            </button>
            <button
              onClick={() => handleDeleteRoutine(selectedRoutine.id)}
              className="p-2 text-red-400 hover:bg-red-950/50 rounded-xl"
              title="Delete routine"
            >
              <Trash2 className="w-5 h-5" />
            </button>
          </header>

          <div>
            <h1 className="text-2xl font-bold">{selectedRoutine.name}</h1>
            <p className="text-xs text-zinc-400 mt-1">
              Weight, rep, seconds &amp; set edits sync automatically to all routines using that exercise.
            </p>
          </div>

          {/* 3-Button Action Row (Top) */}
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() =>
                  setActiveDrawer(activeDrawer === "presets" ? "none" : "presets")
                }
                className={`py-3 px-2 rounded-xl font-semibold text-xs flex flex-col items-center justify-center gap-1 border transition ${
                  activeDrawer === "presets"
                    ? "bg-emerald-600 border-emerald-500 text-white"
                    : "bg-zinc-900 border-zinc-800 hover:border-emerald-600/60 text-zinc-200"
                }`}
              >
                <BookOpen
                  className={`w-4 h-4 ${
                    activeDrawer === "presets" ? "text-white" : "text-emerald-400"
                  }`}
                />
                <span>Add Preset</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setActiveDrawer(activeDrawer === "used" ? "none" : "used")
                }
                className={`py-3 px-2 rounded-xl font-semibold text-xs flex flex-col items-center justify-center gap-1 border transition ${
                  activeDrawer === "used"
                    ? "bg-amber-600 border-amber-500 text-white"
                    : "bg-zinc-900 border-zinc-800 hover:border-amber-600/60 text-zinc-200"
                }`}
              >
                <History
                  className={`w-4 h-4 ${
                    activeDrawer === "used" ? "text-white" : "text-amber-400"
                  }`}
                />
                <span>Used Exercises</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setActiveDrawer(activeDrawer === "custom" ? "none" : "custom")
                }
                className={`py-3 px-2 rounded-xl font-semibold text-xs flex flex-col items-center justify-center gap-1 border transition ${
                  activeDrawer === "custom"
                    ? "bg-blue-600 border-blue-500 text-white"
                    : "bg-zinc-900 border-zinc-800 hover:border-blue-600/60 text-zinc-200"
                }`}
              >
                <Plus
                  className={`w-4 h-4 ${
                    activeDrawer === "custom" ? "text-white" : "text-blue-400"
                  }`}
                />
                <span>Create Custom</span>
              </button>
            </div>

            {/* DRAWER 1: Preset Exercises */}
            {activeDrawer === "presets" && (
              <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-emerald-400" />
                    Preset Exercises
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveDrawer("none")}
                    className="p-1 text-zinc-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search preset exercises..."
                    value={presetSearch}
                    onChange={(e) => setPresetSearch(e.target.value)}
                    className="w-full h-10 pl-9 pr-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {["All", ...MUSCLE_GROUP_OPTIONS].map((group) => (
                    <button
                      key={group}
                      type="button"
                      onClick={() => setPresetMuscleFilter(group)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                        presetMuscleFilter === group
                          ? "bg-emerald-600 text-white"
                          : "bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {group}
                    </button>
                  ))}
                </div>

                <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                  {filteredPresets.length === 0 ? (
                    <p className="text-xs text-zinc-500 text-center py-4">
                      No matching preset exercises available.
                    </p>
                  ) : (
                    filteredPresets.map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        disabled={addingPresetName === preset.name}
                        onClick={() => handleAddPresetExercise(preset)}
                        className="w-full p-2.5 rounded-xl bg-zinc-950 hover:bg-zinc-800/80 border border-zinc-800/80 flex items-center justify-between text-left transition disabled:opacity-50"
                      >
                        <div>
                          <p className="text-sm font-semibold text-zinc-100">
                            {preset.name}
                          </p>
                          <p className="text-[11px] text-zinc-500">
                            {preset.muscle_group} · {preset.target_sets}×
                            {preset.target_reps}
                            {preset.tracking_type === "seconds" ? "s hold" : ""}
                            {preset.target_weight > 0
                              ? ` @ ${preset.target_weight} lb`
                              : ""}
                          </p>
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-600/20 text-emerald-400 text-xs font-bold flex items-center gap-1">
                          <Plus className="w-3.5 h-3.5" />
                          {addingPresetName === preset.name ? "Adding" : "Add"}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* DRAWER 2: Used Exercises */}
            {activeDrawer === "used" && (
              <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm flex items-center gap-1.5">
                    <History className="w-4 h-4 text-amber-400" />
                    Used Exercises
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveDrawer("none")}
                    className="p-1 text-zinc-400 hover:text-white"
                  >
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
                    className="w-full h-10 pl-9 pr-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {["All", ...MUSCLE_GROUP_OPTIONS].map((group) => (
                    <button
                      key={group}
                      type="button"
                      onClick={() => setUsedMuscleFilter(group)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                        usedMuscleFilter === group
                          ? "bg-amber-600 text-white"
                          : "bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      {group}
                    </button>
                  ))}
                </div>

                <div className="max-h-64 overflow-y-auto space-y-1.5 pr-1">
                  {filteredUsedExercises.length === 0 ? (
                    <p className="text-xs text-zinc-500 text-center py-4">
                      No other past exercises found.
                    </p>
                  ) : (
                    filteredUsedExercises.map((ex) => (
                      <div
                        key={ex.id}
                        className="w-full rounded-xl bg-zinc-950 border border-zinc-800/80 flex items-center justify-between overflow-hidden"
                      >
                        <button
                          type="button"
                          disabled={addingUsedId === ex.id}
                          onClick={() => handleAddExistingExercise(ex.id)}
                          className="flex-1 p-2.5 hover:bg-zinc-800/80 flex items-center justify-between text-left transition disabled:opacity-50"
                        >
                          <div>
                            <p className="text-sm font-semibold text-zinc-100">
                              {ex.name}
                            </p>
                            <p className="text-[11px] text-zinc-500">
                              {ex.muscle_group} · {ex.target_sets}×{ex.target_reps}
                              {ex.tracking_type === "seconds" ? "s" : ""}
                              {ex.target_weight > 0 ? ` @ ${ex.target_weight} lb` : ""}
                            </p>
                          </div>
                          <span className="px-2.5 py-1 rounded-lg bg-amber-600/20 text-amber-400 text-xs font-bold flex items-center gap-1">
                            <Plus className="w-3.5 h-3.5" />
                            {addingUsedId === ex.id ? "Adding" : "Add"}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDeleteMasterExercise(ex)}
                          className="px-3 py-3.5 text-zinc-500 hover:text-red-400 hover:bg-red-950/30 border-l border-zinc-800/80 transition"
                          title={`Delete ${ex.name} permanently`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {/* DRAWER 3: Create Custom Exercise */}
            {activeDrawer === "custom" && (
              <form
                onSubmit={handleCreateAndAddExercise}
                className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm">New Custom Exercise</h3>
                  <button
                    type="button"
                    onClick={() => setActiveDrawer("none")}
                    className="p-1 text-zinc-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <input
                  type="text"
                  placeholder="Exercise name (e.g. Cable Pullover or Ab Hold)"
                  value={exName}
                  onChange={(e) => setExName(e.target.value)}
                  required
                  className="w-full h-11 px-3 rounded-xl bg-zinc-950 border border-zinc-800"
                />

                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">
                    Measurement Type
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setExTrackingType("reps");
                        if (exReps === "45" || exReps === "60") setExReps("10");
                      }}
                      className={`h-10 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                        exTrackingType === "reps"
                          ? "bg-blue-600 border-blue-500 text-white"
                          : "bg-zinc-950 border-zinc-800 text-zinc-400"
                      }`}
                    >
                      <Dumbbell className="w-3.5 h-3.5" />
                      Weight + Reps
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setExTrackingType("seconds");
                        setExReps("45");
                        setExWeight("0");
                      }}
                      className={`h-10 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                        exTrackingType === "seconds"
                          ? "bg-blue-600 border-blue-500 text-white"
                          : "bg-zinc-950 border-zinc-800 text-zinc-400"
                      }`}
                    >
                      <Timer className="w-3.5 h-3.5" />
                      Seconds (Hold)
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-[11px] text-zinc-400 block mb-1">Muscle Group</label>
                  <select
                    value={exMuscle}
                    onChange={(e) => setExMuscle(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-zinc-100"
                  >
                    {MUSCLE_GROUP_OPTIONS.map((group) => (
                      <option key={group} value={group}>
                        {group}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[11px] text-zinc-400 block mb-1">Sets</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={exSets}
                      onChange={(e) => setExSets(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-center"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-400 block mb-1">
                      {exTrackingType === "seconds" ? "Secs" : "Reps"}
                    </label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={exReps}
                      onChange={(e) => setExReps(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-center"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-400 block mb-1">
                      Weight (lbs)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      inputMode="decimal"
                      value={exWeight}
                      onChange={(e) => setExWeight(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-center"
                    />
                  </div>
                </div>

                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveDrawer("none")}
                    className="flex-1 h-11 rounded-xl bg-zinc-800 text-zinc-300 font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 h-11 rounded-xl bg-blue-600 font-semibold text-white"
                  >
                    Save &amp; Add
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* Exercises inside this routine */}
          <div className="space-y-3">
            {routineExercises.length === 0 && (
              <p className="text-sm text-zinc-500 p-4 rounded-xl bg-zinc-900/50 border border-zinc-800/60">
                No exercises in this routine yet. Use the buttons above to add one.
              </p>
            )}

            {routineExercises.map((row) => {
              const ex = row.exercises;
              const isSeconds = ex.tracking_type === "seconds";

              return (
                <div
                  key={row.id}
                  className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-base">{ex.name}</h3>
                      <span className="text-xs text-zinc-500">{ex.muscle_group}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {savingId === ex.id && (
                        <span className="text-xs text-emerald-400 flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" /> Synced
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateExerciseTargets(
                            ex.id,
                            "tracking_type",
                            isSeconds ? "reps" : "seconds"
                          )
                        }
                        className="px-2 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-[10px] font-semibold text-zinc-400 hover:text-zinc-100 flex items-center gap-1"
                        title="Switch between Reps and Seconds"
                      >
                        {isSeconds ? (
                          <>
                            <Timer className="w-3 h-3 text-blue-400" />
                            <span>Secs</span>
                          </>
                        ) : (
                          <>
                            <Dumbbell className="w-3 h-3 text-zinc-400" />
                            <span>Reps</span>
                          </>
                        )}
                      </button>
                      <button
                        onClick={() => handleRemoveFromRoutine(row.id)}
                        className="p-1.5 text-zinc-500 hover:text-red-400"
                        title="Remove from routine"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[11px] text-zinc-400 block mb-1">Sets</label>
                      <input
                        type="number"
                        inputMode="numeric"
                        value={ex.target_sets}
                        onChange={(e) =>
                          handleUpdateExerciseTargets(ex.id, "target_sets", e.target.value)
                        }
                        className="w-full h-11 px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-center font-semibold"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-zinc-400 block mb-1">
                        {isSeconds ? "Secs" : "Reps"}
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        value={ex.target_reps}
                        onChange={(e) =>
                          handleUpdateExerciseTargets(ex.id, "target_reps", e.target.value)
                        }
                        className="w-full h-11 px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-center font-semibold"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] text-zinc-400 block mb-1">
                        Weight (lbs)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        inputMode="decimal"
                        value={ex.target_weight}
                        onChange={(e) =>
                          handleUpdateExerciseTargets(ex.id, "target_weight", e.target.value)
                        }
                        className="w-full h-11 px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-center font-semibold"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>
    );
  }

  // LIST VIEW: All Routines
  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 p-5">
      <div className="max-w-md mx-auto space-y-6">
        <header className="flex items-center gap-3">
          <Link href="/" className="p-2 rounded-xl bg-zinc-900 border border-zinc-800">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="text-2xl font-bold">Add / Edit Workouts</h1>
        </header>

        <div className="space-y-2">
          <form onSubmit={handleCreateRoutine} className="flex gap-2">
            <input
              type="text"
              placeholder="New routine name (e.g. Push Day)"
              value={newRoutineName}
              onChange={(e) => {
                setNewRoutineName(e.target.value);
                if (nameError) setNameError(false);
              }}
              className={`flex-1 h-12 px-4 rounded-xl bg-zinc-900 border focus:outline-none ${
                nameError
                  ? "border-red-500 focus:border-red-500"
                  : "border-zinc-800 focus:border-blue-500"
              }`}
            />
            <button
              type="submit"
              className="h-12 px-5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-semibold flex items-center gap-1.5"
            >
              <Plus className="w-5 h-5" />
              <span>Create</span>
            </button>
          </form>
          {nameError && (
            <p className="text-xs text-red-400 pl-1">Enter a routine name first.</p>
          )}
        </div>

        <div className="space-y-3">
          {routines.length === 0 && (
            <p className="text-sm text-zinc-500 text-center py-8">
              No workouts yet. Create your first routine above!
            </p>
          )}
          {routines.map((routine) => (
            <button
              key={routine.id}
              onClick={() => openRoutine(routine)}
              className="w-full p-5 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-zinc-700 flex items-center justify-between text-left"
            >
              <span className="font-semibold text-lg">{routine.name}</span>
              <ChevronRight className="w-5 h-5 text-zinc-500" />
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}