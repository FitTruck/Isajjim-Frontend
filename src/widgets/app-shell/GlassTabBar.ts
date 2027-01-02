import type { NativeSyntheticEvent, ViewProps } from 'react-native';
import { requireNativeView } from 'expo';
import { liquidGlass } from '../../shared/ui/liquidGlass';

interface Props extends ViewProps {
  tint: string;
  tabs: { title: string; icon: string; label: string; badge?: string }[];
  selectedIndex: number;
  onSelectTab: (event: NativeSyntheticEvent<{ index: number }>) => void;
}

/** 물방울처럼 움직이는 iOS 기본 메뉴바. 리퀴드 글래스가 없는 기기에서는 null이다. */
export const GlassTabBar = liquidGlass ? requireNativeView<Props>('GlassTabBar') : null;
