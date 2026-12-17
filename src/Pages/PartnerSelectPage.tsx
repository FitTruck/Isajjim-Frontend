import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types/navigation';
import { Brand } from '../components/common/Brand';
import { useAuth } from '../context/AuthContext';
import { setRedirectPath } from '../auth/tokenStorage';

const services = [
  { type: '소형 이사', summary: '1톤 트럭 2대 이하 규모의 이사', artwork: require('../../assets/figma/bc2fae150f9af4bb.png') },
  { type: '가정 이사', summary: '1톤 트럭 3대 또는 5톤 이상 규모의 이사', artwork: require('../../assets/figma/69e82ca00bef0040.png') },
] as const;
type Props = NativeStackScreenProps<RootStackParamList, 'PartnerSelect'>;

export default function PartnerSelectPage({navigation}: Props) {
  const {isAuthenticated} = useAuth();
  const select = (serviceType: typeof services[number]['type']) => {
    if (isAuthenticated) navigation.navigate('PartnerApplication', {serviceType});
    else {
      setRedirectPath('PartnerSelect');
      navigation.navigate('Login');
    }
  };
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Brand partner />
          <View style={styles.divider} />
          <Text style={styles.partner}>파트너스</Text>
        </View>
        <Text style={styles.title}>진행 가능한 이사 규모를{'\n'}선택해 주세요</Text>
        <Text style={[styles.body, styles.subtitle]}>선택한 이사 규모에 맞는 고객의 견적 요청을 받을 수 있어요</Text>
        {services.map(({type, summary, artwork}) => (
          <TouchableOpacity key={type} accessibilityRole="button" activeOpacity={0.7} style={styles.card} onPress={() => select(type)}>
            <View style={styles.art}>
              <Image source={artwork} style={{width: 64, height: 64}} />
              <Image source={require('../../assets/figma/b14c9707fa3263a1.svg')} style={{width: 24, height: 24}} />
            </View>
            <Text style={styles.name}>{type}</Text>
            <Text style={styles.body}>{summary}</Text>
          </TouchableOpacity>
        ))}
        <View style={styles.note}>
          <Image source={require('../../assets/figma/56e9b055de7a49e0.svg')} style={{width: 20, height: 20}} />
          <Text style={[styles.body, styles.notice]}>가정 이사는 운송주선사업 허가를 받았거나{'\n'}직영·가맹 계약을 맺은 업체만 신청할 수 있어요</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: '#fff'},
  container: {width: '100%', alignSelf: 'center', maxWidth: 560, paddingHorizontal: 16, paddingBottom: 32},
  header: {flexDirection: 'row', alignItems: 'center', gap: 8, height: 64, marginBottom: 16},
  divider: {width: 1, height: 20, backgroundColor: '#ddd'},
  partner: {fontFamily: 'Pretendard-Medium', fontSize: 18, lineHeight: 26, letterSpacing: -0.18, color: '#666'},
  title: {fontFamily: 'Pretendard-Bold', fontSize: 28, lineHeight: 36, letterSpacing: -0.28},
  subtitle: {color: '#888', marginTop: 8, marginBottom: 32},
  card: {padding: 12, borderWidth: 1, borderColor: '#eee', borderRadius: 16, marginBottom: 16},
  art: {flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8},
  name: {fontFamily: 'Pretendard-SemiBold', fontSize: 17, lineHeight: 24, letterSpacing: -0.17, marginBottom: 4},
  body: {fontFamily: 'Pretendard-Regular', fontSize: 15, lineHeight: 20, letterSpacing: -0.15, color: '#666'},
  note: {flexDirection: 'row', padding: 12, gap: 8, borderRadius: 16, backgroundColor: '#f6f6f6'},
  notice: {flex: 1, fontFamily: 'Pretendard-Medium'},
});
