import { asset } from "./assets";

const photos: Record<string, string> = {
	绿萝: "pothos",
	多肉植物: "succulent",
	虎皮兰: "snake-plant",
	发财树: "money-tree",
	吊兰: "spider-plant",
	芦荟: "aloe"
};

export function plantGuidePhoto(name: string): string {
	if (name === "龟背竹") return asset("ui-audit/guide-monstera.webp");
	const file = photos[name];
	return typeof file === "string" ? "/static/maoyu/plant-guide-list/" + file + ".webp" : "";
}
