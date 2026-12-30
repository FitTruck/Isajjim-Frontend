/**
 * @jest-environment jsdom
 */
import { describe, expect, it, jest } from '@jest/globals';
import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { mockScreenEnvironment } from '../../../testing/screen';
import type { MoveLocation } from '../moveDetails';

let latest: MoveLocation;

function show(location: Partial<MoveLocation> = {}) {
  jest.resetModules();
  mockScreenEnvironment();
  const LocationForm = require('../LocationForm').default;
  const { emptyLocation } = require('../moveDetails');
  function Form() {
    const [value, setValue] = useState<MoveLocation>({ ...emptyLocation, address: '역삼로 1', ...location });
    latest = value;
    return (
      <LocationForm
        value={value}
        arrival={false}
        onEditAddress={() => {}}
        onChange={(changes: Partial<MoveLocation>) => setValue(prev => ({ ...prev, ...changes }))}
      />
    );
  }
  return render(<Form />);
}

const hints = () => screen.queryAllByText(/‘불가능’으로 접수돼요/).length;

describe('이사 환경', () => {
  it('잘 모르겠어요를 고르면 모르는 항목으로 남기고 어떻게 접수되는지 알린다', () => {
    show({ ladderTruck: 'NOT_REQUIRED' });
    // 평수, 엘리베이터, 사다리차, 정차 순서로 놓인다.
    const [, elevator, , parking] = screen.getAllByRole('button', { name: '잘 모르겠어요' });
    fireEvent.click(elevator);
    fireEvent.click(parking);
    expect(latest).toMatchObject({ elevator: null, elevatorUnknown: true, parking: null, parkingUnknown: true });
    expect(hints()).toBe(2);
  });

  it('화면에 다시 들어와도 고른 답이 남고, 다른 답을 고르면 바뀐다', () => {
    show({ elevatorUnknown: true });
    expect(hints()).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: '가능' }));
    expect(latest).toMatchObject({ elevator: true, elevatorUnknown: false });
    expect(hints()).toBe(0);
  });
});
