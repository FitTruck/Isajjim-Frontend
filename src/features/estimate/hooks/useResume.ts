import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { EstimateData } from '../../../domain/estimate/estimate';
import { useEstimate } from '../model/EstimateContext';
import type { RootStackParamList } from '../../../shared/navigation/navigation';
import { resumeData } from '../lib/moves';

export function useResume() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { setRequestData } = useEstimate();
  return (estimate: EstimateData) => {
    setRequestData(prev => resumeData(estimate, prev));
    navigation.navigate('Result');
  };
}
