import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import { CONTROL_TARGET, colors, radius, spacing } from "../theme";
import { stateLabel } from "../i18n";
import type { Locale } from "../types";

export function ActionButton({
  title,
  onPress,
  variant = "primary",
  disabled = false,
  loading = false,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: "primary" | "outline" | "danger";
  disabled?: boolean;
  loading?: boolean;
  style?: ViewStyle;
}) {
  const isDisabled = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === "primary" && styles.btnPrimary,
        variant === "outline" && styles.btnOutline,
        variant === "danger" && styles.btnDanger,
        pressed && !isDisabled && styles.btnPressed,
        isDisabled && styles.btnDisabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === "outline" ? colors.secondary : colors.primaryText}
        />
      ) : (
        <Text
          style={[
            styles.btnText,
            variant === "outline" && styles.btnOutlineText,
            variant === "danger" && styles.btnDangerText,
          ]}
        >
          {title}
        </Text>
      )}
    </Pressable>
  );
}

export function StatusBadge({
  state,
  locale,
}: {
  state: string;
  locale: Locale;
}) {
  const badgeStyle =
    state === "CONFIRMED"
      ? { bg: colors.successBg, fg: colors.successText }
      : ["REQUESTED", "PAYMENT_DUE"].includes(state)
        ? { bg: colors.warningBg, fg: colors.warningText }
        : ["DECLINED", "EXPIRED", "CANCELLED"].includes(state)
          ? { bg: colors.palePink, fg: colors.errorText }
          : { bg: colors.paleAqua, fg: colors.secondary };

  return (
    <View style={[styles.badge, { backgroundColor: badgeStyle.bg }]}>
      <Text style={[styles.badgeText, { color: badgeStyle.fg }]}>
        {stateLabel(state, locale)}
      </Text>
    </View>
  );
}

export function EmptyState({
  title,
  note,
  actionTitle,
  onAction,
}: {
  title: string;
  note: string;
  actionTitle?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyNote}>{note}</Text>
      {actionTitle && onAction ? (
        <ActionButton
          title={actionTitle}
          onPress={onAction}
          style={{ marginTop: spacing.md }}
        />
      ) : null}
    </View>
  );
}

export function SkeletonCard() {
  return (
    <View style={styles.card}>
      <View style={[styles.skelLine, { width: "35%", height: 22 }]} />
      <View style={[styles.skelLine, { width: "75%", height: 22 }]} />
      <View style={[styles.skelLine, { width: "55%", height: 16 }]} />
      <View style={[styles.skelLine, { width: "100%", height: 44 }]} />
    </View>
  );
}

export function PaginationBar({
  page,
  pages,
  total,
  locale,
  disabled = false,
  onPageChange,
}: {
  page: number;
  pages: number;
  total: number;
  locale: Locale;
  disabled?: boolean;
  onPageChange: (nextPage: number) => void;
}) {
  if (pages <= 1) return null;
  const prevLabel = locale === "ar" ? "السابق" : "Previous";
  const nextLabel = locale === "ar" ? "التالي" : "Next";
  const pageLabel =
    locale === "ar"
      ? `صفحة ${page} من ${pages} (${total})`
      : `Page ${page} of ${pages} (${total})`;
  return (
    <View style={styles.pager}>
      <ActionButton
        title={prevLabel}
        variant="outline"
        disabled={disabled || page <= 1}
        onPress={() => onPageChange(Math.max(1, page - 1))}
        style={styles.pagerBtn}
      />
      <Text style={styles.pagerMeta}>{pageLabel}</Text>
      <ActionButton
        title={nextLabel}
        variant="outline"
        disabled={disabled || page >= pages}
        onPress={() => onPageChange(Math.min(pages, page + 1))}
        style={styles.pagerBtn}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: CONTROL_TARGET,
    borderRadius: radius.input,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    alignItems: "center",
    justifyContent: "center",
  },
  btnPrimary: {
    backgroundColor: colors.primary,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  btnOutline: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.secondary,
  },
  btnDanger: {
    backgroundColor: colors.errorBg,
    borderWidth: 1,
    borderColor: colors.errorText,
  },
  btnPressed: { opacity: 0.85 },
  btnDisabled: { opacity: 0.5 },
  btnText: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.primaryText,
  },
  btnOutlineText: { color: colors.secondary },
  btnDangerText: { color: colors.errorText },
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  badgeText: { fontSize: 12, fontWeight: "700" },
  empty: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: colors.border,
    padding: spacing.xl,
    alignItems: "center",
    gap: spacing.sm,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
    textAlign: "center",
  },
  emptyNote: {
    fontSize: 14,
    color: colors.supportingText,
    textAlign: "center",
    lineHeight: 20,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  skelLine: {
    backgroundColor: colors.neutralBg,
    borderRadius: 8,
  },
  pager: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  pagerBtn: {
    minWidth: 96,
    paddingHorizontal: spacing.md,
  },
  pagerMeta: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.supportingText,
    textAlign: "center",
    flex: 1,
  },
});
