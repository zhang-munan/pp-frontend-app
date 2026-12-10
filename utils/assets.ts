import { illustrationBase, isMobileCloudAsset } from "./illustration-assets";

const cloudBase =
	import.meta.env.VITE_APP_OSS_ON === "on"
		? illustrationBase(
				import.meta.env.VITE_APP_OSS_URL || "",
				import.meta.env.VITE_APP_OSS_PATH || ""
			)
		: "";

export function asset(name: string) {
	if (cloudBase && isMobileCloudAsset(name)) return cloudBase + "/" + name;
	return "/static/maoyu/" + name;
}
