import React, { useCallback, useEffect, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { apiFetch, supabase } from "../api";
import { formatDubaiDate, mobileCopy } from "../i18n";
import { CONTROL_TARGET, colors, radius, spacing } from "../theme";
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
  const [ageMode, setAgeMode] = useState<"age" | "dob">("age");
  const [ageYears, setAgeYears] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [childMsg, setChildMsg] = useState("");
  const [childErr, setChildErr] = useState("");

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const loadAccountData = useCallback(async () => {
    if (!token) return;
    try {
      const [kids, notifs] = await Promise.all([
        apiFetch<Page<Child>>("/children", { token }),
        apiFetch<Page<NotificationItem>>("/notifications", { token }),
      ]);
      setChildren(kids.items);
      setNotifications(notifs.items);
    } catch {
      /* Handled via empty/retry states */
    }
  }, [token]);

  useEffect(() => {
    void loadAccountData();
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
    if (!firstName.trim()) {
      setChildErr("First name is required.");
      return;
    }
    setBusy(true);
    try {
      await apiFetch("/children", {
        method: "POST",
        token,
        body: {
          firstName: firstName.trim(),
          surname: surname.trim() || undefined,
          ...(ageMode === "dob"
            ? { birthDate: birthDate.trim() }
            : { ageYears: Number(ageYears) }),
        },
      });
      setFirstName("");
      setSurname("");
      setAgeYears("");
      setBirthDate("");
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
            placeholder={copy.email}
            placeholderTextColor={colors.supportingText}
            keyboardType="email-address"
            autoCapitalize="none"
            style={styles.input}
          />
          <TextInput
            value={password}
            onChangeText={setPassword}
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
            await onAuthChanged();
          }}
        />
      </View>

      <Text style={styles.subHeading}>
        {copy.children} ({children.length})
      </Text>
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
              {c.age_years !== null
                ? `${c.age_years} yrs`
                : c.birth_date?.slice(0, 10) ?? ""}
            </Text>
          </View>
        </View>
      ))}

      <View style={styles.card}>
        <Text style={styles.bold}>{copy.addChild}</Text>
        <TextInput
          value={firstName}
          onChangeText={setFirstName}
          placeholder={copy.firstName}
          placeholderTextColor={colors.supportingText}
          style={styles.input}
        />
        <TextInput
          value={surname}
          onChangeText={setSurname}
          placeholder={copy.surname}
          placeholderTextColor={colors.supportingText}
          style={styles.input}
        />
        <View style={styles.row}>
          <ActionButton
            title={copy.useAge}
            variant={ageMode === "age" ? "primary" : "outline"}
            onPress={() => setAgeMode("age")}
            style={{ flex: 1 }}
          />
          <ActionButton
            title={copy.useDob}
            variant={ageMode === "dob" ? "primary" : "outline"}
            onPress={() => setAgeMode("dob")}
            style={{ flex: 1 }}
          />
        </View>
        {ageMode === "age" ? (
          <TextInput
            value={ageYears}
            onChangeText={setAgeYears}
            placeholder={copy.ageYears}
            placeholderTextColor={colors.supportingText}
            keyboardType="number-pad"
            style={styles.input}
          />
        ) : (
          <TextInput
            value={birthDate}
            onChangeText={setBirthDate}
            placeholder={copy.birthDate}
            placeholderTextColor={colors.supportingText}
            style={styles.input}
          />
        )}
        {childErr ? <Text style={styles.error}>{childErr}</Text> : null}
        {childMsg ? <Text style={styles.success}>{childMsg}</Text> : null}
        <ActionButton
          title={copy.saveChild}
          loading={busy}
          onPress={() => void handleAddChild()}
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
  meta: { fontSize: 13, color: colors.supportingText },
  error: { color: colors.errorText, fontSize: 14, fontWeight: "600" },
  success: { color: colors.successText, fontSize: 14, fontWeight: "600" },
  notifHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
});
