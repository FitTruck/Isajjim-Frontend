import './src/utils/defaultFont';
import { initErrorReporting } from './src/monitoring/errorReporting';
import './src/utils/decorativeImages';
import { getStateFromPath as parsePath, NavigationContainer, type LinkingOptions } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { EstimateProvider } from './src/context/EstimateContext';
import { AuthProvider } from './src/context/AuthContext';
import { navigationRef } from './src/auth/navigationRef';
import { stripWebCallbackQuery } from './src/auth/webCallback';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { Platform, View } from 'react-native';
import { useEffect } from 'react';
import { registerFCMToken, setupNotificationTapHandler } from './src/utils/fcm';
import { getAccessToken } from './src/auth/tokenStorage';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import UploadScreen from './src/Pages/MainScreen';
import UserSelect from './src/Pages/UserSelect';
import Result from './src/Pages/Result';
import MyEstimate from './src/Pages/MyEstimate';
import MyChat from './src/Pages/MyChat';
import SimulationTest from './src/Pages/SimulationTest';
import MobileHome from './src/components/Home/MobileHome';
import LoginPage from './src/Pages/LoginPage';
import AuthCallbackPage from './src/Pages/AuthCallbackPage';
import AuthFailedPage from './src/Pages/AuthFailedPage';
import MainTabLayout from './src/components/common/MainTabBar';
import SplashPage, { SplashLogo } from './src/Pages/SplashPage';
import SettingsPage from './src/Pages/SettingsPage';
import PersonalInfoPage from './src/Pages/PersonalInfoPage';
import NotificationSettingsPage from './src/Pages/NotificationSettingsPage';
import PartnerSearchPage from './src/Pages/PartnerSearchPage';
import PartnerSelectPage from './src/Pages/PartnerSelectPage';
import PartnerApplicationPage from './src/Pages/PartnerApplicationPage';
import ChatRoom from './src/Pages/ChatRoom';
import FinalEstimatePage from './src/Pages/FinalEstimatePage';
import EstimateOffersPage from './src/Pages/EstimateOffersPage';
import EstimateDetailPage from './src/Pages/EstimateDetailPage';
import PaymentPage, { PaymentReturnPage } from './src/Pages/PaymentPage';
import PaymentResultPage from './src/Pages/PaymentResultPage';
import PaymentCancelPage from './src/Pages/PaymentCancelPage';
import MoveRequestPage from './src/Pages/MoveRequestPage';
import NotificationsPage from './src/Pages/NotificationsPage';
import NoticesPage from './src/Pages/NoticesPage';
import NoticeDetailPage from './src/Pages/NoticeDetailPage';
import FaqPage from './src/Pages/FaqPage';
import LicensesPage from './src/Pages/LicensesPage';
import InquiryPage from './src/Pages/InquiryPage';
import CompanyDetailPage from './src/Pages/CompanyDetailPage';
import ReviewsPage from './src/Pages/ReviewsPage';
import TermsPage from './src/Pages/TermsPage';
import PrivacyPolicyPage from './src/Pages/PrivacyPolicyPage';

import { RootStackParamList } from './src/types/navigation';

initErrorReporting();

const PRETENDARD_FONTS = {
  'Pretendard-Thin':       require('./assets/fonts/Pretendard-Thin.otf'),
  'Pretendard-ExtraLight': require('./assets/fonts/Pretendard-ExtraLight.otf'),
  'Pretendard-Light':      require('./assets/fonts/Pretendard-Light.otf'),
  'Pretendard-Regular':    require('./assets/fonts/Pretendard-Regular.otf'),
  'Pretendard-Medium':     require('./assets/fonts/Pretendard-Medium.otf'),
  'Pretendard-SemiBold':   require('./assets/fonts/Pretendard-SemiBold.otf'),
  'Pretendard-Bold':       require('./assets/fonts/Pretendard-Bold.otf'),
  'Pretendard-ExtraBold':  require('./assets/fonts/Pretendard-ExtraBold.otf'),
  'Pretendard-Black':      require('./assets/fonts/Pretendard-Black.otf'),
};

const Stack = createNativeStackNavigator<RootStackParamList>();

// 메뉴를 바꿀 때 화면이 옆에서 밀려오면 메뉴바의 움직임과 어긋나므로 제자리에서 바꾼다.
const tabScreen = { animation: 'fade' } as const;

export default function App() {
  const [fontsLoaded, fontError] = useFonts(PRETENDARD_FONTS);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (getAccessToken()) registerFCMToken();
    const cleanup = setupNotificationTapHandler();
    return cleanup;
  }, []);


  if (!fontsLoaded && !fontError) {
    return <SafeAreaProvider initialMetrics={initialWindowMetrics}><StatusBar style="dark" /><SplashLogo /></SafeAreaProvider>;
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
        SimulationTest: 'simulation-test',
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
              title: '이사찜'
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
            <Stack.Screen name="SimulationTest" component={SimulationTest} />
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
