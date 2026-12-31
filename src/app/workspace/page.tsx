"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

interface Job {
  id: string;
  title: string;
  source: string;
  category: string;
  status: string;
  url: string;
  published_at: string | null;
}

export default function WorkspacePage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [message, setMessage] = useState("در حال بررسی نشست کاربری...");
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const supabase = getSupabaseBrowserClient();
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        const token = data.session?.access_token;
        if (!token) {
          window.location.replace("/login");
          return;
        }

        const response = await fetch("/api/jobs", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        const body = await response.json();
        if (!response.ok) {
          if (response.status === 401) {
            await supabase.auth.signOut();
            window.location.replace("/login");
            return;
          }
          throw new Error(body.message || "دریافت فرصت‌ها ناموفق بود.");
        }

        if (active) {
          setJobs(body.jobs ?? []);
          setMessage((body.jobs?.length ?? 0) === 0
            ? "هنوز فرصتی برای این حساب ثبت نشده است."
            : "");
        }
      } catch (error) {
        if (active) {
          setMessage(error instanceof Error ? error.message : "خطای نامشخص");
        }
      } finally {
        if (active) setBusy(false);
      }
    }

    void load();
    return () => { active = false; };
  }, []);

  async function signOut() {
    const supabase = getSupabaseBrowserClient();
    await supabase.auth.signOut();
    window.location.assign("/login");
  }

  return (
    <main>
      <header>
        <div>
          <span className="pill">فضای کاری شخصی</span>
          <h1 style={{ marginTop: 16 }}>فرصت‌های من</h1>
          <p>این فهرست فقط با هویت تأییدشده حساب شما بارگذاری می‌شود.</p>
        </div>
        <button type="button" onClick={signOut}>خروج از حساب</button>
      </header>
      <section className="card" style={{ marginTop: 20 }}>
        <h2>پروژه‌های پیدا‌شده</h2>
        {busy && <p>در حال بارگذاری...</p>}
        {!busy && message && <p>{message}</p>}
        <div className="job-list">
          {jobs.map((job) => (
            <article className="job-row" key={job.id}>
              <div>
                <strong>{job.title}</strong>
                <p>{job.source} · {job.category} · {job.status}</p>
              </div>
              <a href={job.url} target="_blank" rel="noreferrer">مشاهده آگهی</a>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
