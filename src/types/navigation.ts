// 각 화면으로 변동할 때의 매개변수들을 정의
export type RootStackParamList = {
  Splash: undefined;

  Upload: undefined; // 업로드 페이지
  UserSelect: {
    estimateId: number;
    simulationTrucks?: { type: string; quantity: number }[];
    editStep?: 'departure' | 'date';
  };
  Result: undefined;
  MyEstimate: undefined; // MyEstimate로 이동할 때는 매개변수 없음
  MyChat: undefined; // MyChat으로 이동할 때는 매개변수 없음
  EstimateOffers: undefined;
  ChatRoom: {
    roomId?: number;
    targetId?: number;
    targetName: string;
    targetProfileImageUrl?: string;
    mockInitialMessage?: string;
    mockPrice?: string;
  };
  FinalEstimate: {
    simulationTrucks: { type: string; quantity: number }[];
  };
  Terms: undefined;
  PrivacyPolicy: undefined;
  SimulationTest: undefined; // 시뮬레이션 테스트 페이지
  Main: undefined; // 메인 페이지
  PartnerSearch: undefined;
  PartnerSelect: undefined;
  PartnerApplication: { serviceType: '소형 이사' | '가정 이사' } | undefined;
  PartnerCredits: undefined;
  ChargeSuccess: undefined; // 웹 전용 진입 경로 — 파라미터는 window.location.search에서 파싱
  ChargeFail: undefined;
  Settings: undefined;
  PersonalInfo: undefined;
  NotificationSettings: undefined;
  // 인증 관련 화면
  Login: undefined;
  AuthCallback: { accessToken?: string; refreshToken?: string };
  AuthFailed: undefined;
};
