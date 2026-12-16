import { defineConfig, loadEnv } from "vite";
// 1.1.0-beta.6 的包入口误写为 /dist/index.js，显式引用实际入口。
import { cool } from "@cool-vue/unix/dist/index.js";
import { createProxy } from "./config/proxy";
import tailwindcss from "tailwindcss";
import { join } from "node:path";
import uni from "@dcloudio/vite-plugin-uni";
import { preserveNativeSelectors } from "./config/selector-compat.mjs";
import { weixinAssets } from "./config/weixin-assets";
import { illustrationBase } from "./utils/illustration-assets";

const resolve = (dir: string) => join(__dirname, dir);

export default defineConfig(({ mode }) => {
	const env = loadEnv(mode, __dirname);
	if (env.VITE_APP_OSS_ON === "on") {
		const prefix = env.VITE_APP_OSS_PATH || "";
		if (!prefix.trim().replace(/^\/+|\/+$/g, "").trim()) {
			throw new Error("开启云存储时，请配置插图的 OSS 对象目录（VITE_APP_OSS_PATH）");
		}
		const base = illustrationBase(env.VITE_APP_OSS_URL || "", prefix);
		const url = URL.canParse(base) ? new URL(base) : null;
		if (!url || url.protocol !== "https:" || url.search || url.hash || url.username || url.password) {
			throw new Error("开启云存储时，请配置有效的 HTTPS 插图访问地址（VITE_APP_OSS_URL）");
		}
	}
	const proxy = createProxy(env.VITE_APP_HOST);

	for (const i in proxy) {
		proxy[`/${i}/`] = proxy[i];
	}

	return {
		plugins: [
			uni(),
			cool({
				proxy
			}),
			preserveNativeSelectors(),
			weixinAssets(env.VITE_APP_OSS_ON === "on")
		],

		server: {
			port: 9900,
			proxy
		},

		css: {
			postcss: {
				plugins: [tailwindcss({ config: resolve("./tailwind.config.ts") })]
			}
		}
	};
});
