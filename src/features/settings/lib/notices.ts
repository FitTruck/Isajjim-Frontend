export interface Notice {
  id: number;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  body: string;
}

// 공지사항 API가 연결되기 전까지 앱에 포함된 안내를 표시한다.
export const notices: readonly Notice[] = [
  {
    id: 1,
    title: '공지사항 첫 화면이에요',
    date: '2026-12-21',
    body: '이사찜의 새로운 소식과 안내를\n이곳에서 알려 드릴게요.',
  },
];

export function noticeDay(date: string) {
  const [, month, day] = date.split('-').map(Number);
  return `${month}월 ${day}일`;
}
