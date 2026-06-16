import AsyncStorage from '@react-native-async-storage/async-storage';
import { Reminder, SEED_REMINDERS } from './reminders';
import { cancelReminderNotifications } from './notifications';

const STORAGE_KEY = '@help-memory/reminders/v1';

export async function loadReminders(): Promise<Reminder[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);

  if (!raw) {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_REMINDERS));
    return SEED_REMINDERS;
  }

  try {
    const parsed = JSON.parse(raw) as Reminder[];
    return parsed.map((reminder) => ({
      ...reminder,
      permanent: reminder.permanent ?? true,
      notificationIds: reminder.notificationIds ?? [],
    }));
  } catch {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_REMINDERS));
    return SEED_REMINDERS;
  }
}

export async function saveReminders(reminders: Reminder[]) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(reminders));
}

export async function deleteReminderById(id: string) {
  const reminders = await loadReminders();
  const reminder = reminders.find((item) => item.id === id);
  if (reminder) {
    await cancelReminderNotifications(reminder);
  }

  const nextReminders = reminders.filter((item) => item.id !== id);
  await saveReminders(nextReminders);
  return nextReminders;
}

export async function clearReminders() {
  await AsyncStorage.removeItem(STORAGE_KEY);
}
