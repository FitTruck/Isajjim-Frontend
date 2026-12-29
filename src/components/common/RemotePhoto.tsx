import React, { useRef, useState } from 'react';
import { Image, type ImageProps } from 'expo-image';
import { photoKey } from '../../utils/photoUrl';

const RETRY_MS = 60_000;

/** 사진 여러 장이 함께 실패하거나 새 주소도 열리지 않을 때 조회를 되풀이하지 않는다. */
export function useRetry(refresh?: () => unknown) {
  const last = useRef(-Infinity);
  return () => {
    const now = Date.now();
    if (!refresh || now - last.current < RETRY_MS) return;
    last.current = now;
    void refresh();
  };
}

interface Props extends Omit<ImageProps, 'source' | 'onError'> {
  uri: string;
  /** 지금 가진 주소로 열지 못했을 때. 새 주소가 uri로 들어오면 다시 연다. */
  onFail?: () => void;
}

/** 주소가 곧 만료되는 사진. 잘 보이는 사진은 서명만 바뀐 새 주소가 와도 다시 받지 않는다. */
export function RemotePhoto({ uri, onFail, ...props }: Props) {
  const [shown, setShown] = useState(uri);
  const [failed, setFailed] = useState(false);
  if (shown !== uri && (failed || photoKey(shown) !== photoKey(uri))) {
    setShown(uri);
    setFailed(false);
  }
  return (
    <Image
      {...props}
      source={{ uri: shown, cacheKey: photoKey(shown) }}
      onError={() => {
        setFailed(true);
        if (shown === uri) onFail?.();
      }}
    />
  );
}
