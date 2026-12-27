const path = require('path');

const API = 'https://api.figma.com/v1';
const FORMATS = { svg: 'svg', png: 'png', jpg: 'jpg', jpeg: 'jpg', pdf: 'pdf' };

function entriesOf(nodes) {
  return Object.entries(nodes).map(([file, target]) => {
    const normalized = path.posix.normalize(file);
    if (normalized !== file || !file.startsWith('assets/')) {
      throw new Error(`${file}: assets 폴더 안의 파일만 받을 수 있습니다`);
    }
    const format = FORMATS[path.posix.extname(file).slice(1).toLowerCase()];
    if (!format) throw new Error(`${file}: svg, png, jpg, pdf 파일만 받을 수 있습니다`);
    const { node, scale = 1 } = typeof target === 'string' ? { node: target } : target;
    return { file, node, format, scale: format === 'svg' || format === 'pdf' ? 1 : scale };
  });
}

async function exportAssets({ file: figmaFile, nodes }, { token, fetch = globalThis.fetch }) {
  const entries = entriesOf(nodes);
  const groups = new Map();
  for (const entry of entries) {
    const id = `${entry.format}@${entry.scale}`;
    groups.set(id, [...(groups.get(id) ?? []), entry]);
  }

  const urls = new Map();
  for (const group of groups.values()) {
    const { format, scale } = group[0];
    const ids = [...new Set(group.map(entry => entry.node))].join(',');
    const query = new URLSearchParams({ ids, format, scale: String(scale) });
    const response = await fetch(`${API}/images/${figmaFile}?${query}`, { headers: { 'X-Figma-Token': token } });
    if (!response.ok) throw new Error(`피그마 이미지 요청이 실패했습니다 (${response.status})`);
    const { err, images } = await response.json();
    if (err) throw new Error(`피그마 이미지 요청이 실패했습니다 (${err})`);
    for (const entry of group) urls.set(entry, images?.[entry.node]);
  }

  const files = [];
  for (const entry of entries) {
    const url = urls.get(entry);
    if (!url) throw new Error(`${entry.file}: 피그마에서 ${entry.node} 노드를 그리지 못했습니다`);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${entry.file}: 이미지를 받지 못했습니다 (${response.status})`);
    files.push({ path: entry.file, bytes: Buffer.from(await response.arrayBuffer()) });
  }
  return files;
}

module.exports = { exportAssets };
