type Vector = [x: number, y: number, z: number];

export const CAMERA_FOV = 50;
const FILL = 0.92; // 화면 가장자리에 남기는 여백
const DIRECTION: Vector = [1, 0.8, 1]; // 적재 그림과 같은 쪽에서 내려다본다

const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const scale = (v: Vector, n: number): Vector => [v[0] * n, v[1] * n, v[2] * n];
const unit = (v: Vector) => scale(v, 1 / Math.sqrt(dot(v, v)));
const cross = (a: Vector, b: Vector): Vector =>
  [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

const toward = unit(DIRECTION);
const right = unit(cross([0, 1, 0], toward));
const up = cross(toward, right);

/** 중심이 center이고 크기가 size인 공간이 화면 비율과 상관없이 모두 보이는 카메라 위치 (m). */
export function fitCamera(center: Vector, size: Vector, aspect: number): Vector {
  const vertical = Math.tan(CAMERA_FOV * Math.PI / 360) * FILL;
  const horizontal = vertical * aspect;
  const corners = [-0.5, 0.5].flatMap(x => [-0.5, 0.5].flatMap(y => [-0.5, 0.5].map(
    (z): Vector => [x * size[0], y * size[1], z * size[2]])));
  const distance = Math.max(...corners.map(corner => dot(corner, toward)
    + Math.max(Math.abs(dot(corner, right)) / horizontal, Math.abs(dot(corner, up)) / vertical)));
  const offset = scale(toward, distance);
  return [center[0] + offset[0], center[1] + offset[1], center[2] + offset[2]];
}
