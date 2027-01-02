import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  createPartnerApplication, deletePartnerApplication, getMyPartnerApplication, updatePartnerApplication,
} from '../api/partnerApi';
import { errorCode } from '../../estimate/api/quoteApi';
import { getMyRole } from '../../settings/api/userApi';
import { PageLoading, PageState } from '../../../shared/ui/PageState';
import { Toast } from '../../../shared/ui/Toast';
import { ApplicationForm } from '../components/ApplicationForm';
import { ApplicationStatus } from '../components/ApplicationStatus';
import { PartnerScreen } from '../components/PartnerScreen';
import type { RootStackParamList } from '../../../shared/navigation/navigation';
import type { PartnerApplicationRequest, PartnerProfileResponse } from '../../../domain/partner/partner';
import { goBackOr } from '../../../shared/navigation/goBackOr';

type State =
  | { phase: 'loading' | 'error' }
  | { phase: 'forbidden'; message: string }
  | { phase: 'status'; application: PartnerProfileResponse }
  | { phase: 'form'; application?: PartnerProfileResponse };

const NOT_FOUND = 'PARTNER-001';
const DUPLICATE = 'PARTNER-002';
const FORBIDDEN = 'COMMON-004';
// 사업자등록번호가 다른 업체와 겹치면 서버가 전용 코드 없이 이 값으로 거절한다.
const CONSTRAINT = 'COMMON-003';

const failures: Record<string, string> = {
  [CONSTRAINT]: '이미 등록된 사업자등록번호인지 확인해 주세요.',
  [FORBIDDEN]: '승인된 업체 정보는 앱에서 바꿀 수 없어요.',
  [NOT_FOUND]: '신청 내역을 찾을 수 없어요.',
  [DUPLICATE]: '이미 신청한 내역이 있어요.',
};
/** 화면이 가진 신청 상태가 서버와 달라졌다는 뜻이라 다시 불러온다. */
const outdated = [FORBIDDEN, NOT_FOUND, DUPLICATE];

async function forbiddenMessage() {
  try {
    const role = await getMyRole();
    if (role === 'PARTNER') return '이미 파트너 회원이에요';
    if (role === 'ADMIN') return '관리자 계정은 파트너 신청을 이용할 수 없어요';
    return '파트너 신청 권한이 없어요';
  } catch {
    return '로그인이 필요한 기능이에요';
  }
}

async function loadState(): Promise<State> {
  try {
    return { phase: 'status', application: await getMyPartnerApplication() };
  } catch (error) {
    const code = errorCode(error);
    if (code === NOT_FOUND) return { phase: 'form' };
    if (code === FORBIDDEN) return { phase: 'forbidden', message: await forbiddenMessage() };
    return { phase: 'error' };
  }
}

export default function PartnerApplicationPage({ navigation, route }: NativeStackScreenProps<RootStackParamList, 'PartnerApplication'>) {
  const serviceType = route.params?.serviceType;
  const [state, setState] = useState<State>({ phase: 'loading' });
  const [message, setMessage] = useState('');
  const mounted = useRef(false);

  const load = useCallback(async () => {
    setState({ phase: 'loading' });
    const next = await loadState();
    if (mounted.current) setState(next);
  }, []);

  useEffect(() => {
    mounted.current = true;
    load();
    return () => { mounted.current = false; };
  }, [load]);

  // 새 신청에는 이사 규모가 필요하다. 고르지 않고 들어왔으면 고르는 화면부터 보여 준다.
  const needsScale = state.phase === 'form' && !state.application && !serviceType;
  useEffect(() => {
    if (needsScale) navigation.replace('PartnerSelect');
  }, [needsScale, navigation]);

  const goBack = () => goBackOr(navigation, 'Main');

  const submit = async (request: PartnerApplicationRequest, application?: PartnerProfileResponse) => {
    try {
      const saved = await (application ? updatePartnerApplication : createPartnerApplication)(request);
      if (mounted.current) setState({ phase: 'status', application: saved });
    } catch (error) {
      if (!mounted.current) return;
      const code = errorCode(error);
      if (code === FORBIDDEN && !application) {
        setMessage('파트너 신청 권한이 없어요.');
        return;
      }
      setMessage(failures[code ?? ''] ?? '신청 내용을 보내지 못했어요. 다시 시도해 주세요.');
      if (code && outdated.includes(code)) await load();
    }
  };

  const leave = async () => {
    try {
      await deletePartnerApplication();
      if (mounted.current) setState({ phase: 'form' });
    } catch (error) {
      if (!mounted.current) return;
      setMessage(errorCode(error) === FORBIDDEN
        ? '승인된 업체는 앱에서 탈퇴할 수 없어요.' : '취소하지 못했어요. 다시 시도해 주세요.');
    }
  };

  const content = () => {
    switch (state.phase) {
      case 'status':
        return (
          <ApplicationStatus application={state.application} onLeave={leave}
            onEdit={() => setState({ phase: 'form', application: state.application })} />
        );
      case 'form': {
        const { application } = state;
        if (needsScale) return null;
        return (
          <ApplicationForm saved={application} serviceType={serviceType} onError={setMessage}
            onSubmit={request => submit(request, application)}
            onCancel={() => application && setState({ phase: 'status', application })} />
        );
      }
      case 'forbidden':
        return <PartnerScreen><PageState title={state.message} description="마이페이지에서 계정을 확인해 주세요" action="돌아가기" onAction={goBack} /></PartnerScreen>;
      case 'error':
        return <PartnerScreen><PageState title="정보를 불러오지 못했어요" description="인터넷 연결을 확인하고 다시 시도해 주세요" action="다시 시도" onAction={load} /></PartnerScreen>;
      default:
        return <PartnerScreen><PageLoading /></PartnerScreen>;
    }
  };

  return (
    <>
      {content()}
      {!!message && <Toast message={message} onClose={() => setMessage('')} />}
    </>
  );
}
