export type QuoteRequestStatus = 'OPEN' | 'RESERVED' | 'COMPLETED' | 'CANCELED';
export type QuoteStatus = 'SENT' | 'SELECTED' | 'COMPLETED' | 'CANCELED';

export interface Quote {
  quoteId: number;
  partnerId: number;
  companyName: string;
  introduction?: string | null;
  contactPhone?: string | null;
  status: QuoteStatus;
  price: number;
  message?: string | null;
  proposedPrice?: number | null;
  proposedReason?: string | null;
  sentAt?: string;
  /** 업체가 그날 다른 이사를 예약했거나 쉬어서 고를 수 없는지. 이전 서버는 보내지 않는다. */
  dayBooked?: boolean;
}

export interface QuotePayment {
  paidAmount: number;
  unpaidAmount: number;
  refundAmount: number;
  confirming: boolean;
}

export interface QuoteRequest {
  quoteRequestId: number;
  estimateId: number;
  status: QuoteRequestStatus;
  movingDate: string;
  movingScale: 'SMALL' | 'FAMILY';
  startArea: string;
  endArea: string;
  partnerCount: number;
  expiresAt: string;
  acceptingQuotes: boolean;
  quotes: Quote[];
  payment?: QuotePayment | null;
  completedAt?: string | null;
  canceledBy?: 'CUSTOMER' | 'PARTNER' | 'ADMIN' | null;
  cancelReason?: string | null;
  createdDate: string;
}

export interface PaymentOrder {
  orderId: string;
  orderName: string;
  amount: number;
  clientKey: string;
  successUrl: string;
  failUrl: string;
}
