import { Tabs } from 'expo-router';
import { Image } from 'react-native';
import { CalendarDays } from 'lucide-react-native';

export default function Layout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#59D7FF',
        tabBarInactiveTintColor: '#CDB8D8',
        tabBarStyle: {
          backgroundColor: '#1B0D2F',
          borderTopColor: '#2F1A46',
          height: 76,
          paddingBottom: 14,
          paddingTop: 8,
        },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Inicio', tabBarIcon: ({ focused }) => <Image source={require('../../assets/images/app-icon.png')} style={{ height: 30, opacity: focused ? 1 : 0.55, resizeMode: 'contain', width: 30 }} /> }} />
      <Tabs.Screen name="planner" options={{ title: 'Plan', tabBarIcon: ({ color }) => <CalendarDays color={color} size={24} /> }} />
    </Tabs>
  );
}
