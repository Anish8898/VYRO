import { useState } from 'react'
import Workouts from './Components/Workouts'
import Medications from './Components/Medications'
import { usePersistentState } from './hooks/usePersistentState'
import StartupAnimation from './Components/StartupAnimation'

const tabs = [
  { name: 'Home', icon: 'home' },
  { name: 'Food', icon: 'food' },
  { name: 'Workouts', icon: 'workouts' },
  { name: 'Meds', icon: 'meds' },
]

const startingMeals = [
  { name: 'Breakfast', items: [] },
  { name: 'Lunch', items: [] },
  { name: 'Dinner', items: [] },
  { name: 'Snacks', items: [] },
]

function NavIcon({ name }) {
  const shared = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
    className: 'h-5 w-5',
  }

  if (name === 'home') {
    return (
      <svg {...shared}>
        <path d="m3.5 10 8.5-7 8.5 7" />
        <path d="M5.5 9v11h13V9" />
        <path d="M9.5 20v-6h5v6" />
      </svg>
    )
  }

  if (name === 'food') {
    return (
      <svg {...shared}>
        <circle cx="12" cy="12" r="8.5" />
        <circle cx="12" cy="12" r="5.5" />
        <path d="M3 4v6M1.5 7h3M21 4v6M21 10v10" />
      </svg>
    )
  }

  if (name === 'workouts') {
    return (
      <svg {...shared}>
        <path d="M4 9v6M7 7v10M17 7v10M20 9v6" />
        <path d="M7 12h10M2.5 10v4M21.5 10v4" />
      </svg>
    )
  }

  return (
    <svg {...shared}>
      <path d="M9.2 4.5a4.4 4.4 0 0 1 6.2 0l4.1 4.1a4.4 4.4 0 0 1-6.2 6.2L9.2 10.7a4.4 4.4 0 0 1 0-6.2Z" />
      <path d="m8 8 8 8" />
      <path d="M5.1 13.3 3.5 15a4.2 4.2 0 0 0 5.9 5.9l1.7-1.6" />
    </svg>
  )
}

function dateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function dateFromKey(key) {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

function formatLongDate(key) {
  return dateFromKey(key).toLocaleDateString([], {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

function getTotals(meals) {
  return meals.reduce(
    (totals, meal) =>
      meal.items.reduce(
        (sum, item) => ({
          calories: sum.calories + (Number(item.calories) || 0),
          protein: sum.protein + (Number(item.protein) || 0),
          carbs: sum.carbs + (Number(item.carbs) || 0),
          fat: sum.fat + (Number(item.fat) || 0),
        }),
        totals,
      ),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  )
}

function getEmptyMeals() {
  return startingMeals.map((meal) => ({ ...meal, items: [] }))
}

function FoodDialog({ mealName, onClose, onSave }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState([])
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    name: '',
    calories: '',
    protein: '',
    carbs: '',
    fat: '',
    amount: '1',
    baseAmount: 1,
    unit: 'serving',
    source: 'Custom',
    sourceId: null,
  })

  const inputStyle =
    'mt-2 w-full rounded-xl border border-white/10 bg-[#0b100d] px-4 py-3 text-white outline-none focus:border-sky-300'

  const amount = Number(form.amount) || 0
  const multiplier = amount / (Number(form.baseAmount) || 1)

  function scaledValue(value) {
    const result = (Number(value) || 0) * multiplier
    return Number.isInteger(result) ? result : Number(result.toFixed(1))
  }

  async function searchFoods() {
    if (query.trim().length < 2) {
      setError('Enter at least 2 letters to search.')
      return
    }

    setSearching(true)
    setError('')
    setResults([])

    try {
      const response = await fetch(
        `http://127.0.0.1:8000/foods/search?q=${encodeURIComponent(query.trim())}`,
      )
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || 'Food search failed.')
      }

      setResults(data.foods || [])
      if (!data.foods?.length) setError('No foods found. Try another search.')
    } catch (err) {
      setError(err.message || 'Could not reach VYRO’s API.')
    } finally {
      setSearching(false)
    }
  }

  function selectFood(food) {
    const nutrients = food.nutrients || []
    const nutrientValue = (id) =>
      nutrients.find((item) => Number(item.nutrientId) === id)?.value ?? ''

    const servingAmount = Number(food.serving_size) || 100

    setForm({
      name: food.name || '',
      calories: nutrientValue(1008),
      protein: nutrientValue(1003),
      carbs: nutrientValue(1005),
      fat: nutrientValue(1004),
      amount: String(servingAmount),
      baseAmount: servingAmount,
      unit: food.serving_unit || 'g',
      source: food.source || 'USDA FoodData Central',
      sourceId: food.source_id || food.fdc_id || null,
    })
    setResults([])
    setError('')
  }

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && event.target.name === 'query') {
      event.preventDefault()
      searchFoods()
    }
  }

  function handleSubmit(event) {
    event.preventDefault()

    if (!form.name.trim()) {
      setError('Enter a food name.')
      return
    }

    if (amount <= 0) {
      setError('Serving size must be greater than zero.')
      return
    }

    onSave({
      name: form.name.trim(),
      calories: scaledValue(form.calories),
      protein: scaledValue(form.protein),
      carbs: scaledValue(form.carbs),
      fat: scaledValue(form.fat),
      serving: `${form.amount} ${form.unit}`,
      source: form.source,
      sourceId: form.sourceId,
    })
  }

  return (
    <div className="fixed inset-0 z-30 grid place-items-center overflow-y-auto bg-black/75 p-4">
      <form
        onSubmit={handleSubmit}
        onKeyDown={handleKeyDown}
        className="my-6 w-full max-w-md rounded-3xl border border-white/10 bg-[#121a20] p-6 shadow-2xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-400">Adding to {mealName}</p>
            <h2 className="text-xl font-semibold">Add a food</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-2 text-slate-400 hover:bg-white/5 hover:text-white"
          >
            Close
          </button>
        </div>

        <label className="block text-sm text-slate-300">
          Search foods
          <div className="mt-2 flex gap-2">
            <input
              name="query"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="e.g. chicken, dal, oats"
              className={inputStyle}
            />
            <button
              type="button"
              onClick={searchFoods}
              disabled={searching}
              className="shrink-0 rounded-xl bg-sky-300 px-4 font-semibold text-[#101510] disabled:opacity-50"
            >
              {searching ? '…' : 'Search'}
            </button>
          </div>
        </label>

        {error && <p className="mt-3 text-sm text-amber-300">{error}</p>}

        {results.length > 0 && (
          <div className="mt-3 max-h-44 overflow-y-auto rounded-xl border border-white/10">
            {results.map((food) => (
              <button
                key={`${food.source_id || food.fdc_id}-${food.name}-${food.data_type}`}
                type="button"
                onClick={() => selectFood(food)}
                className="block w-full border-b border-white/10 px-4 py-3 text-left last:border-0 hover:bg-white/5"
              >
                <span className="block text-sm font-medium">{food.name}</span>
                <span className="text-xs text-slate-400">
                  {food.brand || food.data_type} · {food.source}
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="my-5 border-t border-white/10" />

        <label className="mb-4 block text-sm text-slate-300">
          Food name
          <input
            required
            name="name"
            value={form.name}
            onChange={updateField}
            placeholder="Choose a result or enter your own"
            className={inputStyle}
          />
        </label>

        <label className="mb-4 block text-sm text-slate-300">
          Serving size
          <div className="mt-2 flex items-center gap-3">
            <input
              required
              min="0.1"
              step="any"
              type="number"
              name="amount"
              value={form.amount}
              onChange={updateField}
              className={inputStyle}
            />
            <span className="shrink-0 text-slate-400">{form.unit}</span>
          </div>
        </label>

        <div className="mb-5 rounded-xl border border-white/10 bg-white/5 p-4">
          <p className="text-sm text-slate-400">
            Nutrition for {form.amount || 0} {form.unit}
          </p>
          <p className="mt-1 text-xl font-semibold text-sky-300">
            {Math.round(scaledValue(form.calories))} kcal
          </p>
          <p className="mt-1 text-sm text-slate-300">
            Protein {scaledValue(form.protein)} g · Carbs{' '}
            {scaledValue(form.carbs)} g · Fat {scaledValue(form.fat)} g
          </p>
        </div>

        <p className="mb-2 text-sm text-slate-400">
          Nutrition per listed serving
        </p>

        <label className="mb-4 block text-sm text-slate-300">
          Calories
          <input
            required
            min="0"
            step="any"
            type="number"
            name="calories"
            value={form.calories}
            onChange={updateField}
            placeholder="e.g. 250"
            className={inputStyle}
          />
        </label>

        <p className="mb-2 text-sm text-slate-400">Macros in grams</p>
        <div className="mb-4 grid grid-cols-3 gap-3">
          {['protein', 'carbs', 'fat'].map((macro) => (
            <label key={macro} className="text-xs capitalize text-slate-400">
              {macro}
              <input
                min="0"
                step="any"
                type="number"
                name={macro}
                value={form[macro]}
                onChange={updateField}
                placeholder="0"
                className={inputStyle}
              />
            </label>
          ))}
        </div>

        <p className="mb-4 text-xs text-slate-500">Source: {form.source}</p>

        <button
          type="submit"
          className="w-full rounded-xl bg-sky-300 px-5 py-3 font-semibold text-[#101510] transition hover:bg-sky-200"
        >
          Add to {mealName}
        </button>
      </form>
    </div>
  )
}

function MealList({ meals, onAdd, onRemove }) {
  return (
    <div className="divide-y divide-white/10">
      {meals.map((meal) => {
        const calories = meal.items.reduce(
          (sum, item) => sum + (Number(item.calories) || 0),
          0,
        )

        return (
          <div key={meal.name} className="py-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="font-medium">{meal.name}</p>
                <p className="mt-1 text-sm text-slate-400">
                  {meal.items.length
                    ? `${meal.items.length} ${
                        meal.items.length === 1 ? 'food' : 'foods'
                      }`
                    : 'Nothing added yet'}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <span className="whitespace-nowrap text-sm text-slate-300">
                  {calories ? `${Math.round(calories)} kcal` : ''}
                </span>
                <button
                  type="button"
                  onClick={() => onAdd(meal.name)}
                  className="grid h-9 w-9 place-items-center rounded-full bg-sky-300 font-semibold text-[#101510] transition hover:scale-105"
                  aria-label={`Add food to ${meal.name}`}
                >
                  +
                </button>
              </div>
            </div>

            {meal.items.length > 0 && (
              <ul className="mt-3 space-y-2">
                {meal.items.map((item, index) => (
                  <li
                    key={`${item.name}-${index}`}
                    className="flex items-center justify-between gap-3 rounded-xl bg-white/5 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm">{item.name}</p>
                      <p className="text-xs text-slate-400">
                        {Math.round(Number(item.calories) || 0)} kcal
                        {item.serving ? ` · ${item.serving}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemove(meal.name, index)}
                      className="shrink-0 rounded-lg px-3 py-1 text-sm text-slate-400 hover:bg-red-400/10 hover:text-red-300"
                      aria-label={`Remove ${item.name} from ${meal.name}`}
                      title="Remove food"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )
      })}
    </div>
  )
}

function NutritionSummary({ totals, calorieGoal }) {
  const caloriePercent =
    calorieGoal > 0
      ? Math.min(Math.round((totals.calories / calorieGoal) * 100), 100)
      : 0

  return (
    <section className="rounded-3xl border border-white/10 bg-white/[0.045] p-6">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-sm text-slate-400">Calories</p>
          <p className="mt-1 text-3xl font-semibold">
            {Math.round(totals.calories).toLocaleString()}
            <span className="text-base font-normal text-slate-400">
              {' '}
              / {calorieGoal} kcal
            </span>
          </p>
        </div>
        <span className="text-sm text-sky-300">{caloriePercent}%</span>
      </div>

      <div className="mt-5 h-2 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-sky-300 transition-all duration-500"
          style={{ width: `${caloriePercent}%` }}
        />
      </div>

      <div className="mt-6 grid grid-cols-3 divide-x divide-white/10 text-center">
        {[
          ['Protein', totals.protein],
          ['Carbs', totals.carbs],
          ['Fat', totals.fat],
        ].map(([label, value]) => (
          <div key={label}>
            <p className="text-xs text-slate-400">{label}</p>
            <p className="mt-1 font-semibold">{Math.round(value)} g</p>
          </div>
        ))}
      </div>
    </section>
  )
}

function ProfileDialog({ profile, setProfile, onClose }) {
  function changePhoto(event) {
    const file = event.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      window.alert('Choose an image file.')
      return
    }

    const imageUrl = URL.createObjectURL(file)
    const image = new Image()

    image.onload = () => {
      const maxSize = 512
      const scale = Math.min(1, maxSize / Math.max(image.width, image.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(image.width * scale)
      canvas.height = Math.round(image.height * scale)
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height)

      setProfile((current) => ({
        ...current,
        photo: canvas.toDataURL('image/jpeg', 0.78),
      }))

      URL.revokeObjectURL(imageUrl)
    }

    image.onerror = () => {
      URL.revokeObjectURL(imageUrl)
      window.alert('Could not open that image. Try another photo.')
    }

    image.src = imageUrl
    event.target.value = ''
  }

  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-black/75 p-4">
      <section className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#121a20] p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-400">Your account</p>
            <h2 className="text-xl font-semibold">Profile</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-2 text-slate-400 hover:bg-white/5 hover:text-white"
          >
            Close
          </button>
        </div>

        <div className="mt-6 flex flex-col items-center">
          {profile.photo ? (
            <img
              src={profile.photo}
              alt="Your profile"
              className="h-24 w-24 rounded-full border border-white/10 object-cover"
            />
          ) : (
            <div className="grid h-24 w-24 place-items-center rounded-full border border-white/10 bg-white/5 text-3xl text-sky-300">
              {(profile.name || 'V').trim().charAt(0).toUpperCase()}
            </div>
          )}

          <label className="mt-4 cursor-pointer rounded-xl border border-sky-300/30 px-4 py-2 text-sm font-medium text-sky-300 hover:bg-sky-300/10">
            Choose profile photo
            <input
              type="file"
              accept="image/*"
              onChange={changePhoto}
              className="sr-only"
            />
          </label>

          {profile.photo && (
            <button
              type="button"
              onClick={() =>
                setProfile((current) => ({ ...current, photo: '' }))
              }
              className="mt-2 text-sm text-slate-400 hover:text-red-300"
            >
              Remove photo
            </button>
          )}
        </div>

        <label className="mt-6 block text-sm text-slate-300">
          Name
          <input
            value={profile.name}
            onChange={(event) =>
              setProfile((current) => ({
                ...current,
                name: event.target.value,
              }))
            }
            placeholder="Your name"
            className="mt-2 w-full rounded-xl border border-white/10 bg-[#0b1015] px-4 py-3 text-white outline-none focus:border-sky-300"
          />
        </label>
      </section>
    </div>
  )
}

export default function App() {
  const todayKey = dateKey(new Date())

  const [activeTab, setActiveTab] = useState('Home')
  const [selectedDate, setSelectedDate] = useState(todayKey)
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const today = new Date()
    return new Date(today.getFullYear(), today.getMonth(), 1)
  })

  const [legacyMeals, setLegacyMeals] = usePersistentState(
    'vyro-meals',
    startingMeals,
  )
  const [dailyLogs, setDailyLogs] = usePersistentState('vyro-daily-food-logs', {})
  const [savedMeals, setSavedMeals] = usePersistentState('vyro-saved-meals', [])
  const [calorieGoal, setCalorieGoal] = usePersistentState(
    'vyro-calorie-goal',
    2200,
  )
  const [workoutHistory] = usePersistentState('vyro-workout-history', [])
  const [profile, setProfile] = usePersistentState('vyro-profile', {
    name: '',
    photo: '',
  })

  const [mealForDialog, setMealForDialog] = useState(null)
  const [profileOpen, setProfileOpen] = useState(false)

  const displayMeals =
    dailyLogs[selectedDate] ??
    (selectedDate === todayKey ? legacyMeals : getEmptyMeals())

  const totals = getTotals(displayMeals)

  const selectedDateWorkouts = workoutHistory.filter(
    (session) => dateKey(new Date(session.completedAt)) === selectedDate,
  )

  const year = calendarMonth.getFullYear()
  const month = calendarMonth.getMonth()
  const monthName = calendarMonth.toLocaleDateString([], {
    month: 'long',
    year: 'numeric',
  })
  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const calendarCells = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ]
  while (calendarCells.length % 7 !== 0) calendarCells.push(null)

  function updateDayMeals(updater) {
    const baseMeals =
      dailyLogs[selectedDate] ??
      (selectedDate === todayKey ? legacyMeals : getEmptyMeals())
    const nextMeals =
      typeof updater === 'function' ? updater(baseMeals) : updater

    setDailyLogs((current) => ({ ...current, [selectedDate]: nextMeals }))

    if (selectedDate === todayKey) {
      setLegacyMeals(nextMeals)
    }
  }

  function addFood(food) {
    updateDayMeals((currentMeals) =>
      currentMeals.map((meal) =>
        meal.name === mealForDialog
          ? { ...meal, items: [...meal.items, food] }
          : meal,
      ),
    )
    setMealForDialog(null)
  }

  function removeFood(mealName, itemIndex) {
    updateDayMeals((currentMeals) =>
      currentMeals.map((meal) =>
        meal.name === mealName
          ? {
              ...meal,
              items: meal.items.filter((_, index) => index !== itemIndex),
            }
          : meal,
      ),
    )
  }

  function saveMeal(mealName) {
    const meal = displayMeals.find((item) => item.name === mealName)

    if (!meal || meal.items.length === 0) {
      window.alert('Add at least one food before saving this meal.')
      return
    }

    const name = window.prompt('Name this saved meal:', `${mealName} meal`)
    if (!name?.trim()) return

    setSavedMeals((current) => [
      ...current,
      {
        id: Date.now().toString(),
        name: name.trim(),
        items: meal.items.map((item) => ({ ...item })),
      },
    ])
  }

  function loadSavedMeal(savedMeal, targetMealName) {
    updateDayMeals((currentMeals) =>
      currentMeals.map((meal) =>
        meal.name === targetMealName
          ? {
              ...meal,
              items: [
                ...meal.items,
                ...savedMeal.items.map((item) => ({ ...item })),
              ],
            }
          : meal,
      ),
    )
  }

  function changeMonth(amount) {
    setCalendarMonth((current) =>
      new Date(current.getFullYear(), current.getMonth() + amount, 1),
    )
  }

  function selectCalendarDay(day) {
    if (!day) return
    const key = dateKey(new Date(year, month, day))
    setSelectedDate(key)
    setActiveTab('Day')
  }

  function renderCalendar() {
    return (
      <section className="mx-auto w-full max-w-3xl rounded-3xl border border-white/10 bg-white/[0.045] p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-slate-400">Your month</p>
            <h2 className="mt-0.5 text-lg font-semibold">{monthName}</h2>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => changeMonth(-1)}
              className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-slate-300 transition hover:bg-white/10"
              aria-label="Previous month"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => changeMonth(1)}
              className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 text-slate-300 transition hover:bg-white/10"
              aria-label="Next month"
            >
              ›
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[10px] text-slate-500 sm:gap-1.5 sm:text-xs">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
            <div key={day} className="py-1 font-medium">
              {day}
            </div>
          ))}

          {calendarCells.map((day, index) => {
            if (!day) return <div key={`blank-${index}`} />

            const key = dateKey(new Date(year, month, day))
            const isSelected = selectedDate === key
            const isToday = todayKey === key
            const hasFood = Boolean(
              dailyLogs[key]?.some((meal) => meal.items.length),
            )
            const hasWorkout = workoutHistory.some(
              (session) => dateKey(new Date(session.completedAt)) === key,
            )

            return (
              <button
                key={key}
                type="button"
                onClick={() => selectCalendarDay(day)}
                aria-label={`${formatLongDate(key)}${hasFood ? ', food logged' : ''}${hasWorkout ? ', workout logged' : ''}`}
                className={`relative grid h-8 place-items-center rounded-lg text-xs transition duration-200 hover:bg-white/10 sm:h-9 sm:text-sm ${
                  isSelected
                    ? 'bg-sky-300 font-semibold text-[#101510]'
                    : isToday
                      ? 'border border-sky-300/50 text-sky-200'
                      : 'text-slate-300'
                }`}
              >
                {day}
                {(hasFood || hasWorkout) && (
                  <span className="absolute bottom-0.5 flex gap-0.5">
                    {hasFood && (
                      <span
                        className={`h-1 w-1 rounded-full ${isSelected ? 'bg-[#101510]' : 'bg-sky-300'}`}
                      />
                    )}
                    {hasWorkout && (
                      <span
                        className={`h-1 w-1 rounded-full ${isSelected ? 'bg-[#101510]/60' : 'bg-violet-300'}`}
                      />
                    )}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        <p className="mt-2 text-[10px] text-slate-500 sm:text-xs">
          Select a date to view its details.
        </p>
      </section>
    )
  }

  function renderMealsSection(title = 'Meals') {
    return (
      <section className="rounded-3xl border border-white/10 bg-white/[0.045] px-6">
        <div className="flex items-center justify-between py-5">
          <div>
            <p className="text-sm text-slate-400">{formatLongDate(selectedDate)}</p>
            <h2 className="mt-1 text-lg font-semibold">{title}</h2>
          </div>
          <button
            type="button"
            onClick={() => setMealForDialog('Breakfast')}
            className="rounded-xl px-3 py-2 text-sm font-medium text-sky-300 transition hover:bg-sky-300/10"
          >
            Add food +
          </button>
        </div>
        <MealList
          meals={displayMeals}
          onAdd={setMealForDialog}
          onRemove={removeFood}
        />
      </section>
    )
  }

  return (
    <main className="relative min-h-screen overflow-hidden px-4 pb-28 text-slate-100 sm:px-8">
      <StartupAnimation />

      <div className="pointer-events-none fixed inset-0 -z-10 bg-[#0b1015]" />

      <div className="mx-auto max-w-5xl">
        <header className="flex items-center justify-between py-3">
          <button
            type="button"
            onClick={() => setActiveTab('Home')}
            className="text-base font-bold tracking-[0.2em] text-sky-300 transition hover:scale-[1.03]"
          >
            VYRO
          </button>

          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            className="group flex items-center gap-2 rounded-full border border-white/10 bg-white/5 py-1 pl-1 pr-3 transition hover:border-sky-300/40 hover:bg-white/10"
          >
            {profile.photo ? (
              <img
                src={profile.photo}
                alt=""
                className="h-7 w-7 rounded-full object-cover"
              />
            ) : (
              <span className="grid h-7 w-7 place-items-center rounded-full bg-sky-300/15 text-xs font-semibold text-sky-300">
                {(profile.name || 'P').trim().charAt(0).toUpperCase()}
              </span>
            )}
            <span className="text-xs text-slate-300 group-hover:text-white">
              {profile.name || 'Profile'}
            </span>
          </button>
        </header>

        {activeTab !== 'Home' && (
          <section className="mb-4">
            <h1 className="text-2xl font-semibold tracking-tight">
              {activeTab === 'Day' ? formatLongDate(selectedDate) : activeTab}
            </h1>
          </section>
        )}

        {activeTab === 'Home' && (
          <div className="space-y-4">
            {renderCalendar()}

            <div className="mx-auto w-full max-w-3xl space-y-4">
              <NutritionSummary totals={totals} calorieGoal={calorieGoal} />

              <section className="rounded-3xl border border-white/10 bg-white/[0.045] p-5">
                <div className="flex justify-between text-sm text-slate-400">
                  <span>Daily calorie goal</span>
                  <span>{calorieGoal} kcal</span>
                </div>
                <input
                  type="range"
                  min="1200"
                  max="4000"
                  step="50"
                  value={calorieGoal}
                  onChange={(event) =>
                    setCalorieGoal(Number(event.target.value))
                  }
                  className="mt-3 w-full accent-sky-300"
                  aria-label="Daily calorie goal"
                />
              </section>
            </div>

            <section className="mx-auto w-full max-w-3xl rounded-3xl border border-white/10 bg-white/[0.045] p-5">
              <p className="text-sm text-slate-400">Ready when you are</p>
              <h2 className="mt-1 text-lg font-semibold">Move your way</h2>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('Workouts')}
                  className="rounded-2xl bg-sky-300 px-5 py-3 font-semibold text-[#101510] transition hover:-translate-y-0.5 hover:bg-sky-200"
                >
                  Start a workout
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('Workouts')}
                  className="rounded-2xl border border-white/10 bg-white/5 px-5 py-3 font-medium transition hover:-translate-y-0.5 hover:bg-white/10"
                >
                  Open workout planner
                </button>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'Day' && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={() => setActiveTab('Home')}
              className="rounded-xl border border-white/10 px-4 py-2 text-sm text-slate-300 transition hover:bg-white/5"
            >
              ← Back to calendar
            </button>

            <NutritionSummary totals={totals} calorieGoal={calorieGoal} />
            {renderMealsSection('Food intake')}

            <section className="rounded-3xl border border-white/10 bg-white/[0.045] p-6">
              <p className="text-sm text-slate-400">Movement</p>
              <h2 className="mt-1 text-xl font-semibold">Workouts</h2>

              {selectedDateWorkouts.length === 0 ? (
                <p className="mt-4 text-sm text-slate-400">
                  No completed workouts saved for this day.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-white/10">
                  {selectedDateWorkouts.map((session) => (
                    <article key={session.id} className="py-4 first:pt-0">
                      <p className="font-medium">
                        {new Date(session.completedAt).toLocaleTimeString([], {
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </p>
                      <p className="mt-1 text-sm text-slate-400">
                        {session.exercises.length} exercises ·{' '}
                        {session.completedSets}/{session.totalSets} sets ·{' '}
                        {(session.totalWeightLifted ?? 0).toLocaleString()} kg
                        lifted
                      </p>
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
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === 'Food' && (
          <div className="space-y-4">
            <NutritionSummary totals={totals} calorieGoal={calorieGoal} />

            <section className="rounded-3xl border border-white/10 bg-white/[0.045] p-5">
              <div className="flex justify-between text-sm text-slate-400">
                <span>Daily calorie goal</span>
                <span>{calorieGoal} kcal</span>
              </div>
              <input
                type="range"
                min="1200"
                max="4000"
                step="50"
                value={calorieGoal}
                onChange={(event) =>
                  setCalorieGoal(Number(event.target.value))
                }
                className="mt-3 w-full accent-sky-300"
                aria-label="Daily calorie goal"
              />
            </section>

            {renderMealsSection('Meals')}

            <section className="rounded-3xl border border-white/10 bg-white/[0.045] p-6">
              <h2 className="text-lg font-semibold">Saved meals</h2>
              <p className="mt-1 text-sm text-slate-400">
                Save a meal to reuse its foods later.
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                {displayMeals.map((meal) => (
                  <button
                    key={meal.name}
                    type="button"
                    onClick={() => saveMeal(meal.name)}
                    disabled={meal.items.length === 0}
                    className="rounded-xl border border-white/10 px-3 py-2 text-sm text-sky-300 transition hover:bg-sky-300/10 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Save {meal.name}
                  </button>
                ))}
              </div>

              <div className="mt-5 space-y-3">
                {savedMeals.length === 0 ? (
                  <p className="text-sm text-slate-400">No saved meals yet.</p>
                ) : (
                  savedMeals.map((savedMeal) => (
                    <div
                      key={savedMeal.id}
                      className="rounded-2xl border border-white/10 bg-white/5 p-4"
                    >
                      <p className="font-medium">{savedMeal.name}</p>
                      <p className="mt-1 text-sm text-slate-400">
                        {savedMeal.items.map((item) => item.name).join(', ')}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {displayMeals.map((meal) => (
                          <button
                            key={meal.name}
                            type="button"
                            onClick={() => loadSavedMeal(savedMeal, meal.name)}
                            className="rounded-lg bg-sky-300 px-3 py-2 text-sm font-medium text-[#101510] transition hover:bg-sky-200"
                          >
                            Add to {meal.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'Workouts' && <Workouts />}
        {activeTab === 'Meds' && <Medications />}

        <nav className="fixed inset-x-0 bottom-0 z-20 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
          <div className="mx-auto flex max-w-xl items-center justify-around gap-1 rounded-full border border-white/15 bg-[#171c20] p-1.5 shadow-lg shadow-black/30">
            {tabs.map((tab) => {
              const isActive =
                activeTab === tab.name ||
                (activeTab === 'Day' && tab.name === 'Home')

              return (
                <button
                  key={tab.name}
                  type="button"
                  onClick={() => setActiveTab(tab.name)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-full px-2 py-2.5 transition-colors duration-200 sm:py-3 ${
                    isActive
                      ? 'bg-[#080b0e] text-sky-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <NavIcon name={tab.icon} />
                  <span className="text-[11px] font-medium sm:text-xs">
                    {tab.name}
                  </span>
                </button>
              )
            })}
          </div>
        </nav>
      </div>

      {mealForDialog && (
        <FoodDialog
          mealName={mealForDialog}
          onClose={() => setMealForDialog(null)}
          onSave={addFood}
        />
      )}

      {profileOpen && (
        <ProfileDialog
          profile={profile}
          setProfile={setProfile}
          onClose={() => setProfileOpen(false)}
        />
      )}
    </main>
  )
}