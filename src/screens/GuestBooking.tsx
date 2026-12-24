import React, { useEffect, useRef, useState } from "react";
import { Linking, Platform, Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import * as SecureStore from "expo-secure-store";
import { ApiError, apiFetch, newIdempotencyKey } from "../api";
import { clearBookingIntent } from "../booking-intent";
import { ActionButton, StatusBadge } from "../components/Ui";
import { bookingStatusCopy, formatDubaiDate, formatMoney, mobileCopy } from "../i18n";
import { CONTROL_TARGET, colors, radius, spacing } from "../theme";
import type { Activity, Locale } from "../types";

const receiptKey = "360kids.last-guest-booking";
const emptyChild = { firstName: "", birthDate: "" };
const emailShape = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Field({ label, ...input }: TextInputProps & { label: string }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput accessibilityLabel={label} placeholderTextColor={colors.supportingText} style={styles.input} {...input} />
    </View>
  );
}

export function GuestBookingForm({ activity, sessionId, loading, locale, onTrack, onSignIn }: {
  activity: Activity;
  sessionId: string;
  loading: boolean;
  locale: Locale;
  onTrack: (id: string) => void;
  onSignIn: () => void;
}) {
  const ar = locale === "ar";
  const copy = mobileCopy[locale].detail;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [participants, setParticipants] = useState([{ ...emptyChild }]);
  const [accepted, setAccepted] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [bookingId, setBookingId] = useState("");
  const sending = useRef(false);
  const retry = useRef<{ fingerprint: string; key: string } | null>(null);
  const policyLabel = ar ? "أوافق على سياسة إلغاء النشاط" : "I accept the activity’s cancellation policy";

  async function submit() {
    if (sending.current || !sessionId || loading) return;
    const body = {
      activityId: activity.id,
      sessionId,
      activityVersion: activity.version,
      contactName: name.trim(),
      contactEmail: email.trim(),
      participants: participants.map((child) => ({ firstName: child.firstName.trim(), birthDate: child.birthDate.trim() })),
      policyAccepted: accepted,
    };
    if (body.contactName.length < 2 || !emailShape.test(body.contactEmail)) {
      setError(ar ? "أدخل اسمك وبريدك الإلكتروني للتواصل." : "Enter your contact name and a valid email address.");
      return;
    }
    if (body.participants.some((child) => !child.firstName || !/^\d{4}-\d{2}-\d{2}$/.test(child.birthDate))) {
      setError(ar ? "أدخل الاسم الأول وتاريخ الميلاد لكل طفل." : "Enter each child’s first name and date of birth (YYYY-MM-DD).");
      return;
    }
    if (!accepted) {
      setError(copy.acceptPolicy);
      return;
    }
    sending.current = true;
    setPending(true);
    setError("");
    const fingerprint = JSON.stringify(body);
    if (retry.current?.fingerprint !== fingerprint) retry.current = { fingerprint, key: newIdempotencyKey() };
    try {
      const { id } = await apiFetch<{ id: string }>("/guest-bookings", {
        method: "POST", body, idempotencyKey: retry.current.key,
      });
      retry.current = null;
      setBookingId(id);
      setName("");
      setEmail("");
      setParticipants([{ ...emptyChild }]);
      void clearBookingIntent().catch(() => { /* The booking is already stored by the API. */ });
      try {
        if (Platform.OS === "web") localStorage.setItem(receiptKey, id);
        else await SecureStore.setItemAsync(receiptKey, id);
      } catch { /* The receipt still displays the ID. */ }
    } catch (failure) {
      if (failure instanceof ApiError && failure.status < 500 && ![408, 429].includes(failure.status)) retry.current = null;
      setError(failure instanceof Error ? failure.message : (ar ? "تعذر إرسال الطلب." : "Could not send the request."));
    } finally {
      sending.current = false;
      setPending(false);
    }
  }

  function updateChild(index: number, field: keyof typeof emptyChild, value: string) {
    setParticipants((previous) => previous.map((child, i) => i === index ? { ...child, [field]: value } : child));
  }

  if (bookingId) return (
    <View style={styles.group} accessibilityLiveRegion="polite">
      <Text style={styles.heading}>{ar ? "تم استلام الطلب" : "Request received"}</Text>
      <Text>{ar ? "سيتحقق المزوّد من توفر الأماكن." : "The provider will check availability."}</Text>
      <Text style={styles.label}>{ar ? "رقم الحجز" : "Booking ID"}</Text>
      <Text selectable style={styles.label}>{bookingId}</Text>
      <Text>{ar ? "احتفظ برقم الحجز والبريد الإلكتروني لتتبع طلبك." : "Keep this booking ID and use it with your email to track your request."}</Text>
      <ActionButton title={ar ? "تتبّع الحجز" : "Track booking"} onPress={() => onTrack(bookingId)} />
    </View>
  );

  return (
    <View style={styles.group}>
      <Text style={styles.heading}>{ar ? "اطلب الحجز كضيف" : "Request to book as a guest"}</Text>
      <Field label={ar ? "اسم جهة الاتصال" : "Contact name"} value={name} onChangeText={setName} editable={!pending} maxLength={120} autoComplete="name" />
      <Field label={ar ? "البريد الإلكتروني للتواصل" : "Contact email"} value={email} onChangeText={setEmail} editable={!pending} maxLength={254} autoComplete="email" keyboardType="email-address" autoCapitalize="none" />
      {participants.map((child, index) => (
        <View key={index} style={styles.group}>
          <Text style={styles.label}>{ar ? `الطفل ${index + 1}` : `Child ${index + 1}`}</Text>
          <Field label={ar ? "الاسم الأول" : "First name"} value={child.firstName} onChangeText={(value) => updateChild(index, "firstName", value)} editable={!pending} maxLength={200} />
          <Field label={ar ? "تاريخ الميلاد" : "Date of birth"} placeholder="YYYY-MM-DD" value={child.birthDate} onChangeText={(value) => updateChild(index, "birthDate", value)} editable={!pending} maxLength={10} autoComplete="off" />
        </View>
      ))}
      <Text>{ar ? "نستخدم تاريخ الميلاد للتحقق من ملاءمة العمر." : "We use dates of birth to check age eligibility."}</Text>
      {participants.length < 10 && <ActionButton title={ar ? "إضافة طفل" : "Add another child"} variant="outline" disabled={pending}
        onPress={() => setParticipants((previous) => [...previous, { ...emptyChild }])} />}
      {participants.length > 1 && <ActionButton title={ar ? "إزالة الطفل الأخير" : "Remove last child"} variant="outline" disabled={pending}
        onPress={() => setParticipants((previous) => previous.slice(0, -1))} />}
      <Text style={styles.label}>{ar ? "الإجمالي" : "Total"} {formatMoney(activity.price_fils * participants.length, locale)}</Text>
      <Pressable style={styles.policy} accessibilityRole="checkbox" accessibilityLabel={policyLabel}
        accessibilityState={{ checked: accepted, disabled: pending }} disabled={pending} onPress={() => setAccepted(!accepted)}>
        <Text>{accepted ? "☑" : "☐"} {policyLabel}</Text>
      </Pressable>
      {!sessionId && <Text>{copy.chooseSession}</Text>}
      {error && <Text style={styles.error} accessibilityLiveRegion="assertive">{error}</Text>}
      <ActionButton title={ar ? "إرسال طلب الحجز كضيف" : "Send guest booking request"} disabled={loading || !sessionId}
        loading={pending} onPress={() => void submit()} />
      <ActionButton title={ar ? "تسجيل الدخول لاستخدام ملفات الأطفال المحفوظة" : "Sign in to use saved child profiles"}
        variant="outline" disabled={pending} onPress={onSignIn} />
    </View>
  );
}

