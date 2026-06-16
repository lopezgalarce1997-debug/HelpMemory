export type ReminderStatus = 'pending' | 'completed';
export type WeekDay = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';

export type Reminder = {
  id: string;
  title: string;
  note: string;
  category: string;
  color: string;
  days: WeekDay[];
  time: string;
  status: ReminderStatus;
  snoozes: number;
  permanent: boolean;
  notificationIds: string[];
  createdAt: string;
  updatedAt: string;
};

export const WEEK_DAYS: { key: WeekDay; short: string; label: string }[] = [
  { key: 'mon', short: 'Lun', label: 'Lunes' },
  { key: 'tue', short: 'Mar', label: 'Martes' },
  { key: 'wed', short: 'Mie', label: 'Miercoles' },
  { key: 'thu', short: 'Jue', label: 'Jueves' },
  { key: 'fri', short: 'Vie', label: 'Viernes' },
  { key: 'sat', short: 'Sab', label: 'Sabado' },
  { key: 'sun', short: 'Dom', label: 'Domingo' },
];

export const CATEGORIES = [
  { key: 'Personal', color: '#FF6684' },
  { key: 'Salud', color: '#74E59A' },
  { key: 'Estudio', color: '#59D7FF' },
  { key: 'Trabajo', color: '#FFC247' },
];

export const SEED_REMINDERS: Reminder[] = [
  {
    id: 'seed-gym',
    title: 'Gym',
    note: 'Pesas',
    category: 'Personal',
    color: '#FF6684',
    days: ['mon', 'wed', 'fri'],
    time: '20:30',
    status: 'pending',
    snoozes: 0,
    permanent: true,
    notificationIds: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'seed-reading',
    title: 'Leer 20 min',
    note: 'Habito tranquilo',
    category: 'Estudio',
    color: '#59D7FF',
    days: ['tue', 'thu'],
    time: '08:30',
    status: 'pending',
    snoozes: 0,
    permanent: true,
    notificationIds: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

export function todayKey(date = new Date()): WeekDay {
  return ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'][date.getDay()] as WeekDay;
}

export function makeReminder(input: Omit<Reminder, 'id' | 'status' | 'snoozes' | 'notificationIds' | 'createdAt' | 'updatedAt'>): Reminder {
  const now = new Date().toISOString();

  return {
    ...input,
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    status: 'pending',
    snoozes: 0,
    permanent: input.permanent,
    notificationIds: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function weeklyProgress(reminders: Reminder[]) {
  if (reminders.length === 0) {
    return 0;
  }

  const completed = reminders.filter((reminder) => reminder.status === 'completed').length;
  return Math.round((completed / reminders.length) * 100);
}

export function remindersForDay(reminders: Reminder[], day: WeekDay) {
  return reminders
    .filter((reminder) => reminder.days.includes(day))
    .sort((a, b) => a.time.localeCompare(b.time));
}
