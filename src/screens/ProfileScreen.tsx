import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { apiFetch, supabase } from "../api";
import { clearBookingIntent } from "../booking-intent";
import { formatDubaiDate, mobileCopy } from "../i18n";
import { CONTROL_TARGET, STANDARD_CATEGORIES, colors, radius, spacing } from "../theme";
import type { Child, Identity, Locale, NotificationItem, Page } from "../types";
import { ActionButton } from "../components/Ui";

export function ProfileScreen({
  locale,
  token,
  actor,
  onAuthChanged,
}: {
  locale: Locale;
  token: string | null;
  actor: Identity | null;
  onAuthChanged: () => Promise<void>;
}) {
  const copy = mobileCopy[locale].profile;
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMsg, setAuthMsg] = useState("");
  const [authErr, setAuthErr] = useState("");
  const [busy, setBusy] = useState(false);

  const [children, setChildren] = useState<Child[]>([]);
  const [firstName, setFirstName] = useState("");
  const [surname, setSurname] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [area, setArea] = useState("");
  const [childMsg, setChildMsg] = useState("");
  const [childErr, setChildErr] = useState("");

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [prefArea, setPrefArea] = useState("");
  const [prefCategories, setPrefCategories] = useState<string[]>([]);
  const [emailOptIn, setEmailOptIn] = useState(false);
  const [pushOptIn, setPushOptIn] = useState(false);
  const [prefMsg, setPrefMsg] = useState("");
  const [prefErr, setPrefErr] = useState("");
  const [prefBusy, setPrefBusy] = useState(false);
  const [accountLoading, setAccountLoading] = useState(false);
  const [accountError, setAccountError] = useState("");
  const accountRequest = useRef(0);

  const loadAccountData = useCallback(async () => {
    const requestId = ++accountRequest.current;
    setChildren([]);
    setNotifications([]);
    setAccountError("");
    if (!token) {
      setAccountLoading(false);
      return;
    }
    setAccountLoading(true);
    try {
      const [kids, notifs, prefs] = await Promise.all([
        apiFetch<Page<Child>>("/children", { token }),
        apiFetch<Page<NotificationItem>>("/notifications", { token }),
        apiFetch<{
          preferred_area: string | null;
          preferred_categories: string[];
          email_recommendations_opt_in: boolean;
          push_recommendations_opt_in: boolean;
        }>("/preferences", { token }).catch(() => null),
      ]);
      if (requestId !== accountRequest.current) return;
      setChildren(kids.items);
      setNotifications(notifs.items);
      if (prefs) {
        setPrefArea(prefs.preferred_area ?? "");
        setPrefCategories(prefs.preferred_categories ?? []);
        setEmailOptIn(Boolean(prefs.email_recommendations_opt_in));
        setPushOptIn(Boolean(prefs.push_recommendations_opt_in));
      }
    } catch (e) {
      if (requestId !== accountRequest.current) return;
      setAccountError(e instanceof Error ? e.message : "Unable to load account data.");
    } finally {
      if (requestId === accountRequest.current) setAccountLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadAccountData();
    async function savePreferences() {
    if (!token || prefBusy) return;
    setPrefBusy(true);
    setPrefMsg("");
    setPrefErr("");
    try {
      await apiFetch("/preferences", {
        method: "PUT",
        token,
        body: {
          preferredArea: prefArea.trim() || null,
          preferredCategories: prefCategories,
          emailRecommendationsOptIn: emailOptIn,
          pushRecommendationsOptIn: pushOptIn,
        },
      });
      setPrefMsg(locale === "ar" ? "تم حفظ التفضيلات." : "Preferences saved.");
    } catch (e) {
      setPrefErr(e instanceof Error ? e.message : "Unable to save preferences.");
    } finally {
      setPrefBusy(false);
    }
  }

  return () => {
      accountRequest.current += 1;
    };
  }, [loadAccountData]);

  async function handleAuth() {
    setAuthErr("");
    setAuthMsg("");
    if (!supabase) {
      setAuthErr(
        "Supabase Auth is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
      );
      return;
    }
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        await onAuthChanged();
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        if (data.session) {
          await onAuthChanged();
        } else {
          setAuthMsg("Check your email to confirm your account, then sign in.");
        }
      }
    } catch (e) {
      setAuthErr(e instanceof Error ? e.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAddChild() {
    if (!token) return;
    setChildErr("");
    setChildMsg("");
    if (!firstName.trim() || !surname.trim() || !birthDate.trim() || !area.trim()) {
      setChildErr(
        locale === "ar"
          ? "الاسم الأول واسم العائلة وتاريخ الميلاد والمنطقة مطلوبة."
          : "First name, surname, birth date and home area are required.",
      );
      return;
    }
    setBusy(true);
    try {
      await apiFetch("/children", {
        method: "POST",
        token,
        body: {
          firstName: firstName.trim(),
          surname: surname.trim(),
          birthDate: birthDate.trim(),
          area: area.trim(),
        },
      });
      setFirstName("");
      setSurname("");
      setBirthDate("");
      setArea("");
      setChildMsg("Saved.");
      await loadAccountData();
    } catch (e) {
      setChildErr(e instanceof Error ? e.message : "Unable to save child.");
    } finally {
      setBusy(false);
    }
  }

  async function markAllRead() {
    if (!token) return;
    await apiFetch("/notifications/read", {
      method: "POST",
      token,
      body: { all: true },
    });
    await loadAccountData();
  }

  if (!token || !actor) {
  return (
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
      >
        <Text style={styles.heading}>
          {mode === "signin" ? copy.signIn : copy.createAccount}
        </Text>
        <View style={styles.card}>
          <TextInput
            value={email}
            onChangeText={setEmail}
            accessibilityLabel={copy.email}
            placeholder={copy.email}
            placeholderTextColor={colors.supportingText}
            keyboardType="email-address"
            autoCapitalize="none"
            style={styles.input}
          />
          <TextInput
            value={password}
            onChangeText={setPassword}
            accessibilityLabel={copy.password}
            placeholder={copy.password}
            placeholderTextColor={colors.supportingText}
            secureTextEntry
            style={styles.input}
          />
          {authErr ? <Text style={styles.error}>{authErr}</Text> : null}
          {authMsg ? <Text style={styles.success}>{authMsg}</Text> : null}
          <ActionButton
            title={mode === "signin" ? copy.signIn : copy.createAccount}
            loading={busy}
            onPress={() => void handleAuth()}
          />
          <ActionButton
            title={mode === "signin" ? copy.createAccount : copy.signIn}
            variant="outline"
            onPress={() => {
              setAuthErr("");
              setAuthMsg("");
              setMode(mode === "signin" ? "signup" : "signin");
            }}
          />
        </View>
      </ScrollView>
    );
  }

  async function savePreferences() {
    if (!token || prefBusy) return;
    setPrefBusy(true);
    setPrefMsg("");
    setPrefErr("");
    try {
      await apiFetch("/preferences", {
        method: "PUT",
        token,
        body: {
          preferredArea: prefArea.trim() || null,
          preferredCategories: prefCategories,
          emailRecommendationsOptIn: emailOptIn,
          pushRecommendationsOptIn: pushOptIn,
        },
      });
      setPrefMsg(locale === "ar" ? "تم حفظ التفضيلات." : "Preferences saved.");
    } catch (e) {
      setPrefErr(e instanceof Error ? e.message : "Unable to save preferences.");
    } finally {
      setPrefBusy(false);
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>{copy.title}</Text>
      <View style={styles.card}>
        <Text style={styles.bold}>{actor.email}</Text>
        <ActionButton
          title={copy.signOut}
          variant="outline"
          onPress={async () => {
            await supabase?.auth.signOut();
            await clearBookingIntent();
            await onAuthChanged();
          }}
        />
      </View>

      <Text style={styles.subHeading}>
        {copy.children} ({children.length})
      </Text>
      {accountLoading ? (
        <Text style={styles.meta} accessibilityLiveRegion="polite">
          {locale === "ar" ? "جارٍ تحميل الحساب…" : "Loading account…"}
        </Text>
      ) : null}
      {accountError ? (
        <View style={styles.card} accessibilityLiveRegion="assertive">
          <Text style={styles.error}>{accountError}</Text>
          <ActionButton
            title={locale === "ar" ? "إعادة المحاولة" : "Try again"}
            variant="outline"
            onPress={() => void loadAccountData()}
          />
        </View>
      ) : null}
      {children.map((c) => (
        <View style={styles.childCard} key={c.id}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{c.first_name[0]}</Text>
          </View>
          <View>
            <Text style={styles.bold}>
              {c.first_name} {c.surname}
            </Text>
            <Text style={styles.meta}>
              {c.birth_date && c.surname && c.area
                ? `${c.birth_date.slice(0, 10)} · ${c.area}`
                : copy.completeProfile}
            </Text>
          </View>
        </View>
      ))}

      <View style={styles.card}>
        <Text style={styles.bold}>{copy.addChild}</Text>
        <Text style={styles.label}>{copy.firstName}</Text>
        <TextInput
          value={firstName}
          onChangeText={setFirstName}
          accessibilityLabel={copy.firstName}
          placeholder={copy.firstName}
          placeholderTextColor={colors.supportingText}
          style={styles.input}
        />
        <Text style={styles.label}>{copy.surname}</Text>
        <TextInput
          value={surname}
          onChangeText={setSurname}
          accessibilityLabel={copy.surname}
          placeholder={copy.surname}
          placeholderTextColor={colors.supportingText}
          style={styles.input}
        />
        <Text style={styles.label}>{copy.birthDate}</Text>
        <TextInput
          value={birthDate}
          onChangeText={setBirthDate}
          accessibilityLabel={copy.birthDate}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={colors.supportingText}
          style={styles.input}
        />
        <Text style={styles.label}>{copy.area}</Text>
        <TextInput
          value={area}
          onChangeText={setArea}
          accessibilityLabel={copy.area}
          placeholder={copy.area}
          placeholderTextColor={colors.supportingText}
          style={styles.input}
        />
        {childErr ? <Text style={styles.error}>{childErr}</Text> : null}
        {childMsg ? <Text style={styles.success}>{childMsg}</Text> : null}
        <ActionButton
          title={copy.saveChild}
          loading={busy}
          onPress={() => void handleAddChild()}
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.subHeading}>
          {locale === "ar" ? "تفضيلات الاقتراحات (اختياري)" : "Activity preferences (optional)"}
        </Text>
        <TextInput
          value={prefArea}
          onChangeText={setPrefArea}
          placeholder={locale === "ar" ? "المنطقة المفضلة" : "Preferred neighbourhood"}
          placeholderTextColor={colors.supportingText}
          style={styles.input}
        />
        <View style={styles.prefChips}>
          {STANDARD_CATEGORIES.map((cat) => {
            const active = prefCategories.includes(cat);
            return (
              <Pressable
                key={cat}
                onPress={() =>
                  setPrefCategories((prev) =>
                    prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
                  )
                }
                style={[styles.prefChip, active && styles.prefChipActive]}
              >
                <Text style={[styles.prefChipText, active && styles.prefChipTextActive]}>
                  {cat}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.switchRow}>
          <Text style={styles.meta}>
            {locale === "ar" ? "اقتراحات عبر البريد الإلكتروني" : "Suggestion emails (when enabled)"}
          </Text>
          <Switch value={emailOptIn} onValueChange={setEmailOptIn} />
        </View>
        <View style={styles.switchRow}>
          <Text style={styles.meta}>
            {locale === "ar" ? "إشعارات اقتراحات على الهاتف" : "Suggestion push alerts (when enabled)"}
          </Text>
          <Switch value={pushOptIn} onValueChange={setPushOptIn} />
        </View>
        {prefErr ? <Text style={styles.error}>{prefErr}</Text> : null}
        {prefMsg ? <Text style={styles.success}>{prefMsg}</Text> : null}
        <ActionButton
          title={locale === "ar" ? "حفظ التفضيلات" : "Save preferences"}
          loading={prefBusy}
          onPress={() => void savePreferences()}
        />
      </View>

      <View style={styles.notifHeader}>
        <Text style={styles.subHeading}>{copy.notifications}</Text>
        {notifications.some((n) => !n.read_at) ? (
          <ActionButton
            title={copy.markAllRead}
            variant="outline"
            onPress={() => void markAllRead()}
          />
        ) : null}
      </View>
      {notifications.length === 0 ? (
        <Text style={styles.meta}>{copy.noNotifications}</Text>
      ) : (
        notifications.slice(0, 10).map((n) => (
          <View style={styles.card} key={n.id}>
            <Text style={styles.bold}>{n.title ?? n.event}</Text>
            <Text style={styles.meta}>
              {formatDubaiDate(n.created_at, locale)}
            </Text>
          </View>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: 40 },
  heading: { fontSize: 24, fontWeight: "800", color: colors.text },
  subHeading: { fontSize: 18, fontWeight: "700", color: colors.text, marginTop: 6 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  childCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.paleAqua,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 16, fontWeight: "800", color: colors.secondary },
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
  row: { flexDirection: "row", gap: spacing.sm },
  bold: { fontSize: 15, fontWeight: "700", color: colors.text },
  label: { fontSize: 14, fontWeight: "600", color: colors.text },
  meta: { fontSize: 13, color: colors.supportingText },
  error: { color: colors.errorText, fontSize: 14, fontWeight: "600" },
  success: { color: colors.successText, fontSize: 14, fontWeight: "600" },
  notifHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  prefChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  prefChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  prefChipActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primary,
  },
  prefChipText: {
    fontSize: 13,
    color: colors.text,
  },
  prefChipTextActive: {
    color: "#FFFFFF",
    fontWeight: "600",
  },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
});
