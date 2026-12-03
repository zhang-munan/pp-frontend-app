import { type PluginConfig } from "@/.cool";

export default {
	install() {
		// 使用 uni-app 自带的鼠标和触摸事件支持。
		// 全局 TouchEmulator 会阻止 mousedown 默认行为，导致 H5 输入框无法获得焦点。
	}
} as PluginConfig;
