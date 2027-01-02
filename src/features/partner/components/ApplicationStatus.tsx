import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { PartnerApprovalStatus, PartnerProfileResponse } from '../../../domain/partner/partner';
import { ActionSheet } from '../../../shared/ui/AccountUI';
import { Card, GrayButton, InfoRow, TextButton } from '../../../widgets/app-shell/Cards';
import { PrimaryButton } from '../../../widgets/app-shell/MobileUI';
import { font } from '../../../shared/theme/typography';
import { PartnerScreen } from './PartnerScreen';
import { dayText, regionText, scaleText, truckText } from '../lib/serviceInfo';

const pages: Record<PartnerApprovalStatus, { title: string; description: string; card: string; edit: string; leave: string }> = {
  PENDING: {
    title: '신청 내용을\n확인하고 있어요', description: '승인되면 알림으로 알려드려요',
    card: '신청 내용', edit: '신청 내용 수정하기', leave: '신청 취소하기',
  },
  REJECTED: {
    title: '신청이\n반려됐어요', description: '내용을 고쳐서 다시 신청할 수 있어요',
    card: '신청 내용', edit: '고쳐서 다시 신청하기', leave: '신청 취소하기',
  },
  APPROVED: {
    title: '파트너로\n활동하고 있어요', description: '등록한 업체 정보를 확인할 수 있어요',
    card: '업체 정보', edit: '업체 정보 수정하기', leave: '파트너 탈퇴하기',
  },
};

function rowsOf({ serviceInfo, movingScales, ...application }: PartnerProfileResponse) {
  const rows = [
    ['업체명', application.companyName],
    ['대표자명', application.representativeName],
    ['사업자등록번호', application.businessRegistrationNumber],
    ['이사 규모', scaleText(movingScales)],
    ['활동 지역', serviceInfo ? regionText(serviceInfo.regions) : ''],
    ['보유 트럭', serviceInfo ? truckText(serviceInfo) : ''],
    ['가능한 날짜', serviceInfo ? dayText(serviceInfo.availableDays) : ''],
  ];
  if (application.approvalStatus !== 'APPROVED') return rows;
  return [
    ...rows, ['사업장 주소', application.businessAddress], ['연락처', application.contactPhone],
    ...(application.introduction ? [['업체 소개', application.introduction]] : []),
  ];
}

interface Props {
  application: PartnerProfileResponse;
  onEdit: () => void;
  onLeave: () => Promise<void>;
}

export function ApplicationStatus({ application, onEdit, onLeave }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const { approvalStatus, rejectionReason } = application;
  const page = pages[approvalStatus];
  const approved = approvalStatus === 'APPROVED';

  const leave = async () => {
    setLeaving(true);
    await onLeave();
    setLeaving(false);
    setConfirming(false);
  };

  return (
    <>
      <PartnerScreen title={page.title} description={page.description} footer={(
        <>
          {approvalStatus === 'REJECTED'
            ? <PrimaryButton label={page.edit} onPress={onEdit} />
            : <GrayButton label={page.edit} onPress={onEdit} />}
          <TextButton label={page.leave} onPress={() => setConfirming(true)} />
        </>
      )}>
        {approvalStatus === 'REJECTED' && !!rejectionReason && (
          <View style={styles.reason}>
            <Text style={font(16, 22, 'SemiBold')}>반려된 이유</Text>
            <Text style={font(15, 22, 'Regular', '#666')}>{rejectionReason}</Text>
          </View>
        )}
        <View style={styles.outline}>
          <Card title={page.card}>
            {rowsOf(application).map(([label, value]) => <InfoRow key={label} label={label} value={value || '입력 필요'} />)}
          </Card>
        </View>
      </PartnerScreen>
      {confirming && (
        <ActionSheet
          title={approved ? '파트너를 탈퇴할까요?' : '신청을 취소할까요?'}
          description={approved ? '파트너 자격과 업체 정보가 모두 삭제돼요' : '신청한 내용이 모두 삭제돼요'}
          confirm={approved ? '탈퇴하기' : '신청 취소'} cancel="닫기" destructive busy={leaving}
          onClose={() => setConfirming(false)} onConfirm={leave}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  reason: { paddingVertical: 14, paddingHorizontal: 16, gap: 4, borderRadius: 20, backgroundColor: '#F6F6F6' },
  outline: { borderWidth: 1, borderColor: '#EEE', borderRadius: 20 },
});
