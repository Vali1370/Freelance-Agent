import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router } from "expo-router";
import { supabase } from "@/lib/supabase";

const apiBase = process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, "");
const categories = ["video", "image", "graphic", "programming", "translation", "writing", "other"];

type Profile = {
  skills: string[];
  preferredCategories: string[];
  minimumBudget?: number;
  preferredCurrency?: string;
};

function splitTerms(value: string): string[] {
  return [...new Set(value.split(/[,،]/).map((part) => part.trim()).filter(Boolean))].slice(0, 40);
}

export default function ProfileScreen() {
  const [skills, setSkills] = useState("");
  const [preferredCategories, setPreferredCategories] = useState("video, graphic");
  const [minimumBudget, setMinimumBudget] = useState("");
  const [preferredCurrency, setPreferredCurrency] = useState("USD");
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { data } = await supabase.auth.getSession();
        const session = data.session;
        if (!session) {
          router.replace("/login");
          return;
        }
        if (!apiBase) throw new Error("آدرس API تنظیم نشده است.");
        const response = await fetch(`${apiBase}/api/profile`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
          cache: "no-store",
        });
        const body = await response.json();
        if (!response.ok) throw new Error(body.message || "دریافت پروفایل ناموفق بود.");
        if (!active) return;
        const profile = body.profile as Profile;
        setSkills((profile.skills ?? []).join(", "));
        setPreferredCategories((profile.preferredCategories ?? []).join(", "));
        setMinimumBudget(profile.minimumBudget === undefined ? "" : String(profile.minimumBudget));
        setPreferredCurrency(profile.preferredCurrency ?? "USD");
      } catch (error) {
        if (active) setMessage(error instanceof Error ? error.message : "خطا در دریافت پروفایل.");
      } finally {
        if (active) setBusy(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  async function save() {
    setSaving(true);
    setMessage("");
    try {
      const { data } = await supabase.auth.getSession();
      const session = data.session;
      if (!session) throw new Error("ابتدا وارد حساب شو.");
      if (!apiBase) throw new Error("آدرس API تنظیم نشده است.");
      const budget = minimumBudget.trim() ? Number(minimumBudget) : undefined;
      if (budget !== undefined && (!Number.isFinite(budget) || budget < 0)) {
        throw new Error("حداقل بودجه باید عددی مثبت یا صفر باشد.");
      }
      const currency = preferredCurrency.trim().toUpperCase();
      if (budget !== undefined && !/^[A-Z]{3}$/.test(currency)) {
        throw new Error("کد ارز باید سه حرف انگلیسی باشد؛ مانند USD یا AED.");
      }
      const profile = {
        skills: splitTerms(skills),
        preferredCategories: splitTerms(preferredCategories),
        ...(budget === undefined ? {} : { minimumBudget: budget, preferredCurrency: currency }),
      };
      const response = await fetch(`${apiBase}/api/profile`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(profile),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.message || "ذخیره پروفایل ناموفق بود.");
      setMessage("پروفایل با موفقیت ذخیره شد.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "ذخیره پروفایل ناموفق بود.");
    } finally {
      setSaving(false);
    }
  }

  if (busy) {
    return <View style={styles.center}><ActivityIndicator color="#70d6b2" /><Text style={styles.muted}>در حال دریافت تنظیمات...</Text></View>;
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Pressable onPress={() => router.back()}><Text style={styles.back}>← بازگشت</Text></Pressable>
      <Text style={styles.brand}>FREELANCE AGENT</Text>
      <Text style={styles.heading}>پروفایل فریلنسر</Text>
      <Text style={styles.muted}>این تنظیمات بین نسخه اندروید و کامپیوتر مشترک است.</Text>

      <Text style={styles.label}>مهارت‌ها</Text>
      <TextInput
        value={skills}
        onChangeText={setSkills}
        placeholder="مثلاً تدوین ویدئو، فارسی، طراحی موشن"
        placeholderTextColor="#71809b"
        style={styles.input}
        multiline
      />
      <Text style={styles.hint}>مهارت‌ها را با ویرگول انگلیسی یا فارسی جدا کن.</Text>

      <Text style={styles.label}>دسته‌بندی‌های موردعلاقه</Text>
      <TextInput
        value={preferredCategories}
        onChangeText={setPreferredCategories}
        placeholder="video, graphic, programming"
        placeholderTextColor="#71809b"
        style={styles.input}
        autoCapitalize="none"
      />
      <Text style={styles.hint}>مقادیر مجاز: {categories.join("، ")}</Text>

      <Text style={styles.label}>حداقل بودجه (اختیاری)</Text>
      <TextInput
        value={minimumBudget}
        onChangeText={setMinimumBudget}
        placeholder="مثلاً 100"
        placeholderTextColor="#71809b"
        style={styles.input}
        keyboardType="decimal-pad"
      />
      <Text style={styles.label}>ارز بودجه</Text>
      <TextInput
        value={preferredCurrency}
        onChangeText={setPreferredCurrency}
        placeholder="USD"
        placeholderTextColor="#71809b"
        style={styles.input}
        autoCapitalize="characters"
        maxLength={3}
      />
      <Text style={styles.hint}>برای مقایسه بودجه، ارز پروژه باید با ارز انتخابی یکسان باشد. تبدیل ارز خودکار هنوز فعال نیست.</Text>

      {!!message && <Text style={styles.message}>{message}</Text>}
      <Pressable style={[styles.button, saving && styles.disabled]} onPress={save} disabled={saving}>
        {saving ? <ActivityIndicator color="#092018" /> : <Text style={styles.buttonText}>ذخیره پروفایل</Text>}
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#0b1020" },
  content: { padding: 22, paddingTop: 30, gap: 10 },
  center: { flex: 1, backgroundColor: "#0b1020", alignItems: "center", justifyContent: "center", gap: 12 },
  back: { color: "#70d6b2", fontWeight: "800", textAlign: "left", marginBottom: 10 },
  brand: { color: "#70d6b2", fontSize: 11, fontWeight: "900", letterSpacing: 2, textAlign: "right" },
  heading: { color: "#f4f7fb", fontSize: 27, fontWeight: "900", textAlign: "right", marginTop: 8 },
  muted: { color: "#a8b3c7", textAlign: "right", lineHeight: 24, marginBottom: 8 },
  label: { color: "#f4f7fb", fontWeight: "800", textAlign: "right", marginTop: 10 },
  input: { backgroundColor: "#141c30", borderColor: "#33415e", borderWidth: 1, borderRadius: 12, color: "#f4f7fb", padding: 14, textAlign: "right", minHeight: 50 },
  hint: { color: "#8290a8", fontSize: 12, textAlign: "right", lineHeight: 20 },
  message: { color: "#70d6b2", textAlign: "right", marginTop: 10 },
  button: { backgroundColor: "#70d6b2", borderRadius: 13, padding: 16, alignItems: "center", marginTop: 12 },
  disabled: { opacity: 0.6 },
  buttonText: { color: "#092018", fontWeight: "900", fontSize: 16 },
});
