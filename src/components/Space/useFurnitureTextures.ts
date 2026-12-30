import { useEffect, useState } from 'react';
import type { ImageRequireSource } from 'react-native';
import * as THREE from 'three';
import { FURNITURE_IMAGES } from './furnitureImages';
import type { FurnitureKind, ImageFace } from './furnitureKinds';

type Textures = Partial<Record<ImageFace, THREE.Texture>>;
const cache = new Map<FurnitureKind, Promise<Textures>>();
const ready = new Map<FurnitureKind, Textures>();

/** 웹에서는 이미지 주소가, 앱에서는 이미지 번호가 필요하다. */
function urlOf(source: ImageRequireSource): string {
  const asset = source as unknown as string | { uri: string };
  return typeof asset === 'object' ? asset.uri : asset;
}

async function load(kind: FurnitureKind): Promise<Textures> {
  const entries = await Promise.all(
    Object.entries(FURNITURE_IMAGES[kind]).map(
      ([face, source]) =>
        new Promise<[string, THREE.Texture] | null>(resolve => {
          new THREE.TextureLoader().load(
            urlOf(source),
            texture => {
              texture.colorSpace = THREE.SRGBColorSpace;
              texture.anisotropy = 4;
              resolve([face, texture]);
            },
            undefined,
            () => resolve(null),
          );
        }),
    ),
  );
  return Object.fromEntries(entries.filter(entry => !!entry));
}

/** 이미지를 불러오지 못한 면은 단색으로 남는다. */
export function useFurnitureTextures(kind: FurnitureKind): Textures {
  const [textures, setTextures] = useState<Textures>(ready.get(kind) ?? {});
  useEffect(() => {
    let active = true;
    if (!cache.has(kind)) cache.set(kind, load(kind));
    cache.get(kind)!.then(loaded => {
      ready.set(kind, loaded);
      if (active) setTextures(loaded);
    });
    return () => {
      active = false;
    };
  }, [kind]);
  return textures;
}
