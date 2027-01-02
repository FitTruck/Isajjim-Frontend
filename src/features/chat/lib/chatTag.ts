import { StyleSheet } from 'react-native';
import { font } from '../../../shared/theme/typography';

/** 채팅방의 상대 이름과 작은 버튼이 함께 쓰는 알약 모양 */
export const chatTag = StyleSheet.create({
  box: {
    backgroundColor: '#F9F9F9',
    borderWidth: 0.5,
    borderColor: '#DDD',
    borderRadius: 24,
    boxShadow: '0 8px 15px #00000005',
    paddingVertical: 6,
    paddingHorizontal: 12,
    maxWidth: '100%',
  },
  text: font(15, 22, 'Medium'),
});
