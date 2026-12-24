import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { formatDubaiDate, formatMoney } from "../i18n";
import { colors, radius, spacing } from "../theme";
import type { Locale } from "../types";

export type RelaxedFilter = "area" | "category";

export type RecommendationItem = {
  id: string;
  title: string;
  description: string;
  provider_name: string;
  category: string;
  area: string;
  min_age: number;
  max_age: number;
  price_fils: number;
  next_session_starts_at: string;
  match_tier: "exact" | "same_category" | "same_area" | "saved_interest" | "upcoming";
  relaxed_filters: RelaxedFilter[];
};

export type RecommendationResponse = {
  items: RecommendationItem[];
  total: number;
  availability_note: "provider_checks_availability";
  multi_age_mismatch: boolean;
  relaxed_applied: boolean;
};

function relaxedLabel(filter: RelaxedFilter, locale: Locale): string {
  if (locale === "ar") {
    return filter === "area" ? "منطقة أخرى" : "فئة أخرى";
  }
  return filter === "area" ? "Different neighbourhood" : "Different category";
}

export function RecommendedAlternatives({
  items,
  locale,
  multiAgeMismatch = false,
  heading,
  onOpenActivity,
}: {
  items: RecommendationItem[];
  locale: Locale;
  multiAgeMismatch?: boolean;
  heading?: string;
  onOpenActivity?: (activityId: string) => void;
}) {
  const ar = locale === "ar";
  if (!items.length && !multiAgeMismatch) return null;

  return (
    <View style={[styles.wrap, ar && styles.rtl]}>
      <Text style={[styles.heading, ar && styles.textRtl]}>
        {heading ?? (ar ? "أنشطة بديلة مقترحة" : "Suggested alternatives")}
      </Text>
      <Text style={[styles.note, ar && styles.textRtl]}>
        {ar
          ? "المزوّد يتحقق من التوفر ولا يُحجز أي مكان تلقائياً."
          : "Provider checks availability — no place is reserved automatically."}
      </Text>
      {multiAgeMismatch ? (
        <Text style={[styles.mismatch, ar && styles.textRtl]}>
          {ar
            ? "لا يوجد نشاط واحد يغطي جميع الأعمار المختارة. جرّب البحث حسب عمر كل طفل."
            : "No single activity covers all selected ages. Try searching separately for each child’s age."}
        </Text>
      ) : (
        items.map((item) => (
          <Pressable
            key={item.id}
            style={styles.card}
            disabled={!onOpenActivity}
            onPress={() => onOpenActivity?.(item.id)}
            accessibilityRole={onOpenActivity ? "button" : "text"}
          >
            {item.relaxed_filters.length > 0 ? (
              <Text style={[styles.relaxed, ar && styles.textRtl]}>
                {item.relaxed_filters.map((f) => relaxedLabel(f, locale)).join(" · ")}
              </Text>
            ) : null}
            <Text style={[styles.title, ar && styles.textRtl]}>{item.title}</Text>
            <Text style={[styles.meta, ar && styles.textRtl]}>
              {item.provider_name} · {item.category} · {item.area}
            </Text>
            <Text style={[styles.meta, ar && styles.textRtl]}>
              {ar ? `الأعمار ${item.min_age}–${item.max_age}` : `Ages ${item.min_age}–${item.max_age}`} ·{" "}
              {formatMoney(item.price_fils, locale)}
            </Text>
            <Text style={[styles.next, ar && styles.textRtl]}>
              {ar ? "الموعد القادم: " : "Next session: "}
              {formatDubaiDate(item.next_session_starts_at, locale)}
            </Text>
          </Pressable>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  rtl: { direction: "rtl" },
  textRtl: { textAlign: "right" },
  heading: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
  },
  note: {
    fontSize: 13,
    color: colors.supportingText,
  },
  mismatch: {
    fontSize: 13,
    color: colors.text,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.sm,
  },
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.md,
    gap: 4,
  },
  relaxed: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.secondary,
  },
  title: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.text,
  },
  meta: {
    fontSize: 13,
    color: colors.supportingText,
  },
  next: {
    fontSize: 12,
    color: colors.supportingText,
  },
});
