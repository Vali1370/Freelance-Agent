import { useCallback, useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View, ActivityIndicator } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { supabase } from "@/lib/supabase";

const apiBase = process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, "");

type Recommendation = {
  job: { id: string; title: string; source: string; category: string; url: string };
  evaluation: {
    score: number;
    level: "high" | "medium" | "low";
    matchedSkills: string[];
    reasons: string[];
    cautions: string[];
  };
};

export default function RecommendationsScreen() {
  const [items, setItems] = useState<Recommendation[]>([]);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setBusy(true);
    setMessage("");
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      const session = data.session;
      if (!session) {
        router.replace("/login");
        return;
      }
      if (!apiBase) throw new Error("آدرس API تنظیم نشده است.");
      const base = new URL(apiBase);
      if (base.protocol !== "https:" && base.hostname !== "localhost") {
        throw new Error("آدرس API باید از HTTPS استفاده کند.");
      }
      const response = await fetch(`${apiBase}/api/jobs/evaluate`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "ارزیابی پروژه‌ها ناموفق بود.");
      setItems(Array.isArray(body.recommendations) ? body.recommendations : []);
      if (!body.recommendations?.length) {
        setMessage("هنوز پروژه‌ای برای ارزیابی در حساب تو ثبت نشده است.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "خطای نامشخص");
    } finally {
      setBusy(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Pressable onPress={() => router.back()}><Text style={styles.back}>← بازگشت</Text></Pressable>
      <Text style={styles.brand}>FREELANCE AGENT</Text>
      <Text style={styles.heading}>پیشنهادهای هوشمند</Text>
      <Text style={styles.muted}>امتیازها با پروفایل ذخیره‌شده تو محاسبه می‌شوند.</Text>
      <Pressable style={styles.refresh} onPress={load} disabled={busy}>
        <Text style={styles.refreshText}>{busy ? "در حال ارزیابی..." : "ارزیابی دوباره"}</Text>
      </Pressable>
      {busy && <ActivityIndicator color="#70d6b2" />}
      {!!message && <Text style={styles.muted}>{message}</Text>}
      {items.map(({ job, evaluation }) => (
        <View key={job.id} style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.score}>{evaluation.score}/100</Text>
            <Text style={styles.jobTitle}>{job.title}</Text>
          </View>
          <Text style={styles.muted}>{job.source} · {job.category}</Text>
          <Text style={styles.detail}>مهارت‌های منطبق: {evaluation.matchedSkills.join("، ") || "موردی شناسایی نشد"}</Text>
          {evaluation.reasons.map((reason) => <Text key={reason} style={styles.reason}>✓ {reason}</Text>)}
          {evaluation.cautions.map((caution) => <Text key={caution} style={styles.caution}>! {caution}</Text>)}
          <Pressable style={styles.open} onPress={() => void Linking.openURL(job.url)}>
            <Text style={styles.openText}>مشاهده آگهی</Text>
          </Pressable>
        </View>
      ))}
      <Text style={styles.footer}>امتیاز بالا تضمین‌کننده استخدام یا درآمد نیست. ارسال پیشنهاد همچنان نیازمند تأیید توست.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#0b1020" },
  content: { padding: 20, paddingTop: 28, gap: 12 },
  back: { color: "#70d6b2", fontWeight: "800", marginBottom: 8 },
  brand: { color: "#70d6b2", fontSize: 11, fontWeight: "900", letterSpacing: 2, textAlign: "right" },
  heading: { color: "#f4f7fb", fontSize: 27, fontWeight: "900", textAlign: "right" },
  muted: { color: "#a8b3c7", textAlign: "right", lineHeight: 23 },
  refresh: { backgroundColor: "#70d6b2", padding: 13, borderRadius: 12, alignItems: "center", marginVertical: 8 },
  refreshText: { color: "#092018", fontWeight: "900" },
  card: { backgroundColor: "#141c30", borderColor: "#28344d", borderWidth: 1, borderRadius: 15, padding: 15, gap: 9 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 10 },
  score: { color: "#70d6b2", fontSize: 17, fontWeight: "900" },
  jobTitle: { color: "#f4f7fb", fontSize: 16, fontWeight: "900", textAlign: "right", flex: 1 },
  detail: { color: "#d4dbea", textAlign: "right" },
  reason: { color: "#a8b3c7", textAlign: "right", lineHeight: 22 },
  caution: { color: "#f0cb79", textAlign: "right", lineHeight: 22 },
  open: { alignSelf: "flex-end", borderColor: "#70d6b2", borderWidth: 1, borderRadius: 10, padding: 10, marginTop: 4 },
  openText: { color: "#70d6b2", fontWeight: "800" },
  footer: { color: "#8290a8", fontSize: 11, textAlign: "center", lineHeight: 20, marginVertical: 12 },
});
