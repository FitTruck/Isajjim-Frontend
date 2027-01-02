/** 오래 걸리는 계산을 잠깐씩 멈출 수 있게 나눈 것. yield마다 멈출 수 있다. */
export type Steps<T> = Generator<void, T, void>;

/** 멈추지 않고 끝까지 계산한다. */
export function finish<T>(steps: Steps<T>): T {
  while (true) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

// 한 화면(16ms)을 그리는 동안 터치와 애니메이션이 쓸 시간을 남긴다.
const SLICE_MS = 8;

/** 터치와 화면 갱신이 밀리지 않게 조금씩 나눠 계산한다. isCancelled가 true를 돌려주면 그만두고 undefined로 끝난다. */
export function runInSlices<T>(steps: Steps<T>, isCancelled: () => boolean): Promise<T | undefined> {
  return new Promise((resolve, reject) => {
    const advance = () => {
      if (isCancelled()) return resolve(undefined);
      const end = Date.now() + SLICE_MS;
      try {
        do {
          const step = steps.next();
          if (step.done) return resolve(step.value);
        } while (Date.now() < end);
      } catch (error) {
        return reject(error);
      }
      setTimeout(advance, 0);
    };
    advance();
  });
}
