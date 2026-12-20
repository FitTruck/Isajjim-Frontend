// React Navigation would otherwise restore the query after the callback clears the address bar.
export function stripWebCallbackQuery(path: string) {
  const [pathname] = path.split('?', 1);
  return pathname === '/oauth2/callback' || pathname === '/oauth2/callback/' ? pathname : path;
}

export function readWebCallbackTokens({ hash, search }: Pick<Location, 'hash' | 'search'>) {
  // Read the pair from one source. A partial or failed fragment must not reuse query tokens.
  const params = new URLSearchParams(hash.slice(1) || search);
  const access = params.getAll('accessToken');
  const refresh = params.getAll('refreshToken');
  if (params.has('error') || access.length !== 1 || refresh.length !== 1 || !access[0] || !refresh[0]) {
    return null;
  }
  return { accessToken: access[0], refreshToken: refresh[0] };
}
