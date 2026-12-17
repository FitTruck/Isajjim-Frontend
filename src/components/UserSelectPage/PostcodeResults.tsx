import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform } from 'react-native';
import type { WebView as NativeWebView } from 'react-native-webview';

const WebView: typeof NativeWebView = Platform.OS === 'web' ? null : require('react-native-webview').WebView;
const scriptUrl = 'https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js';
const options = {
  width: '100%', height: '100%', minWidth: 250, focusInput: false, submitMode: false,
  hideEngBtn: true, hideMapBtn: true, useBannerLink: false,
  theme: { searchBgColor: '#F6F6F6', queryTextColor: '#000000', emphTextColor: '#FF480E' },
};

interface Props {
  query: string;
  onSelect: (address: string, alternate?: string) => void;
  onEmpty: (query: string) => void;
  onError: () => void;
}

interface AddressData {
  address: string;
  userSelectedType: 'R' | 'J';
  roadAddress?: string;
  autoRoadAddress?: string;
  jibunAddress?: string;
  autoJibunAddress?: string;
}

interface PostcodeOptions {
  oncomplete: (result: AddressData) => void;
  onsearch: (result: { count: number; q: string }) => void;
}

type Postcode = new (options: PostcodeOptions) => {
  embed: (element: HTMLElement, options: { q: string }) => void;
};

function complete(data: AddressData, onSelect: Props['onSelect']) {
  const road = data.roadAddress || data.autoRoadAddress;
  const lot = data.jibunAddress || data.autoJibunAddress;
  const useLot = data.userSelectedType === 'J';
  const address = (useLot ? lot : road) || data.address;
  if (typeof address === 'string' && address.trim()) onSelect(address.trim(), useLot ? road : lot);
}

function WebResults({ query, onSelect, onEmpty, onError }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  const callbacks = useRef({ onSelect, onEmpty, onError });
  callbacks.current = { onSelect, onEmpty, onError };
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    let active = true;
    // The widget identifies its host by location.protocol/host, so embed it in the page.
    const host = window as Window & { kakao?: { Postcode: Postcode } };
    const open = () => {
      const { kakao } = host;
      if (!kakao?.Postcode) return callbacks.current.onError();
      new kakao.Postcode({
        ...options,
        oncomplete: data => { if (active) complete(data, callbacks.current.onSelect); },
        onsearch: result => {
          if (!active) return;
          setLoading(false);
          if (result.count === 0) callbacks.current.onEmpty(result.q || query);
        },
      }).embed(element, { q: query });
    };
    const script = document.createElement('script');
    script.src = scriptUrl;
    script.onload = open;
    script.onerror = () => callbacks.current.onError();
    if (host.kakao?.Postcode) open();
    else document.head.appendChild(script);
    return () => {
      active = false;
      script.onload = script.onerror = null;
      script.remove();
      element.replaceChildren();
    };
  }, [query]);

  return (
    <>
      {loading && <ActivityIndicator color="#ff480e" accessibilityLabel="주소 검색 중" />}
      <div ref={container} style={{ flex: 1, minHeight: 0, width: '100%' }} />
    </>
  );
}

export default function PostcodeResults(props: Props) {
  if (Platform.OS === 'web') return <WebResults {...props} />;

  const { query, onSelect, onEmpty, onError } = props;
  const html = `<!DOCTYPE html>
    <html lang="ko"><head>
      <meta name="viewport" content="width=device-width,initial-scale=1">
      <style>html,body,#results{margin:0;height:100%;width:100%;}</style>
    </head><body>
      <div id="results"></div>
      <script>
        function send(message) { window.ReactNativeWebView.postMessage(JSON.stringify(message)); }
      </script>
      <script src="${scriptUrl}" onerror="send({type:'error'})"></script>
      <script>
        new kakao.Postcode(Object.assign(${JSON.stringify(options)}, {
          onsearch:function(result) { if (result.count === 0) send({type:'empty', query:result.q}); },
          oncomplete:function(data) { send({type:'address', data:data}); }
        })).embed(document.getElementById('results'), {q:decodeURIComponent("${encodeURIComponent(query)}")});
      </script>
    </body></html>`;
  return (
    <WebView
      source={{ html, baseUrl: 'https://isajjim.kro.kr' }}
      originWhitelist={['https://*', 'about:blank']}
      onMessage={event => {
        try {
          const result = JSON.parse(event.nativeEvent.data);
          if (result?.type === 'empty') onEmpty(typeof result.query === 'string' ? result.query : query);
          if (result?.type === 'error') onError();
          if (result?.type === 'address') complete(result.data, onSelect);
        } catch {
          onError();
        }
      }}
      onError={onError} style={{ flex: 1 }}
    />
  );
}
