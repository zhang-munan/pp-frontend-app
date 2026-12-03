import { ref } from "vue";

type Display = { mode: "system" | "light" | "dark"; font: "normal" | "large" };
const key = "maoyu_display";
const display = ref<Display>({ mode: "system", font: "normal" });
let loaded = false;

export function useDisplaySettings() {
	if (!loaded) {
		const saved = uni.getStorageSync(key) as Partial<Display> | undefined;
		display.value = {
			mode: saved?.mode === "light" || saved?.mode === "dark" ? saved.mode : "system",
			font: saved?.font === "large" ? "large" : "normal"
		};
		loaded = true;
	}
	function setDisplay(patch: Partial<Display>) {
		display.value = { ...display.value, ...patch };
		uni.setStorageSync(key, display.value);
	}
	return { display, setDisplay };
}
