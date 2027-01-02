import React, { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import type { WebView as NativeWebView } from 'react-native-webview';

const WebView: typeof NativeWebView = Platform.OS === 'web' ? null : require('react-native-webview').WebView;

/** 웹에 공개되는 JavaScript 키. 카카오 개발자 콘솔에 등록한 도메인에서만 쓸 수 있다. */
const JAVASCRIPT_KEY = process.env.EXPO_PUBLIC_KAKAO_JAVASCRIPT_KEY?.trim() ?? '';
const scriptUrl = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(JAVASCRIPT_KEY)}&libraries=services&autoload=false`;
const ZOOM_LEVEL = 2;

interface Props {
  latitude: number;
  longitude: number;
  onMove: () => void;
  /** 지도 가운데의 주소. 주소가 없는 곳이면 빈 문자열 */
  onAddress: (address: string) => void;
  onError: () => void;
}

interface LatLng { getLat: () => number; getLng: () => number }
interface KakaoMapInstance { getCenter: () => LatLng; setCenter: (center: LatLng) => void; relayout: () => void }
interface Place { road_address?: { address_name: string } | null; address?: { address_name: string } | null }
interface Maps {
  load: (ready: () => void) => void;
  LatLng: new (latitude: number, longitude: number) => LatLng;
  Map: new (element: HTMLElement, options: { center: LatLng; level: number }) => KakaoMapInstance;
  event: { addListener: (map: KakaoMapInstance, name: string, listener: () => void) => void };
  services: { Geocoder: new () => { coord2Address: (x: number, y: number, done: (places: Place[], status: string) => void) => void } };
}

const host = () => window as Window & { kakao?: { maps?: Maps } };
let loading: Promise<Maps> | null = null;

function loadMaps(): Promise<Maps> {
  loading ??= new Promise<Maps>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = scriptUrl;
    script.onload = () => {
      const maps = host().kakao?.maps;
      if (maps) maps.load(() => resolve(maps));
      else reject(new Error('카카오맵을 불러오지 못했습니다.'));
    };
    script.onerror = () => { script.remove(); reject(new Error('카카오맵을 불러오지 못했습니다.')); };
    document.head.appendChild(script);
  }).catch(error => { loading = null; throw error; });
  return loading;
}

function WebMap({ latitude, longitude, ...handlers }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const callbacks = useRef(handlers);
  callbacks.current = handlers;
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    let active = true;
    let observer: ResizeObserver | undefined;
    loadMaps().then(maps => {
      if (!active) return;
      const map = new maps.Map(element, { center: new maps.LatLng(latitude, longitude), level: ZOOM_LEVEL });
      const geocoder = new maps.services.Geocoder();
      let latest = 0;
      const lookUp = () => {
        const request = ++latest;
        const center = map.getCenter();
        geocoder.coord2Address(center.getLng(), center.getLat(), (places, status) => {
          if (!active || request !== latest) return;
          const place = status === 'OK' ? places[0] : undefined;
          callbacks.current.onAddress(place?.road_address?.address_name || place?.address?.address_name || '');
        });
      };
      maps.event.addListener(map, 'center_changed', () => {
        latest++;
        if (active) callbacks.current.onMove();
      });
      maps.event.addListener(map, 'idle', () => { if (active) lookUp(); });
      lookUp();
      observer = new ResizeObserver(() => {
        const center = map.getCenter();
        map.relayout();
        map.setCenter(center);
      });
      observer.observe(element);
    }).catch(() => { if (active) callbacks.current.onError(); });
    return () => {
      active = false;
      observer?.disconnect();
      element.replaceChildren();
    };
  }, [latitude, longitude]);
  return <div ref={container} role="application" aria-label="지도" style={{ width: '100%', height: '100%' }} />;
}

export default function KakaoMap(props: Props) {
  const { latitude, longitude, onMove, onAddress, onError } = props;
  useEffect(() => {
    if (!JAVASCRIPT_KEY) onError();
  }, [onError]);

  if (!JAVASCRIPT_KEY) return null;
  if (Platform.OS === 'web') return <WebMap {...props} />;

  const html = `<!DOCTYPE html>
    <html lang="ko"><head>
      <meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
      <style>html,body,#map{margin:0;height:100%;width:100%;}</style>
      <script>
        function send(message) { window.ReactNativeWebView.postMessage(JSON.stringify(message)); }
      </script>
      <script src="${scriptUrl}" onerror="send({type:'error'})"></script>
    </head><body>
      <div id="map"></div>
      <script>
        kakao.maps.load(function() {
          var map = new kakao.maps.Map(document.getElementById('map'), {
            center: new kakao.maps.LatLng(${latitude}, ${longitude}), level: ${ZOOM_LEVEL}
          });
          var geocoder = new kakao.maps.services.Geocoder();
          var latest = 0;
          function lookUp() {
            var request = ++latest, center = map.getCenter();
            geocoder.coord2Address(center.getLng(), center.getLat(), function(places, status) {
              if (request !== latest) return;
              var place = status === 'OK' && places[0] || {};
              send({type:'address', address:(place.road_address || place.address || {}).address_name || ''});
            });
          }
          kakao.maps.event.addListener(map, 'center_changed', function() { latest++; send({type:'move'}); });
          kakao.maps.event.addListener(map, 'idle', lookUp);
          lookUp();
          window.addEventListener('resize', function() {
            var center = map.getCenter();
            map.relayout();
            map.setCenter(center);
          });
        });
      </script>
    </body></html>`;
  return (
    <WebView
      source={{ html, baseUrl: 'https://isajjim.kro.kr' }}
      originWhitelist={['https://*', 'about:blank']}
      scrollEnabled={false}
      onMessage={event => {
        try {
          const message = JSON.parse(event.nativeEvent.data);
          if (message?.type === 'move') onMove();
          if (message?.type === 'address' && typeof message.address === 'string') onAddress(message.address);
          if (message?.type === 'error') onError();
        } catch {
          onError();
        }
      }}
      onError={onError} style={{ flex: 1 }}
    />
  );
}
