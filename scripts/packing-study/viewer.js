// This runs in the same offline ES module as evaluation.ts. Imported CSV is never evaluated.
const el = id => document.getElementById(id);
const pct = n => (n * 100).toFixed(1) + '%';
const units = n => n === null ? '—' : n + '개';
const datasets = { ...experiments, example: exampleData };
const modes = ['confirm', 'forward', 'experiment', 'example', 'imported'];
let mode, rows, report, active, importedName, fileRequest = 0;
let examples = [];
const sourceLabel = { measured: '실측 기록', synthetic: '합성 시험', example: '입력 예시' };

function download(name, contents, type) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function setOptions(node, allowed, names) {
  const previous = node.value;
  node.replaceChildren(...Object.keys(names).filter(key => allowed.has(key)).map(key => new Option(names[key], key)));
  if (allowed.has(previous)) node.value = previous;
}

function showDataset(key) {
  const input = parseStudy(datasets[key]);
  mode = key;
  rows = input;
  for (const name of modes) {
    el(name).hidden = !datasets[name];
    el(name).setAttribute('aria-pressed', String(name === mode));
  }
  el('results').hidden = el('filters').hidden = el('notice').hidden = false;
  el('error').hidden = true;
  el('save').disabled = false;
  const text = {
    synthetic: '집마다 옷 두 묶음을 아홉 구도로 비교했습니다. 실물 포장과 탐지 누락은 검증 전입니다.',
    example: '화면 사용법을 보여주는 가상 수치입니다. 실제 준비 수량을 정할 때 사용하지 마세요.',
    measured: '입력한 실측 자료에만 해당합니다. 새 집에서의 부족률은 별도로 확인해 주세요.',
  };
  const source = rows[0].source;
  const title = document.createElement('b');
  title.textContent = sourceLabel[source];
  el('notice').className = source === 'example' ? 'notice example' : 'notice';
  const description = key === 'imported' && source === 'synthetic' ? '불러온 합성 기록입니다.' : text[source];
  const stage = key === 'confirm' ? '앞선 시험과 겹치지 않는 집에서 확인했습니다. ' : '';
  el('notice').replaceChildren(title, document.createTextNode(
    (key === 'imported' ? importedName + ' · ' : '') + stage + description));
  setOptions(el('category'), new Set(rows.map(row => row.category)), categories);
  updateBoxes();
}

function updateBoxes() {
  setOptions(el('box'), new Set(rows.filter(r => r.category === el('category').value).map(r => r.box)), boxNames);
  analyze(true);
}

