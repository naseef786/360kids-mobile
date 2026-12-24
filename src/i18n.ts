import type { Booking, Locale } from "./types";

export function formatMoney(fils: number, locale: Locale = "en"): string {
  return new Intl.NumberFormat(locale === "ar" ? "ar-AE" : "en-AE", {
    style: "currency",
    currency: "AED",
  }).format(fils / 100);
}

export function formatDubaiDate(value: string, locale: Locale = "en"): string {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-AE" : "en-AE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Dubai",
  }).format(new Date(value));
}

export function stateLabel(state: string, locale: Locale = "en"): string {
  const map =
    locale === "ar"
      ? {
          REQUESTED: "بانتظار المزود",
          OFFER_PENDING: "العرض جاهز",
          PAYMENT_DUE: "بانتظار الدفع",
          PAYMENT_CHECKING: "الدفع قيد المراجعة",
          CONFIRMED: "مؤكد",
          DECLINED: "مرفوض",
          EXPIRED: "منتهي",
          CANCELLED: "ملغى",
        }
      : {
          REQUESTED: "Awaiting provider",
          OFFER_PENDING: "Offer ready",
          PAYMENT_DUE: "Awaiting payment",
          PAYMENT_CHECKING: "Payment under review",
          CONFIRMED: "Confirmed",
          DECLINED: "Declined",
          EXPIRED: "Expired",
          CANCELLED: "Cancelled",
        };
  return map[state as keyof typeof map] ?? state;
}

export function bookingStatusCopy(locale: Locale, state: string) {
  const copy =
    locale === "ar"
      ? {
          REQUESTED: [
            "لا يوجد مكان محجوز بعد",
            "انتظر حتى يتحقق المزود من التوفر",
          ],
          OFFER_PENDING: [
            "الأماكن محتجزة لهذا العرض لكنها غير مؤكدة",
            "راجع عرض المزود واقبله أو ارفضه",
          ],
          PAYMENT_DUE: [
            "الأماكن محتجزة مؤقتاً",
            "أكمل الدفع وفق التعليمات المتفق عليها",
          ],
          PAYMENT_CHECKING: [
            "الأماكن محتجزة أثناء مراجعة الدفع",
            "لا يلزم إجراء حالياً",
          ],
          CONFIRMED: ["المكان مؤكد", "لا يلزم إجراء"],
          DECLINED: ["لا يوجد مكان", "اختر نشاطاً أو موعداً آخر"],
          EXPIRED: [
            "لا يوجد مكان",
            "أرسل طلباً جديداً إذا كان الموعد ما زال مناسباً",
          ],
          CANCELLED: ["لا يوجد مكان", "لا يلزم إجراء"],
        }
      : {
          REQUESTED: [
            "No place is reserved yet",
            "Wait for the provider to check availability",
          ],
          OFFER_PENDING: [
            "Places are held for this offer, not confirmed",
            "Review and accept or decline the provider offer",
          ],
          PAYMENT_DUE: [
            "Places are held temporarily",
            "Complete payment using the agreed instructions",
          ],
          PAYMENT_CHECKING: [
            "Places are held while payment is reviewed",
            "No action is needed now",
          ],
          CONFIRMED: ["The place is confirmed", "No action is needed"],
          DECLINED: ["No place is reserved", "Choose another activity or session"],
          EXPIRED: [
            "No place is reserved",
            "Send a new request if the session still suits you",
          ],
          CANCELLED: ["No place is reserved", "No action is needed"],
        };
  const [place, action] = copy[state as keyof typeof copy] ?? [state, state];
  return { place, action };
}

export function bookingDeadline(b: Booking): string | null {
  if (b.state === "REQUESTED") return b.response_due_at;
  if (b.state === "OFFER_PENDING") return b.offer?.expiresAt ?? null;
  if (b.state === "PAYMENT_DUE") return b.payment_due_at;
  if (b.state === "PAYMENT_CHECKING") return b.review_due_at ?? null;
  return null;
}

export function paymentStatusLabel(status: string, locale: Locale = "en"): string {
  const key = status.toLowerCase();
  const map =
    locale === "ar"
      ? {
          submitted: "تم تقديم الإثبات، بانتظار التحقق",
          pending: "بانتظار الدفع",
          verified: "تم التحقق",
          failed: "فشل",
          rejected: "مرفوض",
          mismatch: "مبلغ أو مرجع غير مطابق",
          refunded: "مسترد",
          partially_refunded: "مسترد جزئياً",
        }
      : {
          submitted: "Proof submitted · awaiting verification",
          pending: "Pending",
          verified: "Verified",
          failed: "Failed",
          rejected: "Rejected",
          mismatch: "Needs review (mismatch)",
          refunded: "Refunded",
          partially_refunded: "Partially refunded",
        };
  return map[key as keyof typeof map] ?? status.replaceAll("_", " ");
}

