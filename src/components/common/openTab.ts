import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '../../types/navigation';
import type { TabKey } from './BottomTabBar';

const routes = {
  home: 'Main', partner: 'PartnerSearch', estimate: 'MyEstimate', chat: 'MyChat', settings: 'Settings',
} as const satisfies Record<TabKey, keyof RootStackParamList>;

// Without pop, every tab press stacks another copy of the screen and none of them is released.
export function openTab(
  navigation: Pick<NativeStackNavigationProp<RootStackParamList>, 'navigate'>,
  tab: TabKey,
) {
  navigation.navigate(routes[tab], undefined, { pop: true });
}
