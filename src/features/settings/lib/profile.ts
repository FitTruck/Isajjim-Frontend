import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { type ImagePickerAsset } from 'expo-image-picker';
import api from '../../../shared/api/axiosInstance';
import { uploadFile } from '../../../shared/api/uploadFile';
import { getAccessToken, getLastProvider } from '../../../shared/session/tokenStorage';
import { PresignedUrlItem } from '../../../domain/chat/chat';

interface Profile {
  name: string;
  profileImageUrl?: string | null;
  phoneNumber?: string;
  socialProvider?: string;
}

const accounts = {
  kakao: { name: '카카오', color: '#FEE500', source: require('../../../../assets/figma/677da3e9264c42c6.svg'), width: 13.33, height: 12.22 },
  naver: { name: '네이버', color: '#03A94D', source: require('../../../../assets/figma/2cf907b633f428ec.svg'), width: 16, height: 16 },
  google: { name: 'Google', color: '#F6F6F6', source: require('../../../../assets/figma/2e3b9d694db363ed.svg'), width: 14, height: 14 },
  apple: { name: 'Apple', color: '#000', source: require('../../../../assets/figma/0eaf5073568b368b.svg'), width: 14, height: 16 },
};
export type Account = typeof accounts[keyof typeof accounts];

export function useProfile() {
  const [profile, setProfile] = useState<Profile>();
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  // 마지막에 누른 로그인 버튼은 실제로 로그인한 계정과 다를 수 있어, 서버 값을 받으면 그 값을 쓴다.
  const provider = profile?.socialProvider?.toLowerCase() ?? getLastProvider();
  const account = provider && Object.hasOwn(accounts, provider) ? accounts[provider as keyof typeof accounts] : null;
  useFocusEffect(useCallback(() => {
    let active = true;
    if (!getAccessToken()) return;
    setError(false);
    api.get<{ data: Profile }>('/api/v1/users/me')
      .then(({ data }) => { if (active) setProfile(data.data); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [revision]));
  return { profile, account, error, reload: () => setRevision(n => n + 1) };
}

export async function uploadProfileImage(asset: ImagePickerAsset) {
  const fileName = asset.fileName?.slice(-100) ?? `profile_${Date.now()}.jpg`;
  const { data } = await api.post<{ data: { urls: PresignedUrlItem[] } }>('/api/v1/presigned-url', {
    folder: 'PROFILE', fileNames: [fileName],
  });
  const { presignedUrl, fileUrl } = data.data.urls[0];
  await uploadFile(presignedUrl, asset.uri, asset.mimeType);
  await api.put('/api/v1/users/profile-image', { fileUrl });
}
