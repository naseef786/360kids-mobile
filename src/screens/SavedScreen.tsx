import React, { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { apiFetch } from "../api";
import { formatMoney, mobileCopy } from "../i18n";
import { colors, radius, spacing } from "../theme";
import type { Activity, Locale, Page } from "../types";
import { EmptyState, PaginationBar, SkeletonCard } from "../components/Ui";

export function SavedScreen({
  locale,
  token,
  onSelectActivity,
  onToggleSave,
  onGoToProfile,
}: {
  locale: Locale;
  token: string | null;
  onSelectActivity: (activity: Activity) => void;
  onToggleSave: (activity: Activity) => Promise<boolean>;
  onGoToProfile: () => void;
}) {
  const copy = mobileCopy[locale].saved;
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [items, setItems] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(
    async (isRefresh = false) => {
      if (!token) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const data = await apiFetch<Page<Activity>>(`/saved?page=${page}`, { token });
        setItems(data.items);
        setPages(data.pages);
        setTotal(data.total);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Unable to load saved items.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [token, page],
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  if (!token) {
    return (
      <View style={styles.padded}>
        <EmptyState
          title={copy.signInTitle}
          note={copy.signInNote}
          actionTitle={mobileCopy[locale].profile.signIn}
          onAction={onGoToProfile}
        />
      </View>
    );
  }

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
          <View style={{ gap: spacing.md }}>
            <Text style={styles.heading}>{copy.title}</Text>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            {loading ? <SkeletonCard /> : null}
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => onSelectActivity(item)}
            style={styles.card}
          >
            <View style={styles.row}>
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Pressable
                hitSlop={8}
                onPress={async () => {
                  const saved = await onToggleSave({ ...item, is_saved: true });
                  if (!saved) {
                    setItems((prev) => prev.filter((a) => a.id !== item.id));
                  }
                }}
              >
                <Text style={{ fontSize: 22, color: colors.secondary }}>♥</Text>
              </Pressable>
            </View>
            <Text style={styles.meta}>
              {item.provider_name} · {item.area}
            </Text>
            <Text style={styles.price}>
              {formatMoney(item.price_fils, locale)}
            </Text>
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
            <EmptyState title={copy.emptyTitle} note={copy.emptyNote} />
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  padded: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.lg,
    justifyContent: "center",
  },
  listContent: { padding: spacing.lg, gap: spacing.md },
  heading: { fontSize: 24, fontWeight: "800", color: colors.text },
  error: { color: colors.errorText, fontSize: 14 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: colors.text,
    flex: 1,
    paddingRight: spacing.sm,
  },
  meta: { fontSize: 14, color: colors.supportingText },
  price: { fontSize: 15, fontWeight: "800", color: colors.text, marginTop: 4 },
});
