import { useState } from 'react'
import { usePersistentState } from '../hooks/usePersistentState'

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function createSet(set = {}) {
  return {
    id: createId(),
    reps: String(set.reps ?? '10'),
    weight: String(set.weight ?? ''),
    done: false,
  }
}

function copyExercise(exercise) {
  return {
    id: createId(),
    exerciseId: exercise.exerciseId ?? exercise.id,
    name: exercise.name,
    group: exercise.group ?? '',
    category: exercise.category ?? '',
    equipment: exercise.equipment ?? [],
    instructions: exercise.instructions ?? '',
    license: exercise.license ?? '',
    licenseUrl: exercise.licenseUrl ?? exercise.license_url ?? '',
    licenseAuthor: exercise.licenseAuthor ?? exercise.license_author ?? '',
    source: exercise.source ?? 'wger',
    sourceUrl: exercise.sourceUrl ?? exercise.source_url ?? 'https://wger.de/',
    sets: (exercise.sets?.length ? exercise.sets : [{}, {}, {}]).map(createSet),
  }
}

function muscleNames(exercise) {
  if (Array.isArray(exercise.muscles)) return exercise.muscles.join(', ')
  return exercise.group || ''
}

function formatDate(value) {
  return new Date(value).toLocaleString([], {
    dateStyle: 'medium',
    timeStyle: 'short',
  })
}

