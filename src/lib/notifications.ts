import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { Reminder, WeekDay } from './reminders';

const CHANNEL_ID = 'help-memory-alarms-v2';
const SNOOZE_CHANNEL_ID = 'help-memory-snoozes-v2';
const SOUND_FILE = 'alarma1.mp3';
export const REMINDER_CATEGORY_ID = 'help-memory-actions';
export const ACTION_DONE = 'HELP_MEMORY_DONE';
export const ACTION_SNOOZE = 'HELP_MEMORY_SNOOZE';

const JS_DAY_NUMBER: Record<WeekDay, number> = {
  sun: 0,
  mon: 1,
  tue: 2,
  wed: 3,
  thu: 4,
  fri: 5,
  sat: 6,
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function prepareNotifications() {
  const permissions = await Notifications.getPermissionsAsync();
  const finalStatus = permissions.granted ? permissions.status : (await Notifications.requestPermissionsAsync()).status;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Alarmas Help Memory',
      importance: Notifications.AndroidImportance.MAX,
      sound: SOUND_FILE,
      vibrationPattern: [0, 700, 300, 700],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      bypassDnd: true,
      enableVibrate: true,
    });
    await Notifications.setNotificationChannelAsync(SNOOZE_CHANNEL_ID, {
      name: 'Aplazados Help Memory',
      importance: Notifications.AndroidImportance.MAX,
      sound: SOUND_FILE,
      vibrationPattern: [0, 700, 300, 700],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      bypassDnd: true,
      enableVibrate: true,
    });
  }

  await Notifications.setNotificationCategoryAsync(REMINDER_CATEGORY_ID, [
    {
      identifier: ACTION_DONE,
      buttonTitle: 'Ya hice',
      options: { opensAppToForeground: true },
    },
    {
      identifier: ACTION_SNOOZE,
      buttonTitle: 'Aplazar',
      options: { opensAppToForeground: true },
    },
  ]);

  return finalStatus === 'granted';
}

export async function scheduleReminderNotifications(reminder: Reminder) {
  const allowed = await prepareNotifications();
  if (!allowed) {
    return [];
  }

  const [hourText, minuteText] = reminder.time.split(':');
  const hour = Number(hourText);
  const minute = Number(minuteText);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) {
    return [];
  }

  const scheduledIds: string[] = [];
  for (const day of reminder.days) {
    const dates = nextReminderDates(day, hour, minute, reminder.permanent ? 5 : 1);
    for (const date of dates) {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: `Recuerda: ${reminder.title}`,
          body: reminder.note ? `${reminder.note}. Toca para abrir Help Memory.` : 'Toca para abrir Help Memory.',
          data: { reminderId: reminder.id, type: 'date-reminder' },
          categoryIdentifier: REMINDER_CATEGORY_ID,
          sound: SOUND_FILE,
          priority: Notifications.AndroidNotificationPriority.MAX,
          vibrate: [0, 700, 300, 700],
          sticky: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          channelId: CHANNEL_ID,
          date,
        },
      });
      scheduledIds.push(id);
    }
  }

  return scheduledIds;
}

export async function scheduleSnoozeNotification(reminder: Reminder) {
  const allowed = await prepareNotifications();
  if (!allowed) {
    return null;
  }

  return Notifications.scheduleNotificationAsync({
    content: {
      title: `Recuerda: ${reminder.title}`,
      body: 'Aplazaste este recordatorio. Vamos con calma.',
      data: { reminderId: reminder.id, type: 'snooze-reminder' },
      categoryIdentifier: REMINDER_CATEGORY_ID,
      sound: SOUND_FILE,
      priority: Notifications.AndroidNotificationPriority.MAX,
      vibrate: [0, 700, 300, 700],
      sticky: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      channelId: SNOOZE_CHANNEL_ID,
      seconds: 600,
    },
  });
}

export async function cancelReminderNotifications(reminder: Reminder) {
  await Promise.all(reminder.notificationIds.map((id) => Notifications.cancelScheduledNotificationAsync(id)));
}

function nextReminderDates(day: WeekDay, hour: number, minute: number, weeksToSchedule: number) {
  const now = new Date();
  const firstDate = new Date(now);
  const targetDay = JS_DAY_NUMBER[day];
  const currentDay = firstDate.getDay();
  const daysUntilTarget = (targetDay - currentDay + 7) % 7;

  firstDate.setDate(firstDate.getDate() + daysUntilTarget);
  firstDate.setHours(hour, minute, 0, 0);

  if (firstDate.getTime() <= now.getTime() + 5000) {
    firstDate.setDate(firstDate.getDate() + 7);
  }

  return Array.from({ length: weeksToSchedule }, (_, index) => {
    const date = new Date(firstDate);
    date.setDate(firstDate.getDate() + index * 7);
    return date;
  });
}
