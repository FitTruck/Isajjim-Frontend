import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../types/navigation';
import type { TabKey } from './BottomTabBar';

const routes = {
  home: 'Main', partner: 'PartnerSearch', estimate: 'MyEstimate', chat: 'MyChat', settings: 'Settings',
} as const satisfies Record<TabKey, keyof RootStackParamList>;

export function openTab(
  navigation: Pick<NativeStackNavigationProp<RootStackParamList>, 'navigate'>,
  tab: TabKey,
) {
  navigation.navigate(routes[tab], undefined, { pop: true });
}
