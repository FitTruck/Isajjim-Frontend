/**
 * @jest-environment jsdom
 */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { mockNavigation, mockScreenEnvironment, Navigation } from '../../../testing/screen';

const location = { address: '서울 출발로 1', elevator: true, parking: false, ladderTruck: 'NOT_REQUIRED' };
let navigation: Navigation;

function show(loadPlan: object) {
  jest.resetModules();
  navigation = mockNavigation();
  mockScreenEnvironment(navigation);
  const requestData = {
    estimateId: 3,
    loadPlan,
    movingDate: '2027-02-15',
    movingTimes: ['오전 9시', '오전 10시'],
    startLocation: location,
    endLocation: { ...location, address: '서울 도착로 2', elevator: null },
  };
  jest.doMock('../model/EstimateContext', () => ({ useEstimate: () => ({ requestData }) }));
  jest.doMock('../../../widgets/truck-preview/PackingPreview', () => ({ PackingPreview: () => null }));
  jest.doMock('../../../shared/session/tokenStorage', () => ({ getMyUserId: () => 1 }));
  const Page = require('../screens/FinalEstimateScreen').default;
  render(<Page navigation={navigation} route={{ params: { estimateId: 3 } }} />);
}

describe('이사 정보 확인 화면', () => {
  beforeEach(() => {
    show({
      ready: true,
      trucks: [
        { type: '5ton', quantity: 1 },
        { type: '1ton', quantity: 2 },
      ],
      box: { type: 'DAN_PLASTIC_BOX_5', quantity: 6 },
    });
  });

  it('계산한 트럭과 박스 수를 보여 준다', () => {
    expect(screen.getByText('5톤 트럭 1대 · 1톤 트럭 2대')).toBeTruthy();
    expect(screen.getByText('단프라 5호 6개')).toBeTruthy();
  });

  it('입력하지 않은 이사 환경은 확인 필요로 보여 준다', () => {
    expect(screen.getByText('엘리베이터 있음')).toBeTruthy();
    expect(screen.getByText('엘리베이터 확인 필요')).toBeTruthy();
    expect(screen.getAllByText('트럭 주차 불가능')).toHaveLength(2);
  });

  it('이삿짐 정보 수정을 누르면 이삿짐 확인으로 돌아간다', () => {
    fireEvent.click(screen.getByRole('button', { name: '이삿짐 정보 수정' }));
    expect(navigation.popTo).toHaveBeenCalledWith('Result');
  });
});

it('트럭을 정하지 못했거나 박스가 없으면 숫자를 지어내지 않는다', () => {
  show({ ready: false, trucks: [], box: { type: 'DAN_PLASTIC_BOX_5', quantity: 0 } });
  expect(screen.getByText('업체 확인 필요')).toBeTruthy();
  expect(screen.queryByText('필요한 박스')).toBeNull();
});
