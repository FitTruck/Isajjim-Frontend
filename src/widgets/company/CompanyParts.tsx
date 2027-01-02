import React, { ReactNode } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import { brand } from '../app-shell/MobileUI';
import { font } from '../../shared/theme/typography';
import type { Company, Review } from './sampleCompanies';

function Star() {
  return <Image source={require('../../../assets/figma/8f44eb1e86809120.svg')} style={styles.star} />;
}

export function CompanySummary({ company, children }: { company: Company; children?: ReactNode }) {
  return (
    <View style={styles.company}>
      <Image source={company.logo} style={styles.logo} />
      <View style={styles.names}>
        <Text style={font(17, 24, 'Medium')} numberOfLines={1}>{company.name}</Text>
        <View style={styles.rating} accessible accessibilityLabel={`별점 ${company.rating}, 후기 ${company.reviewCount}개`}>
          <Star />
          <Text style={font(15, 20, 'Regular', brand)}>{company.rating}</Text>
          <Text style={font(15, 20, 'Regular', '#666')}>({company.reviewCount})</Text>
        </View>
      </View>
      {children}
    </View>
  );
}

export function CompanyList({ companies, onSelect }: { companies: Company[]; onSelect: (company: Company) => void }) {
  return (
    <View>
      {companies.map((company, index) => (
        <React.Fragment key={company.name}>
          {index > 0 && <View style={styles.divider} />}
          <TouchableOpacity activeOpacity={0.7} accessibilityRole="button"
            accessibilityLabel={`${company.name} 상세 보기`} onPress={() => onSelect(company)}>
            <CompanySummary company={company}>
              <Text style={styles.link}>상세 보기</Text>
            </CompanySummary>
          </TouchableOpacity>
        </React.Fragment>
      ))}
    </View>
  );
}

export function ReviewCard({ review, lines }: { review: Review; lines?: number }) {
  return (
    <View style={styles.review}>
      <View style={styles.stars} accessible accessibilityLabel="별점 5점">{[1, 2, 3, 4, 5].map(i => <Star key={i} />)}</View>
      <View style={{ gap: 8 }}>
        <Text style={font(17, 24, 'Medium')}>{review.title}</Text>
        <Text style={font(15, 22, 'Regular', '#666')} numberOfLines={lines}>{review.text}</Text>
      </View>
      <Text style={font(13, 18, 'Regular', '#666')}>{review.meta}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  star: { width: 20, height: 20 },
  stars: { flexDirection: 'row' },
  company: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  logo: { width: 64, height: 64, borderRadius: 12, borderWidth: 0.5, borderColor: '#00000008' },
  names: { flex: 1, gap: 4 },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  link: {
    ...font(15, 20, 'Medium', '#444'), backgroundColor: '#E9E9E9', borderRadius: 10, overflow: 'hidden',
    paddingVertical: 6, paddingHorizontal: 10,
  },
  divider: { marginVertical: 8, marginLeft: 76, height: 1, backgroundColor: '#E8E8E8' },
  review: { backgroundColor: '#FFF', gap: 12, padding: 12, borderRadius: 16 },
});
