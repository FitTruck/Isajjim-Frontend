import React from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';
import { Avatar } from '../../../shared/ui/AccountUI';

interface Props {
  uri?: string;
  name: string;
  size: number;
  online?: boolean;
}

export default function ChatAvatar({ uri, name, size, online }: Props) {
  return (
    <View style={{ width: size, height: size }}>
      <Avatar uri={uri} name={name} size={size} />
      {online != null && (
        <Image
          accessibilityLabel={online ? '온라인' : '오프라인'}
          source={online ? require('../../../../assets/figma/507b7eb85866796d.svg') : require('../../../../assets/figma/32d27f539c2010f6.svg')}
          style={{ position: 'absolute', width: 16, height: 16, bottom: 0, right: 0 }}
        />
      )}
    </View>
  );
}
