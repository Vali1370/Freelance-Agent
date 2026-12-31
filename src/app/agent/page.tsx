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

interface Run {
  id: string;
  job_id: string;
  status: string;
  scope: string;
  plan: Plan;
  estimated_hours_min: string;
  estimated_hours_max: string;
  job_title: string;
  created_at: string;
}

export default function AgentPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [runs, setRuns] = useState<Run[]>([]);
  const [scope, setScope] = useState("");
  const [busy, setBusy] = useState(true);
  const [workingId, setWorkingId] = useState("");
  const [message, setMessage] = useState("");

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
      const [jobResponse, runResponse] = await Promise.all([
        fetch("/api/jobs?limit=100", { headers, cache: "no-store" }),
        fetch("/api/agent/runs", { headers, cache: "no-store" }),
      ]);
      const [jobBody, runBody] = await Promise.all([jobResponse.json(), runResponse.json()]);
      if (!jobResponse.ok || !runResponse.ok) {
        throw new Error(jobBody.message || runBody.message || "بارگذاری اطلاعات ناموفق بود.");
      }
      setJobs(jobBody.jobs ?? []);
      setRuns(runBody.runs ?? []);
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
      setMessage("برنامه اولیه ساخته شد؛ هنوز هیچ کاری اجرا نشده است.");
      await load();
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
      setMessage("برنامه تأیید شد؛ این کار هنوز اجرای خودکار را آغاز نمی‌کند.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "تأیید برنامه ناموفق بود.");
    } finally {
      setWorkingId("");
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

      <section className="card" style={{ marginTop: 20 }}>
        <h2>برنامه‌های ساخته‌شده</h2>
        {runs.map((run) => (
          <article key={run.id} className="recommendation" style={{ marginTop: 14 }}>
            <div className="recommendation-top">
              <strong>{run.job_title}</strong>
              <span className="score">{run.status === "approved" ? "تأیید شده" : "پیش‌نویس"}</span>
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
          </article>
        ))}
        {!busy && runs.length === 0 && <p>هنوز برنامه‌ای ساخته نشده است.</p>}
      </section>
      <footer>تخمین‌ها مقدماتی‌اند و پس از روشن شدن جزئیات باید بازبینی شوند. قیمت مالی یا زمان قطعی وعده داده نمی‌شود.</footer>
    </main>
  );
}
