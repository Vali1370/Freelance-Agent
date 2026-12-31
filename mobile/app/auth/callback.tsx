import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { supabase } from "@/lib/supabase";

export default function AuthCallbackScreen() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const [message, setMessage] = useState("در حال تأیید ایمیل و ورود...");

  useEffect(() => {
    let active = true;

    async function finishAuth() {
      if (!code || typeof code !== "string") {
        setMessage("کد تأیید در پیوند وجود ندارد. دوباره درخواست تأیید بده.");
        return;
      }

      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!active) return;
      if (error) {
        setMessage("تأیید انجام نشد. ممکن است پیوند منقضی یا قبلاً استفاده شده باشد.");
        return;
      }
      router.replace("/");
    }

    void finishAuth();
    return () => { active = false; };
  }, [code]);

  return (
    <View style={styles.screen}>
      <ActivityIndicator color="#70d6b2" />
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#0b1020", justifyContent: "center", alignItems: "center", padding: 28, gap: 18 },
  message: { color: "#f4f7fb", textAlign: "center", lineHeight: 26 },
});
