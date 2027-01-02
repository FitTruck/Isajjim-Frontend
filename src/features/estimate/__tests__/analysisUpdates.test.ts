import { beforeEach, describe, expect, it, jest } from '@jest/globals';

jest.mock('../lib/estimatePhotos', () => ({ watchAnalysis: jest.fn() }));

const { watchAnalysis } = require('../lib/estimatePhotos');
const { watchWhileTyping } = require('../lib/analysisUpdates');

describe('주소를 입력하는 동안의 분석 감시', () => {
  const stop = jest.fn();
  const complete = jest.fn();
  const failed = jest.fn();

  function start() {
    expect(watchWhileTyping(17, 2, complete, failed)).toBe(stop);
    const [estimateId, onComplete, onError, photos] = watchAnalysis.mock.calls[0];
    expect([estimateId, photos]).toEqual([17, 2]);
    return { onComplete, onError };
  }

  beforeEach(() => {
    jest.clearAllMocks();
    watchAnalysis.mockReturnValue(stop);
  });

  it('완료되면 분석 결과를 넘긴다', () => {
    const analysis = {
      data: {
        estimateId: 17,
        images: [
          { imageId: 1, furnitureList: [{ label: 'PILLOW', quantity: 2 }, { label: 'CURTAIN', quantity: 0 }] },
          { imageId: 2, furnitureList: null },
        ],
      },
    };
    start().onComplete(analysis);
    expect(complete.mock.calls).toEqual([[{ analysisResult: analysis }]]);
    expect(failed).not.toHaveBeenCalled();
  });

  it('분석 실패만 알리고 연결 문제와 누락은 조용히 둔다', () => {
    const { onError } = start();
    onError('connection');
    onError('incomplete');
    expect(failed).not.toHaveBeenCalled();
    onError('failed');
    expect(failed).toHaveBeenCalledTimes(1);
    expect(complete).not.toHaveBeenCalled();
  });
});
