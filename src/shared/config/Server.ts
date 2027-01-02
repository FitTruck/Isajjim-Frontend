import { Platform } from 'react-native';

const PRODUCTION_DOMAIN = 'https://isajjim-api.kro.kr';

export const BACKEND_DOMAIN = Platform.OS === 'web'
  ? (process.env.EXPO_PUBLIC_BACKEND_DOMAIN ?? 'http://localhost:8080')
  : PRODUCTION_DOMAIN;