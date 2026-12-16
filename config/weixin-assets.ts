import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isMobileCloudAsset } from "../utils/illustration-assets";

// 只排除生产包中已从 OSS 加载的插图。保留相册入口、Plus 等本地图片和离线兜底。
function bundled(name: string) {
	return name === "mine-design/plus-clear.png" ||
		name === "ui-audit/guest-footer.webp" ||
		name.startsWith("timeline/") ||
		name.startsWith("plant-guide-list/");
}

export function weixinAssets(cloud: boolean) {
	return {
		name: "maoyu-weixin-assets",
		enforce: "post" as const,
		closeBundle() {
			if (!cloud || process.env.UNI_PLATFORM !== "mp-weixin" || process.env.NODE_ENV !== "production") return;
			const out = process.env.UNI_OUTPUT_DIR;
			if (!out) return;
			const project = join(out, "project.config.json");
			const images = join(out, "static/maoyu");
			if (!existsSync(project) || !existsSync(images)) return;
			const config = JSON.parse(readFileSync(project, "utf8"));
			const options = config.packOptions ||= {};
			const excluded = new Set<string>();
			for (const file of readdirSync(images, { recursive: true, encoding: "utf8" })) {
				const name = file.replace(/\\/g, "/");
				if (isMobileCloudAsset(name) && !bundled(name)) excluded.add("static/maoyu/" + name);
			}
			for (const entry of options.ignore || []) excluded.delete(entry.value);
			options.ignore = [...(options.ignore || []), ...Array.from(excluded, value => ({type: "file", value}))];
			writeFileSync(project, JSON.stringify(config, null, 2));
		}
	};
}
