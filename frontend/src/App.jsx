import { useState } from 'react'
import Workouts from './Components/Workouts'
import Medications from './Components/Medications'
import { usePersistentState } from './hooks/usePersistentState'
const tabs = ['Home', 'Food', 'Workouts', 'Meds']

const week = [
  { day: 'Mon', date: 7, workout: true },
  { day: 'Tue', date: 8, workout: false },
  { day: 'Wed', date: 9, workout: true },
  { day: 'Thu', date: 10, workout: true },
  { day: 'Fri', date: 11, workout: false },
  { day: 'Sat', date: 12, workout: false },
  { day: 'Sun', date: 13, workout: false },
]

const weekCalories = [980, 1420, 1300, 1650, 920, 0, 0]

const startingMeals = [
  {
    name: 'Breakfast',
    items: [{ name: 'Greek yogurt, berries', calories: 420, protein: 24, carbs: 45, fat: 8 }],
  },
  {
    name: 'Lunch',
    items: [{ name: 'Chicken rice bowl', calories: 480, protein: 38, carbs: 52, fat: 11 }],
  },
  {
    name: 'Dinner',
    items: [{ name: 'Salmon and potatoes', calories: 550, protein: 34, carbs: 48, fat: 22 }],
  },
  {
    name: 'Snacks',
    items: [{ name: 'Apple and almonds', calories: 200, protein: 5, carbs: 23, fat: 11 }],
  },
]

function getTotals(meals) {
  return meals.reduce(
    (totals, meal) =>
      meal.items.reduce(
        (sum, item) => ({
          calories: sum.calories + item.calories,
          protein: sum.protein + item.protein,
          carbs: sum.carbs + item.carbs,
          fat: sum.fat + item.fat,
        }),
        totals,
      ),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  )
}

