import { useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import { usePersistentState } from '../hooks/usePersistentState'

const inputStyle =
  'mt-2 w-full rounded-xl border border-white/10 bg-[#0b1015] px-4 py-3 text-white outline-none focus:border-sky-300'

const cardStyle = 'rounded-3xl border border-white/10 bg-[#121a20] p-5 sm:p-6'

const weekdays = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]

const weekdayNumbers = {
  Sunday: 1,
  Monday: 2,
  Tuesday: 3,
  Wednesday: 4,
  Thursday: 5,
  Friday: 6,
  Saturday: 7,
}

function getLocalDateKey(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getDoseTarget(medication, date = new Date()) {
  if (medication.schedule === 'As needed') return 0
  if (medication.schedule === 'Twice daily') return 2

  if (medication.schedule === 'Weekly') {
    return medication.weeklyDay === weekdays[date.getDay()] ? 1 : 0
  }

  return 1
}

function formatTime(time) {
  if (!time) return ''

  const [hours, minutes] = time.split(':').map(Number)
  const date = new Date()
  date.setHours(hours, minutes, 0, 0)

  return date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  })
}

function createEmptyForm() {
  return {
    name: '',
    dose: '',
    schedule: 'Daily',
    time: '',
    secondTime: '',
    weeklyDay: 'Monday',
    notes: '',
  }
}

function getNotificationIds(medicationId) {
  const text = String(medicationId)
  let hash = 0

  for (let index = 0; index < text.length; index += 1) {
    hash = (hash * 31 + text.charCodeAt(index)) | 0
  }

  const baseId = 100000 + (Math.abs(hash) % 1_900_000_000)

  return [baseId, baseId + 1]
}

function buildNotification(medication, time, slot) {
  const [hour, minute] = time.split(':').map(Number)
  const ids = getNotificationIds(medication.id)
  const id = ids[slot]

  const notification = {
    id,
    title: `Time for ${medication.name}`,
    body: `Your scheduled dose: ${medication.dose}`,
    sound: 'default',
    extra: {
      medicationId: medication.id,
    },
  }

  if (medication.schedule === 'Weekly') {
    notification.schedule = {
      on: {
        weekday: weekdayNumbers[medication.weeklyDay] || 2,
        hour,
        minute,
        second: 0,
      },
    }
  } else {
    const nextTime = new Date()
    nextTime.setHours(hour, minute, 0, 0)

    if (nextTime <= new Date()) {
      nextTime.setDate(nextTime.getDate() + 1)
    }

    notification.schedule = {
      at: nextTime,
      repeats: true,
    }
  }

  return notification
}

async function requestNotificationPermission() {
  let permission = await LocalNotifications.checkPermissions()

  if (permission.display !== 'granted') {
    permission = await LocalNotifications.requestPermissions()
  }

  return permission.display === 'granted'
}

async function cancelMedicationNotifications(medication) {
  const ids = getNotificationIds(medication.id)

  try {
    await LocalNotifications.cancel({
      notifications: ids.map((id) => ({ id })),
    })
  } catch {
    // There may not be existing notifications to cancel.
  }
}

async function scheduleMedicationNotifications(medication) {
  const times = [medication.time, medication.secondTime].filter(Boolean)

  await cancelMedicationNotifications(medication)

  if (!times.length || medication.schedule === 'As needed') {
    return 0
  }

  const notifications = times.map((time, index) =>
    buildNotification(medication, time, index),
  )

  await LocalNotifications.schedule({ notifications })
  return notifications.length
}

