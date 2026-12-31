"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

interface AlertItem {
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
}

export default function NotificationsPage() {
  const [items, setItems] = useState<AlertItem[]>([]);
  const [message, setMessage] = useState("در حال بارگذاری اعلان‌ها...");
  const [busy, setBusy] = useState(true);

  const load = useCallback(async () => {
    try {
      const { data, error } = await getSupabaseBrowserClient().auth.getSession();
      if (error) throw error;
      const token = data.session?.access_token;
      if (!token) {
        window.location.assign("/login");
        return;
      }
      const response = await fetch("/api/notifications", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "دریافت اعلان‌ها ناموفق بود.");
      setItems(body.notifications ?? []);
      setMessage(body.notifications?.length ? "" : "هنوز اعلان متناسبی ثبت نشده است.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "خطا در دریافت اعلان‌ها.");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function markAllRead() {
    const { data } = await getSupabaseBrowserClient().auth.getSession();
    const token = data.session?.access_token;
    if (!token) return;
    const response = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ all: true }),
    });
    if (response.ok) await load();
  }

  return (
    <main>
      <header>
        <div><span className="pill">مرکز اعلان‌ها</span><h1 style={{ marginTop: 16 }}>فرصت‌های پیشنهادی</h1><p>فقط اعلان‌های متناسب با پروفایل تو نمایش داده می‌شوند.</p></div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link className="button-link" href="/workspace">بازگشت به فضای کاری</Link>
          <button type="button" onClick={markAllRead}>خواندن همه</button>
        </div>
      </header>
      {busy && <p>در حال بارگذاری...</p>}
      {!busy && message && <p role="status">{message}</p>}
      <section className="job-list">
        {items.map((item) => (
          <article className="job-row" key={item.id} style={{ alignItems: "flex-start", flexDirection: "column", gap: 10, opacity: item.read_at ? 0.7 : 1 }}>
            <div style={{ display: "flex", justifyContent: "space-between", width: "100%", gap: 12 }}>
              <strong>{item.title}</strong><span className="pill">{item.score}/100</span>
            </div>
            <small>{item.job_source} · {item.job_category} · {new Date(item.created_at).toLocaleString("fa-IR")}</small>
            {!!item.matched_skills?.length && <p>مهارت‌های منطبق: {item.matched_skills.join("، ")}</p>}
            {item.reasons?.map((reason, index) => <p key={index}>{reason}</p>)}
            {item.cautions?.map((caution, index) => <p key={index} style={{ color: "#b7791f" }}>هشدار: {caution}</p>)}
            <a href={item.job_url} target="_blank" rel="noreferrer">مشاهده آگهی اصلی</a>
          </article>
        ))}
      </section>
    </main>
  );
}
