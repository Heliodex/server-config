export function caddyBindPorts(caddyfile: string): number[] {
	const ports = new Set<number>([80, 443])
	for (const line of caddyfile.split("\n")) {
		if (!/^\s*(https?:\/\/)?[^\s]*:\d{2,5}\s*\{/.test(line)) continue
		const authority = line
			.slice(0, line.indexOf("{"))
			.trim()
			.replace(/^https?:\/\//, "")
			.split("/", 1)[0]
		const port = authority ? /:(\d{2,5})$/.exec(authority)?.[1] : undefined
		if (port) ports.add(Number(port))
	}
	return [...ports].toSorted((a, b) => a - b)
}

export function systemdEnvironmentFiles(unitContents: Iterable<string>): string[] {
	const envFiles = new Set<string>()
	for (const text of unitContents)
		for (const match of text.matchAll(/^EnvironmentFile=-?(.*)$/gm)) {
			const value = match[1]
			if (!value) continue
			for (const path of value.trim().split(/\s+/)) if (path.startsWith("/")) envFiles.add(path)
		}
	return [...envFiles].toSorted()
}
