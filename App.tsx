import React, { useCallback, useEffect, useRef, useState } from "react";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { Image, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import PagerView from "react-native-pager-view";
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
const tabs: Tab[] = ["explore", "saved", "bookings", "profile"];

if (Platform.OS !== "web") {
  void SplashScreen.preventAutoHideAsync();
  SplashScreen.setOptions({ fade: true, duration: 220 });
}

export default function App() {
  const [bootReady, setBootReady] = useState(false);
  const [tab, setTab] = useState<Tab>("explore");
  const pager = useRef<PagerView>(null);
  const [readyTabs, setReadyTabs] = useState<Set<Tab>>(
    () => new Set(["explore", "saved"]),
  );
  const [locale, setLocale] = useState<Locale>("en");
  const [token, setToken] = useState<string | null>(null);
  const [actor, setActor] = useState<Identity | null>(null);
  const [guestBookingId, setGuestBookingId] = useState<string>();
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(
    null,
  );

  function preparePage(index: number) {
    setReadyTabs((current) => {
      const next = new Set(current);
      for (const nearby of [index - 1, index, index + 1]) {
        if (tabs[nearby]) next.add(tabs[nearby]);
      }
      return next.size === current.size ? current : next;
    });
  }

  function navigateTo(nextTab: Tab) {
    const index = tabs.indexOf(nextTab);
    preparePage(index);
    setTab(nextTab);
    pager.current?.setPage(index);
  }

  const syncSession = useCallback(async () => {
    if (!supabase) {
      setToken(null);
      setActor(null);
      setBootReady(true);
      return;
    }
    let accessToken: string | null;
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      accessToken = session?.access_token ?? null;
    } catch {
      setToken(null);
      setActor(null);
      setBootReady(true);
      return;
    }
    setToken(accessToken);
    setBootReady(true);
    if (!accessToken) {
      setActor(null);
      setSelectedActivity(null);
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
      navigateTo("profile");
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

  if (!bootReady) {
    return (
      <SafeAreaProvider>
        <View style={styles.boot}>
          <StatusBar style="dark" />
          <Image source={require("./assets/brand-logo.png")} style={styles.bootLogo} />
          <Text style={styles.bootName}>360 Kids Activity</Text>
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView
        style={[styles.root, { direction: locale === "ar" ? "rtl" : "ltr" }]}
        edges={["top", "left", "right"]}
        onLayout={() => {
          if (Platform.OS !== "web") void SplashScreen.hideAsync();
        }}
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

        <PagerView
          ref={pager}
          style={styles.content}
          initialPage={0}
          layoutDirection={locale === "ar" ? "rtl" : "ltr"}
          onPageSelected={(event) => {
            const index = event.nativeEvent.position;
            preparePage(index);
            setTab(tabs[index]);
          }}
        >
          <View key="explore" collapsable={false} style={styles.page}>
            {readyTabs.has("explore") && (
              <ExploreScreen
                locale={locale}
                token={token}
                onSelectActivity={setSelectedActivity}
                onToggleSave={handleToggleSave}
              />
            )}
          </View>
          <View key="saved" collapsable={false} style={styles.page}>
            {readyTabs.has("saved") && (
              <SavedScreen
                locale={locale}
                token={token}
                onSelectActivity={setSelectedActivity}
                onToggleSave={handleToggleSave}
                onGoToProfile={() => navigateTo("profile")}
              />
            )}
          </View>
          <View key="bookings" collapsable={false} style={styles.page}>
            {readyTabs.has("bookings") && (
              <BookingsScreen
                locale={locale}
                token={token}
                guestBookingId={guestBookingId}
                onSelectActivity={setSelectedActivity}
                onGoToProfile={() => navigateTo("profile")}
              />
            )}
          </View>
          <View key="profile" collapsable={false} style={styles.page}>
            {readyTabs.has("profile") && (
              <ProfileScreen
                locale={locale}
                token={token}
                actor={actor}
                onAuthChanged={syncSession}
              />
            )}
          </View>
        </PagerView>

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
                  onPress={() => navigateTo(key)}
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
          onGoToProfile={() => navigateTo("profile")}
          onGuestTrack={(id) => {
            setGuestBookingId(id);
            setSelectedActivity(null);
            navigateTo("bookings");
          }}
          onBooked={() => {
            setSelectedActivity(null);
            navigateTo("bookings");
          }}
        />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  boot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.md,
    backgroundColor: colors.background,
  },
  bootLogo: { width: 140, height: 140, resizeMode: "contain" },
  bootName: { fontSize: 21, fontWeight: "800", color: colors.text },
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
  page: { width: "100%", height: "100%" },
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
