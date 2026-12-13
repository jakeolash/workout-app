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
} from "lucide-react";

type Exercise = {
  id: string;
  name: string;
  muscle_group: string;
  target_sets: number;
  target_reps: number;
  target_weight: number;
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
  { name: "Barbell Bench Press", muscle_group: "Chest", target_sets: 3, target_reps: 8, target_weight: 135 },
  { name: "Incline Dumbbell Press", muscle_group: "Chest", target_sets: 3, target_reps: 10, target_weight: 50 },
  { name: "Cable Chest Fly", muscle_group: "Chest", target_sets: 3, target_reps: 12, target_weight: 30 },
  { name: "Machine Chest Press", muscle_group: "Chest", target_sets: 3, target_reps: 10, target_weight: 90 },
  { name: "Dips", muscle_group: "Chest", target_sets: 3, target_reps: 10, target_weight: 0 },

  // Back
  { name: "Lat Pulldown", muscle_group: "Back", target_sets: 3, target_reps: 10, target_weight: 100 },
  { name: "Seated Cable Row", muscle_group: "Back", target_sets: 3, target_reps: 10, target_weight: 100 },
  { name: "Barbell Bent-Over Row", muscle_group: "Back", target_sets: 3, target_reps: 8, target_weight: 115 },
  { name: "Single-Arm Dumbbell Row", muscle_group: "Back", target_sets: 3, target_reps: 10, target_weight: 50 },
  { name: "Pull-Ups", muscle_group: "Back", target_sets: 3, target_reps: 8, target_weight: 0 },

  // Shoulders
  { name: "Dumbbell Shoulder Press", muscle_group: "Shoulders", target_sets: 3, target_reps: 10, target_weight: 40 },
  { name: "Dumbbell Lateral Raise", muscle_group: "Shoulders", target_sets: 3, target_reps: 15, target_weight: 20 },
  { name: "Cable Lateral Raise", muscle_group: "Shoulders", target_sets: 3, target_reps: 15, target_weight: 15 },
  { name: "Reverse Pec Deck Fly", muscle_group: "Shoulders", target_sets: 3, target_reps: 12, target_weight: 70 },
  { name: "Face Pulls", muscle_group: "Shoulders", target_sets: 3, target_reps: 15, target_weight: 40 },

  // Biceps
  { name: "Dumbbell Bicep Curl", muscle_group: "Biceps", target_sets: 3, target_reps: 10, target_weight: 30 },
  { name: "Hammer Curl", muscle_group: "Biceps", target_sets: 3, target_reps: 10, target_weight: 30 },
  { name: "EZ-Bar Curl", muscle_group: "Biceps", target_sets: 3, target_reps: 10, target_weight: 60 },
  { name: "Preacher Curl", muscle_group: "Biceps", target_sets: 3, target_reps: 10, target_weight: 50 },
  { name: "Incline Dumbbell Curl", muscle_group: "Biceps", target_sets: 3, target_reps: 10, target_weight: 25 },

  // Triceps
  { name: "Tricep Rope Pushdown", muscle_group: "Triceps", target_sets: 3, target_reps: 12, target_weight: 45 },
  { name: "Overhead Cable Tricep Extension", muscle_group: "Triceps", target_sets: 3, target_reps: 12, target_weight: 40 },
  { name: "EZ-Bar Skullcrushers", muscle_group: "Triceps", target_sets: 3, target_reps: 10, target_weight: 55 },
  { name: "Close-Grip Bench Press", muscle_group: "Triceps", target_sets: 3, target_reps: 8, target_weight: 115 },
  { name: "Single-Arm Cable Pushdown", muscle_group: "Triceps", target_sets: 3, target_reps: 12, target_weight: 20 },

  // Legs
  { name: "Barbell Back Squat", muscle_group: "Legs", target_sets: 3, target_reps: 8, target_weight: 155 },
  { name: "Hack Squat", muscle_group: "Legs", target_sets: 3, target_reps: 8, target_weight: 90 },
  { name: "Leg Press", muscle_group: "Legs", target_sets: 3, target_reps: 10, target_weight: 180 },
  { name: "Romanian Deadlift", muscle_group: "Legs", target_sets: 3, target_reps: 8, target_weight: 135 },
  { name: "Quad Extensions", muscle_group: "Legs", target_sets: 3, target_reps: 12, target_weight: 70 },
  { name: "Seated Leg Curl", muscle_group: "Legs", target_sets: 3, target_reps: 12, target_weight: 70 },
  { name: "Standing Calf Raise", muscle_group: "Legs", target_sets: 3, target_reps: 15, target_weight: 90 },

  // Abs
  { name: "Cable Crunch", muscle_group: "Abs", target_sets: 3, target_reps: 15, target_weight: 50 },
  { name: "Hanging Leg Raise", muscle_group: "Abs", target_sets: 3, target_reps: 12, target_weight: 0 },
  { name: "Ab Wheel Rollout", muscle_group: "Abs", target_sets: 3, target_reps: 12, target_weight: 0 },
  { name: "Decline Sit-Ups", muscle_group: "Abs", target_sets: 3, target_reps: 15, target_weight: 0 },
  { name: "Russian Twists", muscle_group: "Abs", target_sets: 3, target_reps: 20, target_weight: 20 },
  { name: "Machine Ab Crunch", muscle_group: "Abs", target_sets: 3, target_reps: 15, target_weight: 70 },
];

