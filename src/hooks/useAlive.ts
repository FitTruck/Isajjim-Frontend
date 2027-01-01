import { useEffect, useRef } from 'react';

/** 화면을 떠나면 current가 false가 된다. 요청이 끝난 뒤 화면을 바꿔도 되는지 확인할 때 쓴다. */
export function useAlive() {
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  return alive;
}
