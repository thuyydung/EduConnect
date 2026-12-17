import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { apiRequest } from '../../services/apiClient'
import { useAutoRefresh } from '../../hooks/useAutoRefresh'
import { safeParseJson, type EduExercise } from '../../types/curriculum'

interface Session {
  id: string
  studentId: string
  studentName: string
  courseTitle: string
  sessionDate: string
  startTime: string
  status: string
}

interface Mark {
  id: string
  sessionId: string
  studentId: string
  present: boolean
  excused: boolean
  score: number | null
  notes: string | null
}

interface Submission {
  id: string
  studentId: string
  studentName: string
  courseId: string
  courseTitle: string
  lessonId: string
  lessonTitle: string
  attemptNo: number
  submittedAt: string
  score: number | null
  feedback: string | null
  answers: Record<string, unknown> | null
  fileUrl: string | null
}

const card = 'min-w-0 self-start rounded-2xl border border-[#E8E2D9] bg-gradient-to-b from-white to-[#F3EFE9] p-5 text-sm text-slate-700 shadow-[0_8px_24px_rgba(20,20,20,0.06),0_1px_3px_rgba(20,20,20,0.04)] ring-1 ring-white/80'
const field = 'mt-1.5 block w-full rounded-xl border border-[#E8E2D9] bg-white p-3 text-sm font-normal text-slate-700 outline-none focus:border-[#111111] disabled:bg-slate-50'
const primary = 'min-h-11 rounded-full bg-[#036F65] px-5 text-sm font-bold text-white shadow-xs transition hover:bg-[#025A52] disabled:opacity-60'
const labels = { present: 'Có mặt', excused: 'Vắng có phép', absent: 'Vắng không phép' }
const markType = (mark?: Mark) => !mark ? '' : mark.present ? 'present' : mark.excused ? 'excused' : 'absent'

function useTeacherRecords<T extends { id: string }>(endpoint: string) {
  const [rows, setRows] = useState<T[] | null>(null)
  const [error, setError] = useState('')
  const generation = useRef(0)
  const refresh = useCallback(async () => {
    const current = ++generation.current
    try {
      const data = await apiRequest<T[]>(endpoint)
      if (current !== generation.current) return
      setRows(data)
      setError('')
    } catch (e) {
      if (current === generation.current) setError(e instanceof Error ? e.message : 'Không tải được dữ liệu.')
    }
  }, [endpoint])
  useEffect(() => { void refresh() }, [refresh])
  useAutoRefresh(refresh, 15000)

  function recordSaved(saved: T) {
    // Ignore a slower background refresh that began before this save.
    ++generation.current
    setRows(items => [saved, ...(items ?? []).filter(item => item.id !== saved.id)])
    setError('')
  }

  const notice = error ? (
    <p role="alert" className="mt-3 text-red-700">
      {error} <button className="font-semibold underline" onClick={refresh}>Thử lại</button>
    </p>
  ) : !rows ? <p className="mt-3 text-slate-500">Đang tải…</p> : null
  return { rows, recordSaved, notice }
}

export function AttendancePanel({
  sessions,
  selectedSessionId,
  onSelectSessionId,
  onAttendanceKeysChange,
}: {
  sessions: Session[]
  selectedSessionId?: string
  onSelectSessionId?: (id: string) => void
  onAttendanceKeysChange?: (keys: Set<string>) => void
}) {
  const { rows, recordSaved, notice } = useTeacherRecords<Mark>('/teacher/attendance')
  const [internalId, setInternalId] = useState('')
  const selectedId = selectedSessionId ?? internalId
  const setSelectedId = onSelectSessionId ?? setInternalId
  const eligible = sessions.filter(s => s.status === 'COMPLETED' || (s.status === 'SCHEDULED'
    && Date.parse(`${s.sessionDate}T${s.startTime}+07:00`) <= Date.now()))
  const marks = new Map(rows?.map(m => [`${m.sessionId}-${m.studentId}`, m]))
  const bySession = (s: Session) => marks.get(`${s.id}-${s.studentId}`)
  const current = eligible.find(s => s.id === selectedId) ?? eligible[0]

  useEffect(() => {
    if (!rows || !onAttendanceKeysChange) return
    onAttendanceKeysChange(new Set(rows.map(m => `${m.sessionId}-${m.studentId}`)))
  }, [rows, onAttendanceKeysChange])

  return (
    <section className={card}>
      <div className="flex items-center justify-between border-b border-[#E8E2D9] pb-4">
        <h2 className="text-base font-bold text-[#111111]">Điểm danh &amp; ghi chú buổi dạy</h2>
        {rows && (
          <span className="rounded-full bg-[#EAF2FC] px-2.5 py-0.5 text-[11px] font-bold text-[#111111]">
            {rows.length} lượt đã lưu
          </span>
        )}
      </div>
      {notice}
      {rows && (eligible.length ? (
        <label className="mt-4 block text-xs font-semibold">
          Chọn buổi học
          <select className={field} value={current?.id || ''} onChange={e => setSelectedId(e.target.value)}>
            <option value="">Chọn ngày và học viên</option>
            {eligible.map(s => (
              <option key={s.id} value={s.id}>
                {s.sessionDate.split('-').reverse().join('/')} · {s.startTime.slice(0, 5)} · {s.studentName} · {s.courseTitle}
                {bySession(s) ? ' · Đã điểm danh' : ''}
              </option>
            ))}
          </select>
        </label>
      ) : <p className="mt-4 text-slate-500">Chưa có buổi học phù hợp. Chỉ có thể điểm danh sau khi buổi học bắt đầu.</p>)}
      {rows && current && (
        <AttendanceEditor key={`${current.id}-${current.studentId}`} session={current} mark={bySession(current)} onSaved={recordSaved} />
      )}
    </section>
  )
}

