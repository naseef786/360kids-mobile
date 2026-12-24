import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

export type NativeBookingIntent = {
  activityId: string;
  sessionId: string;
  expiresAt: number;
};

const WEB_STORAGE_KEY = "booking-intent:v1";
const SECURE_STORE_KEY = "booking-intent.v1";
const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;

async function getValue(): Promise<string | null> {
  if (Platform.OS === "web") {
    return typeof localStorage === "undefined" ? null : localStorage.getItem(WEB_STORAGE_KEY);
  }
  return SecureStore.getItemAsync(SECURE_STORE_KEY);
}

async function setValue(value: string): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof localStorage !== "undefined") localStorage.setItem(WEB_STORAGE_KEY, value);
    return;
  }
  await SecureStore.setItemAsync(SECURE_STORE_KEY, value);
}

export async function clearBookingIntent(): Promise<void> {
  if (Platform.OS === "web") {
    if (typeof localStorage !== "undefined") localStorage.removeItem(WEB_STORAGE_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(SECURE_STORE_KEY);
}

export async function readBookingIntent(now = Date.now()): Promise<NativeBookingIntent | null> {
  const raw = await getValue();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<NativeBookingIntent>;
    if (
      typeof parsed.activityId !== "string" ||
      typeof parsed.sessionId !== "string" ||
      !parsed.activityId ||
      !parsed.sessionId ||
      typeof parsed.expiresAt !== "number" ||
      parsed.expiresAt <= now ||
      parsed.expiresAt > now + SEVEN_DAYS
    ) {
      throw new Error("Invalid booking intent");
    }
    return parsed as NativeBookingIntent;
  } catch {
    await clearBookingIntent();
    return null;
  }
}

export async function saveBookingIntent(
  activityId: string,
  sessionId: string,
  now = Date.now(),
): Promise<void> {
  if (!activityId || !sessionId) return;
  const previous = await readBookingIntent(now);
  await setValue(
    JSON.stringify({
      activityId,
      sessionId,
      expiresAt:
        previous?.activityId === activityId ? previous.expiresAt : now + SEVEN_DAYS,
    } satisfies NativeBookingIntent),
  );
}
