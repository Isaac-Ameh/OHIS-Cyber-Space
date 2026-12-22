export type RouteName =
  | 'home'
  | 'catalogue'
  | 'service-details'
  | 'request'
  | 'customer-dashboard'
  | 'order-tracking'
  | 'quotations'
  | 'payments'
  | 'messaging'
  | 'admin-dashboard';

export type ServiceCategory =
  | 'School & Educational'
  | 'Online Applications'
  | 'Typing & Documents'
  | 'Graphics & Design'
  | 'Web & Technology'
  | 'Data & Research'
  | 'Computer Assistance'
  | 'Other Digital Services';

export type QuoteMode = 'Automatic' | 'Per-Page' | 'Owner Quote';

export interface ServiceAddon {
  id: string;
  label: string;
  price: number;
}

export interface ServiceItem {
  id: string;
  slug: string;
  name: string;
  shortSubtitle: string;
  category: ServiceCategory;
  quoteMode: QuoteMode;
  turnaround: string;
  turnaroundHours: number;
  basePrice: number;
  expressFee: number;
  expressLabel: string;
  description: string;
  included: { title: string; detail: string }[];
  requiredDocs: string[];
  addons: ServiceAddon[];
  popularity: number;
  featured?: boolean;
  iconKey:
    | 'how_to_reg'
    | 'description'
    | 'code'
    | 'school'
    | 'palette'
    | 'laptop'
    | 'globe'
    | 'analytics'
    | 'mail';
}

export const ORDER_STAGES = [
  'Request Received',
  'Under Review',
  'Quotation Issued',
  'Quotation Approved',
  'Payment Confirmed',
  'Work in Progress',
  'Awaiting Customer Review',
  'Revision Requested',
  'Ready for Delivery',
  'Completed',
] as const;

export type OrderStage = (typeof ORDER_STAGES)[number];

export interface OrderFile {
  id: string;
  name: string;
  sizeLabel: string;
  uploadedAt: string;
  uploadedBy: 'customer' | 'admin';
  kind: 'input' | 'deliverable';
}

export interface OrderTimelineEvent {
  stage: number; // 1..10
  title: string;
  detail: string;
  timestamp: string;
}

export interface OrderItem {
  id: string; // e.g. OHIS-2026-0842
  customerName: string;
  serviceId: string;
  serviceTitle: string;
  amount: number | null; // null if awaiting quote
  paidAmount: number;
  stageIndex: number; // 1..10
  statusLabel: string;
  expectedDelivery: string;
  paystackRef?: string;
  notes: string;
  speed: 'Standard' | 'Express';
  addonsSelected: string[];
  files: OrderFile[];
  timeline: OrderTimelineEvent[];
  createdAt: string;
}

export interface QuotationLineItem {
  label: string;
  amount: number;
}

export interface QuotationItem {
  id: string; // e.g. QT-2026-0194
  orderId: string;
  customerName: string;
  serviceTitle: string;
  type: 'Automatic' | 'Owner-Reviewed';
  amount: number;
  validDays: number;
  status: 'Awaiting Approval' | 'Approved & Paid' | 'Revision Requested';
  lineItems: QuotationLineItem[];
  createdAt: string;
}

export interface PaymentReceipt {
  ref: string; // e.g. PSK-994821
  orderId: string;
  quoteId?: string;
  serviceTitle: string;
  method: 'Paystack Card' | 'Bank Transfer' | 'USSD';
  amount: number;
  status: 'Confirmed';
  date: string;
}

export interface ChatMessage {
  id: string;
  sender: 'customer' | 'assistant' | 'specialist';
  senderLabel: string;
  text: string;
  timestamp: string;
  attachmentName?: string;
}

export interface MessageThread {
  id: string;
  orderId?: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  assignedTo: string;
  unreadCount: number;
  lastUpdated: string;
  isAiThread?: boolean;
  messages: ChatMessage[];
}

export interface EscalationItem {
  id: string;
  customerName: string;
  topic: string;
  summary: string;
  status: 'Open' | 'Replied' | 'Resolved';
  threadId?: string;
  createdAt: string;
}
