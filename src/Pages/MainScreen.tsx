import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';
import { RootStackParamList } from '../types/navigation';
import { UploadedImage } from '../types/common';
import { RequestData, useEstimate } from '../context/EstimateContext';
import CameraCapture from '../components/MainPage/CameraCapture';
import PhotoSelector, { PhotoHeader } from '../components/MainPage/PhotoSelector';
import AnalysisProgress, { UploadProgress } from '../components/MainPage/AnalysisProgress';
import { submitPhotos } from '../components/MainPage/estimatePhotos';

type Props = NativeStackScreenProps<RootStackParamList, 'Upload'>;
type Stage = 'camera' | 'gallery' | 'review' | 'analysis';

export default function MainScreen({ navigation }: Props) {
  const { top, bottom } = useSafeAreaInsets();
  const focused = useIsFocused();
  const { requestData, setRequestData } = useEstimate();
  const [stage, setStage] = useState<Stage>('camera');
  const [photos, setPhotos] = useState<UploadedImage[]>([]);
  const [selected, setSelected] = useState<UploadedImage[]>([]);
  const [completed, setCompleted] = useState<number | null>(null);
  const [error, setError] = useState('');
  const upload = useRef<AbortController | null>(null);
  const container = useRef<View>(null);
  const camera = stage === 'camera';
  const review = stage === 'review';

  const addPhotos = useCallback((images: UploadedImage[]) => {
    setError('');
    setPhotos(prev => [...prev, ...images]);
    setSelected(prev => [...prev, ...images]);
  }, []);

  async function pick() {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: 'images', allowsMultipleSelection: true, quality: 1,
      });
      if (result.canceled || !result.assets.length) return;
      addPhotos(result.assets.map(asset => ({
        fileName: asset.fileName ?? 'photo.jpg', mimeType: asset.mimeType ?? 'image/jpeg',
        localUri: asset.uri, width: asset.width, height: asset.height,
      })));
      setStage('gallery');
    } catch {
      setError('사진을 불러오지 못했어요. 앨범 권한을 확인해 주세요.');
    }
  }

  // Keep drag and drop available to web users as well as the system picker.
  useEffect(() => {
    if (Platform.OS !== 'web' || !focused || stage === 'analysis') return;
    const element = container.current as unknown as HTMLElement;
    const prevent = (event: DragEvent) => event.preventDefault();
    const drop = async (event: DragEvent) => {
      event.preventDefault();
      const files = Array.from(event.dataTransfer?.files ?? []).filter(f => f.type.startsWith('image/'));
      if (!files.length || upload.current) return;
      try {
        const images = await Promise.all(files.map(file => new Promise<UploadedImage>((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = reject;
          reader.onload = () => {
            const image = new window.Image();
            image.onerror = reject;
            image.onload = () => resolve({
              fileName: file.name, mimeType: file.type, localUri: image.src,
              width: image.width, height: image.height,
            });
            image.src = String(reader.result);
          };
          reader.readAsDataURL(file);
        })));
        addPhotos(images);
        setStage('gallery');
      } catch {
        setError('사진을 불러오지 못했어요. 파일을 확인해 주세요.');
      }
    };
    element.addEventListener('dragover', prevent);
    element.addEventListener('drop', drop);
    return () => {
      element.removeEventListener('dragover', prevent);
      element.removeEventListener('drop', drop);
    };
  }, [focused, stage, addPhotos]);

  useEffect(() => () => upload.current?.abort(), []);

  async function submit() {
    if (!selected.length || upload.current) return;
    const controller = new AbortController();
    upload.current = controller;
    setError('');
    setCompleted(0);
    try {
      const created = await submitPhotos(selected, controller.signal, setCompleted);
      if (controller.signal.aborted) return;
      // Resubmitting after a failed analysis keeps the addresses entered while waiting.
      setRequestData(prev => prev && !prev.analysisResult ? { ...prev, ...created } : created);
      setStage('analysis');
    } catch {
      if (!controller.signal.aborted) setError('사진을 업로드하지 못했어요. 연결을 확인하고 다시 시도해 주세요.');
      controller.abort();
    } finally {
      upload.current = null;
      setCompleted(null);
    }
  }

  const handleAnalysis = useCallback((patch: RequestData) => {
    setRequestData(prev => prev ? { ...prev, ...patch } : prev);
  }, [setRequestData]);

  // A customer may be entering their addresses when the analysis completes.
  useEffect(() => {
    if (focused && stage === 'analysis' && requestData?.analysisResult) {
      setStage('gallery');
      navigation.navigate('Result');
    }
  }, [focused, stage, requestData?.analysisResult, navigation]);

  const goBack = useCallback(() => {
    setError('');
    if (stage === 'analysis') setStage('gallery');
    else if (stage !== 'camera') setStage('camera');
    else if (navigation.canGoBack()) navigation.goBack();
    else navigation.replace('Main');
  }, [stage, navigation]);

  useEffect(() => {
    if (!focused || camera) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      goBack();
      return true;
    });
    return () => listener.remove();
  }, [focused, camera, goBack]);

  return (
    <View ref={container} style={[styles.page, (camera || review) && styles.black, { paddingTop: top }]}>
      {focused && <StatusBar style={camera || review ? 'light' : 'dark'} />}
      <View style={[styles.content, camera && styles.black, review && styles.sheet, { paddingBottom: Math.max(8, bottom) }]}>
        {camera ? (
          <>
            <PhotoHeader dark enabled={!!selected.length} onBack={goBack} onNext={() => setStage('review')} />
            <CameraCapture
              photos={photos} onCapture={photo => addPhotos([photo])}
              onReview={() => setStage('review')} onPick={pick} onError={setError}
            />
          </>
        ) : stage === 'analysis' && requestData?.estimateId ? (
          <AnalysisProgress
            estimateId={requestData.estimateId}
            expectedPhotos={requestData.images?.length ?? selected.length}
            onBack={goBack}
            onClose={() => navigation.popTo('Main')}
            onComplete={handleAnalysis}
            onEnterDetails={() => navigation.navigate('UserSelect', {
              estimateId: requestData.estimateId!,
            })}
          />
        ) : (
          <PhotoSelector
            review={review}
            photos={photos}
            selected={selected}
            onToggle={photo => setSelected(prev => prev.includes(photo) ? prev.filter(item => item !== photo) : [...prev, photo])}
            onBack={goBack}
            onNext={submit}
            onPick={pick}
          />
        )}
        {!!error && (
          <Pressable style={styles.error} onPress={() => setError('')} accessibilityRole="alert">
            <Text style={styles.message}>{error}</Text>
          </Pressable>
        )}
      </View>
      {completed !== null && <UploadProgress completed={completed} total={selected.length} />}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', backgroundColor: '#fff' },
  content: { flex: 1, width: '100%', maxWidth: 560, backgroundColor: '#fff' },
  black: { backgroundColor: '#000' },
  sheet: { borderTopLeftRadius: 40, borderTopRightRadius: 40 },
  error: { position: 'absolute', bottom: 120, left: 16, right: 16, borderRadius: 16, backgroundColor: '#222E', padding: 16 },
  message: { fontFamily: 'Pretendard-Medium', color: '#fff', textAlign: 'center', fontSize: 15 },
});
