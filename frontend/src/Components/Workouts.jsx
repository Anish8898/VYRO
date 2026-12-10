
import { useState } from 'react'
import { usePersistentState } from '../hooks/usePersistentState'

const starterWorkouts = [
  {
    id: 1,
    name: 'Upper body',
    exercises: [
      { name: 'Bench press', sets: 3, reps: 10, weight: 40 },
      { name: 'Shoulder press', sets: 3, reps: 10, weight: 20 },
    ],
  },
  {
    id: 2,
    name: 'Leg day',
    exercises: [
      { name: 'Squat', sets: 4, reps: 8, weight: 60 },
      { name: 'Romanian deadlift', sets: 3, reps: 10, weight: 40 },
    ],
  },
]

const inputStyle =
  'mt-2 w-full rounded-xl border border-white/10 bg-[#0b100d] px-3 py-3 text-white outline-none focus:border-lime-300'

export default function Workouts() {
  const [savedWorkouts, setSavedWorkouts] = usePersistentState(
  'vyro-workouts',
  starterWorkouts,
)
  const [session, setSession] = useState(null)
  const [showExerciseForm, setShowExerciseForm] = useState(false)
  const [notice, setNotice] = useState('')
  const [exercise, setExercise] = useState({
    name: '',
    sets: '3',
    reps: '10',
    weight: '0',
  })

  function startWorkout(workout) {
    setNotice('')
    setSession({
      name: workout?.name ?? 'Empty workout',
      exercises: workout?.exercises.map((item) => ({ ...item })) ?? [],
    })
  }

  function addExercise(event) {
    event.preventDefault()

    setSession((current) => ({
      ...current,
      exercises: [
        ...current.exercises,
        {
          name: exercise.name,
          sets: Number(exercise.sets) || 0,
          reps: Number(exercise.reps) || 0,
          weight: Number(exercise.weight) || 0,
        },
      ],
    }))

    setExercise({ name: '', sets: '3', reps: '10', weight: '0' })
    setShowExerciseForm(false)
  }

  function saveWorkout() {
    if (session.exercises.length === 0) return

    setSavedWorkouts((current) => [
      ...current,
      {
        id: Date.now(),
        name: session.name,
        exercises: session.exercises,
      },
    ])
    setSession(null)
    setNotice('Workout saved to your routines.')
  }

  if (session) {
    return (
      <section className="rounded-3xl border border-white/10 bg-[#121a15] p-6">
        <button
          onClick={() => setSession(null)}
          className="text-sm text-slate-400"
        >
          ← Back to workouts
        </button>

        <label className="mt-5 block text-sm text-slate-400">
          Workout name
          <input
            value={session.name}
            onChange={(event) =>
              setSession({ ...session, name: event.target.value })
            }
            className={inputStyle}
          />
        </label>

        <div className="mt-6 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Exercises</h2>
          <button
            onClick={() => setShowExerciseForm(!showExerciseForm)}
            className="text-sm text-lime-300"
          >
            Add exercise +
          </button>
        </div>

        {showExerciseForm && (
          <form onSubmit={addExercise} className="mt-4 rounded-2xl bg-white/5 p-4">
            <label className="block text-sm text-slate-300">
              Exercise name
              <input
                required
                value={exercise.name}
                onChange={(event) =>
                  setExercise({ ...exercise, name: event.target.value })
                }
                placeholder="e.g. Dumbbell row"
                className={inputStyle}
              />
            </label>

            <div className="mt-4 grid grid-cols-3 gap-3">
              {[
                ['sets', 'Sets'],
                ['reps', 'Reps'],
                ['weight', 'Weight (kg)'],
              ].map(([key, label]) => (
                <label key={key} className="text-xs text-slate-400">
                  {label}
                  <input
                    min="0"
                    type="number"
                    value={exercise[key]}
                    onChange={(event) =>
                      setExercise({ ...exercise, [key]: event.target.value })
                    }
                    className={inputStyle}
                  />
                </label>
              ))}
            </div>

            <button className="mt-4 rounded-xl bg-lime-300 px-4 py-3 font-semibold text-[#101510]">
              Add to workout
            </button>
          </form>
        )}

        <div className="mt-4 divide-y divide-white/10">
          {session.exercises.length === 0 && (
            <p className="py-5 text-sm text-slate-400">
              No exercises yet. Add one to get started.
            </p>
          )}

          {session.exercises.map((item, index) => (
            <div key={`${item.name}-${index}`} className="py-4">
              <p className="font-medium">{item.name}</p>
              <p className="mt-1 text-sm text-slate-400">
                {item.sets} sets · {item.reps} reps · {item.weight} kg
              </p>
            </div>
          ))}
        </div>

        <button
          onClick={saveWorkout}
          disabled={session.exercises.length === 0}
          className="mt-5 w-full rounded-2xl bg-lime-300 px-5 py-4 font-semibold text-[#101510] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Save workout
        </button>
      </section>
    )
  }

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-white/10 bg-[#121a15] p-6">
        <h2 className="text-xl font-semibold">Start a workout</h2>
        <p className="mt-2 text-sm text-slate-400">
          Track exercises as you go, or start from one of your routines.
        </p>
        <button
          onClick={() => startWorkout(null)}
          className="mt-5 w-full rounded-2xl bg-lime-300 px-5 py-4 font-semibold text-[#101510]"
        >
          Start empty workout
        </button>
      </section>

      <section className="rounded-3xl border border-white/10 bg-[#121a15] p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Saved workouts</h2>
          <button
            onClick={() => startWorkout({ name: 'New workout', exercises: [] })}
            className="text-sm text-lime-300"
          >
            Create +
          </button>
        </div>

        {notice && <p className="mb-3 text-sm text-lime-300">{notice}</p>}

        <div className="space-y-3">
          {savedWorkouts.map((workout) => (
            <article
              key={workout.id}
              className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 p-4"
            >
              <div>
                <h3 className="font-medium">{workout.name}</h3>
                <p className="mt-1 text-sm text-slate-400">
                  {workout.exercises.length} exercises
                </p>
              </div>
              <button
                onClick={() => startWorkout(workout)}
                className="rounded-xl bg-white/5 px-4 py-2 text-sm text-lime-300"
              >
                Start
              </button>
            </article>
          ))}
        </div>
      </section>
    </div>
  )
}