function analyze(reset) {
  const target = Number(el('target').value);
  el('goal').textContent = '100집 중 박스가 모자라는 집을 ' + target + '집 이하로 줄이는 게 목표입니다.';
  report = evaluate(rows, target, { confirm: mode === 'confirm' });
  active = report.find(r => r.box === el('box').value && r.category === el('category').value);
  if (reset) el('expected').value = experiments[mode] ? (active.box === 'BOX_5' ? 6 : 5) : 1;
  const { reserve, calibrationHomes, calibrationMissing, testHomes, incompleteHomes, bands, testViews } = active;
  const { base, upper } = bands.all;
  el('sample').textContent = '보정 ' + calibrationHomes + '/' + (calibrationHomes + calibrationMissing) +
    '건 · 시험 ' + (testHomes - incompleteHomes) + '/' + testHomes + '건';
  const status = el('status');
  const line = el('rateLine');
  const adequate = upper && upper.shortRate <= target / 100;
  status.className = !adequate || upper.upper95 > target / 100 ? 'warn' : '';
  status.textContent = !upper ? '자료 부족' : !adequate ? '목표 초과'
    : upper.upper95 > target / 100 ? '관측치만 목표 이내' : '신뢰상한도 목표 이내';
  const big = document.createElement('strong');
  big.textContent = upper ? pct(upper.shortRate) : '—';
  line.replaceChildren(big, document.createTextNode(upper
    ? upper.n + '건 중 ' + upper.short + '건 부족'
    : reserve === null ? '보정 기록이 더 필요합니다' : '완전한 시험 기록이 없습니다'));
  drawOutcomes(upper, incompleteHomes);
  el('uncertainty').textContent = upper
    ? '부족률의 95% 단측 신뢰상한은 ' + pct(upper.upper95) + '입니다. ' +
      (upper.upper95 > target / 100 ? '목표 달성을 확정하기 어렵습니다.' : '표본과 같은 조건에서만 해석하세요.')
    : '목표 ' + target + '%에서는 완전히 측정된 보정 기록이 최소 ' + Math.ceil(100 / target) + '건 필요합니다.';
  el('risk').textContent = upper
    ? '부족한 집과 미측정 ' + incompleteHomes + '건을 합치면 ' +
      (upper.short + incompleteHomes) + '/' + testHomes + '건(' + pct(active.unresolvedRate) + ')입니다.'
    : '미측정이 있는 시험 기록 ' + incompleteHomes + '건을 구분했습니다.';
  el('reason').textContent = reserve === null ? '보정 기록이 부족해 준비 수량을 정하지 않았습니다.'
    : reserve === 0 ? '보정 표본에서는 여분 없이도 목표를 충족했습니다.'
    : '보정 ' + calibrationHomes + '건에서 여분 ' + (reserve - 1) + '개면 ' + active.oneLessShort +
      '건, ' + reserve + '개면 ' + active.calibrationShort + '건이 부족했습니다.';
  el('with').textContent = reserve === null ? '여분 포함' : '여분 ' + reserve + '개';
  const body = el('bands').tBodies[0];
  body.replaceChildren();
  const warning = [];
  for (const [field, label] of [['all','전체'], ['zero','0개'], ['small','1–3개'], ['large','4개 이상']]) {
    const band = bands[field];
    if (field === 'zero' && !band.base) continue;
    const tr = body.insertRow();
    tr.insertCell().textContent = label;
    showRate(tr.insertCell(), band.base, null);
    showRate(tr.insertCell(), band.upper, target);
    tr.insertCell().textContent = band.upper ? band.upper.extra.toFixed(2) + '개' : '—';
    if (field !== 'all' && band.upper && band.upper.shortRate > target / 100) warning.push(label);
  }
  el('warning').textContent = warning.length ? warning.join(', ') +
    ' 구간의 부족률이 목표를 넘었습니다. 전체 평균만으로 여분을 결정하기 어렵습니다.' : '';
  el('metrics').textContent = base
    ? '사용량의 평균 절대 오차 ' + base.mae.toFixed(2) + '개' +
      (upper ? ' · 준비 후 가장 많이 부족한 수량 ' + upper.worstShortage + '개' : '') +
      ' · 구간은 기준 포장 수량으로 나눕니다.' : '아직 비교할 시험 기록이 없습니다.';
  el('calibration').textContent = '학습 ' + active.trainingHomes + '건은 계산에서 제외했습니다. 보정 ' +
    (calibrationHomes + calibrationMissing) + '건 중 ' + calibrationHomes + '건, 시험 ' + testHomes +
    '건 중 ' + (testHomes - incompleteHomes) + '건을 사용했습니다. 시험 구도 ' + testViews + '개 중 ' +
    active.missingViews + '개가 미측정입니다.';
  el('method').textContent = active.corrected === null || reserve === null
    ? '유한 표본 보정과의 비교는 자료가 충분할 때 표시합니다.'
    : '보정 자료에서 목표 부족률 ' + target + '%를 만족하는 최소 고정 여분은 ' + reserve + '개입니다. 보정 집 수에 1을 더한 뒤 ' +
      (100 - target) + '% 순위를 올림하는 보수적인 방법은 ' + active.corrected + '개입니다.';
  renderRounding();
  updateTotal();
  renderRecords();
}

