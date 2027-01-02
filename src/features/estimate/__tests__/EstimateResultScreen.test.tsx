/**
 * @jest-environment jsdom
 */
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import React, { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { mockNavigation, mockScreenEnvironment, Navigation } from '../../../testing/screen';

const patch = jest.fn<(url: string, body: unknown) => Promise<{ data: { code: string } }>>();
let navigation: Navigation;
let latest: any;

const sofa = { furnitureId: 11, label: 'SOFA', quantity: 1, width: 2000, depth: 900, height: 850 };
const table = { furnitureId: 12, label: 'DINING_TABLE', quantity: 1, width: 1600, depth: 900, height: 750 };
const lamp = { furnitureId: 21, label: 'LAMP', quantity: 1, width: 400, depth: 400, height: 1500 };

function estimate(images: object[]) {
  return {
    estimateId: 7,
    images: [],
    analysisResult: { data: { images } },
  };
}

function show(requestData: object | null) {
  jest.resetModules();
  navigation = mockNavigation();
  mockScreenEnvironment(navigation);
  jest.doMock('../../../shared/api/axiosInstance', () => ({ __esModule: true, default: { patch } }));
  jest.doMock('../model/EstimateContext', () => {
    const { createContext, useContext } = require('react');
    const Store = createContext(null);
    return { Store, useEstimate: () => useContext(Store) };
  });
  const { Store } = require('../model/EstimateContext');
  const Result = require('../screens/EstimateResultScreen').default;
  function Screen() {
    const [data, setData] = useState<any>(requestData);
    latest = data;
    return (
      <Store.Provider value={{ requestData: data, setRequestData: setData }}>
        <Result navigation={navigation} route={{ key: 'Result', name: 'Result' }} />
      </Store.Provider>
    );
  }
  return render(<Screen />);
}

const button = (name: string) => screen.getByRole('button', { name });

describe('분석 결과 화면', () => {
  beforeEach(() => {
    patch.mockReset();
    patch.mockResolvedValue({ data: { code: 'OK' } });
  });

  it('분석한 사진이 없으면 사진을 다시 올리도록 안내한다', () => {
    show(null);
    expect(screen.getByText('분석할 사진이 없어요')).toBeTruthy();
    fireEvent.click(button('사진 추가하기'));
    expect(navigation.replace).toHaveBeenCalledWith('Upload');
  });

  it('수량을 늘리면 서버에 저장하고 목록에 반영한다', async () => {
    show(estimate([{ imageUrl: 'a.jpg', furnitureList: [sofa] }]));
    await act(async () => { fireEvent.click(button('소파 수량 늘리기')); });
    expect(patch).toHaveBeenCalledWith('/api/v1/estimates/7/furniture', { furnitureId: 11, quantity: 2 });
    expect(latest.analysisResult.data.images[0].furnitureList[0].quantity).toBe(2);
  });

  it('서버가 수량 변경을 거절하면 알리고 수량을 그대로 둔다', async () => {
    patch.mockResolvedValue({ data: { code: 'ESTIMATE-001' } });
    show(estimate([{ imageUrl: 'a.jpg', furnitureList: [sofa] }]));
    await act(async () => { fireEvent.click(button('소파 수량 늘리기')); });
    expect(screen.getByRole('alert').textContent).toBe('수량을 변경하지 못했어요. 다시 시도해 주세요.');
    expect(latest.analysisResult.data.images[0].furnitureList[0].quantity).toBe(1);
  });

  it('전체 목록에서는 여러 사진의 짐을 한 목록으로 보여 준다', () => {
    show(estimate([{ imageUrl: 'a.jpg', furnitureList: [sofa] }, { imageUrl: 'b.jpg', furnitureList: [lamp] }]));
    expect(screen.queryByRole('button', { name: '조명 수량 늘리기' })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: '전체 목록' }));
    expect(button('소파 수량 늘리기')).toBeTruthy();
    expect(screen.queryByRole('button', { name: '조명 수량 늘리기' })).toBeNull();
    fireEvent.click(button('조명·장식, 1종 · 1개'));
    expect(button('조명 수량 늘리기')).toBeTruthy();
    fireEvent.click(button('조명·장식, 1종 · 1개'));
    expect(screen.queryByRole('button', { name: '조명 수량 늘리기' })).toBeNull();
  });

  it('전체 목록에서 박스를 추가하면 접어 둔 박스 묶음을 펼친다', () => {
    show(estimate([{ imageUrl: 'a.jpg', furnitureList: [sofa] }]));
    fireEvent.click(screen.getByRole('tab', { name: '전체 목록' }));
    fireEvent.click(button('추가'));
    fireEvent.click(button('박스, 1종 · 1개'));
    expect(screen.queryByRole('button', { name: '박스 수량 늘리기' })).toBeNull();
    fireEvent.click(button('추가'));
    expect(button('박스 수량 늘리기')).toBeTruthy();
  });

  it('추가를 누르면 지금 보는 사진에 박스를 넣는다', () => {
    show(estimate([{ imageUrl: 'a.jpg', furnitureList: [sofa] }]));
    fireEvent.click(button('추가'));
    expect(latest.analysisResult.data.images[0].furnitureList.map((e: any) => e.type ?? e.label)).toEqual(['SOFA', 'box']);
    expect(screen.getByText(/추가한 짐은 박스 단위로 계산해요/)).toBeTruthy();
  });

  it('짐을 모두 0개로 줄이면 다음으로 넘어갈 수 없다', async () => {
    show(estimate([{ imageUrl: 'a.jpg', furnitureList: [sofa] }]));
    await act(async () => { fireEvent.click(button('소파 수량 줄이기')); });
    expect(button('다음').hasAttribute('disabled') || button('다음').getAttribute('aria-disabled') === 'true').toBe(true);
  });

  it('트럭 견적을 확인한 뒤 계속하면 견적을 저장하고 이사 정보 입력으로 간다', async () => {
    show(estimate([{ imageUrl: 'a.jpg', furnitureList: [sofa, table] }]));
    fireEvent.click(button('다음'));
    expect(screen.getByText('분석 결과')).toBeTruthy();
    fireEvent.click(await screen.findByRole('button', { name: '저장하고 계속' }));
    expect(latest.loadPlan).toBeTruthy();
    expect(latest.truckInfo.quantity).toBeGreaterThan(0);
    expect(navigation.navigate).toHaveBeenCalledWith('UserSelect', { estimateId: 7 });
  });

  it('트럭을 확인하고 돌아오면 첫 사진과 그 사진의 짐을 보여 준다', async () => {
    show(estimate([{ imageUrl: 'a.jpg', furnitureList: [sofa] }, { imageUrl: 'b.jpg', furnitureList: [lamp] }]));
    const track = screen.getByRole('button', { name: '사진 2' }).parentElement!.previousElementSibling!;
    Object.defineProperty(track, 'scrollLeft', { value: 5000, configurable: true });
    fireEvent.scroll(track);
    expect(await screen.findByRole('button', { name: '조명 수량 늘리기' })).toBeTruthy();
    fireEvent.click(button('다음'));
    fireEvent.click(await screen.findByRole('button', { name: '수정' }));
    expect(button('소파 수량 늘리기')).toBeTruthy();
    expect(screen.queryByRole('button', { name: '조명 수량 늘리기' })).toBeNull();
  });

  it('닫기에서 작성을 끝내면 홈으로 돌아간다', () => {
    show(estimate([{ imageUrl: 'a.jpg', furnitureList: [sofa] }]));
    fireEvent.click(button('닫기'));
    expect(screen.getByText('견적 작성을 종료할까요?')).toBeTruthy();
    fireEvent.click(button('작성 종료'));
    expect(navigation.popTo).toHaveBeenCalledWith('Main');
  });
});
