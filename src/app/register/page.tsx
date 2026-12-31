"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export default function RegisterPage() {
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
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) throw error;

      if (data.session) {
        window.location.assign("/workspace");
        return;
      }
      setMessage("حساب ساخته شد. ایمیل خود را برای تأیید حساب بررسی کن.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "ساخت حساب انجام نشد.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-card">
        <span className="pill">Freelance Agent</span>
        <h1>ساخت حساب کاربری</h1>
        <p>با ساخت یک حساب، بعداً می‌توانی در وب و اندروید از همان حساب استفاده کنی.</p>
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
          <label htmlFor="password">گذرواژه (حداقل ۸ نویسه)</label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="گذرواژه امن"
          />
          {message && <p role="status">{message}</p>}
          <button type="submit" disabled={busy}>
            {busy ? "در حال ساخت حساب..." : "ساخت حساب"}
          </button>
        </form>
        <p className="auth-footnote">تأیید ایمیل و سیاست ثبت‌نام را می‌توانی از تنظیمات Supabase کنترل کنی.</p>
        <Link href="/login">قبلاً حساب ساخته‌ای؟ ورود</Link>
      </section>
    </main>
  );
}
