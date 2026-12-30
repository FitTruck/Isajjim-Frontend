import type { AppLogin } from '../api/appLogin';
export type RootStackParamList = {
  Splash: undefined;

  Upload: undefined;
  UserSelect: {
    estimateId: number;
    editStep?: 'departure' | 'date';
  };
  Result: undefined;
  MyEstimate: undefined;
  MyChat: undefined;
  EstimateOffers: { estimateId: number };
  EstimateDetail: { estimateId: number } | { quoteRequestId: number };
  Payment: { quoteRequestId: number; quoteId: number };
  PaymentReturn: { outcome: string };
  PaymentResult: { quoteRequestId: number; quoteId: number; paid: boolean; method: string; amount: number; message?: string };
  PaymentCancel: { quoteRequestId: number };
  MoveRequest: { quoteRequestId: number; partnerId: number; roomId: number };
  Notifications: undefined;
  ChatRoom: {
    roomId?: number;
    quoteRequestId?: number;
    targetId?: number;
    targetName: string;
    targetProfileImageUrl?: string;
  };
  FinalEstimate: { estimateId: number };
  Terms: undefined;
  PrivacyPolicy: undefined;
  SimulationTest: undefined;
  Main: undefined;
  PartnerSearch: undefined;
  CompanyDetail: { name: string };
  Reviews: undefined;
  PartnerSelect: undefined;
  PartnerApplication: { serviceType: '소형 이사' | '가정 이사' } | undefined;
  Settings: undefined;
  PersonalInfo: undefined;
  NotificationSettings: undefined;
  Notices: undefined;
  NoticeDetail: { noticeId: number };
  Faq: undefined;
  Licenses: undefined;
  Inquiry: undefined;
  Login: { failed?: boolean } | undefined;
  AuthCallback: { accessToken?: string; refreshToken?: string; appLogin?: AppLogin };
  AuthFailed: undefined;
};
