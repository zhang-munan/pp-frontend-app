import { createHash } from "node:crypto";
import { copyFile, mkdir, readdir, readFile } from "node:fs/promises";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { isMobileCloudAsset } from "../utils/illustration-assets.ts";

const source = fileURLToPath(new URL("../static/maoyu/", import.meta.url));
const outputRoot = fileURLToPath(new URL("../unpackage/oss-upload/", import.meta.url));
const entries = await readdir(source, { recursive: true, withFileTypes: true });
const assets = entries
	.filter((entry) => entry.isFile())
	.map((entry) => relative(source, join(entry.parentPath, entry.name)).split(sep).join("/"))
	.filter(isMobileCloudAsset)
	.sort();

const manifest = await Promise.all(
	assets.map(async (name) => {
		const data = await readFile(join(source, name));
		return { name, size: data.length, hash: createHash("sha256").update(data).digest("hex") };
	})
);

const [action = "stage", base] = process.argv.slice(2);

if (action === "stage") {
	const revision = createHash("sha256")
		.update(JSON.stringify(manifest))
		.digest("hex")
		.slice(0, 16);
	const directory = join(outputRoot, revision);
	for (const { name } of manifest) {
		const target = join(directory, name);
		await mkdir(dirname(target), { recursive: true });
		await copyFile(join(source, name), target);
	}
	console.log(
		JSON.stringify(
			{
				directory,
				suggestedPrefix: "maoyu/mobile/" + revision,
				count: manifest.length,
				bytes: manifest.reduce((sum, item) => sum + item.size, 0)
			},
			null,
			2
		)
	);
} else if (
	action === "verify" &&
	base &&
	URL.canParse(base) &&
	new URL(base).protocol === "https:"
) {
	const prefix = base.replace(/\/+$/, "") + "/";
	const failures = [];
	for (let i = 0; i < manifest.length; i += 8) {
		await Promise.all(
			manifest.slice(i, i + 8).map(async ({ name, hash }) => {
				try {
					const url = new URL(name.split("/").map(encodeURIComponent).join("/"), prefix);
					const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
					if (!response.ok) throw new Error("HTTP " + response.status);
					const content = Buffer.from(await response.arrayBuffer());
					if (createHash("sha256").update(content).digest("hex") !== hash) {
						throw new Error("远端内容与源文件不一致");
					}
				} catch (error) {
					failures.push(name + " · " + error.message);
				}
			})
		);
	}
	if (failures.length) {
		console.error(failures.join("\n"));
		process.exitCode = 1;
	}
	console.log(`已校验 ${manifest.length - failures.length}/${manifest.length} 个静态资源`);
} else {
	console.error(
		"用法：node scripts/mobile-illustrations.mjs stage | verify https://cdn.example.com/maoyu/mobile/<版本>"
	);
	process.exitCode = 1;
}
