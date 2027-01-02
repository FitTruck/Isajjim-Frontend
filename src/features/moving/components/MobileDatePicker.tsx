import React, { memo, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import KoreanLunarCalendar from 'korean-lunar-calendar';
import { getKoreanHolidays } from '../../../domain/moving/holidays';
import { Chip } from '../../../shared/ui/MoveControls';
import { dateKey, isAvailable, timeSlots } from '../../../domain/moving/moveDetails';

const week = ['일', '월', '화', '수', '목', '금', '토'];
const luckyDays = new Set([9, 10, 19, 20, 29, 30]);

interface Props {
  value: string | null;
  times: string[];
  onSelect: (date: string | null, times: string[]) => void;
}

function calendarDays(year: number, month: number) {
  const holidays = getKoreanHolidays(year);
  const start = new Date(year, month, 1).getDay();
  const count = new Date(year, month + 1, 0).getDate();
  const lunar = new KoreanLunarCalendar();
  return Array.from({ length: start + count }, (_, index) => {
    if (index < start) return null;
    const day = index - start + 1;
    const date = dateKey(new Date(year, month, day));
    const lucky = lunar.setSolarDate(year, month + 1, day) && luckyDays.has(lunar.getLunarCalendar().day);
    return { day, date, lucky, holiday: holidays.get(date.slice(5)) };
  });
}

const CalendarMonth = memo(function CalendarMonth({ month, value, first, select }: {
  month: Date; value: string | null; first: boolean; select: (date: string) => void;
}) {
  const y = month.getFullYear();
  const m = month.getMonth();
  const days = useMemo(() => calendarDays(y, m), [y, m]);
  return (
    <View>
      <View style={styles.titleRow}>
        <Text style={styles.title}>{y}년 {m + 1}월</Text>
        {first && (
          <View style={styles.legend}>
            <Image source={require('../../../../assets/figma/2c911bac0eabb5a6.svg')} style={styles.legendDot} />
            <Text style={styles.secondary}>손 없는 날</Text>
          </View>
        )}
      </View>
      <View style={styles.grid}>
        {days.map((entry, i) => {
          if (!entry) return <View style={styles.cell} key={i} />;
          const { day, date, lucky, holiday } = entry;
          const past = !isAvailable(date, timeSlots[timeSlots.length - 1]);
          const selected = value === date && !past;
          return (
            <Pressable
              key={date} style={styles.cell} disabled={past}
              accessibilityRole="button" accessibilityState={{ disabled: past, selected }}
              accessibilityLabel={[`${m + 1}월 ${day}일`, holiday, lucky && '손 없는 날'].filter(Boolean).join(' ')}
              onPress={() => select(date)}
            >
              <View style={[styles.day, selected && (lucky ? styles.lucky : styles.selected)]}>
                <Text style={[styles.number, past && styles.past, selected && styles.active]}>{day}</Text>
                {lucky && !past && <View style={[styles.dot, selected && styles.activeDot]} />}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
});

export default function MobileDatePicker({ value, times, onSelect }: Props) {
  const [today] = useState(() => new Date());
  const [initialIndex] = useState(() => {
    if (!value) return 0;
    const [year, month] = value.split('-').map(Number);
    return Math.max(0, (year - today.getFullYear()) * 12 + month - 1 - today.getMonth());
  });
  const [count, setCount] = useState(Math.max(12, initialIndex + 2));
  const months = useMemo(() => Array.from({ length: count }, (_, i) =>
    new Date(today.getFullYear(), today.getMonth() + i, 1)), [today, count]);
  const layouts = useMemo(() => {
    let offset = 0;
    return months.map((month, index) => {
      const last = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
      const rows = Math.ceil((month.getDay() + last) / 7);
      const length = 56 + rows * 52 + 6;
      const frame = { index, offset, length };
      offset += length;
      return frame;
    });
  }, [months]);

  const chooseDate = (date: string) => onSelect(date, times.filter(slot => isAvailable(date, slot)));
  const toggleTime = (slot: string) => {
    if (value && !isAvailable(value, slot)) return;
    const next = timeSlots.filter(time => time === slot ? !times.includes(time) : times.includes(time));
    onSelect(value, next);
  };

  return (
    <>
      <View style={styles.week}>
        {week.map(day => <Text key={day} style={styles.weekText}>{day}</Text>)}
      </View>
      <FlatList
        style={styles.list} data={months} keyExtractor={item => dateKey(item)}
        initialNumToRender={3} showsVerticalScrollIndicator={false} initialScrollIndex={initialIndex}
        getItemLayout={(_, index) => layouts[index]}
        onEndReached={() => setCount(previous => previous + 6)}
        onEndReachedThreshold={0.5}
        renderItem={({ item, index }) => (
          <CalendarMonth month={item} first={index === 0} value={value} select={chooseDate} />
        )}
      />
      <View style={styles.footer}>
        <View style={styles.row}>
          <Text style={styles.title}>이사 희망 시간</Text>
          <Text style={styles.secondary}>중복 선택 가능</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.times}>
          {timeSlots.map(slot => (
            <Chip key={slot} label={slot} selected={times.includes(slot)}
              disabled={!!value && !isAvailable(value, slot)} onPress={() => toggleTime(slot)} />
          ))}
        </ScrollView>
        <Text style={styles.hint}>
          출발지에서 이삿짐 운반을 시작할 수 있는 시간을 선택해 주세요{'\n'}
          실제 작업 시간은 이사업체와 협의 후 확정돼요
        </Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', paddingHorizontal: 10, paddingVertical: 8, borderBottomColor: '#f1f1f1', borderBottomWidth: 1 },
  weekText: { flex: 1, color: '#888', fontFamily: 'Pretendard-Medium', fontSize: 13, lineHeight: 18, textAlign: 'center' },
  list: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, height: 56 },
  title: { fontSize: 18, lineHeight: 26, letterSpacing: -0.18, fontFamily: 'Pretendard-SemiBold' },
  legend: { borderRadius: 8, backgroundColor: '#f6f6f6', flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 8, paddingVertical: 2 },
  legendDot: { width: 8, height: 8 },
  secondary: { color: '#666', fontSize: 15, fontFamily: 'Pretendard-Regular', lineHeight: 22, letterSpacing: -0.15 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 10, marginBottom: 6 },
  cell: { width: '14.2857%', height: 52, alignItems: 'center', justifyContent: 'center' },
  day: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  dot: { backgroundColor: '#ff480e', position: 'absolute', top: 7, right: 7, width: 5, height: 5, borderRadius: 3 },
  activeDot: { backgroundColor: '#fff' },
  lucky: { backgroundColor: '#ff480e' },
  selected: { backgroundColor: '#000' },
  number: { color: '#444', fontFamily: 'Pretendard-Medium', fontSize: 15, lineHeight: 22, letterSpacing: -0.15 },
  past: { color: '#aaa' },
  active: { color: '#fff', fontFamily: 'Pretendard-SemiBold' },
  footer: { gap: 12, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth, borderColor: '#f1f1f1' },
  row: { paddingHorizontal: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  times: { paddingHorizontal: 16, gap: 8 },
  hint: { color: '#666', fontFamily: 'Pretendard-Regular', fontSize: 13, lineHeight: 18, letterSpacing: -0.13, paddingHorizontal: 16 },
});
