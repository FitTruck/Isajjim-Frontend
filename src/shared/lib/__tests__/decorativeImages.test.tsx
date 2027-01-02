import { describe, expect, it, jest } from '@jest/globals';
import React from 'react';

function load() {
  jest.resetModules();
  jest.doMock('expo-image', () => ({
    Image: class Image extends React.PureComponent<{ alt?: string }> {
      static defaultProps: Record<string, string> = { contentFit: 'cover' };
      render() { return null; }
    },
  }));
  require('../decorativeImages');
  return require('expo-image').Image;
}

describe('이미지 대체 텍스트 기본값', () => {
  it('설명이 없는 이미지는 빈 설명으로 두어 화면 읽기에서 건너뛰게 한다', () => {
    expect(load().defaultProps.accessibilityLabel).toBe('');
  });

  it('expo-image의 다른 기본값은 그대로 둔다', () => {
    expect(load().defaultProps.contentFit).toBe('cover');
  });
});
