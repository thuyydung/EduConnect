export interface ClassroomSession {
  id: string;
  slotId: string;
  courseId: string;
  courseTitle: string;
  lessonId?: string | null;
  lessonTitle?: string | null;
  teacherName?: string;
  studentId?: string;
  studentName?: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  status: string;
  recordingUrl?: string | null;
  callStartedAt?: string | null;
  callEndedAt?: string | null;
}

const CLASSROOM_OFFSET = '+07:00';

export function isWithinClassroomWindow(session: ClassroomSession, now = Date.now()): boolean {
  if (session.status !== 'SCHEDULED') return false;
  const startsAt = new Date(`${session.sessionDate}T${session.startTime}${CLASSROOM_OFFSET}`).getTime();
  const endsAt = new Date(`${session.sessionDate}T${session.endTime}${CLASSROOM_OFFSET}`).getTime();
  return Number.isFinite(startsAt) && Number.isFinite(endsAt)
    && now >= startsAt - 15 * 60_000 && now <= endsAt + 15 * 60_000;
}

export function isUpcomingClassroomSession(session: ClassroomSession, now = Date.now()): boolean {
  if (session.status !== 'SCHEDULED' || session.callEndedAt) return false;
  const endsAt = new Date(`${session.sessionDate}T${session.endTime}${CLASSROOM_OFFSET}`).getTime();
  return Number.isFinite(endsAt) && endsAt >= now;
}

export function compareClassSessions(a: ClassroomSession, b: ClassroomSession): number {
  return `${a.sessionDate}T${a.startTime}`.localeCompare(`${b.sessionDate}T${b.startTime}`);
}

export function describeClassSession(session: ClassroomSession): string {
  return `${session.sessionDate} · ${session.startTime.slice(0, 5)} - ${session.endTime.slice(0, 5)}`;
}
