import { describe, expect, it } from '@jest/globals';
import type { PartnerProfileResponse } from '../../../types/partner';
import { formatBusinessNumber, isBusinessNumber, isFilled, startForm, toRequest } from '../partnerForm';

const saved: PartnerProfileResponse = {
  id: 1, userId: 2, companyName: '한결익스프레스', representativeName: '김한결',
  businessRegistrationNumber: '123-45-67890', businessAddress: '서울 강남구 테헤란로 123', contactPhone: '010-1234-5678',
  introduction: null, businessRegistrationImageUrl: 'https://example.com/license.jpg', movingScales: ['FAMILY'],
  serviceInfo: {
    regions: ['BUSAN'], oneTonTruckCount: 3, twoPointFiveTonTruckCount: 0, fiveTonTruckCount: 0,
    availableDays: ['MONDAY', 'SATURDAY'],
  },
  approvalStatus: 'PENDING', rejectionReason: null, createdDate: '2026-12-01T00:00:00',
};

describe('파트너 신청 양식', () => {
  it('건드리지 않고 수정하면 저장된 지역, 대수, 요일, 규모는 그대로 보내고 임시 휴무일은 보내지 않는다', () => {
    const fromServer = { ...saved.serviceInfo!, closedDates: ['2027-01-01'] };
    const request = toRequest(startForm({ ...saved, serviceInfo: fromServer }, '소형 이사'));
    expect(request.movingScales).toEqual(['FAMILY']);
    expect(request.serviceInfo).toEqual(saved.serviceInfo);
    expect(request.introduction).toBeUndefined();
  });

  it('새 신청은 앞 화면에서 고른 이사 규모를 담고 필수 항목을 채워야 보낼 수 있다', () => {
    const empty = startForm(undefined, '소형 이사');
    expect(empty.movingScales).toEqual(['SMALL']);
    expect(isFilled(empty)).toBe(false);
    const filled = startForm(saved);
    expect(isFilled(filled)).toBe(true);
    expect(isFilled({ ...filled, contactPhone: '  ' })).toBe(false);
    expect(isFilled({ ...filled, imageUrl: '' })).toBe(false);
    expect(isFilled({ ...filled, serviceInfo: { ...filled.serviceInfo, regions: [] } })).toBe(false);
    expect(isFilled({ ...filled, serviceInfo: { ...filled.serviceInfo, oneTonTruckCount: 0 } })).toBe(false);
    expect(isFilled({ ...filled, serviceInfo: { ...filled.serviceInfo, availableDays: [] } })).toBe(false);
  });

  it('이사 규모와 영업 정보가 없는 예전 신청도 양식을 열 수 있다', () => {
    const form = startForm({ ...saved, movingScales: [], serviceInfo: null });
    expect(isFilled(form)).toBe(false);
    expect(toRequest(form).movingScales).toBeUndefined();
  });

  it('사업자등록번호에 붙임표를 넣고 자릿수를 확인한다', () => {
    expect(formatBusinessNumber('123')).toBe('123');
    expect(formatBusinessNumber('1234')).toBe('123-4');
    expect(formatBusinessNumber('123456789012')).toBe('123-45-67890');
    expect(isBusinessNumber('123-45-67890')).toBe(true);
    expect(isBusinessNumber('123-45-678')).toBe(false);
  });
});
