"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { ArrowLeft, Scale, Trash2, TrendingDown, TrendingUp } from "lucide-react";

type WeightLog = {
  id: string;
  weight: number;
  logged_date: string;
};

export default function WeightTrackerPage() {
  const supabase = createClient();
  const [logs, setLogs] = useState<WeightLog[]>([]);
  const [weightInput, setWeightInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function loadLogs() {
    const { data } = await (supabase.from("weight_logs") as any)
      .select("id, weight, logged_date")
      .order("logged_date", { ascending: false })
      .limit(30);

    if (data) {
      setLogs(
        (data as WeightLog[]).map((d) => ({
          id: d.id,
          weight: Number(d.weight),
          logged_date: d.logged_date,
        }))
      );
    }
    setLoading(false);
  }

  useEffect(() => {
    loadLogs();
  }, []);

  async function handleLogWeight(e: React.FormEvent) {
    e.preventDefault();
    const parsed = parseFloat(weightInput);
    if (!parsed || parsed <= 0) return;

    setSaving(true);
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      alert("Please sign in first.");
      setSaving(false);
      return;
    }

    const today = new Date();
    const localDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
      2,
      "0"
    )}-${String(today.getDate()).padStart(2, "0")}`;

    const { error } = await (supabase.from("weight_logs") as any).upsert(
      {
        user_id: user.id,
        weight: parsed,
        logged_date: localDate,
      },
      { onConflict: "user_id,logged_date" }
    );

    if (error) {
      alert("Error saving weight: " + error.message);
    } else {
      setWeightInput("");
      await loadLogs();
    }
    setSaving(false);
  }

  async function handleDelete(id: string) {
    await (supabase.from("weight_logs") as any).delete().eq("id", id);
    setLogs((prev) => prev.filter((item) => item.id !== id));
  }

  const latest = logs[0]?.weight ?? null;
  const oldest = logs[logs.length - 1]?.weight ?? null;
  const delta = latest !== null && oldest !== null ? +(latest - oldest).toFixed(1) : 0;

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 p-5">
      <div className="max-w-md mx-auto space-y-6">
        <header className="flex items-center gap-3">
          <Link href="/" className="p-2 rounded-xl bg-zinc-900 border border-zinc-800">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <h1 className="text-2xl font-bold">Body Weight</h1>
        </header>

        {/* Quick-Log Form */}
        <form
          onSubmit={handleLogWeight}
          className="p-5 rounded-2xl bg-zinc-900 border border-zinc-800 space-y-4"
        >
          <label className="block text-sm text-zinc-400">Log Today&apos;s Weight (lbs)</label>
          <div className="flex gap-2">
            <input
              type="number"
              step="0.1"
              inputMode="decimal"
              placeholder="e.g. 175.4"
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              className="flex-1 h-12 px-4 rounded-xl bg-zinc-950 border border-zinc-800 font-bold text-lg"
            />
            <button
              type="submit"
              disabled={saving}
              className="px-5 h-12 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 font-bold"
            >
              {saving ? "..." : "Save"}
            </button>
          </div>
        </form>

        {/* Summary Stats */}
        {logs.length > 0 && (
          <div className="grid grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800">
              <p className="text-xs text-zinc-400 flex items-center gap-1.5">
                <Scale className="w-3.5 h-3.5 text-blue-400" /> Current
              </p>
              <p className="text-2xl font-bold mt-1">{latest} lb</p>
            </div>
            <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-800">
              <p className="text-xs text-zinc-400 flex items-center gap-1.5">
                {delta <= 0 ? (
                  <TrendingDown className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <TrendingUp className="w-3.5 h-3.5 text-amber-400" />
                )}
                30-Entry Change
              </p>
              <p className="text-2xl font-bold mt-1">
                {delta > 0 ? `+${delta}` : delta} lb
              </p>
            </div>
          </div>
        )}

        {/* Recent History */}
        <div className="space-y-2.5">
          <h2 className="text-sm font-semibold text-zinc-400">Recent Entries</h2>
          {loading ? (
            <p className="text-zinc-500 text-center py-6 animate-pulse">Loading...</p>
          ) : logs.length === 0 ? (
            <p className="text-sm text-zinc-500 text-center py-6">
              No weight entries yet. Log your first one above!
            </p>
          ) : (
            logs.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between p-4 rounded-2xl bg-zinc-900 border border-zinc-800"
              >
                <div>
                  <p className="font-bold text-lg">{entry.weight} lbs</p>
                  <p className="text-xs text-zinc-500">{entry.logged_date}</p>
                </div>
                <button
                  onClick={() => handleDelete(entry.id)}
                  className="p-2 text-zinc-500 hover:text-red-400 transition"
                  aria-label="Delete entry"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </main>
  );
}