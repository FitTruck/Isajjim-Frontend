import React, { type ReactNode } from 'react';
import { View } from 'react-native';
import { CardScreen } from '../../../widgets/app-shell/Cards';
import PrivacyDocument from './PrivacyDocument';
import TermsDocument from './TermsDocument';

const documents = {
  terms: { title: '서비스 이용약관', Content: TermsDocument },
  privacy: { title: '개인정보 처리방침', Content: PrivacyDocument },
} as const;

export type LegalDocument = keyof typeof documents;

export default function LegalScreen({ document, onBack, footer }: { document: LegalDocument; onBack: () => void; footer?: ReactNode }) {
  const { title, Content } = documents[document];
  return (
    <CardScreen white title={title} onBack={onBack}>
      <View><Content />{footer}</View>
    </CardScreen>
  );
}
