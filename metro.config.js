const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

const originalResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === '@react-three/fiber') {
    return {
      type: 'sourceFile',
      filePath: path.resolve(__dirname, 'node_modules/@react-three/fiber/dist/react-three-fiber.cjs.js'),
    };
  }

  if (moduleName === 'three') {
    return {
      type: 'sourceFile',
      filePath: path.resolve(__dirname, 'node_modules/three/build/three.cjs'),
    };
  }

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
