import { describe, expect, it, jest } from '@jest/globals';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { truckEstimate, type Entry } from '../../../domain/inventory/inventory';
import TransportSummary from '../components/TransportSummary';

jest.mock('react-native', () => jest.requireActual('react-native-web/dist/cjs'));

const mirror = { furnitureId: 1, label: 'MIRROR', width: 600, depth: 40, height: 1850, quantity: 1 };

function summary(entries: Entry[], editable = false) {
  const estimate = truckEstimate(entries);
  return renderToStaticMarkup(<TransportSummary estimate={estimate} onChange={editable ? jest.fn() : undefined} />);
}

describe('자동 선택한 가구 방향 안내', () => {
  const sofa = { furnitureId: 1, label: 'SOFA', width: 2000, depth: 900, height: 850, quantity: 1 };
  const mattress = { furnitureId: 2, label: 'MATTRESS', width: 2000, depth: 1500, height: 250, quantity: 1 };

  it.each([true, false])('소파와 매트리스의 실제 방향과 고정 방법을 표시한다 (편집 가능 %s)', editable => {
    const html = summary([sofa, mattress], editable);
    expect(html).toContain('기본 방향 (자동) · 소파 1개');
    expect(html).toContain('매트리스 1개 · 긴 모서리로 세우기 (자동)');
    expect(html).toContain('눕혀 싣기로 고정');
    expect(html).not.toContain('세울 수 있다면');
    expect(summary([{ ...mattress, transportChoice: 'WHOLE' }], editable)).not.toContain('자동');
  });

  it('같은 책상을 여러 자세로 실을 때 바닥에 대는 모서리마다 개수를 표시한다', () => {
    const html = summary([
      { ...sofa, label: 'DESK', width: 1500, depth: 900, height: 800, quantity: 3 },
      { ...mattress, label: 'BED', width: 1000, depth: 1150, height: 1000, transportChoice: 'WHOLE' },
    ]);
    expect(html).toContain('상판의 긴 모서리로 세우기 1개');
    expect(html).toContain('상판의 짧은 모서리로 세우기 2개');
  });

  it('나눠 싣는 침대는 두 부분과 방향을 알리고, 통째로 고정해도 요약에 남긴다', () => {
    const bed = { ...mattress, label: 'BED', width: 1500, depth: 2000, height: 450 };
    expect(summary([bed])).toContain('침대 1개 · 매트리스와 프레임 나눠 싣기 · 매트리스 1개 · 프레임 1개 · 긴 모서리로 세우기');
    expect(summary([bed])).toContain('‘그대로 싣기’');
    const whole = summary([{ ...bed, transportChoice: 'WHOLE' }]);
    expect(whole).toContain('침대 1개 · 그대로 싣기');
    expect(whole).not.toContain('프레임');
  });

  it('세울 수 없는 크기는 실제로 적재한 것처럼 표시하지 않는다', () => {
    const html = summary([{ ...sofa, width: 6200 }]);
    expect(html).toContain('미배치 1개');
    expect(html).not.toContain('한쪽 끝으로 세우기');
    expect(html).not.toContain('기본 방향 (자동)');
  });
});

describe('거울을 세울 방향 안내', () => {
  it('거울을 들고 들어갈 때 필요한 통로와 후문 추정 여부를 함께 알린다', () => {
    const html = summary([mirror]);
    expect(html).toContain('한쪽에 40cm');
    expect(html).toContain('후문 크기는 추정');
    const rearDoors = { '1ton': { width: 152, height: 160 } };
    const estimate = truckEstimate([mirror], undefined, undefined, { rearDoors });
    expect(renderToStaticMarkup(<TransportSummary estimate={estimate} />)).not.toContain('후문 크기는 추정');
  });

  it('후문과 평행하게 놓은 TV에는 긴 짐 옆 통로가 필요하다고 표시하지 않는다', () => {
    const html = summary([
      { ...mirror, label: 'TV', width: 1500, depth: 110, height: 850 },
      { ...mirror, furnitureId: 2, label: 'BED', width: 1500, depth: 2000, height: 600, transportChoice: 'WHOLE' },
    ]);
    expect(html).toContain('옆 간격은 5cm');
    expect(html).not.toContain('한쪽에 40cm');
  });

  it.each([true, false])('분석 결과와 최종 확인 모두 실제로 세운 변을 보여 준다 (편집 가능 %s)', editable => {
    const html = summary([mirror], editable);
    expect(html).toContain('긴 변을 바닥에 대고 세우기 (자동)');
    expect(html).not.toContain('세울 수 있다면');
  });

  it('다른 규격의 거울이 함께 있으면 각 방향 옆에 원본 치수도 표시한다', () => {
    const html = summary([mirror, { ...mirror, furnitureId: 2, width: 700, height: 1200 }]);
    expect(html).toMatch(/60 × 4 × 185cm[^<]*자동/);
    expect(html).toMatch(/70 × 4 × 120cm[^<]*자동/);
  });

  it('같은 거울 두 장의 방향이 다르면 각 변에 해당하는 수량을 표시한다', () => {
    const html = summary([
      { ...mirror, width: 800, height: 1200, quantity: 2 },
      { furnitureId: 2, label: 'SOFA', width: 2630, depth: 1030, height: 850, quantity: 1 },
      { furnitureId: 3, label: 'PLANT', width: 600, depth: 500, height: 650, quantity: 1 },
    ]);
    expect(html).toMatch(/긴 변[^<]*1개/);
    expect(html).toMatch(/짧은 변[^<]*1개/);
  });

  it('명시적으로 높이를 고정한 경우와 눕힌 경우에는 자동 선택으로 표시하지 않는다', () => {
    const fixed = summary([{ ...mirror, transportChoice: 'WHOLE' }]);
    const flat = summary([{ ...mirror, transportChoice: 'FLAT_MIRROR' }]);
    expect(fixed).toContain('기본 방향으로 고정');
    expect(flat).toContain('보호 포장 후 바닥에 눕혀 싣기');
    expect(fixed + flat).not.toContain('자동');
  });
});
