import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { buildWeightChart, sortedWeights } from '../utils/weight-chart.ts';

const record = (id, date, value = 4, extra = {}) => ({ id, petId: 2, type: 2, itemName: '体重记录', occurDate: date, value, cycleDays: 0, ...extra });
const today = '2026-11-10';

test('周月年范围包含今天、排除边界外的记录，横轴随范围改变', () => {
  const records = [record(1, '2025-11-10'), record(2, '2025-11-11'), record(3, '2026-10-11'), record(4, '2026-10-12'), record(5, '2026-11-03'), record(6, '2026-11-04'), record(7, today), record(8, '2026-11-11')];
  const week = buildWeightChart(records, 7, null, today);
  const month = buildWeightChart(records, 30, null, today);
  const year = buildWeightChart(records, 365, null, today);
  assert.deepEqual(week.points.map(p => p.id), [6, 7]);
  assert.deepEqual(month.points.map(p => p.id), [4, 5, 6, 7]);
  assert.deepEqual(year.points.map(p => p.id), [2, 3, 4, 5, 6, 7]);
  assert.equal(week.startDate, '2026-11-04');
  assert.equal(month.startDate, '2026-10-12');
  assert.equal(year.startDate, '2025-11-11');
  assert.ok(month.points.find(p => p.id === 6).x > week.points[0].x);
  assert.notDeepEqual(week.xTicks, month.xTicks);
});

test('全部范围包含多年前记录，数据点按真实日期间隔分布', () => {
  const chart = buildWeightChart([record(3, today, 9.3), record(2, '2020-02-20', 2.1), record(1, '2020-02-10', 2)], 0, null, today);
  assert.deepEqual(chart.points.map(p => p.id), [1, 2, 3]);
  assert.equal(chart.startDate, '2020-02-10');
  const [a, b, c] = chart.points;
  assert.ok(b.x - a.x < (c.x - b.x) / 100);
  assert.equal(c.x, chart.right);
  assert.equal(chart.xTicks[0].label, '2020-02');
});

test('空数据、单条、等值和参考区间均产生有效坐标', () => {
  for (const records of [[], [record(1, today)], [record(1, '2026-11-09'), record(2, today)]]) {
    const chart = buildWeightChart(records, 30, { min: 3, max: 6 }, today);
    assert.equal(chart.points.length, records.length);
    assert.ok(chart.band.top < chart.band.bottom);
    chart.points.forEach(p => assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y) && p.y >= chart.top && p.y <= chart.bottom));
  }
  const single = buildWeightChart([record(1, today)], 0, null, today);
  assert.ok(Number.isFinite(single.points[0].x));
});

test('忽略无效体重与日期，同日按时间和 ID 取最新记录', () => {
  const records = [record(3, today, '5.00', { occurTime: '12:00' }), record(2, today, 4, { occurTime: '12:00' }), record(1, today, 3, { occurTime: '09:00' }), record(4, today, 0), record(5, today, NaN), record(6, 'bad-date'), record(7, '2026-02-30'), record(8, today, 3, { type: 0 })];
  assert.deepEqual(sortedWeights(records).map(r => r.id), [1, 2, 3]);
  assert.equal(records[0].id, 3);
});

test('健康列表不传可选类型时省略字段，显式的 0 和 2 保持筛选', () => {
  const require = createRequire(import.meta.url);
  const { transformSync } = require('esbuild');
  const source = readFileSync(new URL('../api/pet.ts', import.meta.url), 'utf8');
  const code = transformSync(source, { loader: 'ts', format: 'cjs' }).code;
  const requests = [];
  const context = { exports: {}, module: { exports: {} }, require: () => ({ request: options => requests.push(options) }) };
  runInNewContext(code, context);
  context.module.exports.healthList(2);
  context.module.exports.healthList(2, 0);
  context.module.exports.healthList(2, 2);
  assert.equal(JSON.stringify(requests.map(r => r.data)), '[{"petId":2},{"petId":2,"type":0},{"petId":2,"type":2}]');
  assert.equal(Object.hasOwn(requests[0].data, 'type'), false);
});
