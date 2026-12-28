import { request, upload } from "@/.cool";
import { open } from "@/composables/maoyu";
const base = "/app/user/album/";
export interface Media {
	src: string;
	remote: string;
	size?: number;
	video?: boolean;
	poster?: string;
	duration?: number;
	slot?: number;
	expires?: number;
}
export interface AlbumItem {
	id: number;
	linkId?: number;
	url: string;
	day: string;
	source: string;
	duration: number;
	poster: string | null;
	sizeBytes: number;
	recordId: number;
	purpose?: string;
}
export interface Space {
	storageFull?: boolean;
	usedBytes: number;
	totalBytes: number;
	availableBytes: number;
	reservedBytes: number;
	base: { plan: number; mb: number; until: string | null };
	extraMB: number;
	packs: {
		orderId: number;
		storageMB: number;
		expireTime: string;
		payTime: string;
		payAmount: number;
	}[];
	rows: any[];
}
export const summary = () => request<Space>({ url: base + "summary", silent: true });
export const pageOf = (data: any) =>
	request<{ name: string; readonly: boolean; list: AlbumItem[]; total: number; videos: number }>({
		url: base + "list",
		data
	});
export const filesOf = (data: any) => request<AlbumItem[]>({ url: base + "files", data });
export const addMedia = (data: any) => request({ url: base + "add", method: "POST", data });
export const removeMedia = (ids: number[], detach = false) =>
	request({ url: base + "remove", method: "POST", data: { ids, detach } });
export const isVideo = (s: string) => /\.(?:mp4|mov)(?:[?#]|$)/i.test(s);
export function units(bytes: number) {
	const n = Number(bytes || 0);
	if (n > 0 && n < 10000) return Math.ceil(n / 1000) + " KB";
	return n >= 1e9 ? Number((n / 1e9).toFixed(2)) + " GB" : Number((n / 1e6).toFixed(2)) + " MB";
}
export function lengthText(s: number) {
	return (
		String(Math.floor(s / 60)).padStart(2, "0") +
		":" +
		String(Math.floor(s % 60)).padStart(2, "0")
	);
}
export const storageFull = (s?: Space | null) =>
	!!s && (s.storageFull ?? s.usedBytes >= s.totalBytes);
export const fullNotice = "空间已满，仅可查看、下载和清理已有文件，不能新增上传。";
export function askSpace(need: number, space: Space) {
	const free = space.availableBytes;
	const lifetime = space.base.plan === 2;
	uni.showModal({
		title: "账号空间不足",
		content:
			(storageFull(space) ? fullNotice : "") +
			"本次需要 " +
			units(need) +
			"，可用 " +
			units(free) +
			"，还差 " +
			units(need - free + Math.max(0, space.usedBytes - space.totalBytes)) +
			"。已选文件会保留。",
		confirmText: lifetime ? "管理空间" : "去扩容",
		cancelText: lifetime ? "重新选择" : "其他操作",
		success: (r) => {
			if (r.confirm) {
				open(lifetime ? "storage" : "expansion");
				return;
			}
			if (lifetime) return;
			uni.showActionSheet({
				itemList: ["管理空间", "重新选择"],
				success: (action) => {
					if (action.tapIndex === 0) open("storage");
				}
			});
		}
	});
}
export async function cancelMedia(files: Media[]) {
	const ids = files.map((p) => p.slot).filter(Boolean);
	if (ids.length)
		await request({ url: base + "cancel", method: "POST", data: { ids }, silent: true }).catch(
			() => null
		);
}
export async function uploadMedia(files: Media[]) {
	const pending = files.filter((f) => !f.remote || (f.expires && f.expires < Date.now()));
	if (!pending.length) return files.map((f) => f.remote);
	const sizes = pending.map((f) => Number(f.size || 1));
	const need = sizes.reduce((a, b) => a + b, 0);
	const space = await summary();
	if (space && need > space.availableBytes) {
		askSpace(need, space);
		throw new Error("账号空间不足");
	}
	const slots = await request<number[]>({
		url: base + "reserve",
		method: "POST",
		data: { sizes }
	});
	if (!slots?.length) throw new Error("空间预留失败");
	pending.forEach((p, i) => {
		p.slot = slots[i];
		p.remote = "";
	});
	try {
		for (const p of pending) {
			p.remote = await upload(p.src, { purpose: "album", slot: p.slot, video: p.video });
			p.expires = Date.now() + 29 * 60000;
		}
	} catch (e) {
		await cancelMedia(pending.filter((p) => !p.remote));
		throw e;
	}
	return files.map((p) => p.remote);
}
export function download(item: AlbumItem) {
	// #ifdef H5
	const a = document.createElement("a");
	a.href = item.url;
	a.download = "";
	a.target = "_blank";
	a.rel = "noopener";
	a.click();
	// #endif
	// #ifdef MP-WEIXIN
	const fail = () => uni.showToast({ title: "保存失败，请检查相册权限", icon: "none" });
	uni.downloadFile({
		url: item.url,
		fail,
		success: (r) => {
			const opts = {
				filePath: r.tempFilePath,
				success: () => uni.showToast({ title: "已保存" }),
				fail
			};
			if (item.duration) uni.saveVideoToPhotosAlbum(opts);
			else uni.saveImageToPhotosAlbum(opts);
		}
	});
	// #endif
}
export function chooseMedia(count: number, done: (items: Media[]) => void) {
	const add = (items: Media[]) => {
		const err = items.find(
			(p) =>
				(p.size || 0) > (p.video ? 100000000 : 20 * 1024 * 1024) || (p.duration || 0) > 60
		);
		if (err) {
			uni.showToast({
				title: err.video ? "视频限 60 秒、100 MB" : "单张图片限 20 MB",
				icon: "none"
			});
			return;
		}
		done(items.slice(0, count));
	};
	uni.showActionSheet({
		itemList: ["选择照片", "选择视频"],
		success: (r) => {
			// 同一次选择共用压缩设置，分开选取以保留原视频和照片压缩策略。
			const video = r.tapIndex === 1;
			// #ifdef MP-WEIXIN
			uni.chooseMedia({
				count,
				mediaType: video ? ["video"] : ["image"],
				maxDuration: 60,
				sizeType: video ? ["original"] : ["compressed"],
				success: (r) =>
					add(
						r.tempFiles.map((f) => ({
							src: f.tempFilePath,
							remote: "",
							video,
							poster: f.thumbTempFilePath,
							duration: Math.ceil(f.duration || 0),
							size: f.size
						}))
					)
			});
			// #endif
			// #ifndef MP-WEIXIN
			if (!video)
				uni.chooseImage({
					count,
					sizeType: ["compressed"],
					success: (res) =>
						add(
							(res.tempFilePaths as string[]).map((src, i) => ({
								src,
								remote: "",
								size: (res.tempFiles as any)[i]?.size
							}))
						)
				});
			else
				uni.chooseVideo({
					maxDuration: 60,
					compressed: false,
					success: (res) =>
						add([
							{
								src: res.tempFilePath,
								remote: "",
								video: true,
								duration: Math.ceil(res.duration || 0),
								size: res.size,
								poster: res.thumbTempFilePath
							}
						])
				});
			// #endif
		}
	});
}
