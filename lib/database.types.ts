/**
 * Hand-written types for `supabase/schema.sql`.
 * Column nullability matches that file: `routine_id` and `duration_seconds`
 * are the only nullable workout columns. `user_id` defaults to `auth.uid()`.
 */

export type Database = {
  public: {
    Tables: {
      exercises: {
        Row: {
          id: string
          user_id: string
          name: string
          muscle_group: string
          target_sets: number
          target_reps: number
          target_weight: number
        }
        Insert: {
          id?: string
          user_id?: string
          name: string
          muscle_group: string
          target_sets: number
          target_reps: number
          target_weight: number
        }
        Update: {
          id?: string
          user_id?: string
          name?: string
          muscle_group?: string
          target_sets?: number
          target_reps?: number
          target_weight?: number
        }
        Relationships: [
          {
            foreignKeyName: "exercises_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      routines: {
        Row: {
          id: string
          user_id: string
          name: string
        }
        Insert: {
          id?: string
          user_id?: string
          name: string
        }
        Update: {
          id?: string
          user_id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "routines_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      routine_exercises: {
        Row: {
          id: string
          routine_id: string
          exercise_id: string
          order_index: number
        }
        Insert: {
          id?: string
          routine_id: string
          exercise_id: string
          order_index: number
        }
        Update: {
          id?: string
          routine_id?: string
          exercise_id?: string
          order_index?: number
        }
        Relationships: [
          {
            foreignKeyName: "routine_exercises_routine_id_fkey"
            columns: ["routine_id"]
            isOneToOne: false
            referencedRelation: "routines"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "routine_exercises_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
        ]
      }
      workout_sessions: {
        Row: {
          id: string
          user_id: string
          routine_id: string | null
          started_at: string
          duration_seconds: number | null
        }
        Insert: {
          id?: string
          user_id?: string
          routine_id?: string | null
          started_at?: string
          duration_seconds?: number | null
        }
        Update: {
          id?: string
          user_id?: string
          routine_id?: string | null
          started_at?: string
          duration_seconds?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "workout_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workout_sessions_routine_id_fkey"
            columns: ["routine_id"]
            isOneToOne: false
            referencedRelation: "routines"
            referencedColumns: ["id"]
          },
        ]
      }
      workout_sets: {
        Row: {
          id: string
          session_id: string
          exercise_id: string
          set_number: number
          weight: number
          reps: number
        }
        Insert: {
          id?: string
          session_id: string
          exercise_id: string
          set_number: number
          weight: number
          reps: number
        }
        Update: {
          id?: string
          session_id?: string
          exercise_id?: string
          set_number?: number
          weight?: number
          reps?: number
        }
        Relationships: [
          {
            foreignKeyName: "workout_sets_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "workout_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workout_sets_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_logs: {
        Row: {
          id: string
          user_id: string
          log_date: string
          type: string
        }
        Insert: {
          id?: string
          user_id?: string
          log_date: string
          type: string
        }
        Update: {
          id?: string
          user_id?: string
          log_date?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_logs_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
  }
}

export type Exercise = Database["public"]["Tables"]["exercises"]["Row"]
export type Routine = Database["public"]["Tables"]["routines"]["Row"]
export type RoutineExercise = Database["public"]["Tables"]["routine_exercises"]["Row"]
export type WorkoutSession = Database["public"]["Tables"]["workout_sessions"]["Row"]
export type WorkoutSet = Database["public"]["Tables"]["workout_sets"]["Row"]
export type DailyLog = Database["public"]["Tables"]["daily_logs"]["Row"]
