export function isMobileCloudAsset(name: string) {
	return (
		/\.(?:webp|png|jpe?g|avif|gif)$/i.test(name) ||
		name === "daily/leaves.svg" ||
		/^icons\/[^/]+\.svg$/i.test(name)
	);
}

export function illustrationBase(domain: string, prefix: string) {
	const root = domain.trim().replace(/\/+$/, "");
	const path = prefix.trim().replace(/^\/+|\/+$/g, "");
	return path ? root + "/" + path : root;
}
