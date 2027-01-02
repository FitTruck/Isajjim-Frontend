import api from '../../../shared/api/axiosInstance';

export interface MovingRoute {
  distance: number;
  duration: number;
  points: [number, number][];
}

export async function getMovingRoute(origin: string, destination: string, signal: AbortSignal): Promise<MovingRoute> {
  const response = await api.post<{ data: MovingRoute }>(
    '/api/v1/moving-routes',
    { origin, destination },
    {
      signal,
      timeout: 20000,
    },
  );
  const route = response.data?.data;
  if (
    !route ||
    !Number.isFinite(route.distance) ||
    route.distance <= 0 ||
    !Number.isFinite(route.duration) ||
    route.duration <= 0 ||
    !Array.isArray(route.points) ||
    route.points.length < 2 ||
    !route.points.every(
      p =>
        Array.isArray(p) &&
        p.length === 2 &&
        p.every(Number.isFinite) &&
        p[0] >= 124 &&
        p[0] <= 132 &&
        p[1] >= 32 &&
        p[1] <= 39,
    )
  ) {
    throw new Error('경로 정보를 확인할 수 없습니다.');
  }
  return route;
}
