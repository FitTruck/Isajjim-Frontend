import React from 'react';
import { View } from 'react-native';
import { CardScreen } from '../common/Cards';
import PrivacyDocument from './PrivacyDocument';
import TermsDocument from './TermsDocument';

const documents = {
  terms: { title: '서비스 이용약관', Content: TermsDocument },
  privacy: { title: '개인정보 처리방침', Content: PrivacyDocument },
} as const;

export type LegalDocument = keyof typeof documents;

export default function LegalScreen({ document, onBack }: { document: LegalDocument; onBack: () => void }) {
  const { title, Content } = documents[document];
  return (
    <CardScreen white title={title} onBack={onBack}>
      <View><Content /></View>
    </CardScreen>
  );
}
