import React, { useCallback, useEffect, useState } from "react";
import { StatusBar } from "expo-status-bar";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { apiFetch, supabase } from "./src/api";
import { mobileCopy } from "./src/i18n";
import { CONTROL_TARGET, colors, radius, spacing } from "./src/theme";
import type { Activity, Identity, Locale } from "./src/types";
import { ExploreScreen } from "./src/screens/ExploreScreen";
import { SavedScreen } from "./src/screens/SavedScreen";
import { BookingsScreen } from "./src/screens/BookingsScreen";
import { ProfileScreen } from "./src/screens/ProfileScreen";
import { ActivityDetailModal } from "./src/screens/ActivityDetailModal";
import { readBookingIntent } from "./src/booking-intent";

type Tab = "explore" | "saved" | "bookings" | "profile";

export default function App() {
  const [tab, setTab] = useState<Tab>("explore");
  const [locale, setLocale] = useState<Locale>("en");
  const [token, setToken] = useState<string | null>(null);
  const [actor, setActor] = useState<Identity | null>(null);
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(
    null,
  );

  const syncSession = useCallback(async () => {
    if (!supabase) {
      setToken(null);
      setActor(null);
      return;
    }
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const accessToken = session?.access_token ?? null;
    setToken(accessToken);
    if (!accessToken) {
      setActor(null);
      return;
    }
    try {
      const me = await apiFetch<Identity>("/me", { token: accessToken });
      setActor(me);
    } catch {
      setActor(null);
    }
  }, []);

  useEffect(() => {
    void syncSession();
    if (!supabase) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void syncSession();
    });
    return () => subscription.unsubscribe();
  }, [syncSession]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    void readBookingIntent()
      .then(async (intent) => {
        if (!intent) return null;
        return apiFetch<Activity>(`/activities/${intent.activityId}`, { token });
      })
      .then((activity) => {
        if (active && activity) setSelectedActivity(activity);
      })
      .catch(() => {
        /* The normal Explore screen remains available when a saved activity changed. */
      });
    return () => {
      active = false;
    };
  }, [token]);

  async function handleToggleSave(activity: Activity): Promise<boolean> {
    if (!token) {
      setTab("profile");
      return Boolean(activity.is_saved);
    }
    const nextSaved = !activity.is_saved;
    await apiFetch(`/saved/${activity.id}`, {
      method: "PUT",
      token,
      body: { saved: nextSaved },
    });
    return nextSaved;
  }

  const copy = mobileCopy[locale];

  return (
    <SafeAreaProvider>
      <SafeAreaView
        style={[styles.root, { direction: locale === "ar" ? "rtl" : "ltr" }]}
        edges={["top", "left", "right"]}
      >
        <StatusBar style="dark" />
        <View style={styles.topBar}>
          <Text style={styles.brand}>
            <Text style={styles.brandAccent}>360</Text> Kids Activity
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => setLocale((l) => (l === "en" ? "ar" : "en"))}
            style={styles.langBtn}
          >
            <Text style={styles.langText}>
              {locale === "en" ? "العربية" : "English"}
            </Text>
          </Pressable>
        </View>

        <View style={styles.content}>
          {tab === "explore" && (
            <ExploreScreen
              locale={locale}
              token={token}
              onSelectActivity={setSelectedActivity}
              onToggleSave={handleToggleSave}
            />
          )}
          {tab === "saved" && (
            <SavedScreen
              locale={locale}
              token={token}
              onSelectActivity={setSelectedActivity}
              onToggleSave={handleToggleSave}
              onGoToProfile={() => setTab("profile")}
            />
          )}
          {tab === "bookings" && (
            <BookingsScreen
              locale={locale}
              token={token}
              onGoToProfile={() => setTab("profile")}
            />
          )}
          {tab === "profile" && (
            <ProfileScreen
              locale={locale}
              token={token}
              actor={actor}
              onAuthChanged={syncSession}
            />
          )}
        </View>

        <SafeAreaView edges={["bottom"]} style={styles.tabBarSafe}>
          <View style={styles.tabBar}>
            {(
              [
                ["explore", copy.tabs.explore, "🔍"],
                ["saved", copy.tabs.saved, "♡"],
                ["bookings", copy.tabs.bookings, "📅"],
                ["profile", copy.tabs.profile, "👤"],
              ] as const
            ).map(([key, label, icon]) => {
              const active = tab === key;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => setTab(key)}
                  style={[styles.tabItem, active && styles.tabItemActive]}
                >
                  <Text style={styles.tabIcon}>{icon}</Text>
                  <Text
                    style={[styles.tabLabel, active && styles.tabLabelActive]}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </SafeAreaView>

        <ActivityDetailModal
          activity={selectedActivity}
          locale={locale}
          token={token}
          actor={actor}
          onClose={() => setSelectedActivity(null)}
          onGoToProfile={() => setTab("profile")}
          onBooked={() => {
            setSelectedActivity(null);
            setTab("bookings");
          }}
        />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  topBar: {
    minHeight: 56,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brand: { fontSize: 19, fontWeight: "800", color: colors.text },
  brandAccent: { color: colors.primary, fontSize: 22 },
  langBtn: {
    minHeight: CONTROL_TARGET,
    paddingHorizontal: 12,
    justifyContent: "center",
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  langText: { fontSize: 13, fontWeight: "700", color: colors.secondary },
  content: { flex: 1 },
  tabBarSafe: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  tabBar: {
    flexDirection: "row",
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    gap: 4,
  },
  tabItem: {
    flex: 1,
    minHeight: 52,
    borderRadius: radius.input,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  tabItemActive: { backgroundColor: "#FFF4DF" },
  tabIcon: { fontSize: 18 },
  tabLabel: { fontSize: 11, fontWeight: "600", color: colors.supportingText },
  tabLabelActive: { color: "#B66C00", fontWeight: "700" },
});
