/**
 * @jest-environment jsdom
 */
import { beforeEach, expect, it, jest } from '@jest/globals';
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { mockNavigation, mockScreenEnvironment, Navigation } from '../../testing/screen';

let navigation: Navigation;
const button = (name: string) => screen.getByRole('button', { name });
const input = () => screen.getByLabelText('메시지 입력') as HTMLTextAreaElement;

beforeEach(async () => {
  jest.resetModules();
  navigation = mockNavigation();
  mockScreenEnvironment(navigation);
  const InquiryPage = require('../InquiryPage').default;
  render(<InquiryPage navigation={navigation} route={{ key: 'Inquiry', name: 'Inquiry' }} />);
  await act(async () => {});
});

it('접수할 수 없는 문의는 안내한 뒤에도 쓰던 글을 남긴다', () => {
  fireEvent.change(input(), { target: { value: '환불은 언제 되나요?' } });
  fireEvent.click(button('메시지 보내기'));
  expect(screen.getByText('문의 접수를 준비하고 있어요')).toBeTruthy();
  fireEvent.click(button('채팅 열기'));
  expect(navigation.navigate).toHaveBeenCalledWith('MyChat');
  expect(input().value).toBe('환불은 언제 되나요?');
});

it('빈칸만 쓰면 보내기 대신 음성 입력 안내를 보여 준다', () => {
  fireEvent.change(input(), { target: { value: '  ' } });
  expect(screen.queryByRole('button', { name: '메시지 보내기' })).toBeNull();
  fireEvent.click(button('음성 입력 안내'));
  expect(screen.getByText(/음성 입력을 선택해 주세요/)).toBeTruthy();
});

it('사진도 아직 보낼 수 없다고 안내한다', () => {
  fireEvent.click(button('사진 보내기'));
  expect(screen.getByText('문의 접수를 준비하고 있어요')).toBeTruthy();
});
