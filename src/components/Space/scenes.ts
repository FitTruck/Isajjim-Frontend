// 3D 화면을 따로따로 지연 로딩하면 함께 쓰는 three.js가 웹의 첫 화면 번들로 옮겨진다. 그래서 한 묶음으로 불러온다.
export { default as HomeTruckScene } from '../Home/HomeTruckScene';
export { default as Space3D } from './Space3D';
