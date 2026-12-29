import { Image } from 'expo-image';

const ImageClass = Image as typeof Image & { defaultProps?: Partial<React.ComponentProps<typeof Image>> };
ImageClass.defaultProps = { ...ImageClass.defaultProps, accessibilityLabel: '' };
