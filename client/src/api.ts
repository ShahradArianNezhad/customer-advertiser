// Centralized API client. Uses relative URLs (the dev server / production
// server proxy /api to the backend). Credentials are included for cookies.

const BASE = '/api';

export class ApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    credentials: 'include'
  });

  let data: any = null;
  const text = await res.text();
  if (text) {
    try { data = JSON.parse(text); } catch { data = text; }
  }

  if (!res.ok) {
    const message = (data && data.error) || `Request failed (${res.status})`;
    throw new ApiError(message, res.status, data && data.code);
  }
  return data as T;
}

export const api = {
  get: <T>(p: string) => request<T>(p),
  post: <T>(p: string, body?: any) =>
    request<T>(p, { method: 'POST', body: body ? JSON.stringify(body) : undefined }),
  put: <T>(p: string, body?: any) =>
    request<T>(p, { method: 'PUT', body: body ? JSON.stringify(body) : undefined }),
  del: <T>(p: string) => request<T>(p, { method: 'DELETE' })
};

// ---- Types ----
export interface User {
  id: number;
  username: string;
  full_name: string;
  role: 'admin' | 'employee';
  active: number;
  created_at?: string;
}

export interface CustomerStats {
  totalSpent: number;
  visitCount: number;
  avgPerVisit: number;
  firstVisit: string | null;
  lastVisit: string | null;
  daysSinceLast: number | null;
  distinctTreatments: number;
  balance: number;
  tier: string;
}

export interface Customer {
  id: number;
  full_name: string;
  phone: string;
  email: string | null;
  date_of_birth: string | null;
  registration_date: string;
  notes: string;
  status: 'active' | 'inactive';
  consent_sms: number;
  opt_out: number;
  created_at: string;
  updated_at: string;
  created_by: number | null;
}

export interface Treatment {
  before_photo: number;
  after_photo: number;
  id: number;
  customer_id: number;
  name: string;
  category: string;
  date_performed: string;
  amount_paid: number;
  notes: string;
  specialist: string | null;
  created_at: string;
  created_by: number | null;
  payment_id: number | null;
}

export interface Payment {
  id: number;
  customer_id: number;
  treatment_id: number | null;
  amount: number;
  type: 'payment' | 'refund';
  method: string;
  description: string;
  created_at: string;
  created_by: number | null;
}

export interface LoyaltyTx {
  id: number;
  customer_id: number;
  type: string;
  amount: number;
  balance_after: number;
  reason: string | null;
  reference: string | null;
  payment_id: number | null;
  created_at: string;
  expires_at: string | null;
}

export interface CustomerDetail {
  customer: Customer;
  stats: CustomerStats;
  treatments: Treatment[];
  payments: Payment[];
  loyalty: {
    balance: number;
    tier: { id: number; name: string } | null;
    nextTier: { id: number; name: string } | null;
    progress: {
      nextTier: string;
      currentValue: number;
      target: number;
      remaining: number;
      percent: number;
    } | null;
    transactions: LoyaltyTx[];
    stats: CustomerStats;
  };
  campaigns: any[];
}

export interface CustomerListResult {
  // The list endpoint enriches each customer by spreading computed stats onto
  // the customer record (unlike the detail endpoint, which nests `stats`).
  customers: (Customer & CustomerStats)[];
  total: number;
}

export interface DashboardData {
  kpis: {
    totalCustomers: number;
    activeCustomers: number;
    totalRevenue: number;
    revenueThisMonth: number;
    visitedThisMonth: number;
    newThisMonth: number;
  };
  popularTreatments: { category: string; c: number }[];
  popularNames: { name: string; c: number }[];
  highestSpending: { id: number; name: string; totalSpent: number }[];
  mostLoyal: { id: number; name: string; points: number }[];
  mostFrequent: { id: number; name: string; visits: number }[];
  inactiveCustomers: { id: number; name: string; lastVisit: string | null; daysSinceLast: number | null }[];
  nearNextTier: { customer: { id: number; full_name: string; phone: string }; tier: string; remaining: number; percent: number }[];
  revenueSeries: RevenuePoint[];
}

export interface RevenuePoint {
  month: string;
  revenue: number;
}

export interface Campaign {
  id: number;
  name: string;
  template_id: number | null;
  message: string;
  status: 'draft' | 'scheduled' | 'sending' | 'sent' | 'partial' | 'failed';
  audience_filters: any;
  recipient_estimate: number;
  excluded_consent: number;
  scheduled_at: string | null;
  sent_at: string | null;
  provider: string | null;
  provider_response: string | null;
  created_at: string;
  created_by: number | null;
  recipients?: CampaignRecipient[];
}

export interface CampaignRecipient {
  id: number;
  campaign_id: number;
  customer_id: number;
  phone: string;
  personalized_message: string;
  status: 'pending' | 'sent' | 'failed';
  provider_message_id: string | null;
  error: string | null;
  sent_at: string | null;
}

export interface Template {
  id: number;
  name: string;
  content: string;
  created_at: string;
  created_by: number | null;
}

export interface Settings {
  currency: string;
  toman_to_rial: string;
  loyalty_points_per_unit: string;
  loyalty_unit_toman: string;
  bonus_rules: string;
  repeat_visit_bonus: string;
  birthday_points: string;
  birthday_reward_text: string;
  point_expiration_days: string;
  sms_provider: string;
  sms_api_key: string;
  sms_sender: string;
  sms_line: string;
  sms_test_mode: string;
  sms_default_sender_name: string;
  clinic_name: string;
  clinic_phone: string;
  clinic_address: string;
}

export interface Backup {
  id: number;
  filename: string;
  path: string;
  size: number;
  created_at: string;
  created_by: number | null;
  note: string;
}

export interface AuditLog {
  id: number;
  user_id: number | null;
  username: string;
  action: string;
  entity: string;
  entity_id: number | null;
  details: string | null;
  ip: string;
  created_at: string;
}

export interface LoyaltyTier {
  id: number;
  name: string;
  order: number;
  criteria_type: string;
  criteria_value: number;
  color: string;
  is_default: number;
  active: number;
}
