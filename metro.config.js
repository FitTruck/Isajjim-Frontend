const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// @react-three/fiber와 zustand가 ESM(.mjs, .esm.js)으로 로드되어
// import.meta SyntaxError 발생. resolveRequest로 CJS 파일을 직접 지정.
const originalResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  // @react-three/fiber → CJS 강제
  if (moduleName === '@react-three/fiber') {
    return {
      type: 'sourceFile',
      filePath: path.resolve(__dirname, 'node_modules/@react-three/fiber/dist/react-three-fiber.cjs.js'),
    };
  }

  // three → CJS 하나로 고정. 위에서 CJS로 바꾼 fiber와 ESM인 drei·앱 코드가 서로 다른 파일을 불러와
  // 두 벌이 되면, OrbitControls가 카메라를 알아보지 못해 확대를 꺼 버린다.
  if (moduleName === 'three') {
    return {
      type: 'sourceFile',
      filePath: path.resolve(__dirname, 'node_modules/three/build/three.cjs'),
    };
  }

  // zustand 및 서브패스 → CJS 강제
  if (moduleName === 'zustand' || moduleName.startsWith('zustand/')) {
    const subpath = moduleName === 'zustand' ? 'index' : moduleName.slice('zustand/'.length);
    const cjsPath = path.resolve(__dirname, `node_modules/zustand/${subpath}.js`);
    return { type: 'sourceFile', filePath: cjsPath };
  }

  if (originalResolveRequest) {
    return originalResolveRequest(context, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
