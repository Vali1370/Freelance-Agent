"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

interface Job {
  id: string;
  title: string;
  source: string;
  category: string;
}

interface Plan {
  summary: string;
  estimatedHours: { min: number; max: number };
  estimateNote: string;
  steps: { title: string; description: string }[];
  safeguards: string[];
}

interface Capabilities {
  text: { configured: boolean; categories: string[] };
  image: { configured: boolean; categories: string[]; storageBucket: string };
  video: { configured: boolean; categories: string[]; note: string };
}

interface Run {
  id: string;
  job_id: string;
  status: string;
  provider_status?: string | null;
  scope: string;
  plan: Plan;
  estimated_hours_min: string;
  estimated_hours_max: string;
  job_title: string;
  created_at: string;
  artifacts?: { id: string; artifact_type: "text" | "image" | "video"; file_name: string; mime_type: string; byte_size: string }[];
}

export default function AgentPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [capabilities, setCapabilities] = useState<Capabilities | null>(null);
  const [scope, setScope] = useState("");
  const [videoDuration, setVideoDuration] = useState<6 | 8 | 10 | 12 | 14 | 16 | 18 | 20>(6);
  const [videoImageDataUrl, setVideoImageDataUrl] = useState("");
  const [videoImageName, setVideoImageName] = useState("");
  const [busy, setBusy] = useState(true);
  const [workingId, setWorkingId] = useState("");
  const [message, setMessage] = useState("");
  const [artifactDetails, setArtifactDetails] = useState<Record<string, { content?: string; downloadUrl?: string; fileName: string }>>({});

  const getToken = useCallback(async () => {
    const { data, error } = await getSupabaseBrowserClient().auth.getSession();
    if (error) throw error;
    const token = data.session?.access_token;
    if (!token) {
      window.location.replace("/login");
      throw new Error("برای ادامه وارد حساب شو.");
    }
    return token;
  }, []);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const token = await getToken();
      const headers = { Authorization: `Bearer ${token}` };
      const [jobResponse, runResponse, capabilityResponse] = await Promise.all([
        fetch("/api/jobs?limit=100", { headers, cache: "no-store" }),
        fetch("/api/agent/runs", { headers, cache: "no-store" }),
        fetch("/api/agent/capabilities", { headers, cache: "no-store" }),
      ]);
      const [jobBody, runBody, capabilityBody] = await Promise.all([
        jobResponse.json(), runResponse.json(), capabilityResponse.json(),
      ]);
      if (!jobResponse.ok || !runResponse.ok || !capabilityResponse.ok) {
        throw new Error(jobBody.message || runBody.message || "بارگذاری اطلاعات ناموفق بود.");
      }
      setJobs(jobBody.jobs ?? []);
      setRuns(runBody.runs ?? []);
      setCapabilities(capabilityBody.capabilities ?? null);
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "خطای نامشخص");
    } finally {
      setBusy(false);
    }
  }, [getToken]);

  useEffect(() => { void load(); }, [load]);

  async function createPlan(jobId: string) {
    setWorkingId(jobId);
    setMessage("");
    try {
      const token = await getToken();
      const response = await fetch("/api/agent/runs", {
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
      setWorkingId("");
    }
  }

  async function approve(id: string) {
    setWorkingId(id);
    setMessage("");
    try {
      const token = await getToken();
      const response = await fetch(`/api/agent/runs/${id}/approve`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || body.error || "تأیید برنامه ناموفق بود.");
      await load();
      setMessage("برنامه تأیید شد؛ این کار هنوز اجرای خودکار را آغاز نمی‌کند.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "تأیید برنامه ناموفق بود.");
    } finally {
      setWorkingId("");
    }
  }

  async function execute(id: string) {
    setWorkingId(id);
    setMessage("");
    try {
      const token = await getToken();
      const response = await fetch(`/api/agent/runs/${id}/execute`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ duration: videoDuration, ...(videoImageDataUrl ? { imageDataUrl: videoImageDataUrl } : {}) }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || body.error || "اجرای پروژه ناموفق بود.");
      await load();
      setMessage(body.message || "خروجی برای بازبینی آماده شد.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "اجرای پروژه ناموفق بود.");
    } finally {
      setWorkingId("");
    }
  }

  async function refreshVideoStatus(id: string) {
    setWorkingId(id);
    setMessage("");
    try {
      const token = await getToken();
      const response = await fetch(`/api/agent/runs/${id}/video-status`, {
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
      setWorkingId("");
    }
  }

  async function viewArtifact(id: string) {
    try {
      const token = await getToken();
      const response = await fetch(`/api/agent/artifacts/${id}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || body.error || "دریافت فایل ناموفق بود.");
      setArtifactDetails((current) => ({ ...current, [id]: body.artifact }));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "دریافت فایل ناموفق بود.");
    }
  }

  return (
    <main>
      <header>
        <div>
          <span className="pill">موتور اجرای پروژه</span>
          <h1 style={{ marginTop: 16 }}>برنامه‌ریزی و اجرای کارها</h1>
          <p>برای هر فرصت، یک نقشه راه و تخمین اولیه بساز.</p>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link className="button-link" href="/workspace">بازگشت به فضای کاری</Link>
          <button type="button" onClick={() => void load()} disabled={busy}>به‌روزرسانی</button>
        </div>
      </header>

      <section className="card" style={{ marginTop: 20 }}>
        <h2>ساخت برنامه برای یک فرصت</h2>
        <p>اگر محدوده کار را می‌دانی، اینجا بنویس؛ در غیر این صورت خالی بگذار.</p>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
          <label>
            مدت ویدئو
            <select value={videoDuration} onChange={(event) => setVideoDuration(Number(event.target.value) as typeof videoDuration)} style={{ marginInlineStart: 8 }}>
              {[6, 8, 10, 12, 14, 16, 18, 20].map((seconds) => <option key={seconds} value={seconds}>{seconds} ثانیه</option>)}
            </select>
          </label>
          <span>هزینه تخمینی 1080p: ${(videoDuration * 0.06).toFixed(2)} دلار</span>
          <small>تخمین بر اساس نرخ فعلی مدل سریع؛ مبلغ نهایی ممکن است تغییر کند.</small>
        </div>
        <label style={{ display: "block", marginBottom: 12 }}>
          تصویر شروع (اختیاری؛ برای تبدیل تصویر به ویدئو)
          <input type="file" accept="image/png,image/jpeg,image/webp,image/avif" onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) { setVideoImageDataUrl(""); setVideoImageName(""); return; }
            if (file.size > 3 * 1024 * 1024 || !["image/png", "image/jpeg", "image/webp", "image/avif"].includes(file.type)) {
              setMessage("تصویر باید PNG، JPEG، WebP یا AVIF و حداکثر ۳ مگابایت باشد.");
              event.target.value = "";
              return;
            }
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === "string") {
                setVideoImageDataUrl(reader.result);
                setVideoImageName(file.name);
                setMessage("");
              }
            };
            reader.onerror = () => setMessage("خواندن تصویر ناموفق بود.");
            reader.readAsDataURL(file);
          }} />
          {videoImageName && <small>تصویر انتخاب‌شده: {videoImageName}</small>}
        </label>
        <textarea
          rows={3}
          maxLength={2000}
          value={scope}
          onChange={(event) => setScope(event.target.value)}
          placeholder="مثلاً تدوین یک ویدئوی ۶۰ ثانیه‌ای با زیرنویس فارسی..."
          style={{ width: "100%", marginBottom: 12 }}
        />
        {busy && <p>در حال بارگذاری فرصت‌ها...</p>}
        {jobs.map((job) => (
          <article key={job.id} className="job-row">
            <div>
              <strong>{job.title}</strong>
              <p>{job.source} · {job.category}</p>
            </div>
            <button type="button" onClick={() => void createPlan(job.id)} disabled={!!workingId}>
              {workingId === job.id ? "در حال ساخت..." : "ساخت برنامه"}
            </button>
          </article>
        ))}
        {!busy && jobs.length === 0 && <p>برای این حساب هنوز فرصتی ثبت نشده است.</p>}
      </section>

      {!!message && <p role="status">{message}</p>}
      <section className="card" style={{ marginTop: 16 }}>
        <h2>وضعیت ابزارهای تولید</h2>
        <p>متن و کدنویسی: {capabilities?.text.configured ? "کلید سرویس تنظیم شده" : "نیازمند تنظیم کلید سرور"}</p>
        <p>تصویر و گرافیک: {capabilities?.image.configured ? "کلید و ذخیره‌سازی تنظیم شده" : "نیازمند کلید و فضای ذخیره خصوصی"}</p>
        <p>ویدئو: {capabilities?.video.configured ? "سرویس صف‌دار آماده است" : "نیازمند کلید FAL و فضای ذخیره خصوصی"}</p>
        <small>ویدئوی آزمایشی: ۶ ثانیه، 1080p؛ هزینه سرویس خارجی قبل از اجرا ایجاد می‌شود و نرخ ممکن است تغییر کند.</small>
        <small>این وضعیت فقط وجود تنظیمات را نشان می‌دهد؛ دسترسی و اعتبار سرویس هنگام اجرا بررسی می‌شود.</small>
      </section>

      <section className="card" style={{ marginTop: 20 }}>
        <h2>برنامه‌های ساخته‌شده</h2>
        {runs.map((run) => (
          <article key={run.id} className="recommendation" style={{ marginTop: 14 }}>
            <div className="recommendation-top">
              <strong>{run.job_title}</strong>
              <span className="score">{run.status === "approved" ? "تأیید شده" : run.status === "review" ? "در انتظار بازبینی" : run.status === "running" ? "در حال اجرا" : run.status === "failed" ? "ناموفق" : "پیش‌نویس"}</span>
            </div>
            <p>تخمین اولیه: {run.estimated_hours_min} تا {run.estimated_hours_max} ساعت</p>
            <p>{run.plan?.estimateNote}</p>
            <ol>
              {(run.plan?.steps ?? []).map((step, index) => (
                <li key={index}><strong>{step.title}</strong> — {step.description}</li>
              ))}
            </ol>
            <p className="caution">تأیید برنامه فقط ثبت موافقت با نقشه راه است؛ اجرای خودکار، ارسال پیشنهاد یا تحویل فایل انجام نمی‌شود.</p>
            {run.status === "draft" && (
              <button type="button" onClick={() => void approve(run.id)} disabled={!!workingId}>
                {workingId === run.id ? "در حال ثبت..." : "تأیید برنامه"}
              </button>
            )}
            {run.status === "approved" && (
              <button type="button" onClick={() => void execute(run.id)} disabled={!!workingId}>
                {workingId === run.id ? "در حال ثبت..." : "شروع اجرای اولیه"}
              </button>
            )}
            {run.status === "running" && run.provider_status && (
              <button type="button" onClick={() => void refreshVideoStatus(run.id)} disabled={!!workingId}>
                {workingId === run.id ? "در حال بررسی..." : "بررسی وضعیت تولید ویدئو"}
              </button>
            )}
            {run.artifacts?.map((artifact) => (
              <div key={artifact.id} style={{ marginTop: 10 }}>
                <button type="button" onClick={() => void viewArtifact(artifact.id)}>
                  مشاهده خروجی: {artifact.file_name}
                </button>
                {artifactDetails[artifact.id]?.content && (
                  <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", maxHeight: 420, overflow: "auto", padding: 12, borderRadius: 10 }}>
                    {artifactDetails[artifact.id].content}
                  </pre>
                )}
                {artifactDetails[artifact.id]?.downloadUrl && (
                  <p><a href={artifactDetails[artifact.id].downloadUrl} target="_blank" rel="noreferrer">باز کردن یا دریافت فایل</a></p>
                )}
              </div>
            ))}
          </article>
        ))}
        {!busy && runs.length === 0 && <p>هنوز برنامه‌ای ساخته نشده است.</p>}
      </section>
      <footer>تخمین‌ها مقدماتی‌اند و پس از روشن شدن جزئیات باید بازبینی شوند. قیمت مالی یا زمان قطعی وعده داده نمی‌شود.</footer>
    </main>
  );
}