type GuestStatus = { title: string; startsAt: string; state: string; deadline: string | null };

export function GuestBookingTracker({ locale, receiptId }: { locale: Locale; receiptId?: string }) {
  const ar = locale === "ar";
  const [id, setId] = useState(receiptId ?? "");
  const [email, setEmail] = useState("");
  const [booking, setBooking] = useState<GuestStatus | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (receiptId) return;
    let active = true;
    async function restore() {
      try {
        const lastId = Platform.OS === "web" ? localStorage.getItem(receiptKey) : await SecureStore.getItemAsync(receiptKey);
        if (active && lastId) setId((previous) => previous || lastId);
      } catch { /* The booking ID can still be entered manually. */ }
    }
    void restore();
    return () => { active = false; };
  }, [receiptId]);

  async function track() {
    if (pending || !id.trim() || !emailShape.test(email.trim())) return;
    setPending(true);
    setError("");
    setBooking(null);
    try {
      setBooking(await apiFetch<GuestStatus>("/guest-bookings/track", {
        method: "POST", body: { bookingId: id.trim(), contactEmail: email.trim() },
      }));
    } catch (failure) {
      const invalid = failure instanceof ApiError && [404, 422].includes(failure.status);
      setError(invalid
        ? (ar ? "تحقق من رقم الحجز والبريد الإلكتروني المستخدم في الطلب." : "Check the booking ID and the email you used for the request.")
        : (ar ? "تعذر التحقق من حالة الحجز. حاول مرة أخرى." : "Could not check the booking. Try again."));
    } finally {
      setPending(false);
    }
  }

  const status = booking && bookingStatusCopy(locale, booking.state);
  const needsSupport = booking && ["OFFER_PENDING", "PAYMENT_DUE"].includes(booking.state);
  return (
    <View style={styles.group}>
      <Text style={styles.heading}>{ar ? "تتبّع الحجز" : "Track booking"}</Text>
      <Field label={ar ? "رقم الحجز" : "Booking ID"} value={id} onChangeText={setId} editable={!pending} autoComplete="off" autoCapitalize="none" maxLength={64} />
      <Field label={ar ? "البريد الإلكتروني للتواصل" : "Contact email"} value={email} onChangeText={setEmail} editable={!pending} autoComplete="email" autoCapitalize="none" keyboardType="email-address" maxLength={254} />
      <ActionButton title={ar ? "تحقق من الحالة" : "Check status"} disabled={!id.trim() || !emailShape.test(email.trim())} loading={pending} onPress={() => void track()} />
      {error && <Text style={styles.error} accessibilityLiveRegion="assertive">{error}</Text>}
      {booking && status && (
        <View style={styles.group} accessibilityLiveRegion="polite">
          <Text style={styles.heading}>{booking.title}</Text>
          <Text>{formatDubaiDate(booking.startsAt, locale)}</Text>
          <StatusBadge state={booking.state} locale={locale} />
          <Text>{status.place}</Text>
          {needsSupport ? <Text>{ar ? "تواصل مع فريق الدعم واذكر رقم الحجز." : "Contact support with your booking ID."}</Text> : <Text>{status.action}</Text>}
          {needsSupport && <ActionButton variant="outline" title={ar ? "تواصل مع الدعم" : "Contact support"}
            onPress={() => { void Linking.openURL("https://360kidsactivity.com/contact/").catch(() => setError(ar ? "تعذر فتح صفحة التواصل." : "Could not open the contact page.")); }} />}
          <Text>{booking.deadline ? `${ar ? "الموعد النهائي" : "Deadline"} ${formatDubaiDate(booking.deadline, locale)}` : (ar ? "لا يوجد موعد نهائي" : "No deadline")}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  field: { gap: spacing.xs },
  heading: { fontSize: 20, fontWeight: "800", color: colors.text },
  label: { fontSize: 15, fontWeight: "600", color: colors.text },
  input: {
    minHeight: CONTROL_TARGET, paddingHorizontal: spacing.md, borderWidth: 1,
    borderColor: colors.border, borderRadius: radius.input, backgroundColor: colors.surface, color: colors.text,
  },
  policy: { minHeight: CONTROL_TARGET, justifyContent: "center" },
  error: { color: colors.errorText, fontWeight: "600" },
});
