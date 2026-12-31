import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";

export default function RootLayout() {
  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: "#10182b" },
          headerTintColor: "#f4f7fb",
          contentStyle: { backgroundColor: "#0b1020" },
          headerTitleStyle: { fontWeight: "700" },
        }}
      >
        <Stack.Screen name="index" options={{ title: "Freelance Agent" }} />
        <Stack.Screen name="login" options={{ title: "ورود" }} />
        <Stack.Screen name="register" options={{ title: "ساخت حساب" }} />
      </Stack>
    </>
  );
}
