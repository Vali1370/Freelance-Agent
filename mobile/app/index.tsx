import { useCallback, useEffect, useState } from "react";
import { Link, router, useFocusEffect } from "expo-router";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { readCachedJobs, saveCachedJobs } from "@/lib/job-cache";

type Job = {
  id: string;
  title: string;
  source: string;
  category: string;
  status: string;
  url: string;
  published_at: string | null;
};

const apiBase = process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, "");

export default function HomeScreen() {
  const [session, setSession] = useState<Session | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [busy, setBusy] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshingSources, setRefreshingSources] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return;
      if (error) setMessage(error.message);
      setSession(data.session);
      setBusy(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (!next) setJobs([]);
    });

    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const loadJobs = useCallback(async (manual = false) => {
    if (!session) return;

    manual ? setRefreshing(true) : setBusy(true);
    setMessage("");
    let cached: Job[] = [];
    try {
      cached = await readCachedJobs(session.user.id);
      if (cached.length > 0) {
        setJobs(cached);
        setBusy(false);
      }

      if (!apiBase) {
        throw new Error("آدرس API تنظیم نشده است؛ مقدار EXPO_PUBLIC_API_BASE_URL را پیکربندی کن.");
      }

      const apiUrl = new URL(apiBase);
      if (apiUrl.protocol !== "https:" && apiUrl.hostname !== "localhost") {
        throw new Error("آدرس API باید از HTTPS استفاده کند.");
      }

      const response = await fetch(`${apiBase}/api/jobs?limit=50`, {
        headers: { Authorization: `Bearer ${session.access_token}` },
        cache: "no-store",
      });
      const body = await response.json();
      if (!response.ok) {
        if (response.status === 401) {
          await supabase.auth.signOut();
          setMessage("نشست منقضی شده است؛ دوباره وارد شو.");
          return;
        }
        throw new Error(body.message || "دریافت پروژه‌ها ناموفق بود.");
      }
      const freshJobs: Job[] = Array.isArray(body.jobs) ? body.jobs : [];
      setJobs(freshJobs);
      await saveCachedJobs(session.user.id, freshJobs);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "ارتباط با سرور برقرار نشد.";
      setMessage(cached.length > 0 ? `${reason}؛ نسخه ذخیره‌شده نمایش داده می‌شود.` : reason);
    } finally {
      setBusy(false);
      setRefreshing(false);
    }
  }, [session]);

  useFocusEffect(
    useCallback(() => {
      if (session) void loadJobs();
    }, [session, loadJobs]),
  );

  async function refreshSources() {
    if (!session || !apiBase) return;
    setRefreshingSources(true);
    setMessage("");
    try {
      const response = await fetch(`${apiBase}/api/jobs/refresh`, {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "جستجوی فرصت‌های تازه ناموفق بود.");
      await loadJobs(true);
      setMessage(`تعداد ${body.discovered} فرصت شناسایی شد؛ ${body.saved} مورد ثبت شد.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "به‌روزرسانی منابع ناموفق بود.");
    } finally {
      setRefreshingSources(false);
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  if (busy && !session) {
    return <View style={styles.center}><ActivityIndicator color="#70d6b2" /><Text style={styles.muted}>در حال آماده‌سازی...</Text></View>;
  }

  if (!session) {
    return (
      <View style={styles.center}>
        <Text style={styles.brand}>FREELANCE AGENT</Text>
        <Text style={styles.hero}>فرصت‌های کاری،{ "
" }هوشمندانه‌تر.</Text>
        <Text style={styles.muted}>یک حساب مشترک برای موبایل و کامپیوتر</Text>
        <Pressable style={styles.primary} onPress={() => router.push("/login")}>
          <Text style={styles.primaryText}>ورود به حساب</Text>
        </Pressable>
        <Link href="/register" style={styles.link}>هنوز حساب نداری؟ ثبت‌نام کن</Link>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <View style={styles.top}>
        <View>
          <Text style={styles.brand}>FREELANCE AGENT</Text>
          <Text style={styles.heading}>فرصت‌های من</Text>
          <Text style={styles.muted}>{session.user.email ?? "حساب کاربری"}</Text>
        </View>
        <View style={styles.actions}>
          <Pressable onPress={() => router.push("/profile")} style={styles.outline}>
            <Text style={styles.outlineText}>پروفایل</Text>
          </Pressable>
          <Pressable onPress={() => router.push("/notifications")} style={styles.outline}>
            <Text style={styles.outlineText}>اعلان‌ها</Text>
          </Pressable>
          <Pressable onPress={() => router.push("/agent")} style={styles.outline}>
            <Text style={styles.outlineText}>موتور اجرا</Text>
          </Pressable>
          <Pressable onPress={() => router.push("/recommendations")} style={styles.outline}>
            <Text style={styles.outlineText}>ارزیابی</Text>
          </Pressable>
          <Pressable onPress={signOut} style={styles.outline}>
            <Text style={styles.outlineText}>خروج</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.summary}>
        <Text style={styles.summaryNumber}>{jobs.length}</Text>
        <Text style={styles.summaryLabel}>فرصت ثبت‌شده برای حساب تو</Text>
      </View>
      <Pressable style={styles.primary} onPress={refreshSources} disabled={refreshingSources || refreshing}>
        <Text style={styles.primaryText}>{refreshingSources ? "در حال جستجوی منابع..." : "جستجوی فرصت‌های تازه"}</Text>
      </Pressable>

      {!!message && <Text style={styles.error}>{message}</Text>}
      {busy && jobs.length === 0 ? (
        <View style={styles.center}><ActivityIndicator color="#70d6b2" /><Text style={styles.muted}>در حال دریافت فرصت‌ها...</Text></View>
      ) : (
        <FlatList
          data={jobs}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadJobs(true)} tintColor="#70d6b2" />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>هنوز پروژه‌ای پیدا نشده</Text>
              <Text style={styles.muted}>پس از اتصال منبع کاری مجاز، فرصت‌های واقعی اینجا نمایش داده می‌شوند.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.job}>
              <Text style={styles.jobTitle}>{item.title}</Text>
              <Text style={styles.muted}>{item.source} · {item.category} · {item.status}</Text>
            </View>
          )}
        />
      )}
      <Text style={styles.footer}>ارسال پیشنهاد یا پذیرش پروژه بدون تأیید تو انجام نمی‌شود.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, padding: 20, paddingTop: 24 },
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 26, gap: 16 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  actions: { flexDirection: "row", alignItems: "center", gap: 8 },
  brand: { color: "#70d6b2", fontSize: 11, fontWeight: "900", letterSpacing: 2, textAlign: "right" },
  heading: { color: "#f4f7fb", fontSize: 27, fontWeight: "900", textAlign: "right", marginTop: 8 },
  hero: { color: "#f4f7fb", fontSize: 30, fontWeight: "900", textAlign: "center", lineHeight: 45 },
  muted: { color: "#a8b3c7", textAlign: "right", lineHeight: 24 },
  primary: { width: "100%", backgroundColor: "#70d6b2", borderRadius: 13, padding: 16, alignItems: "center", marginTop: 12 },
  primaryText: { color: "#092018", fontWeight: "900", fontSize: 16 },
  link: { color: "#70d6b2", padding: 10 },
  outline: { borderColor: "#70d6b2", borderWidth: 1, borderRadius: 11, paddingVertical: 10, paddingHorizontal: 14 },
  outlineText: { color: "#70d6b2", fontWeight: "800" },
  summary: { backgroundColor: "#141c30", borderColor: "#28344d", borderWidth: 1, borderRadius: 18, padding: 18, marginTop: 22, alignItems: "flex-end" },
  summaryNumber: { color: "#70d6b2", fontSize: 32, fontWeight: "900" },
  summaryLabel: { color: "#a8b3c7", marginTop: 4 },
  list: { paddingVertical: 14, gap: 12, flexGrow: 1 },
  job: { backgroundColor: "#141c30", borderColor: "#28344d", borderWidth: 1, borderRadius: 15, padding: 16, gap: 7 },
  jobTitle: { color: "#f4f7fb", fontWeight: "800", fontSize: 16, textAlign: "right" },
  empty: { alignItems: "center", padding: 28, gap: 8 },
  emptyTitle: { color: "#f4f7fb", fontSize: 18, fontWeight: "800" },
  error: { color: "#ff9b9b", textAlign: "right", marginTop: 14 },
  footer: { color: "#8290a8", fontSize: 11, textAlign: "center", paddingVertical: 10 },
});
