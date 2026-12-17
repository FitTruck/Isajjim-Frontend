import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { type ImagePickerAsset } from 'expo-image-picker';
import api from '../../api/axiosInstance';
import { getAccessToken, getLastProvider } from '../../auth/tokenStorage';
import { PresignedUrlItem } from '../../types/chat';

interface Profile {
  name: string;
  profileImageUrl?: string | null;
  phoneNumber?: string;
}

const accounts = {
  kakao: { name: '카카오', color: '#FEE500', source: require('../../../assets/figma/677da3e9264c42c6.svg'), width: 13.33, height: 12.22 },
  naver: { name: '네이버', color: '#03A94D', source: require('../../../assets/figma/2cf907b633f428ec.svg'), width: 16, height: 16 },
  google: { name: 'Google', color: '#F6F6F6', source: require('../../../assets/figma/2e3b9d694db363ed.svg'), width: 14, height: 14 },
  apple: { name: 'Apple', color: '#000', source: require('../../../assets/figma/0eaf5073568b368b.svg'), width: 14, height: 16 },
};

export function useProfile() {
  const [profile, setProfile] = useState<Profile>();
  const [error, setError] = useState(false);
  const [revision, setRevision] = useState(0);
  const provider = getLastProvider();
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
  const body = await fetch(asset.uri).then(r => r.blob());
  const response = await fetch(presignedUrl, {
    method: 'PUT', body, headers: { 'Content-Type': asset.mimeType ?? 'image/jpeg' },
  });
  if (!response.ok) throw new Error('사진을 업로드하지 못했어요.');
  await api.put('/api/v1/users/profile-image', { fileUrl });
}
