import { useCallback, useState } from "react";
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useEvent } from "expo";
import { VideoView, useVideoPlayer } from "expo-video";
import { supabase } from "@/lib/supabase";

const apiBase = process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, "");
const VIDEO_DURATIONS = [6, 8, 10, 12, 14, 16, 18, 20] as const;
const VIDEO_PRICE_PER_SECOND_USD = 0.06;
const MAX_INPUT_IMAGE_BYTES = 3 * 1024 * 1024;

type VideoDuration = typeof VIDEO_DURATIONS[number];
type Job = { id: string; title: string; source: string; category: string };
type Run = {
  id: string;
  job_title: string;
  category: string;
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

type ArtifactDetail = { type?: string; content?: string; downloadUrl?: string; fileName: string; mimeType?: string };
type Capabilities = { text: { configured: boolean }; image: { configured: boolean }; video: { configured: boolean } };

export default function AgentScreen() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);
  const [scope, setScope] = useState("");
  const [videoDuration, setVideoDuration] = useState<VideoDuration>(6);
  const [videoImageDataUrl, setVideoImageDataUrl] = useState("");
  const [videoImageName, setVideoImageName] = useState("");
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

  async function chooseVideoImage() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: false,
        quality: 0.85,
        base64: true,
      });
      if (result.canceled || !result.assets[0]) return;
      const asset = result.assets[0];
      const mimeType = asset.mimeType?.toLowerCase();
      if (!mimeType || !["image/png", "image/jpeg", "image/webp", "image/avif"].includes(mimeType)) {
        throw new Error("فرمت تصویر باید PNG، JPEG، WebP یا AVIF باشد.");
      }
      if (!asset.base64) throw new Error("خواندن محتوای تصویر از گالری ناموفق بود.");
      const estimatedBytes = Math.floor(asset.base64.length * 3 / 4);
      const actualBytes = asset.fileSize ?? estimatedBytes;
      if (actualBytes <= 0 || actualBytes > MAX_INPUT_IMAGE_BYTES || estimatedBytes > MAX_INPUT_IMAGE_BYTES + 2) {
        throw new Error("حجم تصویر باید حداکثر ۳ مگابایت باشد.");
      }
      setVideoImageDataUrl(`data:${mimeType};base64,${asset.base64}`);
      setVideoImageName(asset.fileName || "تصویر انتخاب‌شده");
      setMessage("تصویر شروع ویدئو انتخاب شد.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "انتخاب تصویر ناموفق بود.");
    }
  }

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

  async function execute(id: string, category: string) {
    setWorking(id);
    setMessage("");
    try {
      const { token } = await getAuth();
      const response = await fetch(`${apiBase}/api/agent/runs/${id}/execute`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(category === "video" ? {
          duration: videoDuration,
          ...(videoImageDataUrl ? { imageDataUrl: videoImageDataUrl } : {}),
        } : {}),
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
      if (artifact.downloadUrl && artifact.type !== "video") await Linking.openURL(artifact.downloadUrl);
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
      {(jobs.some((job) => job.category === "video") || runs.some((run) => run.category === "video")) && <View style={styles.card}>
        <Text style={styles.section}>تنظیمات تولید ویدئو</Text>
        <Text style={styles.muted}>مدت خروجی را انتخاب کن (کیفیت 1080p).</Text>
        <View style={styles.durationRow}>
          {VIDEO_DURATIONS.map((seconds) => (
            <Pressable key={seconds} onPress={() => setVideoDuration(seconds)} style={[styles.durationChip, videoDuration === seconds && styles.durationChipActive]}>
              <Text style={[styles.durationText, videoDuration === seconds && styles.durationTextActive]}>{seconds} ثانیه</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.score}>هزینه تخمینی: ${(videoDuration * VIDEO_PRICE_PER_SECOND_USD).toFixed(2)} دلار</Text>
        <Text style={styles.muted}>تخمین بر اساس نرخ ۰٫۰۶ دلار برای هر ثانیه است؛ مبلغ نهایی سرویس ممکن است تغییر کند.</Text>
        <Pressable style={styles.secondaryAction} onPress={() => void chooseVideoImage()}>
          <Text style={styles.secondaryActionText}>انتخاب تصویر شروع از گالری</Text>
        </Pressable>
        {!!videoImageName && (
          <View style={styles.imageSelected}>
            <Text style={styles.muted}>تصویر انتخاب‌شده: {videoImageName}</Text>
            <Pressable onPress={() => { setVideoImageDataUrl(""); setVideoImageName(""); }}>
              <Text style={styles.removeImage}>حذف تصویر</Text>
            </Pressable>
          </View>
        )}
        <Text style={styles.muted}>تصویر اختیاری؛ حداکثر ۳ مگابایت، PNG / JPEG / WebP / AVIF.</Text>
      </View>}
      {busy && <ActivityIndicator color="#70d6b2" />}
      {!!message && <Text style={styles.message}>{message}</Text>}
      <View style={styles.card}>
        <Text style={styles.section}>وضعیت ابزارهای تولید</Text>
        <Text style={styles.muted}>متن و کدنویسی: {capabilities?.text.configured ? "تنظیم شده" : "نیازمند کلید سرور"}</Text>
        <Text style={styles.muted}>تصویر و گرافیک: {capabilities?.image.configured ? "تنظیم شده" : "نیازمند کلید و ذخیره‌سازی خصوصی"}</Text>
        <Text style={styles.muted}>ویدئو: {capabilities?.video.configured ? "سرویس صف‌دار آماده است" : "نیازمند کلید FAL و ذخیره‌سازی خصوصی"}</Text>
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
            <Pressable style={styles.action} disabled={!!working} onPress={() => void execute(run.id, run.category)}>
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
              {artifactDetails[artifact.id]?.type === "video" && !!artifactDetails[artifact.id]?.downloadUrl && (
                <VideoArtifactPlayer uri={artifactDetails[artifact.id].downloadUrl!} />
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


function VideoArtifactPlayer({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri);
  const { status, error } = useEvent(player, "statusChange", { status: player.status });

  return (
    <View style={styles.videoContainer}>
      <View style={styles.videoFrame}>
        <VideoView player={player} style={styles.videoPlayer} nativeControls contentFit="contain" />
        {status === "loading" && (
          <View style={styles.videoOverlay}>
            <ActivityIndicator color="#70d6b2" />
            <Text style={styles.videoStatus}>در حال بارگذاری ویدئو...</Text>
          </View>
        )}
      </View>
      {status === "error" && (
        <View style={styles.videoError}>
          <Text style={styles.videoErrorText}>
            پخش ویدئو ناموفق بود{error?.message ? `: ${error.message}` : "؛ ممکن است لینک منقضی شده یا فرمت فایل پشتیبانی نشود."}
          </Text>
          <Pressable style={styles.secondaryAction} onPress={() => void Linking.openURL(uri)}>
            <Text style={styles.secondaryActionText}>باز کردن با پخش‌کننده دیگر</Text>
          </Pressable>
        </View>
      )}
    </View>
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
  secondaryAction: { alignSelf: "flex-end", backgroundColor: "#26344d", paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10 },
  secondaryActionText: { color: "#d4dbea", fontWeight: "800" },
  durationRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: 8 },
  durationChip: { borderWidth: 1, borderColor: "#52617a", borderRadius: 10, paddingVertical: 8, paddingHorizontal: 10 },
  durationChipActive: { backgroundColor: "#70d6b2", borderColor: "#70d6b2" },
  durationText: { color: "#d4dbea", fontWeight: "700" },
  durationTextActive: { color: "#092018", fontWeight: "900" },
  imageSelected: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  removeImage: { color: "#ff9d9d", fontWeight: "800" },
  footer: { color: "#8290a8", fontSize: 11, textAlign: "center", lineHeight: 20, marginVertical: 12 },
  artifact: { backgroundColor: "#0b1020", borderRadius: 10, padding: 10, gap: 8 },
  artifactText: { color: "#d4dbea", textAlign: "right", lineHeight: 22 },
  videoContainer: { gap: 8 },
  videoFrame: { width: "100%", aspectRatio: 16 / 9, backgroundColor: "#000000", borderRadius: 10, overflow: "hidden" },
  videoPlayer: { width: "100%", height: "100%" },
  videoOverlay: { ...StyleSheet.absoluteFillObject, alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "#00000099" },
  videoStatus: { color: "#f4f7fb", fontWeight: "700" },
  videoError: { backgroundColor: "#301c29", borderRadius: 10, padding: 10, gap: 8 },
  videoErrorText: { color: "#ffb8b8", textAlign: "right", lineHeight: 21 },
});
