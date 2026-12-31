import { useCallback, useState } from "react";
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import { supabase } from "@/lib/supabase";

const apiBase = process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, "");

type Job = { id: string; title: string; source: string; category: string };
type Run = {
  id: string;
  job_title: string;
  status: string;
  provider_status?: string | null;
  estimated_hours_min: string;
  estimated_hours_max: string;
  plan: {
    estimateNote: string;
    steps: { title: string; description: string }[];
  };
  artifacts?: { id: string; artifact_type: "text" | "image" | "video"; file_name: string; mime_type: string }[];
};

type ArtifactDetail = { content?: string; downloadUrl?: string; fileName: string };
type Capabilities = { text: { configured: boolean }; image: { configured: boolean }; video: { configured: boolean } };

export default function AgentScreen() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);
  const [scope, setScope] = useState("");
  const [busy, setBusy] = useState(true);
  const [working, setWorking] = useState("");
  const [message, setMessage] = useState("");
  const [artifactDetails, setArtifactDetails] = useState<Record<string, ArtifactDetail>>({});

  const getAuth = useCallback(async () => {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (!data.session) {
      router.replace("/login");
      throw new Error("برای ادامه وارد حساب شو.");
    }
    if (!apiBase) throw new Error("آدرس API تنظیم نشده است.");
    const base = new URL(apiBase);
    if (base.protocol !== "https:" && base.hostname !== "localhost") {
      throw new Error("آدرس API باید از HTTPS استفاده کند.");
    }
    return { token: data.session.access_token };
  }, []);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const { token } = await getAuth();
      const headers = { Authorization: `Bearer ${token}` };
      const [jobResponse, runResponse, capabilityResponse] = await Promise.all([
        fetch(`${apiBase}/api/jobs?limit=100`, { headers, cache: "no-store" }),
        fetch(`${apiBase}/api/agent/runs`, { headers, cache: "no-store" }),
        fetch(`${apiBase}/api/agent/capabilities`, { headers, cache: "no-store" }),
      ]);
      const [jobBody, runBody, capabilityBody] = await Promise.all([
        jobResponse.json(), runResponse.json(), capabilityResponse.json(),
      ]);
      if (!jobResponse.ok || !runResponse.ok || !capabilityResponse.ok) throw new Error(jobBody.message || runBody.message || capabilityBody.message || "بارگذاری اطلاعات ناموفق بود.");
      setJobs(Array.isArray(jobBody.jobs) ? jobBody.jobs : []);
      setRuns(Array.isArray(runBody.runs) ? runBody.runs : []);
      setCapabilities(capabilityBody.capabilities ?? null);
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "خطای نامشخص");
    } finally {
      setBusy(false);
    }
  }, [getAuth]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  async function createPlan(jobId: string) {
    setWorking(jobId);
    setMessage("");
    try {
      const { token } = await getAuth();
      const response = await fetch(`${apiBase}/api/agent/runs`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ jobId, scope }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || body.error || "ساخت برنامه ناموفق بود.");
      await load();
      setMessage("برنامه اولیه ساخته شد؛ هنوز هیچ کاری اجرا نشده است.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "ساخت برنامه ناموفق بود.");
    } finally {
      setWorking("");
    }
  }

  async function approve(id: string) {
    setWorking(id);
    setMessage("");
    try {
      const { token } = await getAuth();
      const response = await fetch(`${apiBase}/api/agent/runs/${id}/approve`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || body.error || "تأیید برنامه ناموفق بود.");
      await load();
      setMessage("برنامه تأیید شد؛ اجرای خودکار آغاز نشده است.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "تأیید برنامه ناموفق بود.");
    } finally {
      setWorking("");
    }
  }

  async function execute(id: string) {
    setWorking(id);
    setMessage("");
    try {
      const { token } = await getAuth();
      const response = await fetch(`${apiBase}/api/agent/runs/${id}/execute`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || body.error || "اجرای پروژه ناموفق بود.");
      await load();
      setMessage(body.message || "خروجی برای بازبینی آماده شد.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "اجرای پروژه ناموفق بود.");
    } finally {
      setWorking("");
    }
  }

  async function refreshVideoStatus(id: string) {
    setWorking(id);
    setMessage("");
    try {
      const { token } = await getAuth();
      const response = await fetch(`${apiBase}/api/agent/runs/${id}/video-status`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const body = await response.json();
      if (!response.ok && response.status !== 202) throw new Error(body.message || body.error || "به‌روزرسانی وضعیت ویدئو ناموفق بود.");
      await load();
      setMessage(body.message || "وضعیت ویدئو به‌روزرسانی شد.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "به‌روزرسانی وضعیت ویدئو ناموفق بود.");
    } finally {
      setWorking("");
    }
  }

  async function viewArtifact(id: string) {
    try {
      const { token } = await getAuth();
      const response = await fetch(`${apiBase}/api/agent/artifacts/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || body.error || "دریافت فایل ناموفق بود.");
      const artifact = body.artifact as ArtifactDetail;
      setArtifactDetails((current) => ({ ...current, [id]: artifact }));
      if (artifact.downloadUrl) await Linking.openURL(artifact.downloadUrl);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "دریافت فایل ناموفق بود.");
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Pressable onPress={() => router.back()}><Text style={styles.back}>← بازگشت</Text></Pressable>
      <Text style={styles.brand}>FREELANCE AGENT</Text>
      <Text style={styles.heading}>موتور اجرای پروژه</Text>
      <Text style={styles.muted}>برای هر فرصت، نقشه راه و تخمین اولیه بساز.</Text>
      <TextInput
        value={scope}
        onChangeText={setScope}
        multiline
        maxLength={2000}
        placeholder="محدوده کار (اختیاری)"
        placeholderTextColor="#8290a8"
        style={styles.input}
      />
      {busy && <ActivityIndicator color="#70d6b2" />}
      {!!message && <Text style={styles.message}>{message}</Text>}
      <View style={styles.card}>
        <Text style={styles.section}>وضعیت ابزارهای تولید</Text>
        <Text style={styles.muted}>متن و کدنویسی: {capabilities?.text.configured ? "تنظیم شده" : "نیازمند کلید سرور"}</Text>
        <Text style={styles.muted}>تصویر و گرافیک: {capabilities?.image.configured ? "تنظیم شده" : "نیازمند کلید و ذخیره‌سازی خصوصی"}</Text>
        <Text style={styles.muted}>ویدئو: {capabilities?.video.configured ? "سرویس صف‌دار آماده است" : "نیازمند کلید FAL و ذخیره‌سازی خصوصی"}</Text>\n        <Text style={styles.muted}>تولید ویدئوی آزمایشی: ۶ ثانیه با کیفیت 1080p؛ با شروع تولید، هزینه سرویس خارجی ایجاد می‌شود.</Text>
      </View>
      <Text style={styles.section}>فرصت‌های موجود</Text>
      {jobs.map((job) => (
        <View key={job.id} style={styles.card}>
          <Text style={styles.jobTitle}>{job.title}</Text>
          <Text style={styles.muted}>{job.source} · {job.category}</Text>
          <Pressable style={styles.action} disabled={!!working} onPress={() => void createPlan(job.id)}>
            <Text style={styles.actionText}>{working === job.id ? "در حال ساخت..." : "ساخت برنامه"}</Text>
          </Pressable>
        </View>
      ))}
      {!busy && jobs.length === 0 && <Text style={styles.muted}>هنوز فرصتی برای این حساب ثبت نشده است.</Text>}
      <Text style={styles.section}>برنامه‌های من</Text>
      {runs.map((run) => (
        <View key={run.id} style={styles.card}>
          <Text style={styles.jobTitle}>{run.job_title}</Text>
          <Text style={styles.score}>{run.status === "approved" ? "تأیید شده" : run.status === "review" ? "در انتظار بازبینی" : run.status === "running" ? "در حال اجرا" : run.status === "failed" ? "ناموفق" : "پیش‌نویس"} · {run.estimated_hours_min} تا {run.estimated_hours_max} ساعت</Text>
          <Text style={styles.muted}>{run.plan?.estimateNote}</Text>
          {(run.plan?.steps ?? []).map((step, index) => (
            <Text key={index} style={styles.step}>{index + 1}. {step.title} — {step.description}</Text>
          ))}
          {run.status === "draft" && (
            <Pressable style={styles.action} disabled={!!working} onPress={() => void approve(run.id)}>
              <Text style={styles.actionText}>{working === run.id ? "در حال ثبت..." : "تأیید برنامه"}</Text>
            </Pressable>
          )}
          {run.status === "approved" && (
            <Pressable style={styles.action} disabled={!!working} onPress={() => void execute(run.id)}>
              <Text style={styles.actionText}>{working === run.id ? "در حال ثبت..." : "شروع اجرای اولیه"}</Text>
            </Pressable>
          )}
          {run.status === "running" && run.provider_status && (
            <Pressable style={styles.action} disabled={!!working} onPress={() => void refreshVideoStatus(run.id)}>
              <Text style={styles.actionText}>{working === run.id ? "در حال بررسی..." : "بررسی وضعیت تولید ویدئو"}</Text>
            </Pressable>
          )}
          {(run.artifacts ?? []).map((artifact) => (
            <View key={artifact.id} style={styles.artifact}>
              <Pressable onPress={() => void viewArtifact(artifact.id)}>
                <Text style={styles.actionText}>مشاهده خروجی: {artifact.file_name}</Text>
              </Pressable>
              {!!artifactDetails[artifact.id]?.content && (
                <Text selectable style={styles.artifactText}>{artifactDetails[artifact.id].content}</Text>
              )}
            </View>
          ))}
        </View>
      ))}
      {!busy && runs.length === 0 && <Text style={styles.muted}>هنوز برنامه‌ای ساخته نشده است.</Text>}
      <Text style={styles.footer}>تأیید فقط نقشه راه را ثبت می‌کند. ارسال پیشنهاد، پذیرش قرارداد، پرداخت یا تحویل خودکار انجام نمی‌شود.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#0b1020" },
  content: { padding: 20, paddingTop: 28, gap: 12 },
  back: { color: "#70d6b2", fontWeight: "800", marginBottom: 8 },
  brand: { color: "#70d6b2", fontSize: 11, fontWeight: "900", letterSpacing: 2, textAlign: "right" },
  heading: { color: "#f4f7fb", fontSize: 27, fontWeight: "900", textAlign: "right" },
  muted: { color: "#a8b3c7", textAlign: "right", lineHeight: 22 },
  message: { color: "#70d6b2", textAlign: "right", lineHeight: 22 },
  input: { backgroundColor: "#141c30", color: "#f4f7fb", borderColor: "#28344d", borderWidth: 1, borderRadius: 12, padding: 12, minHeight: 76, textAlignVertical: "top", textAlign: "right" },
  section: { color: "#f4f7fb", fontSize: 18, fontWeight: "900", textAlign: "right", marginTop: 12 },
  card: { backgroundColor: "#141c30", borderColor: "#28344d", borderWidth: 1, borderRadius: 15, padding: 15, gap: 9 },
  jobTitle: { color: "#f4f7fb", fontSize: 16, fontWeight: "900", textAlign: "right" },
  score: { color: "#70d6b2", textAlign: "right", fontWeight: "800" },
  step: { color: "#d4dbea", textAlign: "right", lineHeight: 22 },
  action: { alignSelf: "flex-end", backgroundColor: "#70d6b2", paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10 },
  actionText: { color: "#092018", fontWeight: "900" },
  footer: { color: "#8290a8", fontSize: 11, textAlign: "center", lineHeight: 20, marginVertical: 12 },
  artifact: { backgroundColor: "#0b1020", borderRadius: 10, padding: 10, gap: 8 },
  artifactText: { color: "#d4dbea", textAlign: "right", lineHeight: 22 },
});
