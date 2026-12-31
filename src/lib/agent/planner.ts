export type ProjectCategory =
  | "video"
  | "image"
  | "graphic"
  | "programming"
  | "translation"
  | "writing"
  | "other";

export interface PlanStep {
  title: string;
  description: string;
}

export interface ProjectPlan {
  version: 1;
  mode: "planning_only";
  category: ProjectCategory;
  summary: string;
  estimatedHours: { min: number; max: number };
  estimateNote: string;
  steps: PlanStep[];
  safeguards: string[];
}

const categorySteps: Record<ProjectCategory, PlanStep[]> = {
  video: [
    { title: "بررسی سفارش و فایل‌ها", description: "فرمت، مدت، رزولوشن، سبک و خروجی مورد انتظار را مشخص کن." },
    { title: "آماده‌سازی مواد اولیه", description: "فایل‌ها، صدا، تصاویر و منابع مجاز موردنیاز را مرتب کن." },
    { title: "تولید نسخه اولیه", description: "نسخه اولیه ویدئو را مطابق محدوده تأییدشده بساز." },
    { title: "بازبینی فنی و محتوایی", description: "صدا، تصویر، متن، زمان‌بندی و کیفیت خروجی را بررسی کن." },
    { title: "آماده‌سازی تحویل", description: "فایل نهایی و پیش‌نمایش را آماده کن؛ ارسال فقط با تأیید کاربر." },
  ],
  image: [
    { title: "تحلیل درخواست", description: "ابعاد، سبک، موضوع، فرمت و تعداد خروجی‌ها را مشخص کن." },
    { title: "طراحی نسخه اولیه", description: "طرح اولیه را با منابع مجاز تولید کن." },
    { title: "اصلاح و کنترل کیفیت", description: "ترکیب‌بندی، متن، جزئیات و اندازه خروجی را بررسی کن." },
    { title: "آماده‌سازی تحویل", description: "فایل‌های نهایی را مرتب کن؛ ارسال فقط با تأیید کاربر." },
  ],
  graphic: [
    { title: "دریافت نیازمندی‌های طراحی", description: "کاربرد، ابعاد، هویت بصری و فرمت‌های لازم را مشخص کن." },
    { title: "ساخت طرح اولیه", description: "چیدمان و نسخه اولیه گرافیک را آماده کن." },
    { title: "بازبینی و اصلاح", description: "خوانایی، رنگ، فاصله‌ها و سازگاری خروجی را کنترل کن." },
    { title: "خروجی گرفتن", description: "نسخه‌های نهایی را در فرمت‌های توافق‌شده آماده کن." },
  ],
  programming: [
    { title: "تحلیل و شکستن مسئله", description: "نیازمندی‌ها، محدودیت‌ها، ورودی‌ها و معیار پذیرش را ثبت کن." },
    { title: "طراحی راه‌حل", description: "معماری، تغییرات فایل‌ها و ریسک‌های فنی را مشخص کن." },
    { title: "پیاده‌سازی مرحله‌ای", description: "تغییرات را در بخش‌های کوچک و قابل بازبینی انجام بده." },
    { title: "آزمون و رفع اشکال", description: "تست‌های مرتبط، بررسی امنیت و کنترل خطا را اجرا کن." },
    { title: "مستندسازی و تحویل", description: "نحوه اجرا، محدودیت‌ها و خروجی‌ها را مستند کن." },
  ],
  translation: [
    { title: "بررسی متن مبدأ", description: "زبان، حجم، موضوع، لحن و اصطلاحات تخصصی را مشخص کن." },
    { title: "ترجمه اولیه", description: "ترجمه را با حفظ معنا و ساختار انجام بده." },
    { title: "بازبینی زبانی", description: "روانی، دستور زبان، نام‌ها و یکدستی اصطلاحات را بررسی کن." },
    { title: "قالب‌بندی و تحویل", description: "فایل را در قالب مورد توافق آماده کن." },
  ],
  writing: [
    { title: "تعریف مخاطب و هدف", description: "مخاطب، لحن، طول و پیام اصلی را استخراج کن." },
    { title: "تهیه پیش‌نویس", description: "نسخه اولیه محتوا را بر اساس اطلاعات تأییدشده بنویس." },
    { title: "راستی‌آزمایی و ویرایش", description: "ادعاها، ساختار، لحن و غلط‌های نگارشی را بررسی کن." },
    { title: "آماده‌سازی تحویل", description: "نسخه نهایی را در قالب توافق‌شده مرتب کن." },
  ],
  other: [
    { title: "شفاف‌سازی محدوده کار", description: "خروجی دقیق، محدودیت‌ها و معیار پذیرش را مشخص کن." },
    { title: "طراحی مراحل اجرا", description: "کار را به وظایف کوچک و قابل ارزیابی تقسیم کن." },
    { title: "تهیه نسخه اولیه", description: "نمونه اولیه را مطابق محدوده تأییدشده آماده کن." },
    { title: "کنترل کیفیت و تحویل", description: "نتیجه را با معیار پذیرش مقایسه و برای تأیید آماده کن." },
  ],
};

const estimates: Record<ProjectCategory, { min: number; max: number }> = {
  video: { min: 3, max: 12 },
  image: { min: 1, max: 4 },
  graphic: { min: 2, max: 8 },
  programming: { min: 4, max: 24 },
  translation: { min: 1, max: 6 },
  writing: { min: 1, max: 5 },
  other: { min: 2, max: 8 },
};

const categories = new Set<ProjectCategory>([
  "video", "image", "graphic", "programming", "translation", "writing", "other",
]);

export function buildProjectPlan(input: {
  title: string;
  description: string;
  category: string;
  scope: string;
}): ProjectPlan {
  const category = categories.has(input.category as ProjectCategory)
    ? input.category as ProjectCategory
    : "other";
  const estimate = estimates[category];

  return {
    version: 1,
    mode: "planning_only",
    category,
    summary: input.scope.trim() || input.title.trim(),
    estimatedHours: estimate,
    estimateNote: "این بازه تخمینی اولیه و مبتنی بر دسته‌بندی آگهی است؛ پس از دریافت فایل‌ها و روشن شدن محدوده کار باید بازبینی شود. قیمت مالی از روی این تخمین ساخته نمی‌شود.",
    steps: categorySteps[category],
    safeguards: [
      "هیچ پیام یا پیشنهادی برای مشتری ارسال نمی‌شود.",
      "هیچ قرارداد، پرداخت یا تعهدی پذیرفته نمی‌شود.",
      "هیچ فایل نهایی بدون تأیید صریح کاربر تحویل داده نمی‌شود.",
      "اجرای واقعی ابزارها تا اتصال امن سرویس‌دهنده و تأیید کاربر غیرفعال است.",
    ],
  };
}
