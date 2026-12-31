import { useCallback, useEffect, useState } from "react";
import { Link } from "expo-router";
import { ActivityIndicator, FlatList, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { supabase } from "@/lib/supabase";

type AlertItem = {
  id: string;
  title: string;
  body: string;
  score: number;
  matched_skills: string[];
  reasons: string[];
  cautions: string[];
  read_at: string | null;
  created_at: string;
  job_url: string;
  job_source: string;
  job_category: string;
};

const apiBase = process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, "");

export default function NotificationsScreen() {
  const [items, setItems] = useState<AlertItem[]>([]);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token || !apiBase) {
      setMessage("ابتدا وارد حساب شو و آدرس API را تنظیم کن.");
      setBusy(false);
      return;
    }
    try {
      const response = await fetch(`${apiBase}/api/notifications`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "دریافت اعلان‌ها ناموفق بود.");
      setItems(Array.isArray(body.notifications) ? body.notifications : []);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "خطا در دریافت اعلان‌ها.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function markAllRead() {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token || !apiBase) return;
    const response = await fetch(`${apiBase}/api/notifications`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ all: true }),
    });
    if (response.ok) await load();
  }

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Link href="/" style={styles.link}>بازگشت</Link>
        <Text style={styles.title}>اعلان‌های هوشمند</Text>
      </View>
      <Pressable style={styles.action} onPress={markAllRead}>
        <Text style={styles.actionText}>خواندن همه اعلان‌ها</Text>
      </Pressable>
      {busy ? <ActivityIndicator color="#70d6b2" /> : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={<Text style={styles.muted}>هنوز اعلان متناسبی ثبت نشده است.</Text>}
          renderItem={({ item }) => (
            <View style={[styles.card, item.read_at ? styles.read : null]}>
              <View style={styles.row}>
                <Text style={styles.score}>{item.score}/100</Text>
                <Text style={styles.title}>{item.title}</Text>
              </View>
              <Text style={styles.muted}>{item.job_source} · {item.job_category}</Text>
              {!!item.matched_skills?.length && <Text style={styles.text}>مهارت‌های منطبق: {item.matched_skills.join("، ")}</Text>}
              {item.reasons?.map((reason, index) => <Text key={index} style={styles.text}>• {reason}</Text>)}
              {item.cautions?.map((caution, index) => <Text key={index} style={styles.warning}>• {caution}</Text>)}
              <Text style={styles.date}>{new Date(item.created_at).toLocaleString()}</Text>
              <Pressable onPress={() => void Linking.openURL(item.job_url)}>
                <Text style={styles.link}>مشاهده آگهی اصلی</Text>
              </Pressable>
            </View>
          )}
        />
      )}
      {!!message && <Text style={styles.warning}>{message}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 18, gap: 12 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { color: "#f4f7fb", fontSize: 20, fontWeight: "900", textAlign: "right" },
  link: { color: "#70d6b2", fontSize: 12 },
  action: { alignSelf: "flex-end", borderColor: "#70d6b2", borderWidth: 1, borderRadius: 10, padding: 10 },
  actionText: { color: "#70d6b2", fontWeight: "800" },
  list: { gap: 12, paddingBottom: 24 },
  card: { backgroundColor: "#141c30", borderColor: "#70d6b2", borderWidth: 1, borderRadius: 15, padding: 15, gap: 8 },
  read: { borderColor: "#28344d", opacity: 0.75 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 10 },
  score: { color: "#70d6b2", fontWeight: "900", fontSize: 18 },
  muted: { color: "#a8b3c7", textAlign: "right" },
  text: { color: "#e2e8f0", textAlign: "right", lineHeight: 22 },
  warning: { color: "#ffbf69", textAlign: "right", lineHeight: 22 },
  date: { color: "#8290a8", fontSize: 11, textAlign: "right" },
});
