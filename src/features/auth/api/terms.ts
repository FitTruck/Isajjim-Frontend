import axios from 'axios';
import { BACKEND_DOMAIN } from '../../../shared/config/Server';

const url = BACKEND_DOMAIN + '/api/v1/auth/agree-terms';
const options = (token: string) => ({
  headers: { Authorization: 'Bearer ' + token },
  timeout: 10000,
});

export async function getAgreeTerms(token: string): Promise<boolean> {
  const response = await axios.get(url, options(token));
  return response.data.data === true;
}

export async function postAgreeTerms(token: string): Promise<void> {
  await axios.post(url, null, options(token));
}
