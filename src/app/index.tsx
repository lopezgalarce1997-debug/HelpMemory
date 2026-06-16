import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Image, Modal, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import * as Notifications from 'expo-notifications';
import { Bell, CalendarDays, CheckCircle2, Heart, Plus, Trash2 } from 'lucide-react-native';
import { CATEGORIES, Reminder, WEEK_DAYS, WeekDay, makeReminder, remindersForDay, todayKey, weeklyProgress } from '../lib/reminders';
import { deleteReminderById, loadReminders, saveReminders } from '../lib/storage';
import { ACTION_DONE, ACTION_SNOOZE, cancelReminderNotifications, scheduleReminderNotifications, scheduleSnoozeNotification } from '../lib/notifications';

type Draft = {
  title: string;
  note: string;
  time: string;
  category: string;
  days: WeekDay[];
  permanent: boolean;
};

const DEFAULT_DRAFT: Draft = {
  title: '',
  note: '',
  time: '08:30',
  category: 'Personal',
  days: [todayKey()],
  permanent: true,
};

export default function Home() {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [draft, setDraft] = useState<Draft>(DEFAULT_DRAFT);
  const [alarmReminder, setAlarmReminder] = useState<Reminder | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);

  const today = todayKey();
  const todayReminders = useMemo(() => remindersForDay(reminders, today), [reminders, today]);
  const progress = useMemo(() => weeklyProgress(reminders), [reminders]);
  const pendingCount = todayReminders.filter((reminder) => reminder.status === 'pending').length;

  useFocusEffect(
    useCallback(() => {
      loadReminders().then(setReminders);
    }, []),
  );

  async function persist(nextReminders: Reminder[]) {
    setReminders(nextReminders);
    await saveReminders(nextReminders);
  }

  async function markDone(id: string, sourceReminders = reminders) {
    const current = sourceReminders.find((reminder) => reminder.id === id);
    if (current) {
      await cancelReminderNotifications(current);
    }

    const next = sourceReminders.map((reminder) =>
      reminder.id === id ? { ...reminder, status: 'completed' as const, notificationIds: [], updatedAt: new Date().toISOString() } : reminder,
    );
    await persist(next);
    setAlarmReminder(null);
  }

  async function snooze(id: string, sourceReminders = reminders) {
    const reminder = sourceReminders.find((item) => item.id === id);
    if (!reminder) {
      return;
    }

    if (reminder.snoozes >= 3) {
      Alert.alert('Limite alcanzado', 'Ya aplazaste este recordatorio 3 veces.');
      return;
    }

    const next = sourceReminders.map((item) =>
      item.id === id ? { ...item, snoozes: item.snoozes + 1, updatedAt: new Date().toISOString() } : item,
    );
    await persist(next);
    await scheduleSnoozeNotification(reminder);
    setAlarmReminder(null);
    Alert.alert('Aplazado', `Te lo recordamos de nuevo mas tarde. Aplazado ${reminder.snoozes + 1}/3.`);
  }

  async function handleNotificationResponse(response: Notifications.NotificationResponse) {
    const reminderId = response.notification.request.content.data?.reminderId;
    if (typeof reminderId !== 'string') {
      return;
    }

    const storedReminders = await loadReminders();
    const reminder = storedReminders.find((item) => item.id === reminderId);
    if (!reminder) {
      return;
    }

    if (response.actionIdentifier === ACTION_DONE) {
      await markDone(reminderId, storedReminders);
      return;
    }

    if (response.actionIdentifier === ACTION_SNOOZE) {
      await snooze(reminderId, storedReminders);
      return;
    }

    setReminders(storedReminders);
    setAlarmReminder(reminder);
  }

  useEffect(() => {
    const responseSubscription = Notifications.addNotificationResponseReceivedListener((response) => {
      handleNotificationResponse(response);
    });
    const receivedSubscription = Notifications.addNotificationReceivedListener(async (notification) => {
      const reminderId = notification.request.content.data?.reminderId;
      if (typeof reminderId !== 'string') {
        return;
      }

      const storedReminders = await loadReminders();
      const reminder = storedReminders.find((item) => item.id === reminderId);
      if (reminder) {
        setReminders(storedReminders);
        setAlarmReminder(reminder);
      }
    });

    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (response) {
        handleNotificationResponse(response);
      }
    });

    return () => {
      responseSubscription.remove();
      receivedSubscription.remove();
    };
  }, []);

  function confirmDelete(id: string) {
    const reminder = reminders.find((item) => item.id === id);
    Alert.alert('Eliminar recordatorio', `Quieres eliminar "${reminder?.title ?? 'este recordatorio'}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: async () => {
          const nextReminders = await deleteReminderById(id);
          setReminders(nextReminders);
          setAlarmReminder((current) => (current?.id === id ? null : current));
        },
      },
    ]);
  }

  async function addReminder() {
    const title = draft.title.trim();
    if (!title) {
      Alert.alert('Falta el nombre', 'Escribe que quieres recordar.');
      return;
    }

    if (!/^\d{2}:\d{2}$/.test(draft.time)) {
      Alert.alert('Hora invalida', 'Usa el formato 08:30 o 20:30.');
      return;
    }

    const category = CATEGORIES.find((item) => item.key === draft.category) ?? CATEGORIES[0];
    const reminder = makeReminder({
      title,
      note: draft.note.trim() || 'Recordatorio',
      time: draft.time,
      category: category.key,
      color: category.color,
      days: draft.days.length ? draft.days : [today],
      permanent: draft.permanent,
    });
    const notificationIds = await scheduleReminderNotifications(reminder);

    await persist([...reminders, { ...reminder, notificationIds }]);
    if (notificationIds.length === 0) {
      Alert.alert('Guardado', 'El recordatorio quedo guardado. Para que suene, acepta el permiso de notificaciones del celular.');
    }
    setDraft({ ...DEFAULT_DRAFT, days: [today] });
    setShowForm(false);
  }

  function toggleDay(day: WeekDay) {
    setDraft((current) => {
      const hasDay = current.days.includes(day);
      const nextDays = hasDay ? current.days.filter((item) => item !== day) : [...current.days, day];
      return { ...current, days: nextDays.length ? nextDays : [day] };
    });
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <SafeAreaView style={styles.safeArea}>
        <StatusBar style="light" />
        <View style={styles.topBar}>
          <View style={styles.brand}>
            <View style={styles.brandIcon}>
              <Image source={require('../../assets/images/app-icon.png')} style={styles.brandLogo} />
            </View>
            <Text style={styles.brandText}>
              Help <Text style={styles.brandAccent}>Memory</Text>
            </Text>
          </View>
          <Pressable style={({ pressed }) => [styles.bell, pressed && styles.pressed]} onPress={() => Alert.alert('Alertas', 'Los recordatorios nuevos se programan en Android con sonido y vibracion.')}>
            <Bell color="#FFF7FF" size={22} />
          </Pressable>
        </View>

        <View>
          <Text style={styles.title}>Hola, vamos con calma</Text>
          <Text style={styles.subtitle}>Pequenos habitos, grandes recuerdos.</Text>
        </View>

        <View style={styles.todayCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.sectionTitle}>Recordatorios de hoy</Text>
            <Text style={styles.badge}>{pendingCount}</Text>
          </View>

          {todayReminders.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Hoy esta libre</Text>
              <Text style={styles.emptyText}>Agrega un recordatorio para empezar tu rutina.</Text>
            </View>
          ) : (
            todayReminders.map((reminder) => (
              <ReminderCard
                key={reminder.id}
                reminder={reminder}
                onDone={() => markDone(reminder.id)}
                onDelete={() => confirmDelete(reminder.id)}
                onSnooze={() => snooze(reminder.id)}
              />
            ))
          )}
        </View>

        <View style={styles.progressCard}>
          <View style={styles.cardHeader}>
            <Text style={styles.sectionTitle}>Tu progreso semanal</Text>
            <Text style={styles.percent}>{progress}%</Text>
          </View>
          <View style={styles.progressContent}>
            <View style={[styles.ring, { borderColor: progress > 0 ? '#74E59A' : '#4B2B64' }]}>
              <Text style={styles.ringValue}>{progress}%</Text>
              <Text style={styles.ringLabel}>semana</Text>
            </View>
            <View style={styles.bars}>
              {WEEK_DAYS.slice(0, 5).map((day, index) => {
                const total = remindersForDay(reminders, day.key).length;
                const done = remindersForDay(reminders, day.key).filter((item) => item.status === 'completed').length;
                const height = total ? Math.max(18, Math.round((done / total) * 100)) : 8 + index * 8;
                return (
                  <View key={day.key} style={styles.barTrack}>
                    <View style={[styles.bar, { height: `${height}%`, backgroundColor: index % 2 ? '#F150D4' : '#59D7FF' }]} />
                  </View>
                );
              })}
            </View>
          </View>
        </View>

        <View style={styles.motivationCard}>
          <Text style={styles.star}>★</Text>
          <View style={styles.motivationCopy}>
            <Text style={styles.motivationText}>Un paso pequeno tambien cuenta.</Text>
            <Text style={styles.motivationSub}>Sigue asi, estas logrando mucho.</Text>
          </View>
        </View>

        <Pressable onPress={() => setShowForm(true)}>
          <LinearGradient colors={['#FF6684', '#F150D4']} style={styles.addButton}>
            <Plus color="#FFF7FF" size={24} />
            <Text style={styles.addText}>Nuevo recordatorio</Text>
          </LinearGradient>
        </Pressable>

        <Pressable style={({ pressed }) => [styles.planButton, pressed && styles.pressed]} onPress={() => router.push('/planner')}>
          <CalendarDays color="#59D7FF" size={20} />
          <Text style={styles.planButtonText}>Ver plan semanal</Text>
        </Pressable>
      </SafeAreaView>

      <Modal animationType="slide" transparent visible={showForm} onRequestClose={() => setShowForm(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.formCard}>
            <Text style={styles.formTitle}>Nuevo recordatorio</Text>
            <TextInput
              placeholder="Nombre"
              placeholderTextColor="#9E88AD"
              style={styles.input}
              value={draft.title}
              onChangeText={(title) => setDraft((current) => ({ ...current, title }))}
            />
            <TextInput
              placeholder="Detalle"
              placeholderTextColor="#9E88AD"
              style={styles.input}
              value={draft.note}
              onChangeText={(note) => setDraft((current) => ({ ...current, note }))}
            />
            <Pressable style={styles.timeField} onPress={() => setShowTimePicker(true)}>
              <Text style={styles.timeFieldLabel}>Hora</Text>
              <Text style={styles.timeFieldValue}>{formatTimeLabel(draft.time)}</Text>
            </Pressable>
            <Text style={styles.formLabel}>Categoria</Text>
            <View style={styles.chips}>
              {CATEGORIES.map((category) => (
                <Pressable
                  key={category.key}
                  style={[styles.chip, draft.category === category.key && { backgroundColor: category.color, borderColor: category.color }]}
                  onPress={() => setDraft((current) => ({ ...current, category: category.key }))}>
                  <Text style={styles.chipText}>{category.key}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.formLabel}>Dias</Text>
            <View style={styles.chips}>
              {WEEK_DAYS.map((day) => (
                <Pressable key={day.key} style={[styles.dayChip, draft.days.includes(day.key) && styles.dayChipActive]} onPress={() => toggleDay(day.key)}>
                  <Text style={styles.chipText}>{day.short}</Text>
                </Pressable>
              ))}
            </View>
            <Pressable style={styles.permanentRow} onPress={() => setDraft((current) => ({ ...current, permanent: !current.permanent }))}>
              <View style={[styles.ticketBox, draft.permanent && styles.ticketBoxActive]}>
                {draft.permanent ? <CheckCircle2 color="#10351D" size={16} /> : null}
              </View>
              <View style={styles.permanentCopy}>
                <Text style={styles.permanentTitle}>Permanente</Text>
                <Text style={styles.permanentSub}>Guardar para todo el mes</Text>
              </View>
            </Pressable>
            <View style={styles.formActions}>
              <Pressable style={styles.cancelButton} onPress={() => setShowForm(false)}>
                <Text style={styles.cancelText}>Cancelar</Text>
              </Pressable>
              <Pressable style={styles.saveButton} onPress={addReminder}>
                <Text style={styles.saveText}>Guardar</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <TimePickerModal
        value={draft.time}
        visible={showTimePicker}
        onClose={() => setShowTimePicker(false)}
        onChange={(time) => setDraft((current) => ({ ...current, time }))}
      />

      <AlarmModal
        reminder={alarmReminder}
        onClose={() => setAlarmReminder(null)}
        onDone={() => alarmReminder && markDone(alarmReminder.id)}
        onSnooze={() => alarmReminder && snooze(alarmReminder.id)}
      />
    </ScrollView>
  );
}

function formatTimeLabel(time: string) {
  const [hourText, minuteText] = time.split(':');
  const hour24 = Number(hourText);
  const minute = Number(minuteText);
  if (!Number.isFinite(hour24) || !Number.isFinite(minute)) {
    return time;
  }

  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 || 12;
  return `${hour12.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')} ${period}`;
}

function parseTimeParts(time: string) {
  const [hourText, minuteText] = time.split(':');
  const hour24 = Number(hourText);
  const minute = Number(minuteText);
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 || 12;

  return { hour12, minute: Number.isFinite(minute) ? minute : 0, period };
}

function toTime(hour12: number, minute: number, period: string) {
  const normalizedHour = period === 'PM' ? (hour12 % 12) + 12 : hour12 % 12;
  return `${normalizedHour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
}

function TimePickerModal({ onChange, onClose, value, visible }: { onChange: (time: string) => void; onClose: () => void; value: string; visible: boolean }) {
  const parts = parseTimeParts(value);
  const hours = Array.from({ length: 12 }, (_, index) => index + 1);
  const minutes = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];

  function update(next: Partial<typeof parts>) {
    const merged = { ...parts, ...next };
    onChange(toTime(merged.hour12, merged.minute, merged.period));
  }

  return (
    <Modal animationType="fade" transparent visible={visible} onRequestClose={onClose}>
      <View style={styles.centerModalBackdrop}>
        <View style={styles.timePickerCard}>
          <Text style={styles.formTitle}>Selecciona la hora</Text>
          <Text style={styles.bigTime}>{formatTimeLabel(value)}</Text>
          <View style={styles.timePickerGrid}>
            <View style={styles.timeColumn}>
              <Text style={styles.formLabel}>Hora</Text>
              <View style={styles.timeOptions}>
                {hours.map((hour) => (
                  <Pressable key={hour} style={[styles.timeOption, parts.hour12 === hour && styles.timeOptionActive]} onPress={() => update({ hour12: hour })}>
                    <Text style={styles.timeOptionText}>{hour.toString().padStart(2, '0')}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <View style={styles.timeColumn}>
              <Text style={styles.formLabel}>Min</Text>
              <View style={styles.timeOptions}>
                {minutes.map((minute) => (
                  <Pressable key={minute} style={[styles.timeOption, parts.minute === minute && styles.timeOptionActive]} onPress={() => update({ minute })}>
                    <Text style={styles.timeOptionText}>{minute.toString().padStart(2, '0')}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <View style={styles.periodColumn}>
              <Text style={styles.formLabel}>AM/PM</Text>
              {['AM', 'PM'].map((period) => (
                <Pressable key={period} style={[styles.periodOption, parts.period === period && styles.timeOptionActive]} onPress={() => update({ period })}>
                  <Text style={styles.timeOptionText}>{period}</Text>
                </Pressable>
              ))}
            </View>
          </View>
          <Pressable style={styles.saveButton} onPress={onClose}>
            <Text style={styles.saveText}>Listo</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function AlarmModal({ onClose, onDone, onSnooze, reminder }: { reminder: Reminder | null; onClose: () => void; onDone: () => void; onSnooze: () => void }) {
  return (
    <Modal animationType="fade" transparent visible={!!reminder} onRequestClose={onClose}>
      <View style={styles.centerModalBackdrop}>
        <View style={styles.alarmCard}>
          <View style={styles.alarmIcon}>
            <Heart color="#FFF7FF" size={34} />
          </View>
          <Text style={styles.alarmTitle}>Recuerda: {reminder?.title}</Text>
          <Text style={styles.alarmSub}>{reminder?.note}</Text>
          <View style={styles.actions}>
            <Pressable style={styles.doneButton} onPress={onDone}>
              <CheckCircle2 color="#10351D" size={20} />
              <Text style={styles.doneText}>Ya hice</Text>
            </Pressable>
            <Pressable style={styles.snoozeButton} onPress={onSnooze}>
              <Text style={styles.snoozeText}>Aplazar {reminder?.snoozes ?? 0}/3</Text>
            </Pressable>
          </View>
          <Pressable style={styles.dismissButton} onPress={onClose}>
            <Text style={styles.dismissText}>Cerrar</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function ReminderCard({ reminder, onDelete, onDone, onSnooze }: { reminder: Reminder; onDelete: () => void; onDone: () => void; onSnooze: () => void }) {
  const isDone = reminder.status === 'completed';

  return (
    <Pressable style={styles.taskCard} onLongPress={onDelete} delayLongPress={450}>
      <View style={[styles.rail, { backgroundColor: reminder.color }]} />
      <View style={styles.taskHeader}>
        <View style={[styles.taskIcon, { backgroundColor: reminder.color }]}>
          <Heart color="#FFF7FF" size={28} />
        </View>
        <View style={styles.taskText}>
          <Text style={styles.taskTitle}>{reminder.title}</Text>
          <Text style={styles.taskSub}>{reminder.note}</Text>
        </View>
        <Text style={[styles.status, isDone && styles.statusDone]}>{isDone ? 'Completada' : 'Pendiente'}</Text>
      </View>
      <View style={styles.metaRow}>
        <Text style={styles.meta}>{reminder.days.map((day) => WEEK_DAYS.find((item) => item.key === day)?.short).join(' ')}</Text>
        <Text style={styles.meta}>{reminder.time}</Text>
        <Text style={styles.meta}>{reminder.category}</Text>
        {reminder.permanent ? <Text style={styles.permanentMeta}>✓ Mes</Text> : null}
      </View>
      <View style={styles.actions}>
        <Pressable style={({ pressed }) => [styles.doneButton, pressed && styles.pressed, isDone && styles.disabledButton]} onPress={onDone} disabled={isDone}>
          <CheckCircle2 color="#10351D" size={20} />
          <Text style={styles.doneText}>{isDone ? 'Hecho' : 'Ya hice'}</Text>
        </Pressable>
        <Pressable style={({ pressed }) => [styles.snoozeButton, pressed && styles.pressed]} onPress={onSnooze}>
          <Text style={styles.snoozeText}>Aplazar {reminder.snoozes}/3</Text>
        </Pressable>
      </View>
      <View style={styles.longHint}>
        <Trash2 color="#CDB8D8" size={14} />
        <Text style={styles.longHintText}>Mantener presionado para eliminar</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#130A24' },
  content: { paddingBottom: 30 },
  safeArea: { gap: 18, padding: 20 },
  topBar: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  brand: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  brandIcon: { alignItems: 'center', height: 58, justifyContent: 'center', width: 58 },
  brandLogo: { height: 58, resizeMode: 'contain', width: 58 },
  brandText: { color: '#FFF7FF', fontSize: 27, fontWeight: '900' },
  brandAccent: { color: '#F150D4' },
  bell: { alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 12, height: 52, justifyContent: 'center', width: 52 },
  title: { color: '#FFF7FF', fontSize: 32, fontWeight: '900' },
  subtitle: { color: '#CDB8D8', fontSize: 16, fontWeight: '700', marginTop: 8 },
  todayCard: { backgroundColor: '#2A173D', borderColor: '#4B2B64', borderRadius: 18, borderWidth: 1, gap: 14, padding: 14 },
  cardHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  sectionTitle: { color: '#FFF7FF', fontSize: 22, fontWeight: '900' },
  badge: { backgroundColor: '#FF6684', borderRadius: 99, color: '#FFF7FF', fontWeight: '900', overflow: 'hidden', paddingHorizontal: 11, paddingVertical: 6 },
  emptyCard: { backgroundColor: '#321C49', borderColor: '#5A3471', borderRadius: 14, borderWidth: 1, padding: 18 },
  emptyTitle: { color: '#FFF7FF', fontSize: 20, fontWeight: '900' },
  emptyText: { color: '#CDB8D8', marginTop: 6 },
  taskCard: { backgroundColor: '#321C49', borderColor: '#5A3471', borderRadius: 14, borderWidth: 1, gap: 14, overflow: 'hidden', padding: 14, paddingLeft: 20 },
  rail: { bottom: 0, left: 0, position: 'absolute', top: 0, width: 5 },
  taskHeader: { alignItems: 'center', flexDirection: 'row', gap: 12 },
  taskIcon: { alignItems: 'center', borderRadius: 12, height: 62, justifyContent: 'center', width: 62 },
  taskText: { flex: 1 },
  taskTitle: { color: '#FFF7FF', fontSize: 22, fontWeight: '900' },
  taskSub: { color: '#CDB8D8', fontSize: 15, marginTop: 4 },
  status: { backgroundColor: '#150A20', borderRadius: 99, color: '#FFC247', fontSize: 12, fontWeight: '900', overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 6 },
  statusDone: { color: '#74E59A' },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  meta: { backgroundColor: '#180B25', borderColor: '#4B2B64', borderRadius: 10, borderWidth: 1, color: '#FFF7FF', fontWeight: '800', paddingHorizontal: 13, paddingVertical: 9 },
  actions: { flexDirection: 'row', gap: 12 },
  doneButton: { alignItems: 'center', backgroundColor: '#74E59A', borderRadius: 16, flex: 1, flexDirection: 'row', gap: 8, justifyContent: 'center', paddingVertical: 15 },
  doneText: { color: '#10351D', fontWeight: '900' },
  snoozeButton: { alignItems: 'center', backgroundColor: '#B45CFF', borderRadius: 16, flex: 1, justifyContent: 'center', paddingVertical: 15 },
  snoozeText: { color: '#FFF7FF', fontWeight: '900' },
  longHint: { alignItems: 'center', flexDirection: 'row', gap: 6 },
  longHintText: { color: '#CDB8D8', fontSize: 12, fontWeight: '700' },
  progressCard: { backgroundColor: '#2A173D', borderColor: '#4B2B64', borderRadius: 18, borderWidth: 1, gap: 18, padding: 18 },
  percent: { color: '#CDB8D8', fontWeight: '900' },
  progressContent: { alignItems: 'center', flexDirection: 'row', gap: 18 },
  ring: { alignItems: 'center', borderRadius: 75, borderWidth: 12, height: 150, justifyContent: 'center', width: 150 },
  ringValue: { color: '#FFF7FF', fontSize: 34, fontWeight: '900' },
  ringLabel: { color: '#CDB8D8' },
  bars: { alignItems: 'flex-end', flex: 1, flexDirection: 'row', gap: 10, height: 130 },
  barTrack: { backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 99, flex: 1, height: '100%', justifyContent: 'flex-end', overflow: 'hidden' },
  bar: { borderRadius: 99, width: '100%' },
  motivationCard: { alignItems: 'center', backgroundColor: '#2A173D', borderColor: '#4B2B64', borderRadius: 18, borderWidth: 1, flexDirection: 'row', gap: 14, padding: 18 },
  star: { color: '#FFC247', fontSize: 42 },
  motivationCopy: { flex: 1 },
  motivationText: { color: '#FFF7FF', fontSize: 19, fontWeight: '900' },
  motivationSub: { color: '#F150D4', fontWeight: '900', marginTop: 7 },
  addButton: { alignItems: 'center', borderRadius: 16, flexDirection: 'row', gap: 10, justifyContent: 'center', padding: 18 },
  addText: { color: '#FFF7FF', fontSize: 17, fontWeight: '900' },
  planButton: { alignItems: 'center', backgroundColor: '#2A173D', borderColor: '#4B2B64', borderRadius: 16, borderWidth: 1, flexDirection: 'row', gap: 8, justifyContent: 'center', padding: 17 },
  planButtonText: { color: '#59D7FF', fontSize: 16, fontWeight: '900' },
  modalBackdrop: { backgroundColor: 'rgba(5,2,10,0.76)', flex: 1, justifyContent: 'flex-end', padding: 16 },
  formCard: { backgroundColor: '#2A173D', borderColor: '#4B2B64', borderRadius: 20, borderWidth: 1, gap: 12, padding: 18 },
  formTitle: { color: '#FFF7FF', fontSize: 24, fontWeight: '900' },
  input: { backgroundColor: '#180B25', borderColor: '#4B2B64', borderRadius: 14, borderWidth: 1, color: '#FFF7FF', fontSize: 16, fontWeight: '700', paddingHorizontal: 14, paddingVertical: 13 },
  timeField: { backgroundColor: '#180B25', borderColor: '#4B2B64', borderRadius: 14, borderWidth: 1, gap: 6, paddingHorizontal: 14, paddingVertical: 13 },
  timeFieldLabel: { color: '#9E88AD', fontSize: 13, fontWeight: '900', textTransform: 'uppercase' },
  timeFieldValue: { color: '#FFC247', fontSize: 24, fontWeight: '900' },
  formLabel: { color: '#CDB8D8', fontSize: 13, fontWeight: '900', marginTop: 4, textTransform: 'uppercase' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderColor: '#4B2B64', borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10 },
  dayChip: { backgroundColor: '#180B25', borderColor: '#4B2B64', borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10 },
  dayChipActive: { backgroundColor: '#B45CFF', borderColor: '#B45CFF' },
  chipText: { color: '#FFF7FF', fontWeight: '900' },
  permanentRow: { alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.04)', borderColor: '#4B2B64', borderRadius: 14, borderWidth: 1, flexDirection: 'row', gap: 10, padding: 12 },
  ticketBox: { alignItems: 'center', backgroundColor: '#180B25', borderColor: '#4B2B64', borderRadius: 8, borderWidth: 1, height: 28, justifyContent: 'center', width: 28 },
  ticketBoxActive: { backgroundColor: '#74E59A', borderColor: '#74E59A' },
  permanentCopy: { flex: 1 },
  permanentTitle: { color: '#FFF7FF', fontSize: 15, fontWeight: '900' },
  permanentSub: { color: '#CDB8D8', fontSize: 12, fontWeight: '700', marginTop: 2 },
  permanentMeta: { backgroundColor: 'rgba(116,229,154,0.12)', borderColor: '#74E59A', borderRadius: 10, borderWidth: 1, color: '#74E59A', fontWeight: '900', paddingHorizontal: 10, paddingVertical: 9 },
  formActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  cancelButton: { alignItems: 'center', borderColor: '#4B2B64', borderRadius: 14, borderWidth: 1, flex: 1, padding: 15 },
  cancelText: { color: '#CDB8D8', fontWeight: '900' },
  saveButton: { alignItems: 'center', backgroundColor: '#74E59A', borderRadius: 14, flex: 1, padding: 15 },
  saveText: { color: '#10351D', fontWeight: '900' },
  centerModalBackdrop: { alignItems: 'center', backgroundColor: 'rgba(5,2,10,0.78)', flex: 1, justifyContent: 'center', padding: 18 },
  timePickerCard: { backgroundColor: '#2A173D', borderColor: '#5A3471', borderRadius: 20, borderWidth: 1, gap: 14, maxWidth: 520, padding: 18, width: '100%' },
  bigTime: { color: '#FFC247', fontSize: 36, fontWeight: '900', textAlign: 'center' },
  timePickerGrid: { flexDirection: 'row', gap: 10 },
  timeColumn: { flex: 1, gap: 8 },
  periodColumn: { gap: 8, width: 76 },
  timeOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  timeOption: { alignItems: 'center', backgroundColor: '#180B25', borderColor: '#4B2B64', borderRadius: 12, borderWidth: 1, minWidth: 45, paddingHorizontal: 8, paddingVertical: 10 },
  periodOption: { alignItems: 'center', backgroundColor: '#180B25', borderColor: '#4B2B64', borderRadius: 12, borderWidth: 1, paddingVertical: 14 },
  timeOptionActive: { backgroundColor: '#B45CFF', borderColor: '#B45CFF' },
  timeOptionText: { color: '#FFF7FF', fontWeight: '900' },
  alarmCard: { backgroundColor: '#321C49', borderColor: '#FF6684', borderRadius: 22, borderWidth: 1, gap: 14, maxWidth: 480, padding: 20, width: '100%' },
  alarmIcon: { alignItems: 'center', alignSelf: 'center', backgroundColor: '#FF6684', borderRadius: 18, height: 74, justifyContent: 'center', width: 74 },
  alarmTitle: { color: '#FFF7FF', fontSize: 25, fontWeight: '900', textAlign: 'center' },
  alarmSub: { color: '#CDB8D8', fontSize: 16, fontWeight: '700', textAlign: 'center' },
  dismissButton: { alignItems: 'center', padding: 10 },
  dismissText: { color: '#CDB8D8', fontWeight: '900' },
  pressed: { opacity: 0.7 },
  disabledButton: { opacity: 0.55 },
});