export default function Medications() {
  const [medications, setMedications] = usePersistentState(
    'vyro-medications',
    [
      {
        id: 1,
        name: 'Vitamin D3',
        dose: '1000 IU',
        schedule: 'Daily',
        time: '08:00',
        secondTime: '',
        weeklyDay: 'Monday',
        notes: '',
      },
    ],
  )

  const [doseLogs, setDoseLogs] = usePersistentState(
    'vyro-medication-dose-logs',
    {},
  )

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(createEmptyForm())
  const [notificationMessage, setNotificationMessage] = useState('')
  const [notificationBusy, setNotificationBusy] = useState(false)

  const today = new Date()
  const todayKey = getLocalDateKey(today)
  const todayLogs = doseLogs[todayKey] || {}

  const dueMedications = medications.filter(
    (medication) => getDoseTarget(medication, today) > 0,
  )

  const totalDueDoses = dueMedications.reduce(
    (total, medication) => total + getDoseTarget(medication, today),
    0,
  )

  const totalTakenDoses = dueMedications.reduce(
    (total, medication) =>
      total +
      Math.min(
        todayLogs[medication.id] || 0,
        getDoseTarget(medication, today),
      ),
    0,
  )

  const progress =
    totalDueDoses === 0
      ? 0
      : Math.round((totalTakenDoses / totalDueDoses) * 100)

  function updateField(event) {
    const { name, value } = event.target
    setForm((current) => ({ ...current, [name]: value }))
  }

  function openAddForm() {
    setEditingId(null)
    setForm(createEmptyForm())
    setShowForm(true)
    setNotificationMessage('')
  }

  function openEditForm(medication) {
    setEditingId(medication.id)
    setForm({
      ...createEmptyForm(),
      ...medication,
    })
    setShowForm(true)
    setNotificationMessage('')
  }

  function closeForm() {
    setShowForm(false)
    setEditingId(null)
    setForm(createEmptyForm())
  }

  async function saveMedication(event) {
    event.preventDefault()

    const medicationToSave = {
      ...form,
      id: editingId ?? Date.now(),
      name: form.name.trim(),
      dose: form.dose.trim(),
      notes: form.notes.trim(),
    }

    if (editingId !== null) {
      setMedications((current) =>
        current.map((medication) =>
          medication.id === editingId ? medicationToSave : medication,
        ),
      )
    } else {
      setMedications((current) => [...current, medicationToSave])
    }

    closeForm()
    setNotificationMessage('Medication saved.')

    if (
      medicationToSave.schedule !== 'As needed' &&
      (medicationToSave.time || medicationToSave.secondTime)
    ) {
      try {
        if (!Capacitor.isNativePlatform()) {
          setNotificationMessage(
            'Medication saved. Install and open the iPhone app to enable reminders.',
          )
          return
        }

        setNotificationBusy(true)
        const permitted = await requestNotificationPermission()

        if (!permitted) {
          setNotificationMessage(
            'Medication saved, but notifications are off. Allow them in your iPhone Settings.',
          )
          return
        }

        await scheduleMedicationNotifications(medicationToSave)
        setNotificationMessage('Medication saved and reminders are scheduled.')
      } catch (error) {
        console.error('Could not schedule medication reminder:', error)
        setNotificationMessage(
          'Medication saved, but the reminder could not be scheduled.',
        )
      } finally {
        setNotificationBusy(false)
      }
    }
  }

  async function deleteMedication(medicationId) {
    const medication = medications.find((item) => item.id === medicationId)
    if (!medication) return

    const shouldDelete = window.confirm(
      `Remove ${medication.name} from your medication list?`,
    )
    if (!shouldDelete) return

    setMedications((current) =>
      current.filter((item) => item.id !== medicationId),
    )

    setDoseLogs((current) => {
      const updated = { ...current }

      Object.keys(updated).forEach((dateKey) => {
        if (!updated[dateKey]) return
        const dayLog = { ...updated[dateKey] }
        delete dayLog[medicationId]
        updated[dateKey] = dayLog
      })

      return updated
    })

    try {
      await cancelMedicationNotifications(medication)
    } catch (error) {
      console.error('Could not cancel medication reminder:', error)
    }
  }

  async function enableAllReminders() {
    setNotificationMessage('')

    if (!Capacitor.isNativePlatform()) {
      setNotificationMessage(
        'Open the installed iPhone app to enable device reminders.',
      )
      return
    }

    const scheduledMedications = medications.filter(
      (medication) =>
        medication.schedule !== 'As needed' &&
        (medication.time || medication.secondTime),
    )

    if (!scheduledMedications.length) {
      setNotificationMessage(
        'Add a reminder time to at least one medication first.',
      )
      return
    }

    setNotificationBusy(true)

    try {
      const permitted = await requestNotificationPermission()

      if (!permitted) {
        setNotificationMessage(
          'Notifications are not allowed. Turn them on for VYRO in iPhone Settings.',
        )
        return
      }

      let scheduledCount = 0

      for (const medication of scheduledMedications) {
        scheduledCount += await scheduleMedicationNotifications(medication)
      }

      setNotificationMessage(
        `${scheduledCount} medication reminder${scheduledCount === 1 ? '' : 's'} scheduled on this phone.`,
      )
    } catch (error) {
      console.error('Could not enable medication reminders:', error)
      setNotificationMessage(
        'Could not schedule reminders. Check notification permission in iPhone Settings.',
      )
    } finally {
      setNotificationBusy(false)
    }
  }

  function markDoseTaken(medication) {
    const target = getDoseTarget(medication, today)
    const currentCount = todayLogs[medication.id] || 0

    if (target > 0 && currentCount >= target) return

    setDoseLogs((current) => {
      const dayLog = current[todayKey] || {}

      return {
        ...current,
        [todayKey]: {
          ...dayLog,
          [medication.id]: (dayLog[medication.id] || 0) + 1,
        },
      }
    })
  }

  function undoDose(medication) {
    const currentCount = todayLogs[medication.id] || 0
    if (currentCount <= 0) return

    setDoseLogs((current) => {
      const dayLog = { ...(current[todayKey] || {}) }
      const nextCount = Math.max(0, (dayLog[medication.id] || 0) - 1)

      if (nextCount === 0) {
        delete dayLog[medication.id]
      } else {
        dayLog[medication.id] = nextCount
      }

      return {
        ...current,
        [todayKey]: dayLog,
      }
    })
  }

  function getScheduleDescription(medication) {
    const times = [medication.time, medication.secondTime].filter(Boolean)
    const formattedTimes = times.map(formatTime).join(' and ')

    if (medication.schedule === 'Weekly') {
      return `Weekly · ${medication.weeklyDay}${formattedTimes ? ` · ${formattedTimes}` : ''}`
    }

    if (medication.schedule === 'As needed') {
      return 'As needed'
    }

    return `${medication.schedule}${formattedTimes ? ` · ${formattedTimes}` : ''}`
  }

  return (
    <div className="space-y-5">
      <section className={cardStyle}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm text-slate-400">Your routine</p>
            <h2 className="mt-1 text-2xl font-semibold text-slate-100">
              Medications
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Keep track of your medicines and doses for today.
            </p>
          </div>

          <div className="min-w-24 rounded-2xl bg-[#1d272e] px-4 py-3 text-right">
            <p className="text-2xl font-semibold text-sky-300">
              {totalTakenDoses}/{totalDueDoses}
            </p>
            <p className="text-xs text-slate-400">doses taken</p>
          </div>
        </div>

        <div className="mt-5">
          <div className="mb-2 flex justify-between text-sm">
            <span className="text-slate-400">Today’s progress</span>
            <span className="text-sky-300">{progress}%</span>
          </div>
          <div
            className="h-2 overflow-hidden rounded-full bg-[#28323a]"
            role="progressbar"
            aria-label="Medication doses taken today"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
          >
            <div
              className="h-full rounded-full bg-sky-300 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={openAddForm}
            className="w-full rounded-2xl bg-sky-300 px-5 py-3.5 font-semibold text-[#0b1015] transition hover:bg-sky-200"
          >
            + Add medication
          </button>
          <button
            type="button"
            onClick={enableAllReminders}
            disabled={notificationBusy}
            className="w-full rounded-2xl border border-sky-300/30 px-5 py-3.5 font-semibold text-sky-200 transition hover:bg-sky-300/10 disabled:opacity-50"
          >
            {notificationBusy ? 'Setting reminders…' : 'Enable reminders'}
          </button>
        </div>

        {notificationMessage && (
          <p
            aria-live="polite"
            className="mt-4 rounded-xl bg-[#0e151a] px-4 py-3 text-sm text-sky-200"
          >
            {notificationMessage}
          </p>
        )}

        <p className="mt-3 text-xs leading-relaxed text-slate-500">
          Reminders are scheduled on this phone. Your iPhone must allow VYRO
          notifications.
        </p>
      </section>

      {showForm && (
        <form onSubmit={saveMedication} className={cardStyle}>
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-semibold text-slate-100">
                {editingId === null ? 'Add medication' : 'Edit medication'}
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Enter the details from your medication label or care plan.
              </p>
            </div>
            <button
              type="button"
              onClick={closeForm}
              className="rounded-xl px-3 py-2 text-slate-400 hover:bg-white/5 hover:text-white"
            >
              Cancel
            </button>
          </div>

          <label className="mb-4 block text-sm text-slate-300">
            Medication name
            <input
              required
              maxLength={80}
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
              maxLength={60}
              name="dose"
              value={form.dose}
              onChange={updateField}
              placeholder="e.g. 1000 IU or 1 tablet"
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

          {form.schedule === 'Weekly' && (
            <label className="mb-4 block text-sm text-slate-300">
              Day of the week
              <select
                name="weeklyDay"
                value={form.weeklyDay}
                onChange={updateField}
                className={inputStyle}
              >
                {weekdays.map((day) => (
                  <option key={day}>{day}</option>
                ))}
              </select>
            </label>
          )}

          {form.schedule !== 'As needed' && (
            <div
              className={`mb-4 grid gap-4 ${
                form.schedule === 'Twice daily' ? 'sm:grid-cols-2' : ''
              }`}
            >
              <label className="block text-sm text-slate-300">
                {form.schedule === 'Twice daily'
                  ? 'First reminder time'
                  : 'Reminder time'}
                <input
                  type="time"
                  name="time"
                  value={form.time}
                  onChange={updateField}
                  className={inputStyle}
                />
              </label>

              {form.schedule === 'Twice daily' && (
                <label className="block text-sm text-slate-300">
                  Second reminder time
                  <input
                    type="time"
                    name="secondTime"
                    value={form.secondTime}
                    onChange={updateField}
                    className={inputStyle}
                  />
                </label>
              )}
            </div>
          )}

          <label className="mb-5 block text-sm text-slate-300">
            Notes (optional)
            <textarea
              rows={2}
              maxLength={240}
              name="notes"
              value={form.notes}
              onChange={updateField}
              placeholder="Any personal notes"
              className={inputStyle}
            />
          </label>

          <button className="w-full rounded-2xl bg-sky-300 px-5 py-3.5 font-semibold text-[#0b1015] transition hover:bg-sky-200">
            {editingId === null ? 'Save medication' : 'Save changes'}
          </button>
        </form>
      )}

      <section className={cardStyle}>
        <div className="mb-5">
          <p className="text-sm text-slate-400">Your list</p>
          <h2 className="mt-1 text-xl font-semibold text-slate-100">
            Today’s schedule
          </h2>
        </div>

        {medications.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/15 px-4 py-8 text-center">
            <p className="font-medium text-slate-200">No medications added</p>
            <p className="mt-2 text-sm text-slate-400">
              Add a medication to start tracking your routine.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {medications.map((medication) => {
              const target = getDoseTarget(medication, today)
              const taken = todayLogs[medication.id] || 0
              const complete = target > 0 && taken >= target
              const isAsNeeded = medication.schedule === 'As needed'

              return (
                <article
                  key={medication.id}
                  className="rounded-2xl border border-white/10 bg-[#0e151a] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="break-words font-semibold text-slate-100">
                        {medication.name}
                      </h3>
                      <p className="mt-1 text-sm text-slate-400">
                        {medication.dose} · {getScheduleDescription(medication)}
                      </p>
                      {medication.notes && (
                        <p className="mt-2 text-sm text-slate-400">
                          {medication.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={() => openEditForm(medication)}
                        className="rounded-xl border border-white/10 px-3 py-2 text-sm text-slate-300 hover:bg-white/5"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMedication(medication.id)}
                        className="rounded-xl border border-rose-300/20 px-3 py-2 text-sm text-rose-300 hover:bg-rose-300/10"
                      >
                        Remove
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                    {isAsNeeded ? (
                      <p className="text-sm text-slate-400">
                        Taken today: {taken}
                      </p>
                    ) : target === 0 ? (
                      <p className="text-sm text-slate-400">
                        Not scheduled for today
                      </p>
                    ) : (
                      <p className="text-sm text-slate-400">
                        Today: {taken}/{target} dose{target === 1 ? '' : 's'}
                      </p>
                    )}

                    {complete ? (
                      <button
                        type="button"
                        onClick={() => undoDose(medication)}
                        className="rounded-xl border border-sky-300/30 px-4 py-2 text-sm font-medium text-sky-200 hover:bg-sky-300/10"
                      >
                        ✓ Taken · Undo
                      </button>
                    ) : isAsNeeded ? (
                      <button
                        type="button"
                        onClick={() => markDoseTaken(medication)}
                        className="rounded-xl bg-sky-300 px-4 py-2 text-sm font-semibold text-[#0b1015] hover:bg-sky-200"
                      >
                        Mark taken
                      </button>
                    ) : target > 0 ? (
                      <button
                        type="button"
                        onClick={() => markDoseTaken(medication)}
                        className="rounded-xl bg-sky-300 px-4 py-2 text-sm font-semibold text-[#0b1015] hover:bg-sky-200"
                      >
                        Mark dose taken
                      </button>
                    ) : null}
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <p className="px-1 text-xs leading-relaxed text-slate-500">
        VYRO tracks the schedule you enter and the doses you mark as taken. It
        does not replace instructions from your healthcare professional.
      </p>
    </div>
  )
}