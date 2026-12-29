import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { EstimateData } from '../../api/estimateApi';
import { useEstimate } from '../../context/EstimateContext';
import type { RootStackParamList } from '../../types/navigation';
import { resumeData } from './moves';

export function useResume() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { setRequestData } = useEstimate();
  return (estimate: EstimateData) => {
    setRequestData(prev => resumeData(estimate, prev));
    navigation.navigate('Result');
  };
}
