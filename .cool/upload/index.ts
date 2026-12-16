import { config } from "@/config";
import { request } from "../service";
import { useStore } from "../store";
import { parseObject, storage } from "../utils";

export type OnProgressUpdateResult = {
	progress: number;
	totalBytesSent: number;
	totalBytesExpectedToSend: number;
};

export type UploadTask = {
	abort(): void;
};

export type UploadPurpose = "general" | "avatar" | "pet" | "plant" | "health" | "ai" | "feedback" | "album";

export type UploadOptions = {
	purpose?: UploadPurpose;
  slot?: number;
  video?: boolean;
	onProgressUpdate?: (result: OnProgressUpdateResult) => void;
	onTask?: (task: UploadTask) => void;
};

type UploadResponse = {
	code: number;
	message?: string;
	data?: string;
};

export function uploadFile(file: ChooseImageTempFile, options: UploadOptions | null = null): Promise<string> {
	return upload(file.path, options);
}

/** App 图片与视频统一上传到后端，由登录身份决定归属与存储位置。 */
export async function upload(filePath: string, options: UploadOptions | null = null): Promise<string> {
	const { user } = useStore();
	if (!user.token) throw new Error("请先登录");
	if (storage.isExpired("token")) {
		// multipart 走 uni.uploadFile，借用认证请求的刷新队列续期后再取 token。
		await request({ url: "/app/base/comm/uploadMode", silent: true });
	}
	const token = user.token;
	if (!token) throw new Error("请先登录");

	return new Promise((resolve, reject) => {
		function fail(message: string) {
			uni.showToast({ title: message, icon: "none", duration: 2500 });
			reject(new Error(message));
		}
		const task = uni.uploadFile({
			url: config.baseUrl + "/app/base/comm/upload",
			filePath,
			name: "file",
			header: { Authorization: token },
			timeout: 180000,
      formData: { purpose: options?.purpose ?? "general",slot: String(options?.slot || 0), video:options?.video?"1":"0" },
			success(res) {
				if (res.statusCode === 401) {
					if (user.token === token) user.logout();
					fail("请先登录");
					return;
				}
				let response: UploadResponse | null = null;
				try {
					response = parseObject<UploadResponse>(res.data);
				} catch (e) {
					// 网关错误可能没有 JSON 响应。
				}
				if (res.statusCode >= 200 && res.statusCode < 300 && response?.code === 1000 && typeof response.data === "string" && response.data) {
					resolve(response.data);
					return;
				}
				fail(response?.message || (res.statusCode === 413 ? "文件过大，无法上传" : "上传失败"));
			},
			fail(err) {
				if (err.errMsg.includes("abort")) reject(new Error("上传已取消"));
				else fail("上传失败，请检查网络");
			}
		});
		if (options?.onProgressUpdate) {
			task.onProgressUpdate(({ progress, totalBytesSent, totalBytesExpectedToSend }) => {
				options.onProgressUpdate!({ progress, totalBytesSent, totalBytesExpectedToSend });
			});
		}
		options?.onTask?.({ abort: () => task.abort() });
	});
}