function renderRounding() {
  const { rounding, proportional, tiered, bands, reserve, target, incompleteHomes, testHomes } = active;
  examples = [];
  el('balanced').hidden = true;
  el('rounding').hidden = !rounding;
  if (!rounding) return;
  const body = el('alternatives').tBodies[0];
  const riskBody = el('methodRisk').tBodies[0];
  body.replaceChildren();
  riskBody.replaceChildren();
  const choices = [
    ['fixed', '고정 여분', { reserve }, reserve, bands.all.upper, bands.large.upper],
    ['rounding', '남는 공간 반영', rounding, rounding.meanReserve, rounding.all, rounding.large],
  ];
  if (proportional) choices.push(['proportional', '분량에 비례', proportional, proportional.meanReserve, proportional.all, proportional.large]);
  if (tiered) choices.push(['tiered', '구간별 조정', { kind: 'clothing-tiers' }, tiered.meanReserve, tiered.all, tiered.large]);
  el('tierExplain').hidden = !tiered;
  el('cheapest').textContent = '시험에서 목표 부족률을 충족한 방식이 없습니다.';
  for (const [id, name, rule, mean, all, large] of choices) {
    const tr = body.insertRow();
    if (id === active.leastWithLarge?.id) {
      el('balanced').hidden = false;
      el('balancedName').textContent = '전체와 4개 이상에서 모두 ' + target + '% 이내로 여분이 가장 적었던 방식 · ' + name;
      el('balancedFigures').textContent = '평균 여분 ' + mean.toFixed(2) + '개 · 전체 부족률 ' +
        pct(all.shortRate) + ' · 4개 이상 부족률 ' + pct(large.shortRate);
    }
    if (id === active.leastObserved?.id) {
      tr.className = 'least';
      el('cheapest').textContent = '이 시험에서 부족률 ' + target + '% 이내로 여분을 가장 적게 쓴 방식은 ‘' +
        name + '’입니다. 평균 여분 ' + mean.toFixed(2) + '개, 부족률 ' + pct(all.shortRate) +
        ', 95% 단측 신뢰상한 ' + pct(all.upper95) + '입니다.' +
        (large && large.shortRate > target / 100 ? ' 4개 이상에서의 부족률은 ' + pct(large.shortRate) + '로 목표를 넘습니다.' : '') +
        (all.upper95 > target / 100 ? ' 다른 집에서도 목표를 지킬지는 더 확인해야 합니다.' : '');
    }
    tr.insertCell().textContent = name;
    examples.push({ cell: tr.insertCell(), rule });
    tr.insertCell().textContent = mean.toFixed(2) + '개';
    showRate(tr.insertCell(), all, target);
    showRate(tr.insertCell(), large, target);
    const detail = riskBody.insertRow();
    detail.insertCell().textContent = name;
    const confidence = detail.insertCell();
    confidence.textContent = pct(all.upper95);
    confidence.className = all.upper95 > target / 100 ? 'high' : 'good';
    const unresolved = all.short + incompleteHomes;
    showRate(detail.insertCell(), { n: testHomes, short: unresolved, shortRate: unresolved / testHomes }, null);
    detail.insertCell().textContent = units(all.worstShortage);
  }
  const saved = reserve - rounding.meanReserve;
  const diff = (rounding.all.shortRate - bands.all.upper.shortRate) * 100;
  const impact = diff === 0 ? '부족률은 같습니다.' : '부족률은 ' +
    Math.abs(diff).toFixed(1) + '%p ' + (diff > 0 ? '높아집니다.' : '낮아집니다.');
  el('roundingSummary').textContent = '남는 공간을 반영하면 고정 여분보다 ' + (Math.abs(saved) < 0.005 ? '평균 여분은 같고 ' :
    '집마다 평균 ' + Math.abs(saved).toFixed(2) + '개를 ' + (saved > 0 ? '덜 준비하고 ' : '더 준비하고 ')) + impact;
  el('roundingExplain').textContent = '남는 공간을 반영할 때는 예상량에 ' + (rounding.bufferMicro / 1e6) +
    '박스 분량을 더한 뒤 한 번만 올립니다. ' +
    (rounding.all.shortRate > target / 100 ? '이 방식은 시험에서 목표 부족률을 넘었습니다.'
      : '관측값이 목표 이내여도 실제 이사에서는 추가 확인이 필요합니다.');
  el('proportionalExplain').textContent = proportional
    ? '분량에 비례할 때는 보정 집 수에 1을 더한 순위로 여유율을 정했습니다. 예상량의 ' +
      ((1e6 + proportional.ratioMicro) / 1e6) + '배를 한 번만 올립니다.'
    : '분량에 비례하는 방식은 이 기록에서 계산할 수 없습니다.';
}

function updateExample() {
  if (!examples.length) return;
  const field = el('expected');
  const used = field.valueAsNumber;
  const valid = field.validity.valid && used > 0;
  const fill = el('fill').valueAsNumber;
  el('fill').disabled = !valid;
  el('fillLabel').textContent = valid ? fill + '%' : '—';
  const amount = (used - 1) * 1e6 + fill * 10000;
  el('amountExample').textContent = valid
    ? '예상 ' + (amount / 1e6).toFixed(2) + '박스 분량' : '예상 사용량을 1개 이상으로 설정하세요.';
  for (const { cell, rule } of examples) {
    const total = valid ? prepareBoxes(amount, rule) : null;
    cell.textContent = Number.isSafeInteger(total) ? units(total) : '—';
  }
}

