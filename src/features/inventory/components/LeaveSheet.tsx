import React from 'react';
import { ActionSheet } from '../../../shared/ui/AccountUI';

interface Props {
  /** 서버에 저장되지 않는 박스나 이름이 있어 앱을 끄면 사라진다. */
  hasLocalEdits: boolean;
  busy: boolean;
  onClose: () => void;
  onLeave: () => void;
}

/** 견적 작성을 끝낼지 묻는 창 */
export default function LeaveSheet({ hasLocalEdits, busy, onClose, onLeave }: Props) {
  return (
    <ActionSheet
      title="견적 작성을 종료할까요?" confirm="작성 종료" cancel="계속 작성" disabled={busy}
      description={hasLocalEdits
        ? '분석 결과는 저장돼요. 견적을 요청하기 전에 앱을 종료하면 직접 추가한 박스와 수정한 이름은 사라져요.'
        : '이삿짐과 분석 결과는 저장돼요\n나중에 이어서 견적을 알아볼 수 있어요'}
      onClose={onClose} onConfirm={onLeave}
    />
  );
}
