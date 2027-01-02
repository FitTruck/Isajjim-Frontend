import { describe, expect, it, jest } from '@jest/globals';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

jest.mock('react-native', () => require('react-native-web/dist/cjs'));
jest.mock('../../../shared/api/axiosInstance', () => ({}));
jest.mock('../../../widgets/app-shell/MobileUI', () => ({ brand: '#FF480E' }));

const { PriceReceipt } = require('../components/PriceReceipt') as typeof import('../components/PriceReceipt');

const texts = (previous: number, proposed: number) =>
  renderToStaticMarkup(<PriceReceipt previous={previous} proposed={proposed} />)
    .replace(/<!-- -->/g, '')
    .split(/<[^>]+>/)
    .filter(Boolean);

describe('금액 변경 영수증', () => {
  it('금액이 늘면 추가 금액을 더하기로 보여 준다', () => {
    expect(texts(1150000, 1250000)).toEqual([
      '기존 금액',
      '1,150,000원',
      '추가 금액',
      '+100,000원',
      '변경 금액',
      '1,250,000원',
      '동의하면 되돌리기 어려워요',
    ]);
  });

  it('금액이 줄면 차감 금액을 빼기로 보여 준다', () => {
    expect(texts(1150000, 1050000).slice(2, 6)).toEqual(['차감 금액', '-100,000원', '변경 금액', '1,050,000원']);
  });

  it('금액이 같으면 차액을 보여 주지 않는다', () => {
    expect(texts(1000, 1000).slice(0, 4)).toEqual(['기존 금액', '1,000원', '변경 금액', '1,000원']);
  });
});
