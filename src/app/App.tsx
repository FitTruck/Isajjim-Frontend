import '../shared/theme/defaultFont';
import { initErrorReporting } from '../shared/monitoring/errorReporting';
import '../shared/lib/decorativeImages';
import { getStateFromPath as parsePath, NavigationContainer, type LinkingOptions } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { EstimateProvider } from '../features/estimate/model/EstimateContext';
import { AuthProvider } from '../shared/session/AuthContext';
import { navigationRef } from '../shared/navigation/navigationRef';
import { stripWebCallbackQuery } from '../features/auth/lib/webCallback';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { Platform, View } from 'react-native';
import { useEffect } from 'react';
import { registerFCMToken, setupNotificationTapHandler } from '../features/notification/lib/fcm';
import { getAccessToken } from '../shared/session/tokenStorage';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import UploadScreen from '../features/estimate/screens/UploadScreen';
import UserSelect from '../features/moving/screens/MoveInfoScreen';
import Result from '../features/estimate/screens/EstimateResultScreen';
import MyEstimate from '../features/estimate/screens/EstimateListScreen';
import MyChat from '../features/chat/screens/ChatListScreen';
import MobileHome from '../features/home/screens/HomeScreen';
import LoginPage from '../features/auth/screens/LoginScreen';
import AuthCallbackPage from '../features/auth/screens/AuthCallbackScreen';
import AuthFailedPage from '../features/auth/screens/AuthFailedScreen';
import MainTabLayout from './navigation/MainTabBar';
import SplashPage, { SplashLogo } from '../features/auth/screens/SplashScreen';
import SettingsPage from '../features/settings/screens/SettingsScreen';
import PersonalInfoPage from '../features/settings/screens/PersonalInfoScreen';
import NotificationSettingsPage from '../features/notification/screens/NotificationSettingsScreen';
import PartnerSearchPage from '../features/partner/screens/PartnerSearchScreen';
import PartnerSelectPage from '../features/partner/screens/PartnerSelectScreen';
import PartnerApplicationPage from '../features/partner/screens/PartnerApplicationScreen';
import ChatRoom from '../features/chat/screens/ChatRoomScreen';
import FinalEstimatePage from '../features/estimate/screens/FinalEstimateScreen';
import EstimateOffersPage from '../features/estimate/screens/EstimateOffersScreen';
import EstimateDetailPage from '../features/estimate/screens/EstimateDetailScreen';
import PaymentPage, { PaymentReturnPage } from '../features/payment/screens/PaymentScreen';
import PaymentResultPage from '../features/payment/screens/PaymentResultScreen';
import PaymentCancelPage from '../features/payment/screens/PaymentCancelScreen';
import MoveRequestPage from '../features/estimate/screens/MoveRequestScreen';
import NotificationsPage from '../features/notification/screens/NotificationsScreen';
import NoticesPage from '../features/settings/screens/NoticesScreen';
import NoticeDetailPage from '../features/settings/screens/NoticeDetailScreen';
import FaqPage from '../features/settings/screens/FaqScreen';
import LicensesPage from '../features/legal/screens/LicensesScreen';
import InquiryPage from '../features/settings/screens/InquiryScreen';
import CompanyDetailPage from '../features/partner/screens/CompanyDetailScreen';
import ReviewsPage from '../features/partner/screens/ReviewsScreen';
import TermsPage from '../features/legal/screens/TermsScreen';
import PrivacyPolicyPage from '../features/legal/screens/PrivacyPolicyScreen';

import { RootStackParamList } from '../shared/navigation/navigation';

initErrorReporting();

const PRETENDARD_FONTS = {
  'Pretendard-Regular': require('../../assets/fonts/Pretendard-Regular.otf'),
  'Pretendard-Medium': require('../../assets/fonts/Pretendard-Medium.otf'),
  'Pretendard-SemiBold': require('../../assets/fonts/Pretendard-SemiBold.otf'),
  'Pretendard-Bold': require('../../assets/fonts/Pretendard-Bold.otf'),
};

const Stack = createNativeStackNavigator<RootStackParamList>();

// 메뉴를 바꿀 때 화면이 옆에서 밀려오면 메뉴바의 움직임과 어긋나므로 제자리에서 바꾼다.
// 기본 0.5초는 답답하고 효과가 없으면 툭 끊겨 보여서 짧게 겹친다.
const tabScreen = { animation: 'fade', animationDuration: 140 } as const;

