"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setBusy(true);

    try {
      const supabase = getSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;
      window.location.assign("/workspace");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "ورود انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <span className="pill">Freelance Agent</span>
        <h1>ورود به حساب کاربری</h1>
        <p>با همان حسابی وارد شو که برای نسخه اندروید هم استفاده خواهد شد.</p>
        <form onSubmit={handleSubmit} className="auth-form">
          <label htmlFor="email">ایمیل</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@example.com"
          />
          <label htmlFor="password">گذرواژه</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="گذرواژه حساب"
          />
          {message && <p className="auth-error" role="alert">{message}</p>}
          <button type="submit" disabled={busy}>
            {busy ? "در حال ورود..." : "ورود"}
          </button>
        </form>
        <p className="auth-footnote">
          ساخت حساب و تأیید ایمیل باید در پروژه Supabase فعال و تنظیم شود.
        </p>
        <p className="auth-footnote">حساب نداری؟ <Link href="/register">ساخت حساب جدید</Link></p>
        <Link href="/">بازگشت به صفحه اصلی</Link>
      </section>
    </main>
  );
}