export default function Workouts() {
  const [workout, setWorkout] = usePersistentState('vyro-workout-exercises', [])
  const [plans, setPlans] = usePersistentState('vyro-workout-plans', [])
  const [history, setHistory] = usePersistentState('vyro-workout-history', [])

  const [query, setQuery] = useState('')
  const [exercises, setExercises] = useState([])
  const [category, setCategory] = useState('All')
  const [searching, setSearching] = useState(false)
  const [searched, setSearched] = useState(false)
  const [error, setError] = useState('')
  const [historyOpen, setHistoryOpen] = useState(false)

  const categories = [
    'All',
    ...new Set(exercises.map((exercise) => exercise.category).filter(Boolean)),
  ]

  const filteredExercises = exercises.filter(
    (exercise) => category === 'All' || exercise.category === category,
  )

  const totalSets = workout.reduce(
    (total, exercise) => total + (exercise.sets?.length || 0),
    0,
  )

  const completedSets = workout.reduce(
    (total, exercise) =>
      total + (exercise.sets || []).filter((set) => set.done).length,
    0,
  )

  const totalWeightLifted = workout.reduce(
    (total, exercise) =>
      total +
      (exercise.sets || []).reduce(
        (exerciseTotal, set) =>
          exerciseTotal +
          (set.done
            ? (Number(set.reps) || 0) * (Number(set.weight) || 0)
            : 0),
        0,
      ),
    0,
  )

  async function searchExercises(event) {
    event?.preventDefault()

    if (query.trim().length < 2) {
      setError('Enter at least 2 letters to search.')
      return
    }

    setSearching(true)
    setSearched(true)
    setError('')
    setExercises([])
    setCategory('All')

    try {
      const response = await fetch(
        `http://127.0.0.1:8000/exercises/search?q=${encodeURIComponent(query.trim())}&page_size=20`,
      )
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Exercise search failed.')
      }

      setExercises(data.exercises || [])

      if (!data.exercises?.length) {
        setError('No exercises found. Try another search.')
      }
    } catch (err) {
      setError(err.message || 'Could not reach VYRO’s backend.')
    } finally {
      setSearching(false)
    }
  }

  function addExercise(exercise) {
    setWorkout((current) => [
      ...current,
      {
        id: createId(),
        exerciseId: exercise.id,
        name: exercise.name,
        group: muscleNames(exercise),
        category: exercise.category || '',
        equipment: exercise.equipment || [],
        instructions: exercise.instructions || '',
        license: exercise.license || '',
        licenseUrl: exercise.license_url || '',
        licenseAuthor: exercise.license_author || '',
        source: exercise.source || 'wger',
        sourceUrl: exercise.source_url || 'https://wger.de/',
        sets: [createSet(), createSet(), createSet()],
      },
    ])
  }

  function removeExercise(exerciseId) {
    setWorkout((current) =>
      current.filter((exercise) => exercise.id !== exerciseId),
    )
  }

  function addSet(exerciseId) {
    setWorkout((current) =>
      current.map((exercise) =>
        exercise.id === exerciseId
          ? { ...exercise, sets: [...exercise.sets, createSet()] }
          : exercise,
      ),
    )
  }

  function updateSet(exerciseId, setId, field, value) {
    setWorkout((current) =>
      current.map((exercise) =>
        exercise.id === exerciseId
          ? {
              ...exercise,
              sets: exercise.sets.map((set) =>
                set.id === setId ? { ...set, [field]: value } : set,
              ),
            }
          : exercise,
      ),
    )
  }

  function removeSet(exerciseId, setId) {
    setWorkout((current) =>
      current.map((exercise) =>
        exercise.id === exerciseId
          ? {
              ...exercise,
              sets: exercise.sets.filter((set) => set.id !== setId),
            }
          : exercise,
      ),
    )
  }

  function savePlan() {
    if (workout.length === 0) {
      window.alert('Add at least one exercise before saving a workout.')
      return
    }

    const name = window.prompt('Name this workout:')
    if (!name?.trim()) return

    const plan = {
      id: createId(),
      name: name.trim(),
      createdAt: new Date().toISOString(),
      exercises: workout.map((exercise) => ({
        ...exercise,
        sets: exercise.sets.map((set) => ({
          reps: set.reps,
          weight: set.weight,
        })),
      })),
    }

    setPlans((current) => [plan, ...current])
  }

  function loadPlan(plan) {
    const copiedExercises = plan.exercises.map(copyExercise)
    setWorkout((current) => [...current, ...copiedExercises])
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function deletePlan(planId) {
    setPlans((current) => current.filter((plan) => plan.id !== planId))
  }

  function finishWorkout() {
    if (workout.length === 0 || completedSets === 0) return

    const session = {
      id: createId(),
      completedAt: new Date().toISOString(),
      exercises: workout.map((exercise) => ({
        ...exercise,
        sets: exercise.sets.map((set) => ({ ...set })),
      })),
      totalSets,
      completedSets,
      totalWeightLifted,
    }

    setHistory((current) => [session, ...current].slice(0, 50))
    setWorkout([])
    setHistoryOpen(true)
  }

  function deleteHistoryItem(sessionId) {
    setHistory((current) =>
      current.filter((session) => session.id !== sessionId),
    )
  }

  return (
    <div className="space-y-5">
      {/* Workout builder and exercise library */}
      <section className="rounded-3xl border border-white/10 bg-[#121a20] p-6 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm text-slate-400">Build your session</p>
            <h2 className="mt-1 text-2xl font-semibold">Workout</h2>
          </div>

          <div className="rounded-2xl bg-white/5 px-4 py-3 text-right">
            <p className="text-lg font-semibold text-sky-300">
              {completedSets} / {totalSets}
            </p>
            <p className="text-xs text-slate-400">sets completed</p>
            <p className="mt-1 text-xs text-slate-400">
              {totalWeightLifted.toLocaleString()} kg lifted
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={savePlan}
            disabled={workout.length === 0}
            className="rounded-xl border border-sky-300/30 px-4 py-2 text-sm font-medium text-sky-300 hover:bg-sky-300/10 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Save as workout
          </button>

          <button
            type="button"
            onClick={finishWorkout}
            disabled={workout.length === 0 || completedSets === 0}
            className="rounded-xl bg-sky-300 px-4 py-2 text-sm font-semibold text-[#101510] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Finish &amp; save
          </button>
        </div>

        {workout.length === 0 ? (
          <p className="mt-5 rounded-2xl border border-dashed border-white/15 p-5 text-sm text-slate-400">
            Your workout is empty. Search for an exercise below or load a saved
            workout.
          </p>
        ) : (
          <div className="mt-5 space-y-4">
            {workout.map((exercise) => (
              <article
                key={exercise.id}
                className="rounded-2xl border border-white/10 bg-white/[0.03] p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{exercise.name}</h3>
                    <p className="mt-1 text-sm text-slate-400">
                      {exercise.group || 'Muscles not listed'}
                      {exercise.category ? ` · ${exercise.category}` : ''}
                    </p>
                    {exercise.equipment?.length > 0 && (
                      <p className="mt-1 text-xs text-slate-500">
                        Equipment: {exercise.equipment.join(', ')}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => removeExercise(exercise.id)}
                    className="rounded-lg px-3 py-1 text-sm text-slate-400 hover:bg-red-400/10 hover:text-red-300"
                    aria-label={`Remove ${exercise.name}`}
                  >
                    Remove
                  </button>
                </div>

                {exercise.instructions && (
                  <details className="mt-3 text-sm text-slate-400">
                    <summary className="cursor-pointer text-sky-300">
                      Instructions and source
                    </summary>
                    <p className="mt-2 leading-relaxed">
                      {exercise.instructions}
                    </p>
                    <p className="mt-2 text-xs">
                      Source:{' '}
                      <a
                        href={exercise.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sky-300 underline"
                      >
                        wger
                      </a>
                      {exercise.licenseAuthor
                        ? ` · Credit: ${exercise.licenseAuthor}`
                        : ''}
                      {exercise.license ? ` · ${exercise.license}` : ''}
                      {exercise.licenseUrl && (
                        <>
                          {' · '}
                          <a
                            href={exercise.licenseUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-sky-300 underline"
                          >
                            License
                          </a>
                        </>
                      )}
                    </p>
                  </details>
                )}

                <div className="mt-4 grid grid-cols-[auto_1fr_1fr_auto] items-center gap-2 text-xs text-slate-400">
                  <span>Set</span>
                  <span>Reps</span>
                  <span>Weight (kg)</span>
                  <span className="w-10 text-center">Done</span>
                </div>

                <div className="mt-2 space-y-2">
                  {exercise.sets.map((set, index) => (
                    <div
                      key={set.id}
                      className={`grid grid-cols-[auto_1fr_1fr_auto] items-center gap-2 rounded-xl p-2 ${
                        set.done ? 'bg-sky-300/10' : 'bg-black/20'
                      }`}
                    >
                      <span className="w-8 text-center text-sm text-slate-400">
                        {index + 1}
                      </span>

                      <input
                        type="number"
                        min="0"
                        inputMode="numeric"
                        value={set.reps}
                        onChange={(event) =>
                          updateSet(
                            exercise.id,
                            set.id,
                            'reps',
                            event.target.value,
                          )
                        }
                        className="w-full rounded-lg border border-white/10 bg-[#0b1015] px-3 py-2 text-sm outline-none focus:border-sky-300"
                        aria-label={`Set ${index + 1} reps`}
                      />

                      <input
                        type="number"
                        min="0"
                        step="any"
                        inputMode="decimal"
                        value={set.weight}
                        onChange={(event) =>
                          updateSet(
                            exercise.id,
                            set.id,
                            'weight',
                            event.target.value,
                          )
                        }
                        placeholder="—"
                        className="w-full rounded-lg border border-white/10 bg-[#0b1015] px-3 py-2 text-sm outline-none focus:border-sky-300"
                        aria-label={`Set ${index + 1} weight in kilograms`}
                      />

                      <div className="flex w-10 items-center justify-center">
                        <input
                          type="checkbox"
                          checked={set.done}
                          onChange={(event) =>
                            updateSet(
                              exercise.id,
                              set.id,
                              'done',
                              event.target.checked,
                            )
                          }
                          className="h-5 w-5 accent-sky-300"
                          aria-label={`Mark set ${index + 1} complete`}
                        />
                      </div>

                      {exercise.sets.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeSet(exercise.id, set.id)}
                          className="col-span-4 justify-self-end px-2 text-xs text-slate-500 hover:text-red-300"
                        >
                          Remove set
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => addSet(exercise.id)}
                  className="mt-3 rounded-lg border border-white/10 px-3 py-2 text-sm text-sky-300 hover:bg-sky-300/10"
                >
                  + Add set
                </button>
              </article>
            ))}
          </div>
        )}

        <div className="mt-8 border-t border-white/10 pt-6">
          <p className="text-sm text-slate-400">Search the wger catalog</p>
          <h2 className="mt-1 text-xl font-semibold">Exercise library</h2>

          <form onSubmit={searchExercises} className="mt-4 flex gap-2">
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Try bench press, squat, or shoulder"
              className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#0b1015] px-4 py-3 text-white outline-none focus:border-sky-300"
            />
            <button
              type="submit"
              disabled={searching}
              className="shrink-0 rounded-xl bg-sky-300 px-4 py-3 font-semibold text-[#101510] disabled:opacity-50"
            >
              {searching ? 'Searching…' : 'Search'}
            </button>
          </form>

          {error && <p className="mt-3 text-sm text-amber-300">{error}</p>}

          {exercises.length > 0 && (
            <>
              <div className="mt-3 flex gap-2 overflow-x-auto pb-2">
                {categories.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setCategory(item)}
                    className={`shrink-0 rounded-full px-4 py-2 text-sm ${
                      category === item
                        ? 'bg-sky-300 font-medium text-[#101510]'
                        : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>

              <div className="mt-3 divide-y divide-white/10">
                {filteredExercises.map((exercise) => {
                  const alreadyAdded = workout.some(
                    (item) => item.exerciseId === exercise.id,
                  )

                  return (
                    <div
                      key={exercise.id}
                      className="flex items-center justify-between gap-4 py-4"
                    >
                      <div className="min-w-0">
                        <p className="font-medium">{exercise.name}</p>
                        <p className="mt-1 text-sm text-slate-400">
                          {muscleNames(exercise) || 'Muscles not listed'}
                          {exercise.category ? ` · ${exercise.category}` : ''}
                        </p>
                        {exercise.equipment?.length > 0 && (
                          <p className="mt-1 text-xs text-slate-500">
                            Equipment: {exercise.equipment.join(', ')}
                          </p>
                        )}
                        <p className="mt-1 text-xs text-slate-500">
                          wger
                          {exercise.license_author
                            ? ` · Credit: ${exercise.license_author}`
                            : ''}
                          {exercise.license ? ` · ${exercise.license}` : ''}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => addExercise(exercise)}
                        disabled={alreadyAdded}
                        className="shrink-0 rounded-xl bg-sky-300 px-4 py-2 text-sm font-semibold text-[#101510] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-slate-500"
                      >
                        {alreadyAdded ? 'Added' : 'Add'}
                      </button>
                    </div>
                  )
                })}
              </div>
            </>
          )}

          {!searching && !error && exercises.length === 0 && (
            <p className="mt-4 text-sm text-slate-400">
              {searched
                ? 'No matching exercises found.'
                : 'Search the catalog to find exercises to add.'}
            </p>
          )}
        </div>
      </section>

      {/* Saved workouts in their own section */}
      <section className="rounded-3xl border border-white/10 bg-[#121a20] p-6 sm:p-7">
        <div>
          <p className="text-sm text-slate-400">Your reusable routines</p>
          <h2 className="mt-1 text-xl font-semibold">Saved workouts</h2>
        </div>

        {plans.length === 0 ? (
          <p className="mt-4 text-sm text-slate-400">
            No saved workouts yet. Build a workout above and choose “Save as
            workout”.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-white/10">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <p className="font-medium">{plan.name}</p>
                  <p className="text-sm text-slate-400">
                    {plan.exercises.length} exercises
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => loadPlan(plan)}
                    className="rounded-lg bg-sky-300 px-3 py-2 text-sm font-semibold text-[#101510]"
                  >
                    Load
                  </button>
                  <button
                    type="button"
                    onClick={() => deletePlan(plan.id)}
                    className="rounded-lg px-3 py-2 text-sm text-slate-400 hover:text-red-300"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Workout history */}
      <section className="rounded-3xl border border-white/10 bg-[#121a20] p-6 sm:p-7">
        <button
          type="button"
          onClick={() => setHistoryOpen((open) => !open)}
          className="flex w-full items-center justify-between text-left"
        >
          <span>
            <span className="block text-sm text-slate-400">Your progress</span>
            <span className="mt-1 block text-xl font-semibold">
              Workout history ({history.length})
            </span>
          </span>
          <span className="text-sky-300">{historyOpen ? '−' : '+'}</span>
        </button>

        {historyOpen && (
          <div className="mt-4 divide-y divide-white/10">
            {history.length === 0 ? (
              <p className="py-3 text-sm text-slate-400">
                Completed workouts will appear here. Mark at least one set
                complete, then select “Finish &amp; save”.
              </p>
            ) : (
              history.map((session) => (
                <article key={session.id} className="py-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-medium">
                        {formatDate(session.completedAt)}
                      </p>
                      <p className="mt-1 text-sm text-slate-400">
                        {session.exercises.length} exercises ·{' '}
                        {session.completedSets}/{session.totalSets} sets
                        completed ·{' '}
                        {(session.totalWeightLifted ?? 0).toLocaleString()} kg
                        lifted
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteHistoryItem(session.id)}
                      className="text-sm text-slate-500 hover:text-red-300"
                    >
                      Delete
                    </button>
                  </div>

                  <ul className="mt-3 space-y-1 text-sm text-slate-300">
                    {session.exercises.map((exercise) => (
                      <li key={exercise.id}>
                        {exercise.name} —{' '}
                        {exercise.sets.filter((set) => set.done).length}/
                        {exercise.sets.length} sets
                      </li>
                    ))}
                  </ul>
                </article>
              ))
            )}
          </div>
        )}
      </section>
    </div>
  )
}