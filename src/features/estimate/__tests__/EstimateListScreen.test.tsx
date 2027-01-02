/**
 * @jest-environment jsdom
 */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { mockNavigation, mockScreenEnvironment, Navigation } from '../../../testing/screen';

const getEstimates = jest.fn<() => Promise<object[]>>();
const getQuoteRequests = jest.fn<() => Promise<object[]>>();
let navigation: Navigation;
const visits = new Set<() => void>();
const enter = () => visits.forEach(visit => visit());

const location = (address: string) => ({ address, detailAddress: '101호' });
const older = {
  estimateId: 3, aiStatus: 'COMPLETED', createdDate: '2026-12-01T10:00:00', preferredMovingDate: '2027-01-15',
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

const request = (status: string, quotes: object[] = []) => ({
  quoteRequestId: 14, estimateId: 3, status, movingDate: '2027-01-15', acceptingQuotes: true, quotes,
});
const cards = () => screen.getAllByRole('button').map(node => node.textContent ?? '').filter(text => text.includes('예상 운반 차량'));

async function show() {
  jest.resetModules();
  navigation = mockNavigation();
  mockScreenEnvironment(navigation);
  jest.doMock('../api/estimateApi', () => ({
    ...jest.requireActual<object>('../api/estimateApi'),
    getEstimates,
  }));
  jest.doMock('../../../shared/ui/ImageViewerModal', () => ({ __esModule: true, default: () => null }));
  jest.doMock('../api/quoteApi', () => ({ getQuoteRequests }));
  jest.doMock('../../notification/api/notificationApi', () => ({ getUnreadNotificationCount: async () => 0 }));
  jest.doMock('../../../shared/session/tokenStorage', () => ({ getMyUserId: () => 1, setRedirectPath: () => {} }));
  jest.doMock('@react-navigation/native', () => ({
    useNavigation: () => navigation,
    useFocusEffect: (effect: () => void | (() => void)) => {
      const { useEffect, useState } = require('react');
      const [visit, setVisit] = useState(0);
      useEffect(() => {
        const next = () => setVisit((count: number) => count + 1);
        visits.add(next);
        return () => { visits.delete(next); };
      }, []);
      useEffect(effect, [effect, visit]);
    },
  }));
  const RefreshControl = ({ refreshing, onRefresh, children }: { refreshing: boolean; onRefresh: () => void; children?: React.ReactNode }) =>
    <div><button aria-label="당겨서 새로고침" aria-busy={refreshing} onClick={onRefresh} />{children}</div>;
  jest.doMock('react-native', () => ({ ...jest.requireActual<object>('react-native-web'), RefreshControl }));
  const MyEstimate = require('../screens/EstimateListScreen').default;
  render(<MyEstimate navigation={navigation} route={{ key: 'MyEstimate', name: 'MyEstimate' }} />);
  await act(async () => {});
}

describe('견적 이력 화면', () => {
  beforeEach(() => {
    getEstimates.mockReset();
    getQuoteRequests.mockReset();
    getQuoteRequests.mockResolvedValue([]);
  });

  it('견적이 없으면 견적 신청으로 안내한다', async () => {
    getEstimates.mockResolvedValue([]);
    await show();
    expect(screen.getByText('아직 견적이 없어요')).toBeTruthy();
    fireEvent.click(screen.getByText('견적 신청하기'));
    expect(navigation.navigate).toHaveBeenCalledWith('Upload');
  });

  it('최근 견적부터 진행 상태와 이사 정보를 보여 준다', async () => {
    getEstimates.mockResolvedValue([older, newer]);
    getQuoteRequests.mockResolvedValue([request('OPEN', [{ quoteId: 1, status: 'SENT', companyName: '한결', price: 450000 }])]);
    await show();
    const [latest, requested] = cards();
    expect(latest).toContain('분석 중');
    expect(requested).toContain('견적 1개 도착');
    expect(requested).toContain('1월 15일');
    expect(requested).toContain('2.5톤 트럭 1대');
  });

  it('불러오지 못하면 다시 시도해서 목록을 보여 준다', async () => {
    getEstimates.mockRejectedValueOnce(new Error('offline')).mockResolvedValue([older]);
    await show();
    expect(screen.getByText('내역을 불러오지 못했어요')).toBeTruthy();
    await act(async () => { fireEvent.click(screen.getByText('다시 시도')); });
    expect(getEstimates).toHaveBeenCalledTimes(2);
    expect(cards()).toHaveLength(1);
  });

  it('다시 들어와 읽다가 실패하면 가진 목록을 그대로 보여 준다', async () => {
    getEstimates.mockResolvedValueOnce([older]).mockRejectedValue(new Error('offline'));
    await show();
    await act(async () => enter());
    expect(getEstimates).toHaveBeenCalledTimes(2);
    expect(cards()).toHaveLength(1);
    expect(screen.queryByText('내역을 불러오지 못했어요')).toBeNull();
  });

  it('당겨서 새로고침하다 실패하면 알려 주고 다시 시도할 수 있다', async () => {
    getEstimates.mockResolvedValueOnce([older]).mockRejectedValueOnce(new Error('offline')).mockResolvedValue([older, newer]);
    await show();
    await act(async () => { fireEvent.click(screen.getByLabelText('당겨서 새로고침')); });
    expect(screen.getByText('내역을 불러오지 못했어요')).toBeTruthy();
    expect(screen.getByLabelText('당겨서 새로고침').getAttribute('aria-busy')).toBe('false');
    await act(async () => { fireEvent.click(screen.getByText('다시 시도')); });
    expect(cards()).toHaveLength(2);
  });

  it('요청한 견적을 누르면 견적 상세로 간다', async () => {
    getEstimates.mockResolvedValue([older]);
    getQuoteRequests.mockResolvedValue([request('OPEN')]);
    await show();
    fireEvent.click(screen.getByText('견적을 기다리고 있어요'));
    expect(navigation.navigate).toHaveBeenCalledWith('EstimateDetail', { estimateId: 3 });
  });
});
