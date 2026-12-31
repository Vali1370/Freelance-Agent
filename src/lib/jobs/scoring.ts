import type { JobListItem } from "./repository";

export interface CandidateProfile {
  skills: string[];
  preferredCategories: string[];
  minimumBudget?: number;
  maximumHours?: number;
}

export interface JobScore {
  jobId: string;
  score: number;
  level: "high" | "medium" | "low";
  breakdown: {
    category: number;
    skills: number;
    budget: number;
    deadline: number;
    clarity: number;
  };
  matchedSkills: string[];
  reasons: string[];
  cautions: string[];
}

const MAX_PROFILE_ITEMS = 40;

function cleanTerms(values: unknown): string[] {
  if (!Array.isArray(values)) return [];
  return [...new Set(values
    .filter((value): value is string => typeof value === "string")
    .map((value) => value.trim().toLocaleLowerCase())
    .filter((value) => value.length > 0 && value.length <= 60))]
    .slice(0, MAX_PROFILE_ITEMS);
}

function tokenize(value: string): Set<string> {
  return new Set(
    value.toLocaleLowerCase().match(/[\p{L}\p{N}+#.-]{2,}/gu) ?? [],
  );
}

function clamp(value: number, min = 0, max = 100): number {
  return Math.min(max, Math.max(min, value));
}

/** Deterministic, explainable v1 scoring. It does not use an LLM or invent job facts. */
export function scoreJob(job: JobListItem, profile: CandidateProfile): JobScore {
  const skills = cleanTerms(profile.skills);
  const categories = cleanTerms(profile.preferredCategories);
  const text = tokenize(`${job.title} ${job.description} ${job.category}`);
  const matchedSkills = skills.filter((skill) => {
    const parts = tokenize(skill);
    return parts.size > 0 && [...parts].every((part) => text.has(part));
  });

  const category = categories.length === 0
    ? 15
    : categories.includes(job.category.toLocaleLowerCase()) ? 100 : 0;
  const skillCoverage = skills.length === 0
    ? 20
    : (matchedSkills.length / skills.length) * 100;
  const budgetValue = job.budget_max ?? job.budget_min;
  const budgetNumber = budgetValue === null ? null : Number(budgetValue);
  let budget = 50;
  const cautions: string[] = [];
  if (profile.minimumBudget !== undefined) {
    if (budgetNumber === null || !Number.isFinite(budgetNumber)) {
      budget = 25;
      cautions.push("بودجه پروژه مشخص نیست؛ قیمت را پیش از پیشنهاد روشن کن.");
    } else {
      budget = budgetNumber >= profile.minimumBudget ? 100 : 0;
      if (budget === 0) cautions.push("بودجه اعلام‌شده کمتر از حداقل موردنظر توست.");
    }
  } else if (budgetNumber === null) {
    cautions.push("بودجه پروژه اعلام نشده است.");
  }

  let deadline = 65;
  if (job.deadline) {
    const remaining = new Date(job.deadline).getTime() - Date.now();
    if (Number.isFinite(remaining)) {
      deadline = remaining <= 0 ? 0 : remaining < 24 * 60 * 60 * 1000 ? 25 : remaining < 3 * 24 * 60 * 60 * 1000 ? 55 : 100;
      if (deadline <= 25) cautions.push("مهلت پروژه بسیار نزدیک است یا گذشته است.");
    }
  } else {
    cautions.push("مهلت تحویل مشخص نیست.");
  }

  const words = job.description.trim().split(/\s+/).filter(Boolean).length;
  const clarity = words >= 80 ? 100 : words >= 30 ? 70 : words >= 10 ? 40 : 15;
  if (clarity <= 40) cautions.push("شرح پروژه کوتاه است؛ جزئیات بیشتری لازم است.");

  const weighted = Math.round(
    category * 0.25 +
    skillCoverage * 0.35 +
    budget * 0.15 +
    deadline * 0.15 +
    clarity * 0.10,
  );
  const score = clamp(weighted);
  const reasons: string[] = [];
  if (category === 100) reasons.push("دسته‌بندی با ترجیحات ثبت‌شده هماهنگ است.");
  if (matchedSkills.length) reasons.push(`مهارت‌های منطبق: ${matchedSkills.join("، ")}.`);
  if (budget === 100) reasons.push("بودجه به حداقل تعیین‌شده می‌رسد.");
  if (reasons.length === 0) reasons.push("برای ارزیابی دقیق‌تر، مهارت‌ها و ترجیحاتت را کامل کن.");

  return {
    jobId: job.id,
    score,
    level: score >= 75 ? "high" : score >= 45 ? "medium" : "low",
    breakdown: {
      category: Math.round(category),
      skills: Math.round(skillCoverage),
      budget: Math.round(budget),
      deadline: Math.round(deadline),
      clarity: Math.round(clarity),
    },
    matchedSkills,
    reasons,
    cautions,
  };
}

export function normalizeCandidateProfile(input: unknown): CandidateProfile | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const value = input as Record<string, unknown>;
  const skills = cleanTerms(value.skills);
  const preferredCategories = cleanTerms(value.preferredCategories);
  const minimumBudget = typeof value.minimumBudget === "number" && Number.isFinite(value.minimumBudget)
    ? clamp(value.minimumBudget, 0, 1_000_000_000)
    : undefined;
  const maximumHours = typeof value.maximumHours === "number" && Number.isFinite(value.maximumHours)
    ? clamp(value.maximumHours, 1, 10_000)
    : undefined;

  return {
    skills,
    preferredCategories,
    ...(minimumBudget === undefined ? {} : { minimumBudget }),
    ...(maximumHours === undefined ? {} : { maximumHours }),
  };
}
