import { describe, expect, test } from "bun:test"
import { caddyBindPorts, systemdEnvironmentFiles } from "../bin/_selinux-config.ts"

describe("SELinux configuration parsing", () => {
	test("finds explicit Caddy bind ports without reading upstream ports", () => {
		const caddyfile = [
			"# example.invalid:6550 {",
			"example.test:8443 {",
			"\treverse_proxy 127.0.0.1:5000",
			"}",
			"https://[2001:db8:2001::1]:9443 {",
			"\treverse_proxy [2001:db8:2001::2]:7000",
			"}",
			"http://:8030 {",
			"\treverse_proxy :8029",
			"}",
		].join("\n")

		expect(caddyBindPorts(caddyfile)).toEqual([80, 443, 8030, 8443, 9443])
	})

	test("collects optional and required EnvironmentFile paths once", () => {
		const units = [
			"[Service]\nEnvironmentFile=/etc/app/defaults.env\nEnvironmentFile=-/etc/app/optional.env\n",
			"[Service]\nEnvironmentFile=/etc/app/defaults.env /etc/app/extra.env\nEnvironmentFile=relative.env\n",
		]

		expect(systemdEnvironmentFiles(units)).toEqual([
			"/etc/app/defaults.env",
			"/etc/app/extra.env",
			"/etc/app/optional.env",
		])
	})
})
