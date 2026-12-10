import { useState } from 'react'

const week = [
  { day: 'Mon', date: 7, workout: true },
  { day: 'Tue', date: 8, workout: false },
  { day: 'Wed', date: 9, workout: true },
  { day: 'Thu', date: 10, workout: true },
  { day: 'Fri', date: 11, workout: false },
  { day: 'Sat', date: 12, workout: false },
  { day: 'Sun', date: 13, workout: false },
]

const meals = [
  { name: 'Breakfast', detail: 'Greek yogurt, berries', calories: 420 },
  { name: 'Lunch', detail: 'Add what you ate', calories: null },
  { name: 'Dinner', detail: 'Add what you ate', calories: null },
  { name: 'Snacks', detail: 'Add a snack', calories: null },
]

export default function App() {
  const [selectedDay, setSelectedDay] = useState(10)

  return (
    <main className="min-h-screen bg-[#0b100d] px-4 pb-28 text-slate-100 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="flex items-center justify-between py-6">
          <span className="text-xl font-bold tracking-[0.2em] text-lime-300">VYRO</span>
          <button className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-300">
            Profile
          </button>
        </header>

        <section className="mb-8">
          <p className="text-sm text-slate-400">Thursday, December {selectedDay}</p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">Your day</h1>
        </section>

        <section className="rounded-3xl border border-white/10 bg-[#121a15] p-5 sm:p-7">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-lg font-semibold">December 2026</h2>
            <button className="text-sm text-slate-400">View month <span aria-hidden="true">↗</span></button>
          </div>

          <div className="grid grid-cols-7 gap-2">
            {week.map(({ day, date, workout }) => (
              <button
                key={date}
                onClick={() => setSelectedDay(date)}
                className={`flex flex-col items-center gap-2 rounded-2xl py-3 ${
                  selectedDay === date ? 'bg-lime-300 text-[#101510]' : 'text-slate-400 hover:bg-white/5'
                }`}
              >
                <span className="text-xs">{day}</span>
                <span className="font-semibold">{date}</span>
                <span className={`h-1.5 w-1.5 rounded-full ${workout ? 'bg-lime-400' : 'bg-transparent'}`} />
              </button>
            ))}
          </div>
        </section>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <section className="rounded-3xl border border-white/10 bg-[#121a15] p-6">
            <div className="flex items-end justify-between">
              <div>
                <p className="text-sm text-slate-400">Calories</p>
                <p className="mt-1 text-3xl font-semibold">1,650 <span className="text-base font-normal text-slate-400">/ 2,200 kcal</span></p>
              </div>
              <span className="text-sm text-lime-300">75%</span>
            </div>
            <div className="mt-5 h-2 rounded-full bg-white/10">
              <div className="h-2 w-3/4 rounded-full bg-lime-300" />
            </div>

            <div className="mt-6 grid grid-cols-3 divide-x divide-white/10 text-center">
              <div><p className="text-xs text-slate-400">Protein</p><p className="mt-1 font-semibold">92 g</p></div>
              <div><p className="text-xs text-slate-400">Carbs</p><p className="mt-1 font-semibold">168 g</p></div>
              <div><p className="text-xs text-slate-400">Fat</p><p className="mt-1 font-semibold">54 g</p></div>
            </div>
          </section>

          <section className="rounded-3xl border border-white/10 bg-[#121a15] p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">Today’s meals</h2>
              <button className="text-sm text-lime-300">Add food +</button>
            </div>
            <div className="divide-y divide-white/10">
              {meals.map((meal) => (
                <div key={meal.name} className="flex items-center justify-between py-3">
                  <div>
                    <p className="font-medium">{meal.name}</p>
                    <p className="mt-1 text-sm text-slate-400">{meal.detail}</p>
                  </div>
                  <span className="text-sm text-slate-300">
                    {meal.calories ? `${meal.calories} kcal` : '+'}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        <section className="mt-5 rounded-3xl border border-white/10 bg-[#121a15] p-6">
          <h2 className="text-lg font-semibold">Move your way</h2>
          <p className="mt-1 text-sm text-slate-400">Ready when you are.</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <button className="rounded-2xl bg-lime-300 px-5 py-4 font-semibold text-[#101510]">
              Start empty workout
            </button>
            <button className="rounded-2xl border border-white/10 bg-white/5 px-5 py-4 font-medium">
              Choose a saved workout
            </button>
          </div>
        </section>

        <nav className="fixed inset-x-0 bottom-0 border-t border-white/10 bg-[#0b100d]/95 px-3 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-lg justify-around text-sm">
            {['Home', 'Food', 'Workouts', 'Meds'].map((tab) => (
              <button
                key={tab}
                className={tab === 'Home' ? 'font-semibold text-lime-300' : 'text-slate-400'}
              >
                {tab}
              </button>
            ))}
          </div>
        </nav>
      </div>
    </main>
  )
}