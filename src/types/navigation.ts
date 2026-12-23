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
  EstimateOffers: undefined;
  ChatRoom: {
    roomId?: number;
    targetId?: number;
    targetName: string;
    targetProfileImageUrl?: string;
    mockInitialMessage?: string;
    mockPrice?: string;
  };
  FinalEstimate: { estimateId: number };
  Terms: undefined;
  PrivacyPolicy: undefined;
  SimulationTest: undefined;
  Main: undefined;
  PartnerSearch: undefined;
  PartnerSelect: undefined;
  PartnerApplication: { serviceType: '소형 이사' | '가정 이사' } | undefined;
  PartnerCredits: undefined;
  ChargeSuccess: undefined;
  ChargeFail: undefined;
  Settings: undefined;
  PersonalInfo: undefined;
  NotificationSettings: undefined;
  Login: undefined;
  AuthCallback: { accessToken?: string; refreshToken?: string };
  AuthFailed: undefined;
};
