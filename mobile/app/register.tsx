import { useState } from "react";
import { Link, router } from "expo-router";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { supabase } from "@/lib/supabase";

export default function RegisterScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setMessage("");
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: "freelanceagent://auth/callback" },
      });
      if (error) throw error;
      if (data.session) {
        router.replace("/");
      } else {
        setMessage("حساب ساخته شد. ایمیلت را برای تأیید حساب بررسی کن.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "ساخت حساب انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.card}>
        <Text style={styles.eyebrow}>FREELANCE AGENT</Text>
        <Text style={styles.title}>ساخت حساب جدید</Text>
        <Text style={styles.subtitle}>همین حساب در نسخه وب و اندروید استفاده می‌شود.</Text>
        <TextInput
          style={styles.input}
          placeholder="ایمیل"
          placeholderTextColor="#8290a8"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          value={email}
          onChangeText={setEmail}
        />
        <TextInput
          style={styles.input}
          placeholder="گذرواژه (حداقل ۸ نویسه)"
          placeholderTextColor="#8290a8"
          secureTextEntry
          autoComplete="new-password"
          value={password}
          onChangeText={setPassword}
        />
        {!!message && <Text style={styles.notice}>{message}</Text>}
        <Pressable style={styles.button} onPress={submit} disabled={busy}>
          {busy ? <ActivityIndicator color="#092018" /> : <Text style={styles.buttonText}>ساخت حساب</Text>}
        </Pressable>
        <Link href="/login" style={styles.link}>قبلاً حساب ساخته‌ای؟ ورود</Link>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: "center", padding: 22 },
  card: { backgroundColor: "#141c30", borderColor: "#28344d", borderWidth: 1, borderRadius: 22, padding: 22, gap: 14 },
  eyebrow: { color: "#70d6b2", fontSize: 12, letterSpacing: 2, fontWeight: "800" },
  title: { color: "#f4f7fb", fontSize: 26, fontWeight: "800", textAlign: "right" },
  subtitle: { color: "#a8b3c7", textAlign: "right", lineHeight: 24 },
  input: { backgroundColor: "#0b1324", color: "#f4f7fb", borderColor: "#28344d", borderWidth: 1, borderRadius: 12, padding: 14, textAlign: "right" },
  button: { backgroundColor: "#70d6b2", padding: 15, borderRadius: 12, alignItems: "center", minHeight: 50, justifyContent: "center" },
  buttonText: { color: "#092018", fontWeight: "800", fontSize: 16 },
  notice: { color: "#70d6b2", textAlign: "right", lineHeight: 24 },
  link: { color: "#70d6b2", textAlign: "center", padding: 8 },
});
