import { describe, expect, it, jest } from '@jest/globals';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

jest.mock('react-native', () => require('react-native-web/dist/cjs'));

const PhotoPager = require('../PhotoPager').default;

function render(count: number) {
  const drawn: number[] = [];
  const html = renderToStaticMarkup(React.createElement(PhotoPager, {
    count, renderPhoto: (index: number) => { drawn.push(index); return null; },
  }));
  return { drawn, dots: html.match(/aria-label="사진 \d+"/g) ?? [] };
}

describe('PhotoPager', () => {
  it('보이는 사진과 가까운 사진만 그린다', () => {
    const { drawn, dots } = render(20);
    expect(drawn).toEqual([0, 1, 2]);
    expect(dots).toHaveLength(20);
  });

  it('사진이 적으면 모두 그린다', () => {
    expect(render(2).drawn).toEqual([0, 1]);
  });

  it('사진이 없으면 아무것도 그리지 않는다', () => {
    expect(render(0)).toEqual({ drawn: [], dots: [] });
  });
});
