import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { CheckCircle2, Circle, Heart } from 'lucide-react-native';
import { Reminder, WEEK_DAYS, remindersForDay, weeklyProgress } from '../lib/reminders';
import { deleteReminderById, loadReminders, saveReminders } from '../lib/storage';
import { cancelReminderNotifications } from '../lib/notifications';

export default function Planner() {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const progress = useMemo(() => weeklyProgress(reminders), [reminders]);

  useFocusEffect(
    useCallback(() => {
      loadReminders().then(setReminders);
    }, []),
  );

  async function persist(nextReminders: Reminder[]) {
    setReminders(nextReminders);
    await saveReminders(nextReminders);
  }

  async function markDone(id: string) {
    const current = reminders.find((reminder) => reminder.id === id);
    if (current) {
      await cancelReminderNotifications(current);
    }

    await persist(
      reminders.map((reminder) =>
        reminder.id === id ? { ...reminder, status: 'completed' as const, notificationIds: [], updatedAt: new Date().toISOString() } : reminder,
      ),
    );
  }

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
        },
      },
    ]);
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>Plan semanal</Text>
          <Text style={styles.subtitle}>{progress}% completado esta semana</Text>
        </View>

        {WEEK_DAYS.map((day) => {
          const dayReminders = remindersForDay(reminders, day.key);
          return (
            <View key={day.key} style={styles.dayCard}>
              <View style={styles.dayHeader}>
                <Text style={styles.dayTitle}>{day.label}</Text>
                <Text style={styles.dayBadge}>{dayReminders.length}</Text>
              </View>
              {dayReminders.length === 0 ? (
                <Text style={styles.empty}>Sin recordatorios.</Text>
              ) : (
                dayReminders.map((reminder) => (
                  <Pressable key={reminder.id} style={styles.row} onLongPress={() => confirmDelete(reminder.id)} delayLongPress={450}>
                    <View style={[styles.icon, { backgroundColor: reminder.color }]}>
                      <Heart color="#FFF7FF" size={18} />
                    </View>
                    <View style={styles.rowText}>
                      <Text style={styles.rowTitle}>{reminder.title}</Text>
                      <Text style={styles.rowSub}>{reminder.note}</Text>
                    </View>
                    <Text style={styles.time}>{reminder.time}</Text>
                    <Pressable style={[styles.smallAction, reminder.status === 'completed' && styles.smallActionDone]} onPress={() => markDone(reminder.id)}>
                      {reminder.status === 'completed' ? <CheckCircle2 color="#10351D" size={16} /> : <Circle color="#CDB8D8" size={15} />}
                    </Pressable>
                  </Pressable>
                ))
              )}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: '#130A24', flex: 1 },
  content: { gap: 14, padding: 20, paddingBottom: 34 },
  header: { gap: 6, marginBottom: 4 },
  title: { color: '#FFF7FF', fontSize: 30, fontWeight: '900', textAlign: 'center' },
  subtitle: { color: '#CDB8D8', fontSize: 16, fontWeight: '700', textAlign: 'center' },
  dayCard: { backgroundColor: '#2A173D', borderColor: '#4B2B64', borderRadius: 18, borderWidth: 1, gap: 10, padding: 14 },
  dayHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  dayTitle: { color: '#FFF7FF', fontSize: 18, fontWeight: '900' },
  dayBadge: { backgroundColor: '#B45CFF', borderRadius: 99, color: '#FFF7FF', fontWeight: '900', overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 5 },
  empty: { color: '#CDB8D8', fontWeight: '700', paddingVertical: 8 },
  row: { alignItems: 'center', backgroundColor: '#321C49', borderColor: '#5A3471', borderRadius: 14, borderWidth: 1, flexDirection: 'row', gap: 10, padding: 12 },
  icon: { alignItems: 'center', borderRadius: 10, height: 42, justifyContent: 'center', width: 42 },
  rowText: { flex: 1 },
  rowTitle: { color: '#FFF7FF', fontSize: 16, fontWeight: '900' },
  rowSub: { color: '#CDB8D8', marginTop: 3 },
  time: { color: '#FFF7FF', fontWeight: '900' },
  smallAction: { alignItems: 'center', backgroundColor: '#180B25', borderRadius: 99, height: 32, justifyContent: 'center', width: 32 },
  smallActionDone: { backgroundColor: '#74E59A' },
});