export default function App() {
  const [fontsLoaded, fontError] = useFonts(PRETENDARD_FONTS);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (getAccessToken()) registerFCMToken();
    const cleanup = setupNotificationTapHandler();
    return cleanup;
  }, []);

  if (!fontsLoaded && !fontError) {
    return (
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <StatusBar style="dark" />
        <SplashLogo />
      </SafeAreaProvider>
    );
  }

  const linking: LinkingOptions<RootStackParamList> = {
    prefixes: ['http://localhost:8081', 'isajjim://', 'https://isajjim.kro.kr'],
    getStateFromPath(path, options) {
      if (Platform.OS === 'web' && /^\/?payment-return\//.test(path)) return parsePath(path.split('?')[0], options);
      return parsePath(Platform.OS === 'web' ? stripWebCallbackQuery(path) : path, options);
    },
    config: {
      screens: {
        Main: '',
        Upload: 'upload',
        UserSelect: 'user-select',
        Result: 'result',
        MyEstimate: 'my-estimate',
        MyChat: 'my-chat',
        ...(Platform.OS === 'web' && { PaymentReturn: 'payment-return/:outcome' }),
        PartnerSearch: 'partners',
        PartnerSelect: 'partner/select',
        PartnerApplication: 'partner/apply',
        Settings: 'settings',
        PersonalInfo: 'settings/profile',
        NotificationSettings: 'settings/notifications',
        Notifications: 'notifications',
        Notices: 'settings/notices',
        Faq: 'settings/faq',
        Licenses: 'settings/licenses',
        Inquiry: 'settings/inquiry',
        Reviews: 'reviews',
        Terms: 'terms',
        PrivacyPolicy: 'privacy-policy',
        Login: 'login',
        AuthCallback: 'oauth2/callback',
        AuthFailed: 'auth/failed',
      },
    },
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        <StatusBar style="dark" />
        <AuthProvider>
          <EstimateProvider>
            <NavigationContainer linking={linking} ref={navigationRef}>
              <Stack.Navigator
                initialRouteName="Splash"
                layout={({ children, state }) => (
                  <View style={{ flex: 1, overflow: 'hidden' }}>
                    <MainTabLayout route={state.routes[state.index].name}>{children}</MainTabLayout>
                  </View>
                )}
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: 'white' },
                  title: '이사찜',
                }}
              >
                <Stack.Screen name="Splash" component={SplashPage} />
                <Stack.Screen name="Main" component={MobileHome} />
                <Stack.Screen name="Upload" component={UploadScreen} />
                <Stack.Screen name="UserSelect" component={UserSelect} />
                <Stack.Screen name="Result" component={Result} />
                <Stack.Screen name="FinalEstimate" component={FinalEstimatePage} />
                <Stack.Screen name="EstimateOffers" component={EstimateOffersPage} />
                <Stack.Screen name="MyEstimate" component={MyEstimate} options={tabScreen} />
                <Stack.Screen name="MyChat" component={MyChat} options={tabScreen} />
                <Stack.Screen name="ChatRoom" component={ChatRoom} />
                <Stack.Screen name="Terms" component={TermsPage} />
                <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyPage} />
                <Stack.Screen name="PartnerSearch" component={PartnerSearchPage} />
                <Stack.Screen name="PartnerSelect" component={PartnerSelectPage} />
                <Stack.Screen name="PartnerApplication" component={PartnerApplicationPage} />
                <Stack.Screen name="Settings" component={SettingsPage} options={tabScreen} />
                <Stack.Screen name="PersonalInfo" component={PersonalInfoPage} />
                <Stack.Screen name="NotificationSettings" component={NotificationSettingsPage} />
                <Stack.Screen name="EstimateDetail" component={EstimateDetailPage} />
                <Stack.Screen name="Payment" component={PaymentPage} />
                {Platform.OS === 'web' && <Stack.Screen name="PaymentReturn" component={PaymentReturnPage} />}
                <Stack.Screen name="PaymentResult" component={PaymentResultPage} />
                <Stack.Screen name="PaymentCancel" component={PaymentCancelPage} />
                <Stack.Screen name="MoveRequest" component={MoveRequestPage} />
                <Stack.Screen name="Notifications" component={NotificationsPage} />
                <Stack.Screen name="Notices" component={NoticesPage} />
                <Stack.Screen name="NoticeDetail" component={NoticeDetailPage} />
                <Stack.Screen name="Faq" component={FaqPage} />
                <Stack.Screen name="Licenses" component={LicensesPage} />
                <Stack.Screen name="Inquiry" component={InquiryPage} />
                <Stack.Screen name="CompanyDetail" component={CompanyDetailPage} />
                <Stack.Screen name="Reviews" component={ReviewsPage} />
                <Stack.Screen name="Login" component={LoginPage} />
                <Stack.Screen name="AuthCallback" component={AuthCallbackPage} />
                <Stack.Screen name="AuthFailed" component={AuthFailedPage} />
              </Stack.Navigator>
            </NavigationContainer>
          </EstimateProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
