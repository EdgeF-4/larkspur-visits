import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { color } from '../src/ui/theme';

export default function Layout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: color.bg },
          headerTintColor: color.text,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: color.bg },
        }}>
        <Stack.Screen name="index" options={{ title: 'Larkspur Visits' }} />
        <Stack.Screen name="sign-in" options={{ title: 'Sign in' }} />
        <Stack.Screen name="visit/[id]" options={{ title: 'Visit' }} />
        <Stack.Screen name="team" options={{ title: 'Team' }} />
        <Stack.Screen name="join" options={{ title: 'Join an agency' }} />
      </Stack>
    </>
  );
}
