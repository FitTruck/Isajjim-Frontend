import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

type Style = { fontFamily?: string; fontWeight?: string; fontSize?: number };

const web = () => require('react-native-web/dist/cjs');

const native = () => {
  const host = (tag: string) => ({ style, ref: _ref, maxFontSizeMultiplier, lineBreakStrategyIOS, ...props }: any) =>
    React.createElement(tag, { ...props, 'data-limit': maxFontSizeMultiplier, 'data-break': lineBreakStrategyIOS, 'data-style': JSON.stringify(Object.assign({}, ...[style].flat(9))) });
  const Text = host('span');
  const TextInput = Object.assign(host('input'), { State: { name: 'state' } });
  return {
    Platform: { OS: 'ios' },
    StyleSheet: { create: (s: any) => s, flatten: (s: any) => s && Object.assign({}, ...[s].flat(9)) },
    get Text() { return Text; },
    get TextInput() { return TextInput; },
  };
};

function load(platform: () => any) {
  jest.resetModules();
  jest.doMock('react', () => React);
  jest.doMock('react-native', platform);
  require('../defaultFont');
  return require('react-native');
}

const attr = (html: string, name: string) =>
  [...html.matchAll(new RegExp(` ${name}="([^"]*)"`, 'g'))].map(m => m[1].replace(/&quot;/g, '"'));

describe('defaultFont in the app', () => {
  let RN: any;
  beforeEach(() => { RN = load(native); });
  const styles = (el: React.ReactElement): Style[] =>
    attr(renderToStaticMarkup(el), 'data-style').map(s => JSON.parse(s));

  it.each([
    [undefined, 'Pretendard-Regular'],
    ['normal', 'Pretendard-Regular'],
    ['500', 'Pretendard-Medium'],
    ['600', 'Pretendard-SemiBold'],
    ['700', 'Pretendard-Bold'],
    [700, 'Pretendard-Bold'],
    ['bold', 'Pretendard-Bold'],
    ['300', 'Pretendard-Regular'],
    ['800', 'Pretendard-Bold'],
    ['900', 'Pretendard-Bold'],
  ])('maps weight %s to %s without asking for a second bold', (fontWeight, fontFamily) => {
    expect(styles(<RN.Text style={[{ fontSize: 9 }, { fontWeight }]}>가</RN.Text>))
      .toEqual([{ fontSize: 9, fontFamily, fontWeight: 'normal' }]);
  });

  it('leaves a chosen font alone', () => {
    const style = { fontFamily: 'Pretendard-SemiBold', fontWeight: '700' };
    expect(styles(<RN.Text style={style}>가</RN.Text>)).toEqual([style]);
  });

  it('lets nested text inherit, and changes only its weight', () => {
    expect(styles(
      <RN.Text style={{ fontWeight: '600' }}>
        <RN.Text style={{ fontSize: 9 }}>가</RN.Text>
        <RN.Text style={{ fontWeight: 'bold' }}>나</RN.Text>
      </RN.Text>,
    ).slice(1)).toEqual([{ fontSize: 9 }, { fontFamily: 'Pretendard-Bold', fontWeight: 'normal' }]);
  });

  it('does not replace a font inherited from the outer text', () => {
    expect(styles(
      <RN.Text style={{ fontFamily: 'Pretendard-Medium' }}>
        <RN.Text style={{ fontWeight: 'bold' }}>가</RN.Text>
      </RN.Text>,
    )[1]).toEqual({ fontWeight: 'bold' });
  });

  it('limits how far the system text size can enlarge text', () => {
    const limits = (el: React.ReactElement) => attr(renderToStaticMarkup(el), 'data-limit');
    expect(limits(<RN.Text>가</RN.Text>)).toEqual(['1.4']);
    expect(limits(<RN.TextInput />)).toEqual(['1.4']);
    expect(limits(<RN.Text maxFontSizeMultiplier={2}>가</RN.Text>)).toEqual(['2']);
    expect(limits(<RN.Text maxFontSizeMultiplier={2}>가<RN.Text>나</RN.Text></RN.Text>)).toEqual(['2']);
  });

  it('한글을 단어 단위로 줄바꿈하고, 화면에서 정한 방식은 바꾸지 않는다', () => {
    const breaks = (el: React.ReactElement) => attr(renderToStaticMarkup(el), 'data-break');
    expect(breaks(<RN.Text>가</RN.Text>)).toEqual(['hangul-word']);
    expect(breaks(<RN.Text lineBreakStrategyIOS="standard">가</RN.Text>)).toEqual(['standard']);
  });

  it('covers TextInput and keeps its statics', () => {
    expect(styles(<RN.TextInput />)).toEqual([{ fontFamily: 'Pretendard-Regular', fontWeight: 'normal' }]);
    expect(RN.TextInput.State).toEqual({ name: 'state' });
  });
});

describe('defaultFont on the web', () => {
  let RN: any;
  beforeEach(() => { RN = load(web); });
  const fontClasses = (el: React.ReactElement) =>
    attr(renderToStaticMarkup(el), 'class').map(c => c.split(' ').filter(n => /^r-font(Family|Weight)-/.test(n)));
  const chosen = (fontFamily: string, fontWeight?: string) =>
    fontClasses(<RN.Text style={RN.StyleSheet.create({ a: { fontFamily, ...(fontWeight && { fontWeight }) } }).a}>가</RN.Text>)[0];

  it('uses the same font as text that names it', () => {
    const { a } = RN.StyleSheet.create({ a: { fontWeight: '600' } });
    expect(fontClasses(<RN.Text style={a}>가</RN.Text>)[0]).toEqual(chosen('Pretendard-SemiBold', 'normal'));
    expect(fontClasses(<RN.Text>가</RN.Text>)[0]).toEqual(chosen('Pretendard-Regular', 'normal'));
    expect(fontClasses(<RN.TextInput />)[0]).toEqual(chosen('Pretendard-Regular', 'normal'));
  });

  it('lets nested text inherit', () => {
    expect(fontClasses(<RN.Text>가<RN.Text>나</RN.Text></RN.Text>)[1]).toEqual([]);
  });
});
