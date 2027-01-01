export type PartnerApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type MovingScale = 'SMALL' | 'FAMILY';
export type ServiceRegion =
  | 'SEOUL' | 'BUSAN' | 'DAEGU' | 'INCHEON' | 'GWANGJU' | 'DAEJEON' | 'ULSAN' | 'SEJONG' | 'GYEONGGI'
  | 'GANGWON' | 'CHUNGBUK' | 'CHUNGNAM' | 'JEONBUK' | 'JEONNAM' | 'GYEONGBUK' | 'GYEONGNAM' | 'JEJU';

export type DayOfWeek = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';

export interface PartnerServiceInfo {
  regions: ServiceRegion[];
  oneTonTruckCount: number;
  twoPointFiveTonTruckCount: number;
  fiveTonTruckCount: number;
  /** 이사하는 요일. 빠진 요일은 매주 쉰다. */
  availableDays: DayOfWeek[];
}

export interface PartnerProfileResponse {
  id: number;
  userId: number;
  companyName: string;
  representativeName: string;
  businessRegistrationNumber: string;
  businessAddress: string;
  contactPhone: string;
  introduction: string | null;
  businessRegistrationImageUrl: string;
  movingScales: MovingScale[];
  serviceInfo: PartnerServiceInfo | null;
  approvalStatus: PartnerApprovalStatus;
  rejectionReason: string | null;
  createdDate: string;
}

export interface PartnerApplicationRequest {
  companyName: string;
  representativeName: string;
  businessRegistrationNumber: string;
  businessAddress: string;
  contactPhone: string;
  introduction?: string;
  businessRegistrationImageUrl: string;
  movingScales?: MovingScale[];
  serviceInfo: PartnerServiceInfo;
}
