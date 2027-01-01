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
  /** 이때까지 결제하지 않으면 예약이 자동으로 취소된다. 기한이 없으면 null. */
  paymentDueAt?: string | null;
  /** 이때까지 답하지 않으면 이사가 자동으로 완료된다. 대상이 아니면 null. */
  autoCompleteAt?: string | null;
  /** 고객이 문제를 알린 시각. */
  issueReportedAt?: string | null;
  completedAt?: string | null;
  /** SYSTEM은 결제 기한이 지나 자동으로 취소된 것이다. */
  canceledBy?: 'CUSTOMER' | 'PARTNER' | 'ADMIN' | 'SYSTEM' | null;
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
