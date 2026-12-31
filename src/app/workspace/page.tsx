"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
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

interface Profile {
  skills: string[];
  preferredCategories: string[];
  minimumBudget?: number;
  preferredCurrency?: string;
}

interface Recommendation {
  job: Job;
  evaluation: {
    score: number;
    level: "high" | "medium" | "low";
    matchedSkills: string[];
    reasons: string[];
    cautions: string[];
    breakdown: {
      category: number;
      skills: number;
      budget: number;
      deadline: number;
      clarity: number;
    };
  };
}

const emptyProfile: Profile = { skills: [], preferredCategories: ["video", "graphic"] };

function terms(value: string): string[] {
  return [...new Set(value.split(/[,،]/).map((part) => part.trim()).filter(Boolean))].slice(0, 40);
}

export default function WorkspacePage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [skillsText, setSkillsText] = useState("");
  const [categoriesText, setCategoriesText] = useState("video, graphic");
  const [budgetText, setBudgetText] = useState("");
  const [currencyText, setCurrencyText] = useState("USD");
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [message, setMessage] = useState("در حال بررسی نشست کاربری...");
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [refreshingSources, setRefreshingSources] = useState(false);

  async function getToken(): Promise<string> {
    const supabase = getSupabaseBrowserClient();
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    const token = data.session?.access_token;
    if (!token) {
      window.location.replace("/login");
      throw new Error("برای ادامه وارد حساب شو.");
    }
    return token;
  }

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const token = await getToken();
        const [jobsResponse, profileResponse] = await Promise.all([
          fetch("/api/jobs", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }),
          fetch("/api/profile", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" }),
        ]);
        const jobsBody = await jobsResponse.json();
        const profileBody = await profileResponse.json();
        if (!jobsResponse.ok) throw new Error(jobsBody.message || "دریافت فرصت‌ها ناموفق بود.");
        if (!profileResponse.ok) throw new Error(profileBody.message || "دریافت پروفایل ناموفق بود.");
        if (!active) return;
        const saved = (profileBody.profile ?? emptyProfile) as Profile;
        setJobs(jobsBody.jobs ?? []);
        setSkillsText((saved.skills ?? []).join(", "));
        setCategoriesText((saved.preferredCategories ?? []).join(", "));
        setBudgetText(saved.minimumBudget === undefined ? "" : String(saved.minimumBudget));
        setCurrencyText(saved.preferredCurrency ?? "USD");
        setMessage((jobsBody.jobs?.length ?? 0) === 0
          ? "هنوز فرصتی برای این حساب ثبت نشده است."
          : "");
      } catch (error) {
        if (active) setMessage(error instanceof Error ? error.message : "خطای نامشخص");
      } finally {
        if (active) setBusy(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    try {
      const token = await getToken();
      const minimumBudget = budgetText.trim() ? Number(budgetText) : undefined;
      if (minimumBudget !== undefined && (!Number.isFinite(minimumBudget) || minimumBudget < 0)) {
        throw new Error("حداقل بودجه باید عددی مثبت یا صفر باشد.");
      }
      const currency = currencyText.trim().toUpperCase();
      if (minimumBudget !== undefined && !/^[A-Z]{3}$/.test(currency)) {
        throw new Error("کد ارز باید سه حرف انگلیسی باشد؛ مانند USD یا AED.");
      }
      const next: Profile = {
        skills: terms(skillsText),
        preferredCategories: terms(categoriesText),
        ...(minimumBudget === undefined ? {} : { minimumBudget, preferredCurrency: currency }),
      };
      const response = await fetch("/api/profile", {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "ذخیره پروفایل ناموفق بود.");
      setMessage("پروفایل با موفقیت ذخیره شد؛ تنظیمات در اندروید هم در دسترس است.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "ذخیره پروفایل ناموفق بود.");
    } finally {
      setSaving(false);
    }
  }

  async function evaluateJobs() {
    setEvaluating(true);
    setMessage("");
    try {
      const token = await getToken();
      const response = await fetch("/api/jobs/evaluate", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "ارزیابی پروژه‌ها ناموفق بود.");
      setRecommendations(body.recommendations ?? []);
      if ((body.recommendations?.length ?? 0) === 0) {
        setMessage("فعلاً پروژه‌ای برای ارزیابی در حساب تو ثبت نشده است.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "ارزیابی پروژه‌ها ناموفق بود.");
    } finally {
      setEvaluating(false);
    }
  }

  async function refreshSources() {
    setRefreshingSources(true);
    setMessage("");
    try {
      const token = await getToken();
      const response = await fetch("/api/jobs/refresh", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "دریافت فرصت‌های تازه ناموفق بود.");
      const jobsResponse = await fetch("/api/jobs?limit=100", {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      });
      const jobsBody = await jobsResponse.json();
      if (!jobsResponse.ok) throw new Error(jobsBody.message || "بارگذاری فهرست پروژه‌ها ناموفق بود.");
      setJobs(jobsBody.jobs ?? []);
      setMessage(`تعداد ${body.discovered} فرصت شناسایی شد؛ ${body.saved} مورد برای حساب تو ثبت شد. منابع ناموفق: ${body.failedSources}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "به‌روزرسانی منابع ناموفق بود.");
    } finally {
      setRefreshingSources(false);
    }
  }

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
          <p>پروفایل و پروژه‌ها با نسخه اندروید از طریق حساب مشترک همگام می‌شوند.</p>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <Link className="button-link" href="/notifications">اعلان‌ها</Link>
          <Link className="button-link" href="/agent">موتور اجرای پروژه</Link>
          <Link className="button-link" href="/">صفحه اصلی</Link>
          <button type="button" onClick={signOut}>خروج از حساب</button>
        </div>
      </header>

      <section className="card" style={{ marginTop: 20 }}>
        <h2>پروفایل فریلنسر</h2>
        <p>مهارت‌ها و ترجیحاتت را ذخیره کن تا ارزیابی فرصت‌ها بر اساس آن انجام شود.</p>
        <form className="profile-form" onSubmit={saveProfile}>
          <label htmlFor="skills">مهارت‌ها</label>
          <textarea id="skills" rows={3} value={skillsText} onChange={(event) => setSkillsText(event.target.value)} placeholder="تدوین ویدئو، فارسی، موشن گرافیک" />
          <small>مهارت‌ها را با ویرگول جدا کن.</small>
          <label htmlFor="categories">دسته‌بندی‌های موردعلاقه</label>
          <input id="categories" value={categoriesText} onChange={(event) => setCategoriesText(event.target.value)} placeholder="video, graphic" />
          <small>video, image, graphic, programming, translation, writing, other</small>
          <div className="profile-budget">
            <div>
              <label htmlFor="minimumBudget">حداقل بودجه (اختیاری)</label>
              <input id="minimumBudget" inputMode="decimal" value={budgetText} onChange={(event) => setBudgetText(event.target.value)} placeholder="100" />
            </div>
            <div>
              <label htmlFor="currency">ارز</label>
              <input id="currency" maxLength={3} value={currencyText} onChange={(event) => setCurrencyText(event.target.value.toUpperCase())} placeholder="USD" />
            </div>
          </div>
          <small>مقایسه بودجه فقط با ارز یکسان انجام می‌شود؛ تبدیل ارز خودکار هنوز فعال نیست.</small>
          <button type="submit" disabled={saving}>{saving ? "در حال ذخیره..." : "ذخیره پروفایل"}</button>
        </form>
      </section>

      <section className="card" style={{ marginTop: 20 }}>
        <div className="section-heading">
          <div>
            <h2>ارزیابی هوشمند فرصت‌ها</h2>
            <p>پروژه‌های ثبت‌شده برای حساب تو بر اساس پروفایل ذخیره‌شده امتیاز می‌گیرند.</p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" onClick={refreshSources} disabled={refreshingSources || busy}>
              {refreshingSources ? "در حال دریافت..." : "جستجوی فرصت‌های تازه"}
            </button>
            <button type="button" onClick={evaluateJobs} disabled={evaluating || busy}>
              {evaluating ? "در حال ارزیابی..." : "ارزیابی پروژه‌ها"}
            </button>
          </div>
        </div>
        {busy && <p>در حال بارگذاری...</p>}
        {!busy && message && <p role="status">{message}</p>}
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
        {recommendations.length > 0 && (
          <div className="recommendations">
            <h3>نتیجه ارزیابی</h3>
            {recommendations.map(({ job, evaluation }) => (
              <article className="recommendation" key={job.id}>
                <div className="recommendation-top">
                  <strong>{job.title}</strong>
                  <span className={`score score-${evaluation.level}`}>{evaluation.score} از ۱۰۰</span>
                </div>
                <p>مهارت‌های منطبق: {evaluation.matchedSkills.join("، ") || "موردی شناسایی نشد"}</p>
                {evaluation.reasons.map((reason) => <small key={reason}>✓ {reason}</small>)}
                {evaluation.cautions.map((caution) => <small className="caution" key={caution}>! {caution}</small>)}
                <a href={job.url} target="_blank" rel="noreferrer">مشاهده پروژه</a>
              </article>
            ))}
          </div>
        )}
      </section>
      <footer>امتیازها تضمین‌کننده استخدام یا درآمد نیستند. ارسال پیشنهاد و پذیرش پروژه همچنان نیازمند تأیید تو است.</footer>
    </main>
  );
}