export default function RoutinesPage() {
  const supabase = createClient();
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [allExercises, setAllExercises] = useState<Exercise[]>([]);
  const [selectedRoutine, setSelectedRoutine] = useState<Routine | null>(null);
  const [routineExercises, setRoutineExercises] = useState<RoutineExerciseRow[]>([]);
  const [newRoutineName, setNewRoutineName] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);

  // Preset browser state
  const [showPresets, setShowPresets] = useState(false);
  const [presetMuscleFilter, setPresetMuscleFilter] = useState<string>("All");
  const [presetSearch, setPresetSearch] = useState("");
  const [addingPresetName, setAddingPresetName] = useState<string | null>(null);

  // New custom exercise form state
  const [showNewExForm, setShowNewExForm] = useState(false);
  const [exName, setExName] = useState("");
  const [exMuscle, setExMuscle] = useState("Chest");
  const [exSets, setExSets] = useState("3");
  const [exReps, setExReps] = useState("10");
  const [exWeight, setExWeight] = useState("45");

  const loadBaseData = useCallback(async () => {
    const [{ data: rData }, { data: eData }] = await Promise.all([
      supabase.from("routines").select("*").order("name"),
      supabase.from("exercises").select("*").order("name"),
    ]);
    if (rData) setRoutines(rData);
    if (eData) setAllExercises(eData);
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
    if (!newRoutineName.trim()) return;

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
    if (!selectedRoutine) return;
    const alreadyIn = routineExercises.some((re) => re.exercise_id === exerciseId);
    if (alreadyIn) return;

    await supabase.from("routine_exercises").insert({
      routine_id: selectedRoutine.id,
      exercise_id: exerciseId,
      order_index: routineExercises.length,
    });
    openRoutine(selectedRoutine);
  }

  // Adds a preset exercise (reuses existing master row if already in library)
  async function handleAddPresetExercise(preset: PresetExercise) {
    if (!selectedRoutine || addingPresetName) return;
    setAddingPresetName(preset.name);

    try {
      const existingMaster = allExercises.find(
        (ex) => ex.name.trim().toLowerCase() === preset.name.toLowerCase()
      );

      if (existingMaster) {
        await handleAddExistingExercise(existingMaster.id);
        return;
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        alert("You are not logged in. Please sign in first.");
        return;
      }

      const { data: created, error } = await supabase
        .from("exercises")
        .insert({
          user_id: user.id,
          name: preset.name,
          muscle_group: preset.muscle_group,
          target_sets: preset.target_sets,
          target_reps: preset.target_reps,
          target_weight: preset.target_weight,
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
    if (!confirm(`Permanently delete "${exercise.name}" from your exercise library?`)) {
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

    const { data: created, error } = await supabase
      .from("exercises")
      .insert({
        user_id: user.id,
        name: exName.trim(),
        muscle_group: exMuscle || "Chest",
        target_sets: Math.max(1, parseInt(exSets) || 3),
        target_reps: Math.max(1, parseInt(exReps) || 10),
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
      setShowNewExForm(false);
      await loadBaseData();
      openRoutine(selectedRoutine);
    }
  }

  // Updates the MASTER exercise row so changes mirror across ALL routines
  async function handleUpdateExerciseTargets(
    exerciseId: string,
    field: "target_sets" | "target_reps" | "target_weight",
    rawValue: string
  ) {
    const parsed =
      field === "target_weight"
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
    const updatePayload =
      field === "target_sets"
        ? { target_sets: parsed }
        : field === "target_reps"
        ? { target_reps: parsed }
        : { target_weight: parsed };

    await supabase
      .from("exercises")
      .update(updatePayload)
      .eq("id", exerciseId);
    await loadBaseData();
    setTimeout(() => setSavingId(null), 600);
  }

  async function handleRemoveFromRoutine(rowId: string) {
    if (!selectedRoutine) return;
    await supabase.from("routine_exercises").delete().eq("id", rowId);
    openRoutine(selectedRoutine);
  }

  // Filtered preset list excluding exercises already inside the open routine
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

  // DETAIL VIEW: Editing a specific routine
  if (selectedRoutine) {
    const availableExercises = allExercises.filter(
      (ex) => !routineExercises.some((re) => re.exercise_id === ex.id)
    );

    return (
      <main className="min-h-screen bg-zinc-950 text-zinc-100 p-5 pb-20">
        <div className="max-w-md mx-auto space-y-6">
          <header className="flex items-center justify-between">
            <button
              onClick={() => {
                setSelectedRoutine(null);
                setShowPresets(false);
                setShowNewExForm(false);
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
              Weight, rep &amp; set edits sync automatically to all routines using that exercise.
            </p>
          </div>

          {/* Exercises inside this routine */}
          <div className="space-y-3">
            {routineExercises.length === 0 && (
              <p className="text-sm text-zinc-500 p-4 rounded-xl bg-zinc-900/50 border border-zinc-800/60">
                No exercises in this routine yet. Pick a preset or create one below.
              </p>
            )}

            {routineExercises.map((row) => {
              const ex = row.exercises;
              return (
                <div
                  key={row.id}
                  className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3"
                >
                  <div className="flex items-center justify-between">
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
                      <label className="text-[11px] text-zinc-400 block mb-1">Reps</label>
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
                      <label className="text-[11px] text-zinc-400 block mb-1">Weight (lbs)</label>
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

          {/* Add existing exercise from user's saved library */}
          {availableExercises.length > 0 && (
            <div className="space-y-2 pt-2">
              <h2 className="text-sm font-semibold text-zinc-400">Your Saved Exercises</h2>
              <div className="flex flex-wrap gap-2">
                {availableExercises.map((ex) => (
                  <div
                    key={ex.id}
                    className="inline-flex items-center rounded-xl bg-zinc-900 border border-zinc-800 overflow-hidden"
                  >
                    <button
                      onClick={() => handleAddExistingExercise(ex.id)}
                      className="px-3 py-2 hover:bg-zinc-800 text-sm flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5 text-blue-400" />
                      <span>{ex.name}</span>
                      <span className="text-xs text-zinc-500">({ex.muscle_group})</span>
                    </button>
                    <button
                      onClick={() => handleDeleteMasterExercise(ex)}
                      className="px-2 py-2 text-zinc-500 hover:text-red-400 hover:bg-zinc-800 border-l border-zinc-800"
                      title={`Delete ${ex.name}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Action Buttons: Browse Presets + Create Custom Exercise */}
          <div className="space-y-3 pt-1">
            {!showPresets ? (
              <button
                type="button"
                onClick={() => {
                  setShowPresets(true);
                  setShowNewExForm(false);
                }}
                className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 font-semibold flex items-center justify-center gap-2"
              >
                <BookOpen className="w-5 h-5" /> Add Preset Exercise
              </button>
            ) : (
              <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4 text-emerald-400" />
                    Preset Exercises
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowPresets(false)}
                    className="p-1 text-zinc-400 hover:text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Search Input */}
                <div className="relative">
                  <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search exercises..."
                    value={presetSearch}
                    onChange={(e) => setPresetSearch(e.target.value)}
                    className="w-full h-10 pl-9 pr-3 rounded-xl bg-zinc-950 border border-zinc-800 text-sm focus:outline-none focus:border-emerald-500"
                  />
                </div>

                {/* Muscle Group Pills */}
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

                {/* Filtered Preset List */}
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
                            {preset.muscle_group} · {preset.target_sets}×{preset.target_reps}
                            {preset.target_weight > 0 ? ` @ ${preset.target_weight} lb` : ""}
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

            {!showNewExForm ? (
              <button
                type="button"
                onClick={() => {
                  setShowNewExForm(true);
                  setShowPresets(false);
                }}
                className="w-full py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 font-semibold flex items-center justify-center gap-2"
              >
                <Plus className="w-5 h-5" /> Create Custom Exercise
              </button>
            ) : (
              <form
                onSubmit={handleCreateAndAddExercise}
                className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-3"
              >
                <h3 className="font-semibold">New Custom Exercise</h3>
                <input
                  type="text"
                  placeholder="Exercise name (e.g. Plank)"
                  value={exName}
                  onChange={(e) => setExName(e.target.value)}
                  required
                  className="w-full h-11 px-3 rounded-xl bg-zinc-950 border border-zinc-800"
                />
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
                    <label className="text-[11px] text-zinc-400 block mb-1">Reps</label>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={exReps}
                      onChange={(e) => setExReps(e.target.value)}
                      className="w-full h-11 px-3 rounded-xl bg-zinc-950 border border-zinc-800 text-center"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-zinc-400 block mb-1">Weight (lbs)</label>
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
                    onClick={() => setShowNewExForm(false)}
                    className="flex-1 h-11 rounded-xl bg-zinc-800 text-zinc-300 font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 h-11 rounded-xl bg-blue-600 font-semibold"
                  >
                    Save &amp; Add
                  </button>
                </div>
              </form>
            )}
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

        <form onSubmit={handleCreateRoutine} className="flex gap-2">
          <input
            type="text"
            placeholder="New routine name (e.g. Push Day)"
            value={newRoutineName}
            onChange={(e) => setNewRoutineName(e.target.value)}
            className="flex-1 h-12 px-4 rounded-xl bg-zinc-900 border border-zinc-800 focus:outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            className="h-12 px-5 rounded-xl bg-blue-600 hover:bg-blue-500 font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-5 h-5" />
            <span>Create</span>
          </button>
        </form>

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