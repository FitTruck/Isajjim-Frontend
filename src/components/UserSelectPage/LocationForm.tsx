import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { MoveLocation } from './moveDetails';
import { Chip, Field } from './MoveControls';

const buildings = {
  APARTMENT: '아파트', VILLA: '빌라 · 다세대', OFFICETEL: '오피스텔', HOUSE: '단독 · 다가구', COMMERCIAL: '기타',
};
const rooms = {
  STUDIO: '원룸', ONE_AND_HALF: '1.5룸', TWO_ROOM: '2룸', THREE_ROOM: '3룸', FOUR_ROOM: '4룸', FIVE_PLUS: '5룸 이상',
};
const areaGroups: Record<string, Record<string, string>> = {
  '10평 미만': { UNDER_10: '10평 미만' },
  '10~19평': { BETWEEN_10_15: '10~14평', BETWEEN_15_20: '15~19평' },
  '20~29평': { BETWEEN_20_25: '20~24평', BETWEEN_25_30: '25~29평' },
  '30~39평': { BETWEEN_30_40: '30~39평' },
  '40평 이상': { BETWEEN_40_50: '40~49평', OVER_50: '50평 이상' },
  '잘 모르겠어요': {},
};
const ladderOptions = { REQUIRED: '필요해요', NOT_REQUIRED: '필요 없어요', NEED_CONFIRM: '잘 모르겠어요' };

function Question({ title, hint, children }: {
  title: string; hint?: string; children: React.ReactNode;
}) {
  return (
    <View style={styles.question}>
      <View style={styles.lines}>
        <Text style={styles.questionText}>{title}</Text>
        {!!hint && <Text style={styles.hint}>{hint}</Text>}
      </View>
      {children}
    </View>
  );
}

function Choices({ options, value, onChange }: {
  options: Record<string, string>; value?: string | null; onChange: (value: string) => void;
}) {
  return (
    <View style={styles.chips}>
      {Object.entries(options).map(([key, label]) => (
        <Chip key={key} label={label} selected={key === value} onPress={() => onChange(key)} />
      ))}
    </View>
  );
}

function Availability({ title, yesLabel, value, unknown, onChange }: {
  title: string; yesLabel: string; value: boolean | null; unknown?: boolean;
  onChange: (value: boolean | null, unknown: boolean) => void;
}) {
  const unsure = value == null && !!unknown;
  return (
    <Question title={title}>
      <Choices
        options={{ yes: yesLabel, no: '불가능', unknown: '잘 모르겠어요' }}
        value={value == null ? (unsure ? 'unknown' : null) : value ? 'yes' : 'no'}
        onChange={choice => onChange(choice === 'unknown' ? null : choice === 'yes', choice === 'unknown')}
      />
      {unsure && <Text style={styles.hint}>업체에는 ‘불가능’으로 접수돼요. 건물 관리실에 확인한 뒤 바꿔 주세요.</Text>}
    </Question>
  );
}

interface Props {
  value: MoveLocation;
  arrival: boolean;
  onChange: (changes: Partial<MoveLocation>) => void;
  onEditAddress: () => void;
}

