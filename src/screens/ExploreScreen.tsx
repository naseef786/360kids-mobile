import React, { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { apiFetch } from "../api";
import { formatMoney, mobileCopy } from "../i18n";
import {
  CONTROL_TARGET,
  STANDARD_CATEGORIES,
  colors,
  radius,
  spacing,
} from "../theme";
import type { Activity, Locale, Page } from "../types";
import { ActionButton, EmptyState, PaginationBar, SkeletonCard } from "../components/Ui";
import {
  RecommendedAlternatives,
  type RecommendationResponse,
} from "../components/RecommendedAlternatives";

export function ExploreScreen({
  locale,
  token,
  onSelectActivity,
  onToggleSave,
}: {
  locale: Locale;
  token: string | null;
  onSelectActivity: (activity: Activity) => void;
  onToggleSave: (activity: Activity) => Promise<boolean>;
}) {
  const copy = mobileCopy[locale].explore;
  const [q, setQ] = useState("");
  const [area, setArea] = useState("");
  const [age, setAge] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [items, setItems] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [recommendations, setRecommendations] = useState<RecommendationResponse | null>(null);

  useEffect(() => {
    setPage(1);
  }, [q, area, age, category]);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams();
        params.set("page", String(page));
        if (q.trim()) params.set("q", q.trim());
        if (area.trim()) params.set("area", area.trim());
        if (age.trim()) params.set("age", age.trim());
        if (category) params.set("category", category);
        const query = params.toString();
        const data = await apiFetch<Page<Activity>>(
          `/activities${query ? `?${query}` : ""}`,
          { token },
        );
        setItems(data.items);
        setPages(data.pages);
        setTotal(data.total);
        if (
          data.items.length === 0 &&
          (q.trim() || area.trim() || age.trim() || category)
        ) {
          const recParams = new URLSearchParams({ limit: "6" });
          if (category) recParams.set("category", category);
          if (area.trim()) recParams.set("area", area.trim());
          if (age.trim()) {
            recParams.set("ageMin", age.trim());
            recParams.set("ageMax", age.trim());
          }
          const recs = await apiFetch<RecommendationResponse>(
            `/recommendations?${recParams.toString()}`,
            { token },
          ).catch(() => null);
          setRecommendations(recs);
        } else {
          setRecommendations(null);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : copy.errorLoad);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [q, area, age, category, page, token, copy.errorLoad],
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  const hasFilters = Boolean(q.trim() || area.trim() || age.trim() || category);

  const clearFilters = () => {
    setQ("");
    setArea("");
    setAge("");
    setCategory("");
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={loading ? [] : items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void load(true)}
            tintColor={colors.secondary}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.hero}>
              <Text style={styles.heroTitle}>{copy.title}</Text>
              <Text style={styles.heroSub}>{copy.subtitle}</Text>
            </View>

            <View style={styles.filterBox}>
              <TextInput
                value={q}
                onChangeText={setQ}
                placeholder={copy.searchPlaceholder}
                placeholderTextColor={colors.supportingText}
                style={styles.input}
                returnKeyType="search"
              />
              <View style={styles.rowInputs}>
                <TextInput
                  value={area}
                  onChangeText={setArea}
                  placeholder={copy.areaPlaceholder}
                  placeholderTextColor={colors.supportingText}
                  style={[styles.input, styles.flex2]}
                />
                <TextInput
                  value={age}
                  onChangeText={setAge}
                  placeholder={copy.allAges}
                  placeholderTextColor={colors.supportingText}
                  keyboardType="number-pad"
                  maxLength={2}
                  style={[styles.input, styles.flex1]}
                />
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipRow}
              >
                <Pressable
                  onPress={() => setCategory("")}
                  style={[
                    styles.chip,
                    category === "" && styles.chipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      category === "" && styles.chipTextActive,
                    ]}
                  >
                    {copy.allCategories}
                  </Text>
                </Pressable>
                {STANDARD_CATEGORIES.map((cat) => (
                  <Pressable
                    key={cat}
                    onPress={() => setCategory(cat === category ? "" : cat)}
                    style={[
                      styles.chip,
                      category === cat && styles.chipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        category === cat && styles.chipTextActive,
                      ]}
                    >
                      {cat}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              {hasFilters && (
                <ActionButton
                  title={copy.clearFilters}
                  variant="outline"
                  onPress={clearFilters}
                />
              )}
            </View>

            {error ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
                <ActionButton
                  title={copy.retry}
                  variant="outline"
                  onPress={() => void load(false)}
                />
              </View>
            ) : null}

            {loading ? (
              <View style={styles.skeletonStack}>
                <SkeletonCard />
                <SkeletonCard />
              </View>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => onSelectActivity(item)}
            style={styles.card}
          >
            <View style={styles.cardTop}>
              <View style={styles.catBadge}>
                <Text style={styles.catBadgeText}>{item.category}</Text>
              </View>
              <Pressable
                hitSlop={8}
                onPress={async () => {
                  const saved = await onToggleSave(item);
                  setItems((prev) =>
                    prev.map((a) =>
                      a.id === item.id ? { ...a, is_saved: saved } : a,
                    ),
                  );
                }}
                style={styles.saveBtn}
              >
                <Text style={styles.saveText}>
                  {item.is_saved ? "♥" : "♡"}
                </Text>
              </Pressable>
            </View>
            <Text style={styles.cardTitle}>{item.title}</Text>
            <Text style={styles.cardMeta}>
              {item.provider_name} · {item.area}
            </Text>
            <View style={styles.cardFooter}>
              <Text style={styles.ageText}>
                {copy.ages} {item.min_age}–{item.max_age} {copy.years}
              </Text>
              <View style={styles.priceGroup}>
                <Text style={styles.priceText}>
                  {formatMoney(item.price_fils, locale)}
                </Text>
                <Text style={styles.priceUnit}>{copy.perChild}</Text>
              </View>
            </View>
            <Text style={styles.requestMode}>{copy.requestMode}</Text>
          </Pressable>
        )}
        ListFooterComponent={
          !loading && !error ? (
            <PaginationBar
              page={page}
              pages={pages}
              total={total}
              locale={locale}
              disabled={refreshing}
              onPageChange={setPage}
            />
          ) : undefined
        }
        ListEmptyComponent={
          !loading && !error ? (
            <View>
              <EmptyState
                title={hasFilters ? copy.emptyFiltered : copy.emptyTitle}
                note={hasFilters ? copy.emptyFilteredNote : copy.emptyNote}
                actionTitle={hasFilters ? copy.clearFilters : undefined}
                onAction={hasFilters ? clearFilters : undefined}
              />
              {recommendations ? (
                <RecommendedAlternatives
                  items={recommendations.items}
                  locale={locale}
                  multiAgeMismatch={recommendations.multi_age_mismatch}
                  onOpenActivity={(activityId) => {
                    void apiFetch<Activity>(`/activities/${activityId}`, { token })
                      .then(onSelectActivity)
                      .catch(() => undefined);
                  }}
                />
              ) : null}
            </View>
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  listContent: { padding: spacing.lg, gap: spacing.md, paddingBottom: 32 },
  header: { gap: spacing.md, marginBottom: spacing.sm },
  hero: {
    backgroundColor: colors.paleAqua,
    borderRadius: radius.card,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  heroTitle: { fontSize: 22, fontWeight: "800", color: colors.text },
  heroSub: { fontSize: 14, color: colors.supportingText },
  filterBox: { gap: spacing.sm },
  rowInputs: { flexDirection: "row", gap: spacing.sm },
  flex1: { flex: 1 },
  flex2: { flex: 2 },
  input: {
    minHeight: CONTROL_TARGET,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.input,
    paddingHorizontal: spacing.md,
    fontSize: 15,
    color: colors.text,
  },
  chipRow: { gap: spacing.sm, paddingVertical: spacing.xs },
  chip: {
    minHeight: CONTROL_TARGET,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.paleAqua,
    borderColor: colors.secondary,
  },
  chipText: { fontSize: 13, fontWeight: "600", color: colors.text },
  chipTextActive: { color: colors.secondary, fontWeight: "700" },
  skeletonStack: { gap: spacing.md },
  errorBox: {
    backgroundColor: colors.errorBg,
    borderRadius: radius.input,
    padding: spacing.lg,
    gap: spacing.md,
  },
  errorText: { color: colors.errorText, fontSize: 14, fontWeight: "600" },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  catBadge: {
    backgroundColor: colors.paleAqua,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  catBadgeText: { fontSize: 12, fontWeight: "700", color: colors.secondary },
  saveBtn: {
    minWidth: CONTROL_TARGET,
    minHeight: CONTROL_TARGET,
    alignItems: "center",
    justifyContent: "center",
  },
  saveText: { fontSize: 22, color: colors.secondary },
  cardTitle: { fontSize: 18, fontWeight: "700", color: colors.text },
  cardMeta: { fontSize: 14, color: colors.supportingText },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: spacing.xs,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  ageText: { fontSize: 13, color: colors.supportingText, fontWeight: "600" },
  priceGroup: { alignItems: "flex-end" },
  priceText: { fontSize: 16, fontWeight: "800", color: colors.text },
  priceUnit: { fontSize: 11, fontWeight: "600", color: colors.supportingText },
  requestMode: { fontSize: 12, color: colors.secondary, fontWeight: "600" },
});
