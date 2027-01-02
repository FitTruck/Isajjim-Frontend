import { describe, expect, it, jest } from '@jest/globals';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import InventoryList from '../InventoryList';
import { Row } from '../../../domain/inventory/inventory';

jest.mock('react-native', () => jest.requireActual<any>('react-native-web/dist/cjs'));
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('../../../../assets/figma/997e17af549319ce.svg', () => 1);
jest.mock('../../../../assets/figma/d06dfed5c40ab910.svg', () => 1);

const row = {
  number: 1, name: '소파', quantity: 1,
  entries: [{ furnitureId: 1, label: 'SOFA', type: 'SOFA', quantity: 1 }],
} as unknown as Row;

const buttons = (busy: boolean) => {
  const html = renderToStaticMarkup(
    <InventoryList rows={[row]} selected={null} onSelect={() => {}} onChange={() => {}} busy={busy} />
  );
  return html.match(/<[^>]*aria-label="소파 수량[^>]*>/g);
};

describe('InventoryList', () => {
  it('수량을 저장하는 동안 버튼 모양이 바뀌지 않는다', () => {
    expect(buttons(true)).toHaveLength(2);
    expect(buttons(true)).toEqual(buttons(false));
  });
});
