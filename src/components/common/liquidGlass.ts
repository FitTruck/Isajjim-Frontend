import { isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';

// 일부 iOS 26 베타에는 글래스 API가 없어 둘 다 확인한다. 실행 중에는 바뀌지 않는다.
export const liquidGlass = isLiquidGlassAvailable() && isGlassEffectAPIAvailable();