function showRate(cell, stat, target) {
  if (!stat) { cell.textContent = '—'; return; }
  cell.textContent = pct(stat.shortRate);
  const fraction = document.createElement('span');
  fraction.textContent = stat.short + ' / ' + stat.n;
  cell.append(fraction);
  if (target !== null) cell.className = stat.shortRate > target / 100 ? 'high' : 'good';
}

function drawOutcomes(upper, missing) {
  const plot = el('houseplot'), legend = el('legend');
  plot.replaceChildren();
  legend.replaceChildren();
  if (!upper) return;
  const count = upper.n + missing;
  const groups = [['ok', '충분', upper.n - upper.short], ['short', '부족', upper.short], ['miss', '미측정', missing]];
  const columns = Math.min(25, Math.ceil(count / Math.ceil(count / 25)));
  plot.style.setProperty('--columns', Math.max(10, columns));
  for (const [style, name, n] of groups) {
    const tag = document.createElement('span');
    const dot = document.createElement('i');
    dot.className = style;
    tag.append(dot, document.createTextNode(name + ' ' + n + '건'));
    legend.append(tag);
    if (count <= 250) {
      for (let i = 0; i < n; i++) plot.append(dot.cloneNode());
    } else if (n) {
      const strip = dot.cloneNode();
      strip.style.flex = String(n);
      plot.append(strip);
    }
  }
  plot.style.display = count > 250 ? 'flex' : 'grid';
}

function renderRecords() {
  const body = el('records').tBodies[0];
  body.replaceChildren();
  const { test, reserve } = active;
  const sorted = [...test].sort((a,b) => (b.shortage ?? -1) - (a.shortage ?? -1));
  for (const row of sorted.slice(0, 300)) {
    const tr = body.insertRow();
    const range = value => row.missing || value === null ? '—' : row.min === row.max
      ? units(row.min + value) : (row.min + value) + '–' + units(row.max + value);
    const label = row.missing ? '미측정' : reserve === null ? '보류'
      : row.shortage > reserve ? units(row.shortage - reserve) + ' 부족' : '충분';
    for (const value of [row.home, units(row.actual), range(0), range(reserve), label]) tr.insertCell().textContent = value;
    if (!row.missing && reserve !== null && row.shortage > reserve) tr.lastElementChild.className = 'high';
  }
  el('recordCount').textContent = test.length > 300 ? '상위 300건을 표시합니다. 결과 파일에 전체 기록이 있습니다.'
    : '한 집의 여러 구도는 범위로 표시합니다. 미측정이 있는 집은 수량 비교에서 제외합니다.';
}

function drawBoxes(used, reserve) {
  const svg = el('boxes');
  svg.replaceChildren();
  if (used === null || reserve === null) return;
  // A small isometric stack for an illustrative household. Preserve the exact total in text.
  const total = used + reserve;
  const visible = Math.min(12, total);
  const positions = [[0,0],[1,0],[0,1],[1,1],[0,2],[1,2]];
  for (let index = 0; index < visible; index++) {
    const [i,j] = positions[index % 6];
    const extra = index >= visible - Math.min(reserve, visible);
    const colors = extra ? ['#ffc495','#f78545','#db5c22'] : ['#d9f4e5','#8bc7b2','#4b9c87'];
    const x = 126 + 38 * (i-j), y = 12 + 18 * (i+j) + (total > 6 ? 35 : 17) - (index >= 6 ? 35 : 0);
    const shape = document.createElementNS(svg.namespaceURI,'g');
    shape.setAttribute('transform','translate(' + x + ' ' + y + ')');
    const faces = ['M0 0 38 18 0 36 -38 18Z','M-38 18 0 36 0 71 -38 53Z','M0 36 38 18 38 53 0 71Z'];
    for (const [side,d] of faces.entries()) {
      const path = document.createElementNS(svg.namespaceURI,'path');
      path.setAttribute('d',d);
      path.setAttribute('fill',colors[side]);
      path.setAttribute('stroke','#123633');
      path.setAttribute('stroke-width','1.3');
      shape.append(path);
    }
    const tape = document.createElementNS(svg.namespaceURI, 'path');
    tape.setAttribute('d','M-22 11 15 29v10l8 -4V25L-14 7Z');
    tape.setAttribute('fill',extra ? '#ffead2' : '#effaf4');
    tape.setAttribute('fill-opacity','0.76');
    shape.append(tape);
    svg.append(shape);
  }
  svg.setAttribute('viewBox',total > 6 ? '0 0 215 180' : '0 0 215 156');
}