export function refundStatusLabel(status: string, locale: Locale = "en"): string {
  const key = status.toLowerCase();
  const map =
    locale === "ar"
      ? {
          pending: "قيد المعالجة",
          requested: "تم طلب الاسترداد",
          approved: "تمت الموافقة",
          processing: "جارٍ الاسترداد",
          completed: "مكتمل",
          failed: "فشل",
          rejected: "مرفوض",
          cancelled: "ملغى",
        }
      : {
          pending: "Pending",
          requested: "Requested",
          approved: "Approved",
          processing: "Processing",
          completed: "Completed",
          failed: "Failed",
          rejected: "Rejected",
          cancelled: "Cancelled",
        };
  return map[key as keyof typeof map] ?? status.replaceAll("_", " ");
}

export const mobileCopy = {
  en: {
    tabs: {
      explore: "Explore",
      saved: "Saved",
      bookings: "Bookings",
      profile: "Profile",
    },
    explore: {
      title: "Find their next favourite activity",
      subtitle: "Classes, play and family experiences in Dubai",
      searchPlaceholder: "Search activities…",
      areaPlaceholder: "Area (e.g. Dubai Marina)",
      allCategories: "All",
      allAges: "All ages",
      ages: "Ages",
      years: "yrs",
      perChild: "Per child",
      requestMode: "Request to book · Provider checks availability",
      clearFilters: "Clear filters",
      emptyTitle: "New adventures are on the way",
      emptyFiltered: "No matching activities",
      emptyNote: "Approved activities will appear here as providers join.",
      emptyFilteredNote: "Try clearing filters or choosing another category.",
      retry: "Retry",
      errorLoad: "Activities are temporarily unavailable.",
    },
    detail: {
      back: "Back",
      about: "About this activity",
      policy: "Cancellation policy",
      chooseSession: "Choose a session (Dubai time)",
      noSessions: "No upcoming sessions available.",
      chooseChildren: "Who is joining?",
      addChildFirst: "Add a child in Profile before requesting a place.",
      acceptPolicy: "I accept this activity's cancellation policy.",
      sendRequest: "Send booking request",
      verifyEmailFirst: "Confirm your email address before requesting a place.",
      estimatedTotal: "Estimated total",
      noReservation:
        "Sending a request does not reserve or confirm a place.",
      requestSent: "Request sent! Track provider response in Bookings.",
    },
    saved: {
      title: "Saved activities",
      signInTitle: "Sign in to save activities",
      signInNote: "Keep your favourite activities ready on any device.",
      emptyTitle: "No saved activities yet",
      emptyNote: "Tap Save on any activity while exploring.",
    },
    bookings: {
      title: "My bookings",
      signInTitle: "Sign in to view your bookings",
      signInNote: "Track requests, offers, and confirmations in real time.",
      emptyTitle: "No booking requests yet",
      emptyNote: "Explore activities and request a place for your family.",
      placeStatus: "Do I have a place?",
      requiredAction: "What do I need to do?",
      deadline: "By when?",
      reviewDeadline: "Payment review ends",
      noDeadline: "No deadline",
      dubaiTime: "Dubai time",
      originalRequest: "You requested",
      proposedOffer: "Provider proposes",
      offerExpires: "Offer expires",
      acceptedOffer: "Accepted offer",
      acceptedOfferNote:
        "The accepted session, children and total apply. The offer response deadline no longer applies.",
      payment: "Payment",
      refund: "Refund",
      steps: ["Requested", "Provider review", "Payment", "Confirmed"],
      acceptOffer: "Accept offer",
      declineOffer: "Decline offer",
      cancelRequest: "Cancel request",
      reasonPlaceholder: "Reason (optional)",
      cancelReasonPlaceholder: "Why are you cancelling?",
    },
    profile: {
      title: "Family profile",
      signIn: "Sign in",
      createAccount: "Create account",
      signOut: "Sign out",
      email: "Email address",
      password: "Password",
      children: "Your children",
      addChild: "Add child",
      firstName: "First name",
      surname: "Surname",
      ageYears: "Age (years)",
      birthDate: "Birth date (YYYY-MM-DD)",
      area: "Home area",
      completeProfile: "Complete surname, birth date and home area",
      useAge: "Use age",
      useDob: "Use birth date",
      saveChild: "Save child",
      notifications: "Notifications",
      markAllRead: "Mark all read",
      noNotifications: "No notifications yet.",
    },
  },
  ar: {
    tabs: {
      explore: "استكشف",
      saved: "المحفوظة",
      bookings: "الحجوزات",
      profile: "الملف",
    },
    explore: {
      title: "اعثر على النشاط المفضل القادم لطفلك",
      subtitle: "دروس ولعب وتجارب عائلية في دبي",
      searchPlaceholder: "ابحث عن نشاط…",
      areaPlaceholder: "المنطقة (مثل دبي مارينا)",
      allCategories: "الكل",
      allAges: "جميع الأعمار",
      ages: "الأعمار",
      years: "سنة",
      perChild: "لكل طفل",
      requestMode: "طلب حجز · يتحقق المزود من التوفر",
      clearFilters: "مسح التصفية",
      emptyTitle: "مغامرات جديدة قريباً",
      emptyFiltered: "لا توجد أنشطة مطابقة",
      emptyNote: "ستظهر الأنشطة المعتمدة هنا عند انضمام المزودين.",
      emptyFilteredNote: "جرّب مسح الفلاتر أو اختيار فئة أخرى.",
      retry: "إعادة المحاولة",
      errorLoad: "تعذّر تحميل الأنشطة حالياً.",
    },
    detail: {
      back: "رجوع",
      about: "عن النشاط",
      policy: "سياسة الإلغاء",
      chooseSession: "اختر موعداً (توقيت دبي)",
      noSessions: "لا توجد مواعيد متاحة حالياً.",
      chooseChildren: "من سيشارك؟",
      addChildFirst: "أضف طفلاً في الملف الشخصي قبل طلب مكان.",
      acceptPolicy: "أوافق على سياسة إلغاء هذا النشاط.",
      sendRequest: "إرسال طلب الحجز",
      verifyEmailFirst: "أكّد بريدك الإلكتروني قبل إرسال طلب الحجز.",
      estimatedTotal: "الإجمالي التقديري",
      noReservation: "إرسال الطلب لا يحجز أو يؤكد مكاناً.",
      requestSent: "تم إرسال الطلب! تابع رد المزوّد في الحجوزات.",
    },
    saved: {
      title: "الأنشطة المحفوظة",
      signInTitle: "سجّل الدخول لحفظ الأنشطة",
      signInNote: "احتفظ بأنشطتك المفضلة على جميع أجهزتك.",
      emptyTitle: "لا توجد أنشطة محفوظة بعد",
      emptyNote: "اضغط حفظ على أي نشاط أثناء الاستكشاف.",
    },
    bookings: {
      title: "حجوزاتي",
      signInTitle: "سجّل الدخول لعرض حجوزاتك",
      signInNote: "تابع الطلبات والعروض والتأكيدات بسهولة.",
      emptyTitle: "لا توجد طلبات حجز بعد",
      emptyNote: "استكشف الأنشطة واطلب مكاناً لعائلتك.",
      placeStatus: "هل لدي مكان؟",
      requiredAction: "ما الإجراء المطلوب؟",
      deadline: "قبل متى؟",
      reviewDeadline: "تنتهي مراجعة الدفع",
      noDeadline: "لا يوجد موعد نهائي",
      dubaiTime: "توقيت دبي",
      originalRequest: "الطلب الأصلي",
      proposedOffer: "العرض المقترح",
      offerExpires: "ينتهي العرض",
      acceptedOffer: "تفاصيل العرض المقبول",
      acceptedOfferNote:
        "الموعد والأطفال والإجمالي المقبول سارية. لم تعد مهلة الرد على العرض سارية.",
      payment: "الدفع",
      refund: "الاسترداد",
      steps: ["تم الطلب", "مراجعة المزوّد", "الدفع", "مؤكد"],
      acceptOffer: "قبول العرض",
      declineOffer: "رفض العرض",
      cancelRequest: "إلغاء الطلب",
      reasonPlaceholder: "السبب (اختياري)",
      cancelReasonPlaceholder: "سبب الإلغاء",
    },
    profile: {
      title: "ملف العائلة",
      signIn: "تسجيل الدخول",
      createAccount: "إنشاء حساب",
      signOut: "تسجيل الخروج",
      email: "البريد الإلكتروني",
      password: "كلمة المرور",
      children: "أطفالك",
      addChild: "إضافة طفل",
      firstName: "الاسم الأول",
      surname: "اسم العائلة",
      ageYears: "العمر (سنوات)",
      birthDate: "تاريخ الميلاد (YYYY-MM-DD)",
      area: "المنطقة السكنية",
      completeProfile: "يرجى إكمال اسم العائلة وتاريخ الميلاد والمنطقة",
      useAge: "إدخال العمر",
      useDob: "تاريخ الميلاد",
      saveChild: "حفظ الطفل",
      notifications: "الإشعارات",
      markAllRead: "تحديد الكل كمقروء",
      noNotifications: "لا توجد إشعارات بعد.",
    },
  },
} as const;
