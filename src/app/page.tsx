import Link from "next/link";

const metrics = [
  { label: "فرصت‌های بررسی‌شده", value: "۰", note: "پس از اتصال منبع مجاز به‌روزرسانی می‌شود" },
  { label: "پیشنهادهای آماده", value: "۰", note: "ارسال فقط با تأیید تو" },
  { label: "پروژه‌های فعال", value: "۰", note: "مدیریت مراحل و تحویل" },
];

export default function HomePage() {
  return (
    <main>
      <header>
        <div>
          <span className="pill">نسخه اولیه · در حال توسعه</span>
          <h1 style={{ marginTop: 16 }}>دستیار هوشمند فریلنسری</h1>
          <p>فرصت‌ها را پیدا کن، هوشمندانه ارزیابی کن و کارها را از یک داشبورد مدیریت کن.</p>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}><span className="pill">وب + اندروید · معماری مشترک</span><Link className="button-link" href="/login">ورود به حساب</Link></div>
      </header>
      <section className="grid" aria-label="آمار پروژه">
        {metrics.map((item) => (
          <article className="card" key={item.label}>
            <span>{item.label}</span>
            <strong>{item.value}</strong>
            <p>{item.note}</p>
          </article>
        ))}
      </section>
      <section className="card" style={{ marginTop: 20 }}>
        <h2>مرحله فعلی</h2>
        <p>پایه داشبورد ثبت شده است. گام بعدی: ذخیره‌سازی فرصت‌ها در PostgreSQL، اتصال منبع عمومیِ مجاز، و افزودن احراز هویت پیش از فعال‌کردن APIهای عملیاتی.</p>
      </section>
      <footer>هیچ پروژه یا درآمدی ساختگی نمایش داده نمی‌شود. تأیید انسانی پیش از هر اقدام بیرونی الزامی است.</footer>
    </main>
  );
}
