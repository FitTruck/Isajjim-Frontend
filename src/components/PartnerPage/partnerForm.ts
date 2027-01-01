import type { MovingScale, PartnerApplicationRequest, PartnerProfileResponse, PartnerServiceInfo } from '../../types/partner';
import { emptyServiceInfo, hasTruck, scaleOf, type ServiceType } from './serviceInfo';

export interface PartnerForm {
  companyName: string;
  representativeName: string;
  businessRegistrationNumber: string;
  businessAddress: string;
  contactPhone: string;
  introduction: string;
  imageUrl: string;
  movingScales: MovingScale[];
  serviceInfo: PartnerServiceInfo;
}

/** 저장된 신청이 있으면 그 값으로, 없으면 빈 양식으로 시작한다. */
export function startForm(saved?: PartnerProfileResponse, serviceType?: ServiceType): PartnerForm {
  return {
    companyName: saved?.companyName ?? '',
    representativeName: saved?.representativeName ?? '',
    businessRegistrationNumber: saved?.businessRegistrationNumber ?? '',
    businessAddress: saved?.businessAddress ?? '',
    contactPhone: saved?.contactPhone ?? '',
    introduction: saved?.introduction ?? '',
    imageUrl: saved?.businessRegistrationImageUrl ?? '',
    movingScales: saved?.movingScales.length ? saved.movingScales : serviceType ? [scaleOf(serviceType)] : [],
    serviceInfo: saved?.serviceInfo ?? emptyServiceInfo,
  };
}

export function formatBusinessNumber(raw: string) {
  const digits = raw.replace(/\D/g, '').slice(0, 10);
  return [digits.slice(0, 3), digits.slice(3, 5), digits.slice(5)].filter(Boolean).join('-');
}

export const isBusinessNumber = (value: string) => /^\d{3}-\d{2}-\d{5}$/.test(value);

/** 필수 항목을 모두 채웠는지 확인한다. 소개는 선택 항목이다. */
export function isFilled({ serviceInfo, ...form }: PartnerForm) {
  const required = [
    form.companyName, form.representativeName, form.businessRegistrationNumber,
    form.businessAddress, form.contactPhone, form.imageUrl,
  ];
  return required.every(value => value.trim())
    && serviceInfo.regions.length > 0 && hasTruck(serviceInfo) && serviceInfo.availableDays.length > 0;
}

export function toRequest(form: PartnerForm): PartnerApplicationRequest {
  const { regions, oneTonTruckCount, twoPointFiveTonTruckCount, fiveTonTruckCount, availableDays } = form.serviceInfo;
  return {
    companyName: form.companyName.trim(),
    representativeName: form.representativeName.trim(),
    businessRegistrationNumber: form.businessRegistrationNumber,
    businessAddress: form.businessAddress.trim(),
    contactPhone: form.contactPhone.trim(),
    introduction: form.introduction.trim() || undefined,
    businessRegistrationImageUrl: form.imageUrl,
    // 빈 목록은 서버가 거절한다. 보내지 않으면 저장된 이사 규모가 유지된다.
    movingScales: form.movingScales.length ? form.movingScales : undefined,
    // 임시 휴무일은 업체 앱에서만 바꾼다. 보내지 않으면 서버에 저장된 값이 남는다.
    serviceInfo: { regions, oneTonTruckCount, twoPointFiveTonTruckCount, fiveTonTruckCount, availableDays },
  };
}
