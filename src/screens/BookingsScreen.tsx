import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ApiError, apiFetch, newIdempotencyKey } from "../api";
import {
  bookingDeadline,
  bookingStatusCopy,
  formatDubaiDate,
  formatMoney,
  mobileCopy,
} from "../i18n";
import { CONTROL_TARGET, colors, radius, spacing } from "../theme";
import type { Booking, Locale, Page } from "../types";
import {
  ActionButton,
  EmptyState,
  PaginationBar,
  SkeletonCard,
  StatusBadge,
} from "../components/Ui";

export function BookingsScreen({
  locale,
  token,
  onGoToProfile,
}: {
  locale: Locale;
  token: string | null;
  onGoToProfile: () => void;
}) {
  const copy = mobileCopy[locale].bookings;
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [items, setItems] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Booking | null>(null);
  const [selectedOfferChildIds, setSelectedOfferChildIds] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const [acting, setActing] = useState(false);
  const [actionError, setActionError] = useState("");
  const retryKey = useRef<{ fingerprint: string; key: string } | null>(null);

  const load = useCallback(
    async (isRefresh = false) => {
      if (!token) return;
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const data = await apiFetch<Page<Booking>>(`/bookings?scope=parent&page=${page}`, {
          token,
        });
        setItems(data.items);
        setPages(data.pages);
        setTotal(data.total);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Unable to load bookings.");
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

  async function performAction(
    booking: Booking,
    action: "accept-offer" | "reject-offer" | "cancel",
  ) {
    if (!token || acting) return;
    if (action === "cancel" && !reason.trim()) {
      setActionError(copy.cancelReasonPlaceholder);
      return;
    }
    setActing(true);
    setActionError("");
    const fingerprint = JSON.stringify({
      bookingId: booking.id,
      version: booking.version,
      action,
      reason: reason.trim(),
      childIds: [...selectedOfferChildIds].sort(),
    });
    if (retryKey.current?.fingerprint !== fingerprint) {
      retryKey.current = { fingerprint, key: newIdempotencyKey() };
    }
    try {
      await apiFetch(`/bookings/${booking.id}/actions`, {
        method: "POST",
        token,
        idempotencyKey: retryKey.current.key,
        body: {
          action,
          version: booking.version,
          reason: reason.trim() || undefined,
          ...(action === "accept-offer" && booking.offer?.childIds?.length
            ? { childIds: selectedOfferChildIds }
            : {}),
        },
      });
      retryKey.current = null;
      setReason("");
      setSelected(null);
      await load(true);
    } catch (e) {
      if (e instanceof ApiError && e.status < 500 && ![408, 429].includes(e.status)) {
        retryKey.current = null;
      }
      setActionError(e instanceof Error ? e.message : "Action failed.");
    } finally {
      setActing(false);
    }
  }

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
        renderItem={({ item }) => {
          const status = bookingStatusCopy(locale, item.state);
          return (
            <Pressable
              onPress={() => {
                setActionError("");
                setReason("");
                setSelectedOfferChildIds(item.offer?.childIds ?? []);
                setSelected(item);
              }}
              style={styles.card}
            >
              <View style={styles.row}>
                <Text style={styles.cardTitle}>{item.snapshot.title}</Text>
                <StatusBadge state={item.state} locale={locale} />
              </View>
              <Text style={styles.meta}>{item.snapshot.provider}</Text>
              <Text style={styles.meta}>
                {formatDubaiDate(item.snapshot.startsAt, locale)} ({copy.dubaiTime})
              </Text>
              <View style={styles.summaryPill}>
                <Text style={styles.summaryLabel}>{status.place}</Text>
                <Text style={styles.summaryAction}>{status.action}</Text>
              </View>
              <Text style={styles.price}>
                {formatMoney(item.amount_fils, locale)}
              </Text>
            </Pressable>
          );
        }}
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

      <Modal
        visible={Boolean(selected)}
        animationType="slide"
        onRequestClose={() => setSelected(null)}
      >
        <SafeAreaView style={[styles.modalRoot, { direction: locale === "ar" ? "rtl" : "ltr" }]}>
          {selected ? (
            <ScrollView contentContainerStyle={styles.modalContent}>
              <Pressable
                onPress={() => setSelected(null)}
                style={styles.closeBtn}
              >
                <Text style={styles.closeText}>
                  ← {mobileCopy[locale].detail.back}
                </Text>
              </Pressable>
              <Text style={styles.heading}>{selected.snapshot.title}</Text>
              <Text style={styles.meta}>{selected.snapshot.provider}</Text>
              <StatusBadge state={selected.state} locale={locale} />

              {(() => {
                const status = bookingStatusCopy(locale, selected.state);
                const deadline = bookingDeadline(selected);
                return (
                  <View style={styles.statusCard}>
                    <Text style={styles.label}>{copy.placeStatus}</Text>
                    <Text style={styles.val}>{status.place}</Text>
                    <Text style={styles.label}>{copy.requiredAction}</Text>
                    <Text style={styles.val}>{status.action}</Text>
                    <Text style={styles.label}>{copy.deadline}</Text>
                    <Text style={styles.val}>
                      {deadline
                        ? `${formatDubaiDate(deadline, locale)} (${copy.dubaiTime})`
                        : copy.noDeadline}
                    </Text>
                  </View>
                );
              })()}

              {selected.offer ? (
                <View style={styles.offerCard}>
                  <Text style={styles.offerTitle}>
                    {formatMoney(selected.offer.amountFils, locale)}
                  </Text>
                  {selected.offer.reason ? (
                    <Text style={styles.val}>{selected.offer.reason}</Text>
                  ) : null}
                </View>
              ) : null}

              {actionError ? (
                <Text style={styles.error}>{actionError}</Text>
              ) : null}

              {selected.state === "OFFER_PENDING" ? (
                <View style={styles.actions}>
                  {selected.offer?.childIds && selected.offer.childIds.length > 1 ? (
                    <View style={{ gap: spacing.xs }}>
                      {selected.snapshot.children
                        .filter((c) => c.id && selected.offer?.childIds?.includes(c.id))
                        .map((c) => {
                          const cid = c.id!;
                          const active = selectedOfferChildIds.includes(cid);
                          return (
                            <Pressable
                              key={cid}
                              onPress={() =>
                                setSelectedOfferChildIds((prev) =>
                                  active
                                    ? prev.length > 1
                                      ? prev.filter((x) => x !== cid)
                                      : prev
                                    : [...prev, cid],
                                )
                              }
                              style={[
                                styles.summaryPill,
                                {
                                  borderColor: active ? colors.primary : colors.border,
                                  borderWidth: 1,
                                  minHeight: CONTROL_TARGET,
                                  justifyContent: "center",
                                },
                              ]}
                            >
                              <Text style={styles.val}>
                                {active ? "✓ " : "○ "}
                                {c.firstName}
                                {selected.offer?.allocations?.[cid] !== undefined
                                  ? ` · ${formatMoney(selected.offer.allocations[cid], locale)}`
                                  : ""}
                              </Text>
                            </Pressable>
                          );
                        })}
                    </View>
                  ) : null}
                  <ActionButton
                    title={`${copy.acceptOffer} · ${formatMoney(
                      selected.offer?.childIds?.length &&
                        selected.offer?.allocations &&
                        selectedOfferChildIds.length
                        ? selectedOfferChildIds.reduce(
                            (sum, id) => sum + (selected.offer?.allocations?.[id] ?? 0),
                            0,
                          )
                        : (selected.offer?.amountFils ?? selected.amount_fils),
                      locale,
                    )}`}
                    loading={acting}
                    onPress={() => void performAction(selected, "accept-offer")}
                  />
                  <ActionButton
                    title={copy.declineOffer}
                    variant="outline"
                    loading={acting}
                    onPress={() => void performAction(selected, "reject-offer")}
                  />
                </View>
              ) : null}

              {!["CONFIRMED", "PAYMENT_CHECKING", "CANCELLED", "EXPIRED", "DECLINED"].includes(
                selected.state,
              ) ? (
                <View style={styles.cancelBox}>
                  <TextInput
                    value={reason}
                    onChangeText={setReason}
                    placeholder={copy.cancelReasonPlaceholder}
                    placeholderTextColor={colors.supportingText}
                    style={styles.input}
                  />
                  <ActionButton
                    title={copy.cancelRequest}
                    variant="danger"
                    loading={acting}
                    onPress={() => void performAction(selected, "cancel")}
                  />
                </View>
              ) : null}
            </ScrollView>
          ) : null}
        </SafeAreaView>
      </Modal>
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
  error: { color: colors.errorText, fontSize: 14, fontWeight: "600" },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
  cardTitle: { fontSize: 17, fontWeight: "700", color: colors.text, flex: 1 },
  meta: { fontSize: 13, color: colors.supportingText },
  summaryPill: {
    backgroundColor: colors.background,
    borderRadius: radius.input,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 2,
  },
  summaryLabel: { fontSize: 13, fontWeight: "700", color: colors.text },
  summaryAction: { fontSize: 12, color: colors.supportingText },
  price: { fontSize: 16, fontWeight: "800", color: colors.text },
  modalRoot: { flex: 1, backgroundColor: colors.background },
  modalContent: { padding: spacing.lg, gap: spacing.md },
  closeBtn: { minHeight: CONTROL_TARGET, justifyContent: "center" },
  closeText: { fontSize: 15, fontWeight: "700", color: colors.secondary },
  statusCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  label: { fontSize: 12, fontWeight: "700", color: colors.supportingText, marginTop: 6 },
  val: { fontSize: 15, color: colors.text, fontWeight: "600" },
  offerCard: {
    backgroundColor: colors.paleAqua,
    borderRadius: radius.input,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  offerTitle: { fontSize: 18, fontWeight: "800", color: colors.secondary },
  actions: { gap: spacing.sm, marginTop: spacing.sm },
  cancelBox: { gap: spacing.sm, marginTop: spacing.lg },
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
});
