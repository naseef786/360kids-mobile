import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ApiError, apiFetch, newIdempotencyKey } from "../api";
import {
  clearBookingIntent,
  readBookingIntent,
  saveBookingIntent,
} from "../booking-intent";
import { formatDubaiDate, formatMoney, mobileCopy } from "../i18n";
import { CONTROL_TARGET, colors, radius, spacing } from "../theme";
import type {
  Activity,
  Child,
  Identity,
  Locale,
  Page,
  Session,
} from "../types";
import { ActionButton, PaginationBar } from "../components/Ui";
import { GuestBookingForm } from "./GuestBooking";

export function ActivityDetailModal({
  activity,
  locale,
  token,
  actor,
  onClose,
  onGoToProfile,
  onBooked,
  onGuestTrack,
}: {
  activity: Activity | null;
  locale: Locale;
  token: string | null;
  actor: Identity | null;
  onClose: () => void;
  onGoToProfile: () => void;
  onBooked: () => void;
  onGuestTrack: (id: string) => void;
}) {
  const copy = mobileCopy[locale].detail;
  const [sessions, setSessions] = useState<Session[]>([]);
  const [sessionPage, setSessionPage] = useState(1);
  const [sessionPages, setSessionPages] = useState(0);
  const [sessionTotal, setSessionTotal] = useState(0);
  const [children, setChildren] = useState<Child[]>([]);
  const [childPage, setChildPage] = useState(1);
  const [childPages, setChildPages] = useState(0);
  const [childTotal, setChildTotal] = useState(0);
  const [sessionId, setSessionId] = useState("");
  const [selectedChildren, setSelectedChildren] = useState<string[]>([]);
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const retryKey = useRef<{ fingerprint: string; key: string } | null>(null);

  const loadSessionsPage = useCallback(async (nextPage: number) => {
    if (!activity) return;
    try {
      const sess = await apiFetch<Page<Session>>(`/activities/${activity.id}/sessions?page=${nextPage}&pageSize=20`);
      setSessions(sess.items);
      setSessionPage(sess.page);
      setSessionPages(sess.pages);
      setSessionTotal(sess.total);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load sessions.");
    }
  }, [activity]);

  const loadChildrenPage = useCallback(async (nextPage: number) => {
    if (!token) return;
    try {
      const kids = await apiFetch<Page<Child>>(`/children?page=${nextPage}&pageSize=20`, { token });
      setChildren(kids.items);
      setChildPage(kids.page);
      setChildPages(kids.pages);
      setChildTotal(kids.total);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load children.");
    }
  }, [token]);

  const loadActivityData = useCallback(async (signal?: AbortSignal) => {
    if (!activity) return;
    setLoading(true);
    setError("");
    setSessions([]);
    setSessionPage(1);
    setSessionPages(0);
    setSessionTotal(0);
    setChildren([]);
    setChildPage(1);
    setChildPages(0);
    setChildTotal(0);
    setSessionId("");
    setSelectedChildren([]);
    setPolicyAccepted(false);
    setSuccess("");
    retryKey.current = null;
    try {
      const [sess, kids, intent] = await Promise.all([
        apiFetch<Page<Session>>(`/activities/${activity.id}/sessions?page=1&pageSize=20`, { signal }),
        token
          ? apiFetch<Page<Child>>("/children?page=1&pageSize=20", { token, signal })
          : Promise.resolve(null),
        readBookingIntent(),
      ]);
      setSessions(sess.items);
      setSessionPage(sess.page);
      setSessionPages(sess.pages);
      setSessionTotal(sess.total);
      if (kids) {
        setChildren(kids.items);
        setChildPage(kids.page);
        setChildPages(kids.pages);
        setChildTotal(kids.total);
      }
      if (
        intent?.activityId === activity.id &&
        sess.items.some((item) => item.id === intent.sessionId && item.capacity - item.allocated > 0)
      ) {
        setSessionId(intent.sessionId);
      }
    } catch (e) {
      if (signal?.aborted) return;
      setError(e instanceof Error ? e.message : "Unable to load sessions.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [activity, token]);

  useEffect(() => {
    if (!activity) return;
    const controller = new AbortController();
    void loadActivityData(controller.signal);
    return () => controller.abort();
  }, [activity, loadActivityData]);

  async function submitBooking() {
    if (!activity || !token) return;
    if (!sessionId) {
      setError(copy.chooseSession);
      return;
    }
    if (!selectedChildren.length) {
      setError(copy.chooseChildren);
      return;
    }
    if (!policyAccepted) {
      setError(copy.acceptPolicy);
      return;
    }
    setSubmitting(true);
    setError("");
    const fingerprint = JSON.stringify({
      activityId: activity.id,
      sessionId,
      childIds: [...selectedChildren].sort(),
      activityVersion: activity.version,
    });
    if (retryKey.current?.fingerprint !== fingerprint) {
      retryKey.current = { fingerprint, key: newIdempotencyKey() };
    }
    try {
      await apiFetch("/bookings", {
        method: "POST",
        token,
        idempotencyKey: retryKey.current.key,
        body: {
          sessionId,
          activityVersion: activity.version,
          childIds: selectedChildren,
          policyAccepted: true,
        },
      });
      retryKey.current = null;
      await clearBookingIntent();
      setSuccess(copy.requestSent);
      setTimeout(() => {
        onBooked();
      }, 800);
    } catch (e) {
      if (e instanceof ApiError && e.status < 500 && ![408, 429].includes(e.status)) {
        retryKey.current = null;
      }
      setError(e instanceof Error ? e.message : "Booking request failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal visible={Boolean(activity)} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.root, { direction: locale === "ar" ? "rtl" : "ltr" }]}>
        {activity ? (
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Pressable onPress={onClose} style={styles.backBtn}>
              <Text style={styles.backText}>← {copy.back}</Text>
            </Pressable>

            <View style={styles.badge}>
              <Text style={styles.badgeText}>{activity.category}</Text>
            </View>
            <Text style={styles.title}>{activity.title}</Text>
            <Text style={styles.meta}>
              {activity.provider_name} · {activity.area}
            </Text>
            <Text style={styles.price}>
              {formatMoney(activity.price_fils, locale)}
            </Text>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{copy.about}</Text>
              <Text style={styles.body}>{activity.description}</Text>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{copy.policy}</Text>
              <Text style={styles.body}>{activity.policy}</Text>
            </View>

            {loading ? (
              <View style={styles.section} accessibilityLiveRegion="polite">
                <Text style={styles.meta}>{locale === "ar" ? "جارٍ تحميل المواعيد…" : "Loading sessions…"}</Text>
              </View>
            ) : error && sessions.length === 0 ? (
              <View style={styles.section} accessibilityLiveRegion="assertive">
                <Text style={styles.error}>{error}</Text>
                <ActionButton
                  title={locale === "ar" ? "إعادة المحاولة" : "Try again"}
                  variant="outline"
                  onPress={() => void loadActivityData()}
                />
              </View>
            ) : <View style={styles.section}>
              <Text style={styles.sectionTitle}>{copy.chooseSession}</Text>
              {sessions.length === 0 ? (
                <Text style={styles.meta}>{copy.noSessions}</Text>
              ) : (
                sessions.map((s) => {
                  const full = s.capacity - s.allocated < 1;
                  const chosen = sessionId === s.id;
                  return (
                    <Pressable
                      key={s.id}
                      disabled={full}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: chosen, disabled: full }}
                      onPress={() => {
                        setSessionId(s.id);
                        void saveBookingIntent(activity.id, s.id).catch(() => { /* The selection remains available in this session. */ });
                      }}
                      style={[
                        styles.option,
                        chosen && styles.optionActive,
                        full && styles.optionDisabled,
                      ]}
                    >
                      <Text style={styles.optionText}>
                        {formatDubaiDate(s.starts_at, locale)}
                      </Text>
                    </Pressable>
                  );
                })
              )}
              <PaginationBar
                page={sessionPage}
                pages={sessionPages}
                total={sessionTotal}
                locale={locale}
                onPageChange={(next) => void loadSessionsPage(next)}
              />
            </View>}

            {!token ? (
              <GuestBookingForm
                key={activity.id}
                activity={activity}
                sessionId={sessionId}
                locale={locale}
                loading={loading}
                onTrack={onGuestTrack}
                onSignIn={() => {
                  onClose();
                  onGoToProfile();
                }}
              />
            ) : actor && actor.emailVerified === false ? (
              <Text style={styles.error}>{copy.verifyEmailFirst}</Text>
            ) : children.length === 0 ? (
              <ActionButton
                title={copy.addChildFirst}
                variant="outline"
                onPress={() => {
                  onClose();
                  onGoToProfile();
                }}
              />
            ) : (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>{copy.chooseChildren}</Text>
                {children.map((c) => {
                  const checked = selectedChildren.includes(c.id);
                  return (
                    <Pressable
                      key={c.id}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked }}
                      accessibilityLabel={`${c.first_name} ${c.surname}`.trim()}
                      onPress={() =>
                        setSelectedChildren((prev) =>
                          checked
                            ? prev.filter((id) => id !== c.id)
                            : [...prev, c.id],
                        )
                      }
                      style={[styles.option, checked && styles.optionActive]}
                    >
                      <Text style={styles.optionText}>
                        {checked ? "☑ " : "☐ "}
                        {c.first_name} {c.surname}
                      </Text>
                    </Pressable>
                  );
                })}
                <PaginationBar
                  page={childPage}
                  pages={childPages}
                  total={childTotal}
                  locale={locale}
                  onPageChange={(next) => void loadChildrenPage(next)}
                />

                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: policyAccepted }}
                  onPress={() => setPolicyAccepted((p) => !p)}
                  style={styles.policyRow}
                >
                  <Text style={styles.optionText}>
                    {policyAccepted ? "☑ " : "☐ "}
                    {copy.acceptPolicy}
                  </Text>
                </Pressable>

                <Text style={styles.total}>
                  {copy.estimatedTotal}:{" "}
                  {formatMoney(
                    activity.price_fils * selectedChildren.length,
                    locale,
                  )}
                </Text>
                <Text style={styles.meta}>{copy.noReservation}</Text>

                {error ? <Text style={styles.error}>{error}</Text> : null}
                {success ? <Text style={styles.success}>{success}</Text> : null}

                <ActionButton
                  title={copy.sendRequest}
                  loading={submitting}
                  onPress={() => void submitBooking()}
                />
              </View>
            )}
          </ScrollView>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 40 },
  backBtn: { minHeight: CONTROL_TARGET, justifyContent: "center" },
  backText: { fontSize: 15, fontWeight: "700", color: colors.secondary },
  badge: {
    alignSelf: "flex-start",
    backgroundColor: colors.paleAqua,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  badgeText: { fontSize: 12, fontWeight: "700", color: colors.secondary },
  title: { fontSize: 24, fontWeight: "800", color: colors.text },
  meta: { fontSize: 14, color: colors.supportingText },
  price: { fontSize: 18, fontWeight: "800", color: colors.text },
  section: { gap: spacing.sm, marginTop: spacing.sm },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: colors.text },
  body: { fontSize: 14, color: colors.text, lineHeight: 20 },
  option: {
    minHeight: CONTROL_TARGET,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionActive: {
    borderColor: colors.secondary,
    backgroundColor: colors.paleAqua,
  },
  optionDisabled: { opacity: 0.45 },
  optionText: { fontSize: 14, fontWeight: "600", color: colors.text },
  policyRow: {
    minHeight: CONTROL_TARGET,
    justifyContent: "center",
    paddingVertical: spacing.sm,
  },
  total: { fontSize: 17, fontWeight: "800", color: colors.text },
  error: { color: colors.errorText, fontSize: 14, fontWeight: "600" },
  success: { color: colors.successText, fontSize: 14, fontWeight: "600" },
});
