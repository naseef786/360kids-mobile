import React, { useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { apiFetch, newIdempotencyKey } from "../api";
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
import { ActionButton } from "../components/Ui";

export function ActivityDetailModal({
  activity,
  locale,
  token,
  actor,
  onClose,
  onGoToProfile,
  onBooked,
}: {
  activity: Activity | null;
  locale: Locale;
  token: string | null;
  actor: Identity | null;
  onClose: () => void;
  onGoToProfile: () => void;
  onBooked: () => void;
}) {
  const copy = mobileCopy[locale].detail;
  const [sessions, setSessions] = useState<Session[]>([]);
  const [children, setChildren] = useState<Child[]>([]);
  const [sessionId, setSessionId] = useState("");
  const [selectedChildren, setSelectedChildren] = useState<string[]>([]);
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    if (!activity) return;
    let active = true;
    setSessionId("");
    setSelectedChildren([]);
    setPolicyAccepted(false);
    setError("");
    setSuccess("");

    void Promise.all([
      apiFetch<Page<Session>>(`/activities/${activity.id}/sessions?pageSize=20`),
      token
        ? apiFetch<Page<Child>>("/children?pageSize=20", { token })
        : Promise.resolve(null),
    ])
      .then(([sess, kids]) => {
        if (!active) return;
        setSessions(sess.items);
        if (kids) setChildren(kids.items);
      })
      .catch((e) => {
        if (active) {
          setError(e instanceof Error ? e.message : "Unable to load sessions.");
        }
      });

    return () => {
      active = false;
    };
  }, [activity, token]);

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
    try {
      await apiFetch("/bookings", {
        method: "POST",
        token,
        idempotencyKey: newIdempotencyKey(),
        body: {
          sessionId,
          activityVersion: activity.version,
          childIds: selectedChildren,
          policyAccepted: true,
        },
      });
      setSuccess(copy.requestSent);
      setTimeout(() => {
        onBooked();
      }, 800);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Booking request failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal visible={Boolean(activity)} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.root}>
        {activity ? (
          <ScrollView contentContainerStyle={styles.content}>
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

            <View style={styles.section}>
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
                      onPress={() => setSessionId(s.id)}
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
            </View>

            {!token ? (
              <ActionButton
                title={copy.signInToRequest}
                onPress={() => {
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

                <Pressable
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
