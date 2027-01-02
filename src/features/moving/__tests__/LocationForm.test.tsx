/** @jest-environment jsdom */
import { afterEach, beforeEach, expect, it, jest } from '@jest/globals';
import React, { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { mockScreenEnvironment } from '../../../testing/screen';
import { emptyLocation, hasLocation, type MoveLocation } from '../../../domain/moving/moveDetails';

let current: MoveLocation;
let LocationForm: typeof import('../components/LocationForm').default;

function Form({ initial }: { initial: MoveLocation }) {
  const [value, setValue] = useState(initial);
  current = value;
  return (
    <LocationForm
      value={value}
      arrival={false}
      onEditAddress={() => {}}
      onChange={changes => setValue(previous => ({ ...previous, ...changes }))}
    />
  );
}

const unknownChips = () => screen.getAllByRole('button', { name: '잘 모르겠어요' });
const hints = () => screen.queryAllByText(/몰라도 다음으로 넘어갈 수 있어요|건물 관리실에 가능 여부를/).length;

beforeEach(() => {
  jest.resetModules();
  mockScreenEnvironment();
  LocationForm = require('../components/LocationForm').default;
});
afterEach(() => {
  cleanup();
  jest.restoreAllMocks();
});

it('평수와 이사 환경을 모두 모른다고 답해도 다음으로 넘어갈 수 있고, 다시 열어도 답이 남아 있다', () => {
  const answered = {
    ...emptyLocation,
    address: '테스트로 1',
    detailAddress: '101호',
    buildingType: 'APARTMENT',
    floor: 'FL_1',
    roomType: 'STUDIO',
  };
  const { unmount } = render(<Form initial={answered} />);
  expect(unknownChips()).toHaveLength(4);
  expect(hasLocation(current)).toBe(false);
  expect(hints()).toBe(0);

  unknownChips().forEach(chip => fireEvent.click(chip));
  expect(current).toMatchObject({ roomSize: null, elevator: null, ladderTruck: 'NEED_CONFIRM', parking: null });
  expect(hasLocation(current)).toBe(true);
  unmount();

  render(<Form initial={current} />);
  expect(hints()).toBe(3);

  // 세부 평수를 고르지 않았으면 아직 답한 것이 아니다.
  fireEvent.click(screen.getByRole('button', { name: '10~19평' }));
  expect(hasLocation(current)).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: '15~19평' }));
  expect(hasLocation(current)).toBe(true);
});
