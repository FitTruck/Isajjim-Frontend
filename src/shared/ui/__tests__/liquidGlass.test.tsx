import { describe, expect, it, jest } from '@jest/globals';
import { readdirSync } from 'fs';
import { join } from 'path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const assets = join(__dirname, '../../../../assets/figma');

// 모든 버튼을 누르고 있는 상태로 그린다.
function load(designEnabled: boolean, apiAvailable = designEnabled) {
  jest.resetModules();
  jest.doMock('react', () => React);
  const RN = jest.requireActual<any>('react-native-web/dist/cjs');
  const surface = (name: string) => ({ style, children }: any) =>
    <RN.View testID={name} style={style}>{children}</RN.View>;
  jest.doMock('react-native', () => ({
    ...RN,
    Pressable: ({ style, onPress: _onPress, hitSlop: _hitSlop, ...props }: any) =>
      <RN.View {...props} style={typeof style === 'function' ? style({ pressed: true }) : style} />,
  }));
  jest.doMock('expo-glass-effect', () => ({
    GlassView: ({ isInteractive, ...props }: any) => surface(isInteractive ? 'interactive-glass' : 'glass')(props),
    isLiquidGlassAvailable: () => designEnabled,
    isGlassEffectAPIAvailable: () => apiAvailable,
  }));
  jest.doMock('expo-linear-gradient', () => ({ LinearGradient: surface('gradient') }));
  jest.doMock('expo-blur', () => ({ BlurView: surface('blur') }));
  jest.doMock('expo-image', () => ({ Image: ({ source }: any) => <img src={source} /> }));
  jest.doMock('@react-navigation/native', () => ({ useNavigation: () => ({}) }));
  jest.doMock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ bottom: 0 }) }));
  jest.doMock('../../session/AuthContext', () => ({ useAuth: () => ({}) }));
  jest.doMock('../../../features/notification/api/notificationApi', () => ({}));
  jest.doMock('../../session/tokenStorage', () => ({}));
  jest.doMock('../../lib/haptics', () => ({}));
  jest.doMock('expo', () => ({
    requireNativeView: () => ({ tabs, selectedIndex }: any) => <RN.View testID="native-tabs">
      {tabs.map(({ title, label, badge }: any, index: number) =>
        <RN.Text key={title} accessibilityLabel={label} aria-current={index === selectedIndex}>{badge ?? title}</RN.Text>)}
    </RN.View>,
  }));
  readdirSync(assets).forEach(file => jest.doMock(join(assets, file), () => file));
  const { RoundButton } = require('../../../widgets/app-shell/MobileUI');
  const BottomTabBar = require('../../../widgets/app-shell/BottomTabBar').default;
  const HeaderBackdrop = require('../HeaderBackdrop').default;
  return {
    button: renderToStaticMarkup(<RoundButton label="닫기" icon="close" onPress={() => {}} badge={120} />),
    header: renderToStaticMarkup(<HeaderBackdrop color="#f6f6f6" veil="df" />),
    unread: renderToStaticMarkup(<BottomTabBar activeTab="home" unread={120} />),
    tabBar: renderToStaticMarkup(<BottomTabBar activeTab="chat" />),
  };
}

const surfaces = (html: string) => html.match(/(?<=data-testid=")[^"]+/g);
const content = (html: string) => html.match(/(?<=aria-label=")[^"]+|(?<=src=")[^"]+|(?<=>)[^<]+/g);

const names = (html: string) => html.match(/(?<=aria-label=")[^"]+/g);

const glass = load(true);
const plain = load(false);

describe('리퀴드 글래스', () => {
  it('지원하는 기기에서만 글래스로 그린다', () => {
    expect([surfaces(glass.button), surfaces(glass.tabBar)]).toEqual([['interactive-glass'], ['native-tabs']]);
    expect([surfaces(plain.button), surfaces(plain.tabBar)]).toEqual([['gradient'], ['blur']]);
  });

  it('글래스를 쓰면 헤더에 흐림 판을 겹치지 않는다', () => {
    expect(surfaces(glass.header)).toEqual(['gradient']);
    expect(surfaces(plain.header)).toEqual(['blur']);
    expect(plain.header).toContain('rgba(246,246,246,0.87)');
  });

  it('디자인이나 API 중 하나라도 없으면 기존 모양으로 그린다', () => {
    [load(true, false), load(false, true)].forEach(html => expect(html).toEqual(plain));
  });

  it('채팅 탭은 안 읽은 메시지가 있을 때만 개수를 표시하고 큰 수를 줄여 쓴다', () => {
    for (const view of [glass, plain]) {
      expect(view.tabBar).not.toContain('안 읽은 메시지');
      expect(view.unread).toContain('채팅, 안 읽은 메시지 120개');
      expect(content(view.unread)?.filter(value => value === '99+')).toHaveLength(1);
    }
  });

  it('글래스 버튼은 눌러도 흐려지지 않는다', () => {
    expect(glass.button).not.toMatch(/opacity/);
    expect(plain.button).toMatch(/opacity/);
  });

  it('이름, 배지, 아이콘, 선택된 탭은 어느 쪽이든 같다', () => {
    expect(content(plain.button)).toEqual(['닫기', 'ed1889364550a74a.svg', '99+']);
    expect(content(glass.button)).toEqual(content(plain.button));
    expect(content(plain.tabBar)).toEqual(expect.arrayContaining(['홈', '내역', 'afedc394f063c3b2.svg', '채팅', '마이', '이삿짐 촬영']));
    for (const view of [glass, plain]) expect(names(view.tabBar)).toEqual(['홈', '내역', '채팅', '마이', '이삿짐 촬영']);
    expect(glass.tabBar.match(/<[^>]*aria-current="true"[^>]*>/g)?.join()).toContain('aria-label="채팅"');
  });
});
