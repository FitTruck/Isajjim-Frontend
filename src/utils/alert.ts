import { Alert, Platform } from 'react-native';

/**
 * Shows a notice with one button. React Native Web's Alert does nothing,
 * so the web uses the browser's own dialog.
 */
export function showAlert(title: string, message: string, onClose?: () => void): void {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
    onClose?.();
    return;
  }
  Alert.alert(title, message, onClose && [{ text: '확인', onPress: onClose }]);
}
