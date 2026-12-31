import type { ImageRequireSource } from 'react-native';
import type { FurnitureKind, ImageFace } from './furnitureKinds';

/** 디자인이 나오기 전까지 쓰는 임시 이미지. 같은 이름의 PNG로 바꾸면 그대로 적용된다. */
export const FURNITURE_IMAGES: Record<FurnitureKind, Partial<Record<ImageFace, ImageRequireSource>>> = {
  sofa: {
    front: require('../../../assets/furniture/sofa/front.png'),
    side: require('../../../assets/furniture/sofa/side.png'),
    top: require('../../../assets/furniture/sofa/top.png'),
  },
  armchair: {
    front: require('../../../assets/furniture/armchair/front.png'),
    side: require('../../../assets/furniture/armchair/side.png'),
    top: require('../../../assets/furniture/armchair/top.png'),
  },
  chair: {
    front: require('../../../assets/furniture/chair/front.png'),
    side: require('../../../assets/furniture/chair/side.png'),
    top: require('../../../assets/furniture/chair/top.png'),
  },
  stool: {
    front: require('../../../assets/furniture/stool/front.png'),
    side: require('../../../assets/furniture/stool/side.png'),
    top: require('../../../assets/furniture/stool/top.png'),
  },
  bed: {
    front: require('../../../assets/furniture/bed/front.png'),
    side: require('../../../assets/furniture/bed/side.png'),
    top: require('../../../assets/furniture/bed/top.png'),
  },
  bunkBed: {
    front: require('../../../assets/furniture/bunkBed/front.png'),
    side: require('../../../assets/furniture/bunkBed/side.png'),
    top: require('../../../assets/furniture/bunkBed/top.png'),
  },
  mattress: {
    front: require('../../../assets/furniture/mattress/front.png'),
    side: require('../../../assets/furniture/mattress/side.png'),
    top: require('../../../assets/furniture/mattress/top.png'),
  },
  table: {
    front: require('../../../assets/furniture/table/front.png'),
    side: require('../../../assets/furniture/table/side.png'),
    top: require('../../../assets/furniture/table/top.png'),
  },
  desk: {
    front: require('../../../assets/furniture/desk/front.png'),
    side: require('../../../assets/furniture/desk/side.png'),
    top: require('../../../assets/furniture/desk/top.png'),
  },
  wardrobe: {
    front: require('../../../assets/furniture/wardrobe/front.png'),
    side: require('../../../assets/furniture/wardrobe/side.png'),
    top: require('../../../assets/furniture/wardrobe/top.png'),
  },
  cabinet: {
    front: require('../../../assets/furniture/cabinet/front.png'),
    side: require('../../../assets/furniture/cabinet/side.png'),
    top: require('../../../assets/furniture/cabinet/top.png'),
  },
  drawers: {
    front: require('../../../assets/furniture/drawers/front.png'),
    side: require('../../../assets/furniture/drawers/side.png'),
    top: require('../../../assets/furniture/drawers/top.png'),
  },
  shelf: {
    front: require('../../../assets/furniture/shelf/front.png'),
    side: require('../../../assets/furniture/shelf/side.png'),
    top: require('../../../assets/furniture/shelf/top.png'),
  },
  piano: {
    front: require('../../../assets/furniture/piano/front.png'),
    side: require('../../../assets/furniture/piano/side.png'),
    top: require('../../../assets/furniture/piano/top.png'),
  },
  fridge: {
    front: require('../../../assets/furniture/fridge/front.png'),
    side: require('../../../assets/furniture/fridge/side.png'),
    top: require('../../../assets/furniture/fridge/top.png'),
  },
  washer: {
    front: require('../../../assets/furniture/washer/front.png'),
    side: require('../../../assets/furniture/washer/side.png'),
    top: require('../../../assets/furniture/washer/top.png'),
  },
  oven: {
    front: require('../../../assets/furniture/oven/front.png'),
    side: require('../../../assets/furniture/oven/side.png'),
    top: require('../../../assets/furniture/oven/top.png'),
  },
  aircon: {
    front: require('../../../assets/furniture/aircon/front.png'),
    side: require('../../../assets/furniture/aircon/side.png'),
    top: require('../../../assets/furniture/aircon/top.png'),
  },
  tv: {
    front: require('../../../assets/furniture/tv/front.png'),
    side: require('../../../assets/furniture/tv/side.png'),
    top: require('../../../assets/furniture/tv/top.png'),
  },
  fan: {
    front: require('../../../assets/furniture/fan/front.png'),
    side: require('../../../assets/furniture/fan/side.png'),
  },
  plant: {
    front: require('../../../assets/furniture/plant/front.png'),
    side: require('../../../assets/furniture/plant/side.png'),
  },
  lamp: {
    front: require('../../../assets/furniture/lamp/front.png'),
    side: require('../../../assets/furniture/lamp/side.png'),
  },
  mirror: {
    front: require('../../../assets/furniture/mirror/front.png'),
    side: require('../../../assets/furniture/mirror/side.png'),
    top: require('../../../assets/furniture/mirror/top.png'),
  },
  painting: {
    front: require('../../../assets/furniture/painting/front.png'),
    side: require('../../../assets/furniture/painting/side.png'),
    top: require('../../../assets/furniture/painting/top.png'),
  },
  box: {
    front: require('../../../assets/furniture/box/front.png'),
    side: require('../../../assets/furniture/box/side.png'),
    top: require('../../../assets/furniture/box/top.png'),
  },
  wrapped: {
    front: require('../../../assets/furniture/wrapped/front.png'),
    side: require('../../../assets/furniture/wrapped/side.png'),
    top: require('../../../assets/furniture/wrapped/top.png'),
  },
};
