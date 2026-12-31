import { Platform } from 'react-native';

export function supports3D() {
  if (Platform.OS !== 'web') return true;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}
