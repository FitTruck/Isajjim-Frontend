import React from 'react';
import { View } from 'react-native';
import { Image } from 'expo-image';

// box는 피그마의 아이콘 자리, width와 height는 그 안에 그려진 그림의 크기다.
const icons = {
  alert48: { box: 48, width: 36, height: 40, source: require('../../../assets/figma/032da587616d463a.svg') },
  document48: { box: 48, width: 32, height: 39, source: require('../../../assets/figma/9b9324913c56d8b8.svg') },
  image48: { box: 48, width: 36, height: 36, source: require('../../../assets/figma/142967953fdbed7d.svg') },
  reset48: { box: 48, width: 38.5, height: 39, source: require('../../../assets/figma/b799794cfccf8a06.svg') },
  search48: { box: 48, width: 36, height: 36, source: require('../../../assets/figma/4e76804a87bf2a28.svg') },
  check48: { box: 48, width: 40, height: 40, source: require('../../../assets/figma/1c332fdbaccf2923.svg') },
  dismiss48: { box: 48, width: 40, height: 40, source: require('../../../assets/figma/68d2d6b192c9fbc1.svg') },
  warning24: { box: 24, width: 20, height: 18.5, source: require('../../../assets/figma/58144640ef792d38.svg') },
  alert24: { box: 24, width: 18, height: 19.5, source: require('../../../assets/figma/a4fc80fc5887d368.svg') },
  flag24: { box: 24, width: 18, height: 19, source: require('../../../assets/figma/843056547d4970ee.svg') },
  block24: { box: 24, width: 20, height: 20, source: require('../../../assets/figma/3e23a233b90fe587.svg') },
  leave24: { box: 24, width: 20, height: 16.4, source: require('../../../assets/figma/e29422cc4ecda1e9.svg') },
  image24: { box: 24, width: 18, height: 18, source: require('../../../assets/figma/41254799ee481938.svg') },
  imageAdd24: { box: 24, width: 21, height: 21, source: require('../../../assets/figma/66b2c3acf409a0d7.svg') },
  person24: { box: 24, width: 16, height: 20, source: require('../../../assets/figma/3f40c82dd48f2e72.svg') },
  arrowRight24: { box: 24, width: 24, height: 24, source: require('../../../assets/figma/7db6c5c88ad305af.svg') },
  chevronRight24: { box: 24, width: 24, height: 24, source: require('../../../assets/figma/9399fd0eca84a93a.svg') },
  chevronRight20: { box: 20, width: 20, height: 20, source: require('../../../assets/figma/4e4933bd4187dab1.svg') },
  chevronUp20: { box: 20, width: 11.6, height: 6.6, source: require('../../../assets/figma/032a95c5ccb30ead.svg') },
  chevronDown20: { box: 20, width: 11.6, height: 6.6, source: require('../../../assets/figma/f6d44c60d271aedc.svg') },
  dismiss20: { box: 20, width: 11.6, height: 11.6, source: require('../../../assets/figma/5825cf8b5075f90b.svg') },
  star20: { box: 20, width: 20, height: 20, source: require('../../../assets/figma/8f44eb1e86809120.svg') },
  receipt20: { box: 20, width: 20, height: 20, source: require('../../../assets/figma/3a29ff1a0adf4c30.svg') },
  chat20: { box: 20, width: 20, height: 20, source: require('../../../assets/figma/885ebb90f908fc6b.svg') },
  list20: { box: 20, width: 20, height: 20, source: require('../../../assets/figma/90cd50c9091338c1.svg') },
  calendarCheck20: { box: 20, width: 20, height: 20, source: require('../../../assets/figma/5242f6a6d5a8cadc.svg') },
  gift20: { box: 20, width: 20, height: 20, source: require('../../../assets/figma/83a67f6739d68a8a.svg') },
  alert20: { box: 20, width: 20, height: 20, source: require('../../../assets/figma/a4e78197afee74de.svg') },
} as const;

export type IconName = keyof typeof icons;

export function Icon({ name, tintColor }: { name: IconName; tintColor?: string }) {
  const { box, width, height, source } = icons[name];
  return (
    <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }}>
      <Image source={source} tintColor={tintColor} style={{ width, height }} />
    </View>
  );
}