function FoodDialog({ mealName, onClose, onSave }) {
  const [form, setForm] = useState({
    name: '',
    calories: '',
    protein: '',
    carbs: '',
    fat: '',
  })

  function updateField(event) {
    setForm({ ...form, [event.target.name]: event.target.value })
  }

  function handleSubmit(event) {
    event.preventDefault()
    onSave({
      name: form.name,
      calories: Number(form.calories) || 0,
      protein: Number(form.protein) || 0,
      carbs: Number(form.carbs) || 0,
      fat: Number(form.fat) || 0,
    })
  }

  const inputStyle =
    'mt-2 w-full rounded-xl border border-white/10 bg-[#0b100d] px-4 py-3 text-white outline-none focus:border-lime-300'

  return (
    <div className="fixed inset-0 z-20 grid place-items-center bg-black/70 p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-3xl border border-white/10 bg-[#121a15] p-6"
      >
        <div className="mb-5 flex items-center justify-between">
          <div>
            <p className="text-sm text-slate-400">Adding to {mealName}</p>
            <h2 className="text-xl font-semibold">Add a food</h2>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400">
            Close
          </button>
        </div>

        <label className="mb-4 block text-sm text-slate-300">
          Food name
          <input
            required
            name="name"
            value={form.name}
            onChange={updateField}
            placeholder="e.g. Oatmeal"
            className={inputStyle}
          />
        </label>

        <label className="mb-4 block text-sm text-slate-300">
          Calories
          <input
            required
            min="0"
            type="number"
            name="calories"
            value={form.calories}
            onChange={updateField}
            placeholder="e.g. 250"
            className={inputStyle}
          />
        </label>

        <p className="mb-2 text-sm text-slate-400">Macros in grams</p>
        <div className="mb-6 grid grid-cols-3 gap-3">
          {['protein', 'carbs', 'fat'].map((macro) => (
            <label key={macro} className="text-xs capitalize text-slate-400">
              {macro}
              <input
                min="0"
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

        <button className="w-full rounded-xl bg-lime-300 px-5 py-3 font-semibold text-[#101510]">
          Add to {mealName}
        </button>
      </form>
    </div>
  )
}

function MealList({ meals, onAdd }) {
  return (
    <div className="divide-y divide-white/10">
      {meals.map((meal) => {
        const calories = meal.items.reduce((sum, item) => sum + item.calories, 0)

        return (
          <div key={meal.name} className="flex items-center justify-between gap-4 py-4">
            <div>
              <p className="font-medium">{meal.name}</p>
              <p className="mt-1 text-sm text-slate-400">
                {meal.items.length
                  ? meal.items.map((item) => item.name).join(', ')
                  : 'Nothing added yet'}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <span className="whitespace-nowrap text-sm text-slate-300">
                {calories ? `${calories} kcal` : ''}
              </span>
              <button
                onClick={() => onAdd(meal.name)}
                className="grid h-9 w-9 place-items-center rounded-full bg-lime-300 font-semibold text-[#101510]"
                aria-label={`Add food to ${meal.name}`}
              >
                +
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

export default function App() {
  const [activeTab, setActiveTab] = useState('Home')
  const [selectedDay, setSelectedDay] = useState(10)
 const [meals, setMeals] = usePersistentState('vyro-meals', startingMeals)
  const [mealForDialog, setMealForDialog] = useState(null)

  const totals = getTotals(meals)
  const calorieGoal = 2200
  const caloriePercent = Math.min(
    Math.round((totals.calories / calorieGoal) * 100),
    100,
  )

  function addFood(food) {
    setMeals((currentMeals) =>
      currentMeals.map((meal) =>
        meal.name === mealForDialog
          ? { ...meal, items: [...meal.items, food] }
          : meal,
      ),
    )
    setMealForDialog(null)
  }

  return (
    <main className="min-h-screen bg-[#0b100d] px-4 pb-28 text-slate-100 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center justify-between py-6">
          <button
            onClick={() => setActiveTab('Home')}
            className="text-xl font-bold tracking-[0.2em] text-lime-300"
          >
            VYRO
          </button>
          <button className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-300">
            Profile
          </button>
        </header>

        <section className="mb-8">
          <p className="text-sm text-slate-400">
            {activeTab === 'Home'
              ? `Thursday, December ${selectedDay}`
              : 'Your daily health, in one place'}
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">
            {activeTab === 'Home' ? 'Your day' : activeTab}
          </h1>
        </section>

        {activeTab === 'Home' && (
          <>
            <section className="rounded-3xl border border-white/10 bg-[#121a15] p-5 sm:p-7">
              <div className="mb-5 flex items-center justify-between">
                <h2 className="text-lg font-semibold">December 2026</h2>
                <span className="text-sm text-slate-400">This week</span>
              </div>
              <div className="grid grid-cols-7 gap-2">
                {week.map(({ day, date, workout }) => (
                  <button
                    key={date}
                    onClick={() => setSelectedDay(date)}
                    className={`flex flex-col items-center gap-2 rounded-2xl py-3 ${
                      selectedDay === date
                        ? 'bg-lime-300 text-[#101510]'
                        : 'text-slate-400 hover:bg-white/5'
                    }`}
                  >
                    <span className="text-xs">{day}</span>
                    <span className="font-semibold">{date}</span>
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        workout ? 'bg-lime-400' : 'bg-transparent'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </section>

            <div className="mt-5 grid gap-5 lg:grid-cols-2">
              <section className="rounded-3xl border border-white/10 bg-[#121a15] p-6">
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-sm text-slate-400">Calories</p>
                    <p className="mt-1 text-3xl font-semibold">
                      {totals.calories.toLocaleString()}
                      <span className="text-base font-normal text-slate-400">
                        {' '}
                        / {calorieGoal} kcal
                      </span>
                    </p>
                  </div>
                  <span className="text-sm text-lime-300">{caloriePercent}%</span>
                </div>

                <div className="mt-5 h-2 rounded-full bg-white/10">
                  <div
                    className="h-2 rounded-full bg-lime-300"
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
                      <p className="mt-1 font-semibold">{value} g</p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="rounded-3xl border border-white/10 bg-[#121a15] px-6">
                <div className="flex items-center justify-between py-5">
                  <h2 className="text-lg font-semibold">Today’s meals</h2>
                  <button
                    onClick={() => {
                      setActiveTab('Food')
                      setMealForDialog('Breakfast')
                    }}
                    className="text-sm text-lime-300"
                  >
                    Add food +
                  </button>
                </div>
                <MealList meals={meals} onAdd={setMealForDialog} />
              </section>
            </div>

            <section className="mt-5 rounded-3xl border border-white/10 bg-[#121a15] p-6">
              <h2 className="text-lg font-semibold">Move your way</h2>
              <p className="mt-1 text-sm text-slate-400">Ready when you are.</p>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <button
                  onClick={() => setActiveTab('Workouts')}
                  className="rounded-2xl bg-lime-300 px-5 py-4 font-semibold text-[#101510]"
                >
                  Start empty workout
                </button>
                <button
                  onClick={() => setActiveTab('Workouts')}
                  className="rounded-2xl border border-white/10 bg-white/5 px-5 py-4 font-medium"
                >
                  Choose a saved workout
                </button>
              </div>
            </section>
          </>
        )}

        {activeTab === 'Food' && (
          <>
            <section className="rounded-3xl border border-white/10 bg-[#121a15] p-6">
              <div className="mb-5 flex items-center justify-between">
                <div>
                  <p className="text-sm text-slate-400">This week</p>
                  <h2 className="mt-1 text-2xl font-semibold">Calories</h2>
                </div>
                <p className="text-xl font-semibold">
                  {totals.calories.toLocaleString()} kcal
                </p>
              </div>

              <div className="flex h-40 items-end justify-between gap-3">
                {weekCalories.map((value, index) => (
                  <div
                    key={index}
                    className="flex h-full flex-1 flex-col items-center justify-end gap-2"
                  >
                    <div
                      className={`w-full max-w-10 rounded-t-lg ${
                        index === 3 ? 'bg-lime-300' : 'bg-emerald-900'
                      }`}
                      style={{
                        height: `${Math.max((value / calorieGoal) * 125, 4)}px`,
                      }}
                    />
                    <span className="text-xs text-slate-400">
                      {week[index].day}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="mt-5 rounded-3xl border border-white/10 bg-[#121a15] px-6">
              <div className="flex items-center justify-between py-5">
                <h2 className="text-lg font-semibold">Meals</h2>
                <button
                  onClick={() => setMealForDialog('Breakfast')}
                  className="text-sm text-lime-300"
                >
                  Add food +
                </button>
              </div>
              <MealList meals={meals} onAdd={setMealForDialog} />
            </section>
          </>
        )}

        {activeTab === 'Workouts' && <Workouts />}

        {activeTab === 'Meds' && <Medications />}
          <section className="rounded-3xl border border-white/10 bg-[#121a15] p-6">
            <h2 className="text-xl font-semibold">Medications</h2>
            <p className="mt-2 text-sm text-slate-400">
              Medication tracking is the next screen we’ll build.
            </p>
            <button className="mt-6 w-full rounded-2xl border border-white/10 bg-white/5 px-5 py-4 font-medium">
              Add a medication
            </button>
          </section>
        

        <nav className="fixed inset-x-0 bottom-0 z-10 border-t border-white/10 bg-[#0b100d]/95 px-3 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-lg justify-around">
            {tabs.map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-3 py-2 text-sm ${
                  activeTab === tab
                    ? 'font-semibold text-lime-300'
                    : 'text-slate-400'
                }`}
              >
                {tab}
              </button>
            ))}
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
    </main>
  )
}