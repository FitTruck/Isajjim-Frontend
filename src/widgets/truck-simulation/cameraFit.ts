type Vector = [x: number, y: number, z: number];

export const CAMERA_FOV = 50;
const FILL = 0.92;
const DIRECTION: Vector = [1, 0.8, 1];

const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const scale = (v: Vector, n: number): Vector => [v[0] * n, v[1] * n, v[2] * n];
const unit = (v: Vector) => scale(v, 1 / Math.sqrt(dot(v, v)));
const cross = (a: Vector, b: Vector): Vector =>
  [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const toward = unit(DIRECTION);
const right = unit(cross([0, 1, 0], toward));
const up = cross(toward, right);

/** 모든 점이 화면에 들어오도록 원점에서 카메라까지 떨어뜨린 위치 */
function standBack(points: Vector[], aspect: number): Vector {
  const vertical = Math.tan(CAMERA_FOV * Math.PI / 360) * FILL;
  const horizontal = vertical * aspect;
  const distance = Math.max(...points.map(point => dot(point, toward)
    + Math.max(Math.abs(dot(point, right)) / horizontal, Math.abs(dot(point, up)) / vertical)));
  return scale(toward, distance);
}

export function fitCamera(center: Vector, size: Vector, aspect: number): Vector {
  const corners = [-0.5, 0.5].flatMap(x => [-0.5, 0.5].flatMap(y => [-0.5, 0.5].map(
    (z): Vector => [x * size[0], y * size[1], z * size[2]])));
  const offset = standBack(corners, aspect);
  return [center[0] + offset[0], center[1] + offset[1], center[2] + offset[2]];
}

/** 원점에 놓인 상자를 한 바퀴 돌려도 잘리지 않는 카메라 위치 */
export function fitTurningCamera([width, height, depth]: Vector, aspect: number): Vector {
  const radius = Math.hypot(width, depth) / 2;
  const sweep = Array.from({ length: 72 }, (_, i) => i * Math.PI / 36).flatMap(angle => [-0.5, 0.5].map(
    (y): Vector => [radius * Math.cos(angle), y * height, radius * Math.sin(angle)]));
  return standBack(sweep, aspect);
}
