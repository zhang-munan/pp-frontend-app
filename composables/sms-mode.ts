import { ref } from "vue";
import { getSmsConfig } from "@/api/user";

export function useSmsMode() {
	const useRealCode = ref(true);
	const modeReady = ref(false);
	const modeError = ref("");
	async function loadSmsMode() {
		modeReady.value = false;
		modeError.value = "";
		try {
			const config = await getSmsConfig();
			useRealCode.value = config.useRealCode;
			modeReady.value = true;
		} catch {
			modeError.value = "验证码配置加载失败，请重试";
		}
	}
	return { useRealCode, modeReady, modeError, loadSmsMode };
}
