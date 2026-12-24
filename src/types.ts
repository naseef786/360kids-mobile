export type Locale = "en" | "ar";

export type Page<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  pages: number;
};

export type Identity = {
  id: string;
  email: string;
  role: string;
  roles: string[];
  active: boolean;
  capabilities?: string[];
  emailVerified?: boolean;
};

export type Session = {
  id: string;
  starts_at: string;
  cutoff_at: string;
  capacity: number;
  allocated: number;
};

export type Activity = {
  is_saved?: boolean;
  version: number;
  id: string;
  provider_id: string;
  provider_name: string;
  title: string;
  description: string;
  category: string;
  area: string;
  min_age: number;
  max_age: number;
  price_fils: number;
  policy: string;
  published: boolean;
};

export type Child = {
  id: string;
  first_name: string;
  surname: string;
  birth_date: string | null;
  age_years: number | null;
  age_recorded_on: string | null;
  area: string | null;
};

export type Booking = {
  id: string;
  parent_id: string | null;
  provider_id: string;
  state: string;
  version: number;
  amount_fils: number;
  quantity: number;
  response_due_at: string;
  payment_due_at: string | null;
  review_due_at?: string | null;
  snapshot: {
    title: string;
    provider: string;
    startsAt: string;
    policy: string;
    children: { id?: string; firstName: string; surname?: string | null }[];
  };
  offer: {
    amountFils: number;
    reason?: string;
    expiresAt: string;
    sessionId?: string;
    startsAt?: string;
    childIds?: string[];
    allocations?: Record<string, number>;
  } | null;
  payments?: { status: string; reference: string }[] | null;
  refunds?: { status: string; amount_fils: number }[] | null;
};

export type NotificationItem = {
  id: string;
  event: string;
  title?: string;
  body?: string;
  subject_id: string | null;
  read_at: string | null;
  created_at: string;
};
