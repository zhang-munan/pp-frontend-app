import { errorMessage } from "@/utils/error";

function toPromise<T>(fn: (options: any) => void, options: any): Promise<T> {
	return new Promise((resolve, reject) => fn({ ...options, success: resolve, fail: reject }));
}

export function exportCanvas(id: string): Promise<any> {
	// #ifdef H5
	return Promise.resolve(document.createElement("canvas"));
	// #endif
	// #ifndef H5
	return new Promise((resolve, reject) => {
		uni.createSelectorQuery()
			.select("#" + id)
			.fields({ node: true, size: true }, () => {})
			.exec((result: any) => {
				const canvas = result?.[0]?.node;
				if (canvas) resolve(canvas);
				else reject(new Error("画布未就绪"));
			});
	});
	// #endif
}

export async function loadExportImage(canvas: any, src?: string): Promise<any> {
	if (!src) return null;
	try {
		// #ifdef H5
		return await new Promise((resolve) => {
			const image = new Image();
			image.crossOrigin = "anonymous";
			image.onload = () => resolve(image);
			image.onerror = () => resolve(null);
			image.src = src.startsWith("/static/") ? import.meta.env.BASE_URL + src.slice(1) : src;
		});
		// #endif
		// #ifndef H5
		const info = await toPromise<{ path: string }>(uni.getImageInfo, { src });
		return await new Promise((resolve) => {
			const image = canvas.createImage();
			image.onload = () => resolve(image);
			image.onerror = () => resolve(null);
			image.src = info.path;
		});
		// #endif
	} catch {
		return null;
	}
}

export async function saveExportImage(canvas: any, filename: string): Promise<string> {
	// #ifdef H5
	const url = canvas.toDataURL("image/png");
	if (url === "data:,") throw new Error("图片尺寸过大，请减少记录后重试");
	const link = document.createElement("a");
	link.href = url;
	link.download = filename;
	document.body.appendChild(link);
	link.click();
	link.remove();
	return url;
	// #endif
	// #ifndef H5
	const image = await toPromise<{ tempFilePath: string }>(uni.canvasToTempFilePath, {
		canvas,
		fileType: "png"
	});
	await toPromise(uni.saveImageToPhotosAlbum, { filePath: image.tempFilePath });
	uni.showToast({ title: "已保存到相册" });
	return image.tempFilePath;
	// #endif
}

export function exportError(error: any) {
	// #ifdef MP-WEIXIN
	if (/auth|deny|authorize/i.test(error?.errMsg || "")) {
		uni.showModal({
			title: "需要相册权限",
			content: "请在设置中允许保存到相册",
			confirmText: "去设置",
			success: (result) => {
				if (result.confirm) uni.openSetting({});
			}
		});
		return "";
	}
	// #endif
	return errorMessage(error, "图片生成失败，请重试");
}
