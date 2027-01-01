import React, { ReactNode, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import type { PartnerApplicationRequest, PartnerProfileResponse } from '../../types/partner';
import { TextButton } from '../common/Cards';
import { PrimaryButton } from '../common/MobileUI';
import { font } from '../common/typography';
import { Chip, Field } from '../UserSelectPage/MoveControls';
import { formatBusinessNumber, isBusinessNumber, isFilled, startForm, toRequest, type PartnerForm } from './partnerForm';
import { PartnerScreen } from './PartnerScreen';
import { RegistrationPhoto } from './RegistrationPhoto';
import { dayChips, isChipOn, isDayOff, regionChips, toggleChip, toggleDayOff, toggleTruck, truckChips, type ServiceType } from './serviceInfo';

type TextKey = 'companyName' | 'representativeName' | 'businessRegistrationNumber' | 'businessAddress' | 'contactPhone';
const inputs: { key: TextKey; label: string; placeholder: string; keyboardType?: 'number-pad' | 'phone-pad' }[] = [
  { key: 'companyName', label: '업체명', placeholder: '이사찜 이사' },
  { key: 'representativeName', label: '대표자명', placeholder: '홍길동' },
  { key: 'businessRegistrationNumber', label: '사업자등록번호', placeholder: '123-45-67890', keyboardType: 'number-pad' },
  { key: 'businessAddress', label: '사업장 주소', placeholder: '서울 강남구 테헤란로 123' },
  { key: 'contactPhone', label: '연락처', placeholder: '010-1234-5678', keyboardType: 'phone-pad' },
];

function Question({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.question}>
      <Text style={font(17, 24, 'Medium')}>{label}</Text>
      {children}
    </View>
  );
}

function submitLabel(saved?: PartnerProfileResponse) {
  if (!saved) return '신청하기';
  return saved.approvalStatus === 'REJECTED' ? '다시 신청하기' : '수정 완료';
}

interface Props {
  saved?: PartnerProfileResponse;
  serviceType?: ServiceType;
  onSubmit: (request: PartnerApplicationRequest) => Promise<void>;
  onCancel: () => void;
  onError: (message: string) => void;
}

export function ApplicationForm({ saved, serviceType, onSubmit, onCancel, onError }: Props) {
  const [form, setForm] = useState(() => startForm(saved, serviceType));
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { serviceInfo } = form;
  const change = (patch: Partial<PartnerForm>) => setForm(prev => ({ ...prev, ...patch }));
  const changeService = (patch: Partial<PartnerForm['serviceInfo']>) =>
    setForm(prev => ({ ...prev, serviceInfo: { ...prev.serviceInfo, ...patch } }));

  const submit = async () => {
    if (!isBusinessNumber(form.businessRegistrationNumber)) {
      onError('사업자등록번호 10자리를 확인해 주세요.');
      return;
    }
    setSubmitting(true);
    await onSubmit(toRequest(form));
    setSubmitting(false);
  };

  return (
    <PartnerScreen title={'업체 정보를\n입력해 주세요'} description="입력한 정보를 보고 맞는 고객을 연결해 드려요" footer={(
      <>
        <PrimaryButton label={submitting ? '보내는 중…' : submitLabel(saved)} onPress={submit}
          disabled={submitting || uploading || !isFilled(form)} />
        {saved && <TextButton label="수정 취소" onPress={onCancel} disabled={submitting} />}
      </>
    )}>
      <View style={styles.form}>
        <Text style={font(22, 30, 'SemiBold')}>기본 정보</Text>
        {inputs.map(({ key, label, ...props }) => (
          <Question key={key} label={label}>
            <Field {...props} value={form[key]} editable={!submitting} accessibilityLabel={label} maxLength={255}
              onChangeText={text => change({ [key]: key === 'businessRegistrationNumber' ? formatBusinessNumber(text) : text })} />
          </Question>
        ))}
        <Question label="사업자등록증">
          <RegistrationPhoto url={form.imageUrl} disabled={submitting} onUploading={setUploading}
            onChange={imageUrl => change({ imageUrl })} onError={onError} />
        </Question>

        <Text style={font(22, 30, 'SemiBold')}>이사 정보</Text>
        <Question label="어느 지역에서 활동하나요?">
          <View style={styles.chips}>
            {regionChips.map(chip => (
              <Chip key={chip.label} label={chip.label} disabled={submitting} selected={isChipOn(serviceInfo.regions, chip)}
                onPress={() => changeService({ regions: toggleChip(serviceInfo.regions, chip) })} />
            ))}
          </View>
        </Question>
        <Question label="어떤 트럭을 갖고 있나요?">
          <View style={styles.chips}>
            {truckChips.map(({ label, key }) => (
              <Chip key={key} label={label} disabled={submitting} selected={serviceInfo[key] > 0}
                onPress={() => changeService(toggleTruck(serviceInfo, key, saved?.serviceInfo))} />
            ))}
          </View>
        </Question>
        <Question label="[선택] 매주 쉬는 요일이 있나요?">
          <View style={styles.chips}>
            {dayChips.map(({ label, value }) => (
              <Chip key={value} label={label} disabled={submitting} selected={isDayOff(serviceInfo, value)}
                onPress={() => changeService(toggleDayOff(serviceInfo, value))} />
            ))}
          </View>
          {!serviceInfo.availableDays.length && (
            <Text accessibilityLiveRegion="polite" style={font(15, 22, 'Regular', '#666')}>이사하는 요일이 하루는 있어야 해요</Text>
          )}
        </Question>
        <Question label="[선택] 업체를 소개해 주세요">
          <Field value={form.introduction} onChangeText={introduction => change({ introduction })} editable={!submitting}
            placeholder="예) 포장이사 경력 10년이에요" accessibilityLabel="업체 소개" maxLength={4000}
            multiline numberOfLines={Platform.OS === 'web' ? 1 : undefined} style={styles.introduction} />
        </Question>
      </View>
    </PartnerScreen>
  );
}

const styles = StyleSheet.create({
  form: { gap: 24, paddingTop: 8 },
  question: { gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  introduction: {
    ...font(17, 24), flex: 1, minWidth: 0, minHeight: 46, maxHeight: 180, padding: 0, paddingVertical: 11,
    outlineWidth: 0, outlineStyle: 'solid', outlineColor: 'transparent',
  },
});
