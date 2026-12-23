import { Alert, Platform } from 'react-native';

export function showAlert(title: string, message: string, onClose?: () => void): void {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
    onClose?.();
    return;
  }
  Alert.alert(title, message, onClose && [{ text: '확인', onPress: onClose }]);
}