function updateTotal() {
  const field = el('expected');
  const used = field.validity.valid && field.value !== '' ? field.valueAsNumber : null;
  const reserve = active.reserve;
  const ready = reserve !== null && used !== null;
  el('minus').disabled = used === null || used <= 0;
  el('plus').disabled = used === null || used >= 9999;
  el('reserve').textContent = units(reserve);
  el('total').textContent = ready ? String(used + reserve) : used === null ? '입력 확인' : '보류';
  el('unit').hidden = !ready;
  el('total').className = !ready || used + reserve > 999 ? 'long' : '';
  drawBoxes(used, reserve);
  updateExample();
}

function renderCase() {
  const group = el('caseItem').value;
  const books = group === 'books';
  const quantity = el('caseCount').valueAsNumber;
  el('caseValue').textContent = quantity + (books ? '권' : '묶음');
  el('caseInfo').textContent = books
    ? '책 한 권의 크기는 20 × 14 × 2.5cm입니다. 권당 무게만 바꿉니다.'
    : '완충재를 넣은 한 묶음은 바닥 25 × 25cm, 무게 3kg입니다. 세워서 담고 높이만 바꿉니다.';
  el('caseBase').textContent = books ? '권당 600g' : '높이 15cm';
  el('caseOther').textContent = books ? '권당 700g' : '높이 18cm';
  const body = el('caseTable').tBodies[0];
  body.replaceChildren();
  const assumptions = [];
  for (const type of BOX_TYPES) {
    const spec = BOX_SPECS[type];
    const { width, depth, height } = spec.innerMm;
    assumptions.push(spec.name + ' ' + [width, depth, height].map(mm => mm / 10).join(' × ') +
      'cm, 내용물 ' + spec.maxWeightG / 1000 + 'kg');
    const counts = [false, true].map(changed => {
      const item = books
        ? { sizeMm: { width: 200, depth: 140, height: 25 }, weightG: changed ? 700 : 600 }
        : { sizeMm: { width: 250, depth: 250, height: changed ? 180 : 150 }, weightG: 3000, rotation: 'upright' };
      const packed = packSmallItems([{ ...item, quantity, group, sourceId: 'sample' }], spec);
      return packed.separate.length ? null : packed.boxes.length;
    });
    const row = body.insertRow();
    row.insertCell().textContent = spec.name;
    for (const count of counts) row.insertCell().textContent = count === null ? '별도 적재' : units(count);
    row.insertCell().textContent = counts.includes(null) ? '—' : units(counts[1] - counts[0]);
  }
  el('caseSpecs').textContent = assumptions.join(' · ');
}

el('caseCount').oninput = renderCase;
el('caseItem').onchange = () => {
  const books = el('caseItem').value === 'books';
  el('caseCount').max = books ? 100 : 40;
  el('caseCount').value = books ? 16 : 6;
  renderCase();
};
renderCase();
el('minus').onclick = () => { el('expected').stepDown(); updateTotal(); };
el('plus').onclick = () => { el('expected').stepUp(); updateTotal(); };
el('expected').oninput = updateTotal;
el('fill').oninput = updateExample;
el('category').onchange = updateBoxes;
el('box').onchange = () => analyze(true);
el('target').onchange = () => analyze(false);
el('open').onclick = () => el('file').click();
el('template').onclick = () => download('template.csv', '\uFEFF' + CSV_HEADER + '\r\n', 'text/csv');
el('sampleDownload').onclick = () => download('example.csv', '\uFEFF' + exampleData, 'text/csv');
el('save').onclick = () => download('packing-study.json', JSON.stringify({
  source: rows[0].source, cohort: mode, target: Number(el('target').value), groups: report,
}, null, 2), 'application/json');
for (const key of modes) el(key).onclick = () => { fileRequest++; showDataset(key); };
el('file').onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = '';
  const request = ++fileRequest;
  try {
    if (file.size > 5 * 1024 * 1024) throw new Error('CSV 파일을 5MB 이내로 나눠 주세요.');
    const text = await file.text();
    if (request !== fileRequest) return;
    datasets.imported = text;
    importedName = file.name;
    showDataset('imported');
  } catch (error) {
    if (request !== fileRequest) return;
    datasets.imported = '';
    el('imported').hidden = true;
    el('save').disabled = true;
    el('results').hidden = el('filters').hidden = el('notice').hidden = true;
    el('error').textContent = '기록을 열지 못했습니다. ' + error.message;
    el('error').hidden = false;
    el('help').open = true;
  }
};
showDataset(modes.find(key => datasets[key]));
