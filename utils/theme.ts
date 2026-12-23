import { computed, ref } from "vue";

const KEY = "maoyu_theme";

// 色板预览可比实际按钮更浅。原生 switch 和页面的 --m-primary 共用同一个实色。
export const THEMES = [
	{ key: "leaf", name: "叶片绿", color: "#48aa7b", primary: "#48aa7b" },
	{ key: "amber", name: "暖阳黄", color: "#f2c46d", primary: "#e3a33a" },
	{ key: "night", name: "夜间墨绿", color: "#1f5a43", primary: "#1f5a43" }
];

function resolveTheme(key: string) {
	return THEMES.find((theme) => theme.key === key) || THEMES[0];
}

// 首次使用再访问 uni。切换主题或会员到期时，已挂载的 tab 页也会同步更新。
const applied = ref("");
const theme = computed(() => resolveTheme(applied.value || String(uni.getStorageSync(KEY))));

export function useTheme() {
	return theme;
}

export function currentTheme(): string {
	return theme.value.key;
}

export function setTheme(key: string) {
	const next = resolveTheme(key);
	if (next.key === "leaf") uni.removeStorageSync(KEY);
	else uni.setStorageSync(KEY, next.key);
	applied.value = next.key;
}
