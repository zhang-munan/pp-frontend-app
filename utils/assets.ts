import { illustrationBase, isMobileCloudAsset } from "./illustration-assets";

const cloudBase =
	import.meta.env.VITE_APP_OSS_ON === "on"
		? illustrationBase(
				import.meta.env.VITE_APP_OSS_URL || "",
				import.meta.env.VITE_APP_OSS_PATH || ""
			)
		: "";

export function asset(name: string, directory: "maoyu" | "tabbar" = "maoyu") {
	// #ifdef MP-WEIXIN
	if (name.endsWith(".svg")) {
		const folder = directory === "tabbar" ? directory : "mp-icons";
		return "/static/" + folder + "/" + name.slice(0, -4) + ".png";
	}
	// #endif
	if (directory === "tabbar") return "/static/tabbar/" + name;
	if (cloudBase && isMobileCloudAsset(name)) return cloudBase + "/" + name;
	return "/static/maoyu/" + name;
}