function AttendanceEditor({ session, mark, onSaved }: { session: Session; mark?: Mark; onSaved: (mark: Mark) => void }) {
  const [status, setStatus] = useState(markType(mark))
  const [score, setScore] = useState(mark?.score?.toString() ?? '')
  const [notes, setNotes] = useState(mark?.notes ?? '')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!status || saving) return
    setSaving(true)
    setError('')
    setSaved(false)
    try {
      const result = await apiRequest<Mark>(`/teacher/sessions/${session.id}/attendance`, {
        method: 'POST',
        body: JSON.stringify({
          studentId: session.studentId,
          present: status === 'present',
          excused: status === 'excused',
          score: status === 'present' && score !== '' ? Number(score) : null,
          notes: notes.trim() || null,
        }),
      })
      onSaved(result)
      setSaved(true)
      setScore(result.score?.toString() ?? '')
      setNotes(result.notes ?? '')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể lưu điểm danh.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} onChange={() => { setSaved(false); setError('') }} className="mt-3">
      <p className="mb-4 rounded-xl bg-slate-50 p-3 text-xs leading-5">
        <strong>{session.studentName}</strong> · {session.courseTitle}
        <br />{session.sessionDate.split('-').reverse().join('/')} · {session.startTime.slice(0, 5)}
      </p>
      <fieldset className="space-y-3" disabled={saving}>
        <legend className="mb-2 text-xs font-semibold">Trạng thái điểm danh</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {Object.entries(labels).map(([value, label]) => (
            <label key={value} className="flex cursor-pointer items-center gap-2 text-xs">
              <input type="radio" name="attendance" value={value} required className="h-4 w-4 accent-[#111111]"
                checked={status === value} onChange={() => setStatus(value)} />
              {label}
            </label>
          ))}
        </div>
        {status === 'present' ? (
          <label className="block text-xs font-semibold">
            Điểm buổi học (0–10, không bắt buộc)
            <input type="number" min="0" max="10" step="0.01" className={field} value={score} onChange={e => setScore(e.target.value)} />
          </label>
        ) : mark?.score != null && <p className="text-xs text-amber-800">Ghi vắng sẽ xóa điểm buổi học đã lưu.</p>}
        <label className="block text-xs font-semibold">
          Nhận xét và dặn dò
          <textarea rows={4} maxLength={4000} className={field} value={notes} onChange={e => setNotes(e.target.value)} />
        </label>
        <button className={`${primary} w-full`} disabled={!status}>{saving ? 'Đang lưu…' : 'Lưu điểm danh và ghi chú'}</button>
      </fieldset>
      {saved && <p role="status" className="mt-3 text-emerald-700">Đã lưu điểm danh và ghi chú.</p>}
      {error && <p role="alert" className="mt-3 text-red-700">{error}</p>}
    </form>
  )
}

interface GradeProps {
  matchesFilter: (row: Submission) => boolean
  lessons: { id: string; exercisesJson: string }[]
}

