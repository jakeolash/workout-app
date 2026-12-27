"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft, Play, Dumbbell, Plus } from "lucide-react";

type Routine = {
  id: string;
  name: string;
};

export default function SelectWorkoutPage() {
  const supabase = createClient();
  const [routines, setRoutines] = useState<Routine[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadRoutines() {
      const { data } = await supabase
        .from("routines")
        .select("id, name")
        .order("name");
      if (data) setRoutines(data);
      setLoading(false);
    }
    loadRoutines();
  }, [supabase]);

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 p-5">
      <div className="max-w-md mx-auto space-y-6">
        <header className="flex items-center gap-3">
          <Link href="/" className="p-2 rounded-xl bg-zinc-900 border border-zinc-800">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="text-2xl font-bold">Start a Workout</h1>
        </header>

        {/* One-Off / Temporary Workout Button */}
        <Link
          href="/workout/quick"
          className="flex items-center justify-between p-5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] transition shadow-lg"
        >
          <div>
            <h2 className="font-bold text-lg text-white">Start One-Off Workout</h2>
            <p className="text-xs text-emerald-100/80">
              Log exercises on the fly without saving a routine
            </p>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-950/40 text-white">
            <Plus className="w-5 h-5" />
          </div>
        </Link>

        {loading ? (
          <p className="text-zinc-500 text-center py-8 animate-pulse">Loading routines...</p>
        ) : routines.length === 0 ? (
          <div className="p-6 rounded-2xl bg-zinc-900 border border-zinc-800 text-center space-y-3">
            <Dumbbell className="w-8 h-8 text-zinc-500 mx-auto" />
            <p className="text-sm text-zinc-400">You haven&apos;t created any workouts yet.</p>
            <Link
              href="/routines"
              className="inline-block px-4 py-2.5 rounded-xl bg-blue-600 font-semibold text-sm text-white"
            >
              Create Your First Workout
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-zinc-400">Or choose a saved routine:</p>
            {routines.map((routine) => (
              <Link
                key={routine.id}
                href={`/workout/${routine.id}`}
                className="flex items-center justify-between p-5 rounded-2xl bg-zinc-900 border border-zinc-800 hover:border-emerald-500 active:scale-[0.99] transition"
              >
                <span className="font-bold text-lg">{routine.name}</span>
                <div className="p-2.5 rounded-xl bg-emerald-600 text-white">
                  <Play className="w-5 h-5 fill-white" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}