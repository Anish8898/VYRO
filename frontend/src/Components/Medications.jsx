import { useState } from 'react'
import { usePersistentState } from '../hooks/usePersistentState'

const inputStyle =
  'mt-2 w-full rounded-xl border border-white/10 bg-[#0b100d] px-4 py-3 text-white outline-none focus:border-lime-300'

export default function Medications() {
  const [medications, setMedications] = usePersistentState(
    'vyro-medications',
    [
      {
        id: 1,
        name: 'Vitamin D3',
        dose: '1000 IU',
        schedule: 'Daily',
        time: '8:00 AM',
      },
    ],
  )

  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({
    name: '',
    dose: '',
    schedule: 'Daily',
    time: '',
  })

  function updateField(event) {
    setForm({ ...form, [event.target.name]: event.target.value })
  }

  function addMedication(event) {
    event.preventDefault()

    setMedications((current) => [
      ...current,
      { id: Date.now(), ...form },
    ])

    setForm({ name: '', dose: '', schedule: 'Daily', time: '' })
    setShowForm(false)
  }

  return (
    <div className="space-y-5">
      <section className="rounded-3xl border border-white/10 bg-[#121a15] p-6">
        <h2 className="text-xl font-semibold">Your medications</h2>
        <p className="mt-2 text-sm text-slate-400">
          Keep your medication routine in one place.
        </p>

        <div className="mt-5 space-y-3">
          {medications.map((medication) => (
            <article
              key={medication.id}
              className="rounded-2xl border border-white/10 p-4"
            >
              <h3 className="font-medium">{medication.name}</h3>
              <p className="mt-1 text-sm text-slate-400">
                {medication.dose} · {medication.schedule}
              </p>
              {medication.time && (
                <p className="mt-2 text-sm text-lime-300">
                  Reminder: {medication.time}
                </p>
              )}
            </article>
          ))}
        </div>

        <button
          onClick={() => setShowForm(!showForm)}
          className="mt-5 w-full rounded-2xl bg-lime-300 px-5 py-4 font-semibold text-[#101510]"
        >
          {showForm ? 'Cancel' : 'Add medication'}
        </button>
      </section>

      {showForm && (
        <form
          onSubmit={addMedication}
          className="rounded-3xl border border-white/10 bg-[#121a15] p-6"
        >
          <h2 className="mb-5 text-lg font-semibold">
            Enter details manually
          </h2>

          <label className="mb-4 block text-sm text-slate-300">
            Medication name
            <input
              required
              name="name"
              value={form.name}
              onChange={updateField}
              placeholder="e.g. Vitamin D3"
              className={inputStyle}
            />
          </label>

          <label className="mb-4 block text-sm text-slate-300">
            Dose
            <input
              required
              name="dose"
              value={form.dose}
              onChange={updateField}
              placeholder="e.g. 1000 IU"
              className={inputStyle}
            />
          </label>

          <label className="mb-4 block text-sm text-slate-300">
            Schedule
            <select
              name="schedule"
              value={form.schedule}
              onChange={updateField}
              className={inputStyle}
            >
              <option>Daily</option>
              <option>Twice daily</option>
              <option>Weekly</option>
              <option>As needed</option>
            </select>
          </label>

          <label className="mb-5 block text-sm text-slate-300">
            Reminder time (optional)
            <input
              type="time"
              name="time"
              value={form.time}
              onChange={updateField}
              className={inputStyle}
            />
          </label>

          <button className="w-full rounded-2xl bg-lime-300 px-5 py-4 font-semibold text-[#101510]">
            Save medication
          </button>
        </form>
      )}

      <section className="rounded-3xl border border-white/10 bg-[#121a15] p-6">
        <h2 className="text-lg font-semibold">Add from a label</h2>
        <p className="mt-2 text-sm text-slate-400">
          Label scanning will be added later. For now, enter medication
          details manually.
        </p>
      </section>
    </div>
  )
}