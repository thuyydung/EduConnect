export type ScheduleStatus = 'AVAILABLE' | 'BOOKED' | 'COMPLETED' | 'CANCELLED';

export interface FixedScheduleSlot {
  id: string;
  courseId: string;
  teacherId: string;
  studentId?: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  status: ScheduleStatus;
}

export interface Course {
  id: string;
  title: string;
  description?: string;
  teacherId: string;
  progressPercent: number;
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
}

export interface Lesson {
  id: string;
  unitTitle: string;
  title: string;
  lectureUrl?: string;
  assignmentUrl?: string;
  recordUrl?: string;
  completed: boolean;
}

export interface SubmissionGrade {
  id: string;
  sessionDate: string;
  courseTitle: string;
  lessonTitle: string;
  teacherName: string;
  score: number | null;
  feedback?: string;
  notifiedParent: boolean;
}