export function GradingPanel({ matchesFilter, lessons }: GradeProps) {
  const { rows, recordSaved, notice } = useTeacherRecords<Submission>('/teacher/submissions')
  const [selectedId, setSelectedId] = useState('')
  const items = (rows ?? []).filter(matchesFilter).sort((a, b) =>
    Number(a.score != null) - Number(b.score != null) || b.submittedAt.localeCompare(a.submittedAt))
  const current = items.find(s => s.id === selectedId)
  const exercises = lessons.find(lesson => lesson.id === current?.lessonId)?.exercisesJson

  return (
    <section className={card}>
      <h2 className="border-b border-slate-100 pb-4 text-base font-semibold">
        Chấm bài tập {rows && <span className="text-sm font-normal text-slate-500">({items.filter(s => s.score == null).length} bài chờ chấm)</span>}
      </h2>
      {notice}
      {rows && (items.length ? (
        <select className={field} aria-label="Bài nộp của học viên" value={current?.id ?? ''} onChange={e => setSelectedId(e.target.value)}>
          <option value="">Chọn bài nộp để chấm hoặc sửa điểm</option>
          {items.map(s => (
            <option key={s.id} value={s.id}>
              {s.score == null ? 'Chờ chấm' : `${s.score}/10`} · {s.studentName} · {s.courseTitle} · {s.lessonTitle} · Lần {s.attemptNo}
            </option>
          ))}
        </select>
      ) : <p className="mt-4 text-slate-500">Chưa có bài nộp phù hợp.</p>)}
      {current && <GradeEditor key={current.id} submission={current} exercises={exercises} onSaved={recordSaved} />}
    </section>
  )
}

function GradeEditor({ submission: s, exercises, onSaved }: { submission: Submission; exercises?: string; onSaved: (row: Submission) => void }) {
  const [score, setScore] = useState(s.score?.toString() ?? '')
  const [feedback, setFeedback] = useState(s.feedback ?? '')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState('')
  const [attachment, setAttachment] = useState('')
  const [fileError, setFileError] = useState('')

  const parsed = safeParseJson<EduExercise[]>(exercises, [])
  const questions = (Array.isArray(parsed) ? parsed : []).flatMap(ex => ex?.questions ?? [])
  const answers = s.answers?.answers && typeof s.answers.answers === 'object' ? s.answers.answers : s.answers ?? {}

  useEffect(() => {
    if (!s.fileUrl) return
    if (/^https:\/\//i.test(s.fileUrl)) {
      setAttachment(s.fileUrl)
      return
    }
    if (!/^[\da-f-]{36}\/[\da-f-]{36}\.[a-z0-9]+$/i.test(s.fileUrl)) {
      setFileError('Đường dẫn tệp không hợp lệ.')
      return
    }
    apiRequest<{ signedUrl: string }>(`/files/${s.fileUrl}/signed-url`)
      .then(result => setAttachment(result.signedUrl))
      .catch(() => setFileError('Không tải được tệp đính kèm.'))
  }, [s.fileUrl])

  async function grade(event: FormEvent) {
    event.preventDefault()
    if (score === '' || saving) return
    setSaving(true)
    setSaved(false)
    setError('')
    try {
      const result = await apiRequest<Submission>(`/teacher/submissions/${s.id}/grade`, {
        method: 'PATCH', body: JSON.stringify({ score: Number(score), feedback: feedback.trim() || null }),
      })
      onSaved(result)
      setSaved(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không thể lưu điểm bài tập.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={grade} onChange={() => { setSaved(false); setError('') }} className="mt-4 space-y-4">
      <div className="rounded-xl bg-slate-50 p-4 text-xs">
        <p className="font-semibold">{s.studentName} · {s.lessonTitle} · {new Date(s.submittedAt).toLocaleString('vi-VN')}</p>
        <ol className="mt-2 max-h-64 space-y-2 overflow-y-auto">
          {Object.entries(answers).map(([id, answer]) => {
            const q = questions.find(item => item?.id === id)
            const text = typeof answer === 'number' && q?.options?.[answer] != null
              ? q.options[answer] : typeof answer === 'string' ? answer : JSON.stringify(answer)
            return <li key={id} className="whitespace-pre-wrap break-words"><strong>{q?.prompt || id}</strong> · {text}</li>
          })}
        </ol>
        {attachment && <a className="mt-2 block font-semibold text-[#111111] underline" href={attachment} target="_blank" rel="noopener noreferrer">Mở tệp đính kèm</a>}
        {fileError && <p role="alert" className="text-red-700">{fileError}</p>}
      </div>
      <fieldset disabled={saving} className="space-y-3">
        <label className="block text-xs font-semibold">
          Điểm bài tập (0–10)
          <input type="number" required min="0" max="10" step="0.01" className={field} value={score} onChange={e => setScore(e.target.value)} />
        </label>
        <label className="block text-xs font-semibold">
          Nhận xét bài tập
          <textarea rows={3} maxLength={4000} className={field} value={feedback} onChange={e => setFeedback(e.target.value)} />
        </label>
        <button className={primary}>{saving ? 'Đang lưu…' : 'Lưu điểm bài tập'}</button>
      </fieldset>
      {saved && <p role="status" className="text-emerald-700">Đã lưu điểm bài tập.</p>}
      {error && <p role="alert" className="text-red-700">{error}</p>}
    </form>
  )
}
