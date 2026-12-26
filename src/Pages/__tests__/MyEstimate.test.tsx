/**
 * @jest-environment jsdom
 */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { mockNavigation, mockScreenEnvironment, Navigation } from '../../testing/screen';

const getEstimates = jest.fn<() => Promise<object[]>>();
let navigation: Navigation;

const location = (address: string) => ({ address, detailAddress: '101호' });
const older = {
  estimateId: 3, aiStatus: 'ACTIVE', createdDate: '2026-12-01T10:00:00', preferredMovingDate: '2027-01-15',
  startLocation: location('서울 출발로 1'), endLocation: location('서울 도착로 2'),
  images: [{ imageId: 1, imageUrl: 'https://photo/1.jpg', furnitureList: [
    { furnitureId: 1, label: 'SOFA', quantity: 2 }, { furnitureId: 2, label: 'DINING_TABLE', quantity: 1 },
  ] }],
  items: [{ category: 'TRUCK', itemType: 'TRUCK_2_5_TON', quantity: 1 }],
};
const newer = {
  estimateId: 9, aiStatus: 'PROCESSING', createdDate: '2026-12-20T10:00:00',
  images: [], items: [],
};

async function show() {
  jest.resetModules();
  navigation = mockNavigation();
  mockScreenEnvironment(navigation);
  jest.doMock('../../api/estimateApi', () => ({
    ...jest.requireActual<object>('../../api/estimateApi'),
    getEstimates,
  }));
  jest.doMock('../../auth/tokenStorage', () => ({ getMyUserId: () => 1 }));
  jest.doMock('../../components/common/ImageViewerModal', () => ({ __esModule: true, default: () => null }));
  jest.doMock('../../components/common/releaseOriginals', () => ({ releaseOriginals: () => {} }));
  const MyEstimate = require('../MyEstimate').default;
  render(<MyEstimate navigation={navigation} route={{ key: 'MyEstimate', name: 'MyEstimate' }} />);
  await act(async () => {});
}

describe('견적 이력 화면', () => {
  beforeEach(() => { getEstimates.mockReset(); });

  it('견적이 없으면 견적 신청으로 안내한다', async () => {
    getEstimates.mockResolvedValue([]);
    await show();
    expect(screen.getByText('신청한 견적이 없어요')).toBeTruthy();
    fireEvent.click(screen.getByText('견적 신청하기'));
    expect(navigation.navigate).toHaveBeenCalledWith('Upload');
  });

  it('최근 견적부터 번호를 매겨 보여 준다', async () => {
    getEstimates.mockResolvedValue([older, newer]);
    await show();
    const titles = screen.getAllByText(/^견적 #\d+$/).map(node => node.textContent);
    expect(titles).toEqual(['견적 #2', '견적 #1']);
    expect(screen.getByText('AI 분석 중')).toBeTruthy();
    expect(screen.getByText('견적 받는 중')).toBeTruthy();
    expect(screen.getByText('가구 3개')).toBeTruthy();
    expect(screen.getByText('2.5톤 트럭')).toBeTruthy();
    expect(screen.getByText('2027.01.15 이사 희망')).toBeTruthy();
  });

  it('불러오지 못하면 다시 시도해서 목록을 보여 준다', async () => {
    getEstimates.mockRejectedValueOnce(new Error('offline')).mockResolvedValue([older]);
    await show();
    expect(screen.getByText('불러오기 실패')).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getByText('다시 시도')); });
    expect(getEstimates).toHaveBeenCalledTimes(2);
    expect(screen.getByText('견적 #1')).toBeTruthy();
  });

  it('견적을 누르면 주소와 짐, 배정 트럭을 자세히 보여 준다', async () => {
    getEstimates.mockResolvedValue([older]);
    await show();
    fireEvent.click(screen.getByText('견적 #1'));
    expect(screen.getByText('견적에 포함된 짐 (3개)')).toBeTruthy();
    expect(screen.getByText('2026.12.01')).toBeTruthy();
    expect(screen.getByText('서울 출발로 1 101호', { normalizer: text => text.replace(/\s+/g, ' ') })).toBeTruthy();
    expect(screen.getByText('서울 도착로 2 101호', { normalizer: text => text.replace(/\s+/g, ' ') })).toBeTruthy();
    expect(screen.getByText('소파')).toBeTruthy();
    expect(screen.getByText('2개')).toBeTruthy();
    expect(screen.getByText('1대')).toBeTruthy();
  });
});
