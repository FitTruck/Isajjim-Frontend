import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { getRoom, reportRoom, setBlocked } from '../api/chatApi';
import { errorCode } from '../../estimate/api/quoteApi';
import type { ReportReason } from '../../../domain/chat/chat';
import { ActionSheet, type MenuItem, MenuSheet } from '../../../shared/ui/AccountUI';
import { font } from '../../../shared/theme/typography';
import { Chip } from '../../../shared/ui/MoveControls';
import { hideRooms } from '../lib/roomList';

const reasons: Record<ReportReason, string> = {
  ABUSE: '욕설이나 비방', FRAUD: '사기나 허위 견적', OFF_APP_DEAL: '앱 밖 거래 유도',
  SPAM: '광고나 도배', SEXUAL: '음란하거나 불쾌한 내용', OTHER: '기타',
};
const DETAIL_LIMIT = 1000;
// iOS는 닫히는 시트가 다 사라지기 전에 연 시트를 보여 주지 않는다.
const SHEET_CLOSE_MS = Platform.OS === 'ios' ? 400 : 0;

type Step = 'menu' | 'report' | 'block' | 'leave';
interface Outcome {
  title: string;
  description: string;
}

interface Props {
  roomId?: number;
  /** 방 정보를 읽지 못했으면 undefined. 이때는 차단 메뉴를 숨긴다. */
  blockedByMe?: boolean;
  initial: Extract<Step, 'menu' | 'block'>;
  onClose: () => void;
  onNotificationSettings: () => void;
  onBlocked: (blocked: boolean) => void;
  onLeft: () => void;
}

export default function RoomMenu({
  roomId, blockedByMe, initial, onClose, onNotificationSettings, onBlocked, onLeft,
}: Props) {
  const [step, setStep] = useState<Step | null>(initial);
  const [outcome, setOutcome] = useState<Outcome>();
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState<ReportReason>();
  const [detail, setDetail] = useState('');
  const pending = useRef(false);
  const alive = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      clearTimeout(timer.current);
    };
  }, []);

  const openFromMenu = (next: Step) => {
    setStep(null);
    timer.current = setTimeout(() => setStep(next), SHEET_CLOSE_MS);
  };

  const run = async (work: () => Promise<void>, done: () => void, failure: (error: unknown) => Outcome) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      await work();
      if (alive.current) done();
    } catch (error) {
      if (alive.current) setOutcome(failure(error));
    } finally {
      pending.current = false;
      if (alive.current) setBusy(false);
    }
  };
  const failed = (title: string) => () => ({ title, description: '연결을 확인하고 다시 시도해 주세요' });

  if (outcome) return <ActionSheet {...outcome} onClose={onClose} />;
  if (step === 'menu') {
    const settings: MenuItem = { icon: 'alert24', label: '알림 설정', onPress: onNotificationSettings };
    const report: MenuItem = { icon: 'flag24', label: '신고하기', onPress: () => openFromMenu('report') };
    const block: MenuItem = { icon: 'block24', label: blockedByMe ? '차단 해제' : '차단하기', onPress: () => openFromMenu('block') };
    const leave: MenuItem = { icon: 'leave24', label: '채팅방 나가기', destructive: true, onPress: () => openFromMenu('leave') };
    const items = !roomId ? [settings] : blockedByMe == null ? [settings, report, leave] : [settings, report, block, leave];
    return <MenuSheet items={items} onClose={onClose} />;
  }
  if (!roomId || !step) return null;

  if (step === 'report') {
    return (
      <ActionSheet
        title="신고하는 이유를 골라 주세요" description="신고하면 관리자가 이 대화를 확인해요"
        confirm="신고하기" disabled={!reason} busy={busy} onClose={onClose}
        onConfirm={() => reason && run(
          () => reportRoom(roomId, reason, detail.trim() || undefined),
          () => setOutcome({ title: '신고를 접수했어요', description: '관리자가 대화를 확인할게요' }),
          error => errorCode(error) === 'CHAT-005'
            ? { title: '이미 신고한 대화예요', description: '관리자가 확인하고 있어요. 처리 결과를 기다려 주세요' }
            : failed('신고하지 못했어요')(),
        )}
      >
        <View style={styles.reasons}>
          {(Object.keys(reasons) as ReportReason[]).map(key => (
            <Chip key={key} label={reasons[key]} selected={key === reason} disabled={busy} onPress={() => setReason(key)} />
          ))}
        </View>
        <TextInput
          style={styles.detail} value={detail} onChangeText={setDetail} editable={!busy} multiline maxLength={DETAIL_LIMIT}
          placeholder="자세한 내용 (선택)" placeholderTextColor="#888" selectionColor="#FF480E" accessibilityLabel="자세한 신고 내용"
        />
        <Text style={styles.count}>{detail.length}/{DETAIL_LIMIT}</Text>
      </ActionSheet>
    );
  }
  if (step === 'block') {
    const action = blockedByMe ? '해제하기' : '차단하기';
    return (
      <ActionSheet
        title={blockedByMe ? '차단을 해제할까요?' : '이 상대를 차단할까요?'}
        description={blockedByMe ? '다시 메시지를 보낼 수 있어요' : '서로 메시지를 보낼 수 없어요\n더보기에서 언제든 해제할 수 있어요'}
        confirm={action} destructive={!blockedByMe} busy={busy} onClose={onClose}
        onConfirm={() => run(
          () => setBlocked(roomId, !blockedByMe),
          () => { onBlocked(!blockedByMe); onClose(); },
          failed(blockedByMe ? '차단을 해제하지 못했어요' : '차단하지 못했어요'),
        )}
      />
    );
  }
  return (
    <ActionSheet
      title="채팅방을 나갈까요?" description={'내 목록에서만 사라지고\n새 메시지가 오면 다시 보여요'}
      confirm="나가기" destructive busy={busy} onClose={onClose}
      // 숨긴 뒤 온 메시지만 다시 보이도록 마지막 메시지 시각을 새로 읽는다.
      onConfirm={() => run(async () => { await hideRooms([await getRoom(roomId)]); }, onLeft, failed('채팅방을 나가지 못했어요'))}
    />
  );
}

const styles = StyleSheet.create({
  reasons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  detail: {
    ...font(17, 24), minHeight: 96, maxHeight: 160, marginTop: 8, padding: 12, textAlignVertical: 'top',
    borderWidth: 1, borderColor: '#0000000D', borderRadius: 12, backgroundColor: '#FFF',
  },
  count: { ...font(13, 18, 'Regular', '#888'), textAlign: 'right' },
});