export default function LocationForm({ value, arrival, onChange, onEditAddress }: Props) {
  const [area, setArea] = useState(() => Object.keys(areaGroups).find(
    label => value.roomSize && value.roomSize in areaGroups[label],
  ));
  const [underground, setUnderground] = useState(value.floor === 'SEMI_BASEMENT');
  const floor = value.floorNumber ?? value.floor?.match(/\d+/)?.[0] ?? '';
  const areaOptions = area && areaGroups[area];

  const changeFloor = (text: string, belowGround: boolean) => {
    const number = text.replace(/\D/g, '').replace(/^0+/, '');
    setUnderground(belowGround);
    onChange({
      floorNumber: number,
      floor: !number ? null : belowGround ? 'SEMI_BASEMENT' : +number >= 30 ? 'FL_30_OR_MORE' : `FL_${number}`,
    });
  };

  return (
    <ScrollView
      contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets showsVerticalScrollIndicator={false}
    >
      <View style={styles.address}>
        <Pressable accessibilityLabel="주소 다시 검색" accessibilityRole="button" onPress={onEditAddress} style={styles.lines}>
          <Text style={styles.title}>{value.address}</Text>
          {!!value.alternateAddress && <Text style={styles.alias}>{value.alternateAddress}</Text>}
        </Pressable>
        <Field
          placeholder="건물명, 동/호수 등 상세주소" value={value.detailAddress || ''}
          maxLength={150} onChangeText={detailAddress => onChange({ detailAddress })}
          returnKeyType="done"
        />
        {!!value.buildingType && !value.detailAddress?.trim() && (
          <Text style={styles.hint}>상세주소가 없는 건물은 ‘없음’을 입력해 주세요.</Text>
        )}
      </View>
      <View style={styles.block}>
        <Text style={styles.title}>건물 정보</Text>
        <Question title={arrival ? '어떤 건물로 이사하시나요?' : '어떤 건물에서 이사하시나요?'}>
          <Choices options={buildings} value={value.buildingType} onChange={buildingType => onChange({ buildingType })} />
          {value.buildingType === 'COMMERCIAL' && <Text style={styles.hint}>기타는 상가·사무실로 접수돼요.</Text>}
        </Question>
        <Question title="집은 몇 평 정도인가요?">
          <View style={styles.chips}>
            {Object.entries(areaGroups).map(([label, options]) => (
              <Chip key={label} label={label} selected={area === label} onPress={() => {
                setArea(label);
                const sizes = Object.keys(options);
                onChange({ roomSize: sizes.length === 1 ? sizes[0] : null });
              }} />
            ))}
          </View>
          {!!areaOptions && Object.keys(areaOptions).length > 1 && (
            <Choices options={areaOptions} value={value.roomSize} onChange={roomSize => onChange({ roomSize })} />
          )}
          {area === '잘 모르겠어요' && <Text style={styles.hint}>계약서의 전용면적(㎡)을 3.3으로 나눈 평수와 가까운 값을 선택해 주세요.</Text>}
        </Question>
        <Question title="몇 층에서 짐을 옮기나요?">
          <View style={styles.segment}>
            {['지상', '지하'].map((label, index) => {
              const active = underground === (index === 1);
              return (
                <Pressable key={label} style={[styles.floorTab, active && styles.activeTab]}
                  accessibilityRole="button" accessibilityState={{ selected: active }}
                  onPress={() => changeFloor(floor, index === 1)}
                >
                  <Text style={[styles.floorText, active && styles.selectedFloorText]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Field
            placeholder="층수 입력" suffix="층" keyboardType="number-pad" value={floor}
            maxLength={3} onChangeText={text => changeFloor(text, underground)}
          />
          {(underground || +floor >= 30) && (
            <Text style={styles.hint}>
              {underground ? '지하는 반지하로' : '30층부터는 30층 이상으로'} 접수돼요. 정확한 층은 상세주소에 적어주세요.
            </Text>
          )}
        </Question>
        <Question title="방 구조를 선택해 주세요">
          <Choices options={rooms} value={value.roomType} onChange={roomType => onChange({ roomType })} />
        </Question>
      </View>
      <View style={styles.block}>
        <Text style={styles.title}>이사 환경</Text>
        <Availability title="엘리베이터로 짐을 옮길 수 있나요?" yesLabel="가능"
          value={value.elevator} unknown={value.elevatorUnknown}
          onChange={(elevator, elevatorUnknown) => onChange({ elevator, elevatorUnknown })} />
        <Question title="사다리차가 필요한가요?">
          <Choices options={ladderOptions} value={value.ladderTruck} onChange={ladderTruck => onChange({ ladderTruck })} />
        </Question>
        <Availability title="이삿짐 차량이 건물 앞에 정차할 수 있나요?" yesLabel="건물 앞 가능"
          value={value.parking} unknown={value.parkingUnknown}
          onChange={(parking, parkingUnknown) => onChange({ parking, parkingUnknown })} />
        <Question title="[선택] 추가로 계단을 이용해야 하나요?" hint="해당하는 곳을 모두 선택해주세요">
          <View style={styles.chips}>
            <Chip label="건물 입구 계단" selected={!!value.groundStair} onPress={() => onChange({ groundStair: !value.groundStair })} />
            <Chip label="실내 계단 (복층)" selected={!!value.duplex} onPress={() => onChange({ duplex: !value.duplex })} />
          </View>
        </Question>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  form: { padding: 16, gap: 32 },
  address: { gap: 16 },
  lines: { gap: 4 },
  title: { fontFamily: 'Pretendard-SemiBold', fontSize: 22, lineHeight: 30, letterSpacing: -0.22 },
  alias: { fontFamily: 'Pretendard-Regular', fontSize: 17, lineHeight: 24, color: '#444', letterSpacing: -0.17 },
  block: { gap: 24 },
  question: { gap: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  questionText: { fontFamily: 'Pretendard-Medium', fontSize: 16, lineHeight: 22, letterSpacing: -0.16 },
  hint: { fontFamily: 'Pretendard-Regular', fontSize: 13, color: '#666', lineHeight: 18, letterSpacing: -0.13 },
  segment: { flexDirection: 'row', padding: 2, backgroundColor: '#eee', borderRadius: 12 },
  floorTab: { flex: 1, padding: 8, borderRadius: 10, alignItems: 'center' },
  activeTab: { backgroundColor: '#fff' },
  floorText: { fontFamily: 'Pretendard-Medium', color: '#444', fontSize: 16, lineHeight: 24 },
  selectedFloorText: { fontFamily: 'Pretendard-SemiBold', color: '#000' },
});
