const fs = require('fs');
const path = require('path');
const { buildTokens } = require('./tokens');
const { exportAssets } = require('./figmaAssets');

const root = path.resolve(__dirname, '../..');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));

async function main() {
  fs.writeFileSync(path.join(root, 'src/theme/tokens.ts'), buildTokens(read('design/tokens.json')));
  console.log('design/tokens.json → src/theme/tokens.ts');

  const assets = read('design/assets.json');
  const token = process.env.FIGMA_TOKEN;
  if (!token || !assets.file || !Object.keys(assets.nodes).length) {
    console.log('피그마 토큰이나 design/assets.json 설정이 없어 에셋은 건너뜁니다');
    return;
  }
  for (const file of await exportAssets(assets, { token })) {
    fs.mkdirSync(path.dirname(path.join(root, file.path)), { recursive: true });
    fs.writeFileSync(path.join(root, file.path), file.bytes);
    console.log(`피그마 → ${file.path}`);
  }
}

main().catch(error => {
  console.error(error.message);
  process.exit(1);
});
