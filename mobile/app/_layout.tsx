import { Stack } from "expo-router";
import { StatusBar } from "react-native";

export default function RootLayout() {
  return (
    <>
      <StatusBar barStyle="light-content" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: "#10182b" },
          headerTintColor: "#f4f7fb",
          contentStyle: { backgroundColor: "#0b1020" },
          headerTitleStyle: { fontWeight: "700" },
        }}
      >
        <Stack.Screen name="index" options={{ title: "Freelance Agent" }} />
        <Stack.Screen name="notifications" options={{ title: "اعلان‌ها" }} />
        <Stack.Screen name="agent" options={{ title: "موتور اجرای پروژه" }} />
        <Stack.Screen name="login" options={{ title: "ورود" }} />
        <Stack.Screen name="register" options={{ title: "ساخت حساب" }} />
      </Stack>
    </>
  );
}
