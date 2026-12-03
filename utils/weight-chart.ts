import type { PetHealth } from "../api/pet";

const DAY = 86400000;
export const CHART_WIDTH = 320;
export const CHART_HEIGHT = 220;

function dateDay(date: string) {
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
	if (!match) return NaN;
	const [, year, month, day] = match.map(Number);
	const time = Date.UTC(year, month - 1, day);
	return new Date(time).toISOString().slice(0, 10) === date ? time / DAY : NaN;
}

function dayDate(day: number) {
	return new Date(day * DAY).toISOString().slice(0, 10);
}

/** 同一天按记录时间、ID 排序，保证当前体重和变化取到最新一条。 */
export function sortedWeights(records: PetHealth[]) {
	return records
		.filter((r) => r.type === 2 && Number.isFinite(Number(r.value)) && Number(r.value) > 0 && Number.isFinite(dateDay(r.occurDate)))
		.sort((a, b) => a.occurDate.localeCompare(b.occurDate) || (a.occurTime || "").localeCompare(b.occurTime || "") || a.id - b.id);
}

/** days=0 查看全部；其他范围包含今天，横轴始终按实际日期定位。 */
export function buildWeightChart(
	records: PetHealth[],
	days: number,
	band: { min: number; max: number } | null,
	today: string
) {
	const end = dateDay(today);
	const weights = sortedWeights(records).filter((r) => dateDay(r.occurDate) <= end);
	const start = days > 0 ? end - days + 1 : Math.min(end - 1, weights.length ? dateDay(weights[0].occurDate) : end - 29);
	const visible = weights.filter((r) => dateDay(r.occurDate) >= start);
	const reference = band && Number.isFinite(band.min) && Number.isFinite(band.max) && band.max > band.min ? band : null;
	const values = visible.map((r) => Number(r.value));
	if (reference) values.push(reference.min, reference.max);
	const low = values.length ? Math.min(...values) : 0;
	const high = values.length ? Math.max(...values) : 1;
	const padding = Math.max(0.2, (high - low) * 0.15);
	const min = Math.max(0, low - padding);
	const max = high + padding;
	const left = 42, right = 302, top = 36, bottom = 170;
	const y = (value: number) => bottom - ((value - min) / (max - min)) * (bottom - top);
	const points = visible.map((record) => ({
		id: record.id,
		date: record.occurDate,
		value: Number(record.value),
		x: left + ((dateDay(record.occurDate) - start) / Math.max(1, end - start)) * (right - left),
		y: y(Number(record.value))
	}));
	return {
		points,
		startDate: dayDate(start),
		endDate: today,
		left, right, top, bottom,
		band: reference ? { top: y(reference.max), bottom: y(reference.min) } : null,
		yTicks: [0, 1, 2, 3].map((i) => {
			const value = max - (i * (max - min)) / 3;
			return { y: y(value), label: value.toFixed(1) };
		}),
		xTicks: [0, 0.5, 1].map((fraction) => {
			const date = dayDate(Math.round(start + (end - start) * fraction));
			return { x: left + (right - left) * fraction, label: end - start >= 365 ? date.slice(0, 7) : date.slice(5) };
		})
	};
}
