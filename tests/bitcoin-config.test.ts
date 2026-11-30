import { describe, expect, test } from "bun:test"
import {
	patchBitcoindUnit,
	redactLndRpcPassword,
	redactRpcPassword,
	selectedZmqSettings,
	stripRpcCredentials,
} from "../bin/_bitcoin-config.ts"

describe("Bitcoin configuration transformations", () => {
	test("selects only the ZMQ block and transaction settings", () => {
		const config = [
			"server=1",
			"zmqpubrawblock=tcp://127.0.0.1:28332",
			"zmqpubtx=tcp://127.0.0.1:28333",
			"zmqpubrawtx=tcp://127.0.0.1:28334",
			"zmqpubhashblock=tcp://127.0.0.1:28335",
			"rpcuser=example-user",
		].join("\n")

		expect(selectedZmqSettings(config)).toBe(
			[
				"zmqpubrawblock=tcp://127.0.0.1:28332",
				"zmqpubtx=tcp://127.0.0.1:28333",
				"zmqpubrawtx=tcp://127.0.0.1:28334",
			].join("\n"),
		)
	})

	test("strips RPC credentials and daemon while preserving other settings", () => {
		const config = [
			"server=1",
			"rpcuser=example-user",
			"rpcpassword=example-password",
			"rpcauth=example-auth",
			"daemon=1",
			"zmqpubrawblock=tcp://127.0.0.1:28332",
			"myrpcpassword=keep-this",
			"",
		].join("\n")

		expect(stripRpcCredentials(config)).toBe(
			["server=1", "zmqpubrawblock=tcp://127.0.0.1:28332", "myrpcpassword=keep-this", ""].join("\n"),
		)
	})

	test("redacts the Bitcoin RPC password", () => {
		const result = redactRpcPassword("rpcuser=example-user\nrpcpassword=do-not-print\nserver=1")

		expect(result).toBe("rpcuser=example-user\nrpcpassword=<redacted>\nserver=1")
		expect(result).not.toContain("do-not-print")
	})

	test("redacts the LND RPC password", () => {
		const result = redactLndRpcPassword("bitcoind.rpcuser=example-user\nbitcoind.rpcpass=do-not-print\n")

		expect(result).toBe("bitcoind.rpcuser=example-user\nbitcoind.rpcpass=<redacted>\n")
		expect(result).not.toContain("do-not-print")
	})

	test("adds the config argument to the bitcoind ExecStart exactly once", () => {
		const unit = "[Service]\nExecStart=/usr/bin/bitcoind -daemon\n"
		const patched = patchBitcoindUnit(unit, "/etc/bitcoin/bitcoin.conf")

		expect(patched).toBe("[Service]\nExecStart=/usr/bin/bitcoind -conf=/etc/bitcoin/bitcoin.conf -daemon\n")
		expect(patchBitcoindUnit(patched, "/etc/bitcoin/bitcoin.conf")).toBe(patched)
	})

	test("leaves a unit without a bitcoind ExecStart unchanged", () => {
		const unit = "[Service]\nExecStart=/usr/bin/other-service\n"

		expect(patchBitcoindUnit(unit, "/etc/bitcoin/bitcoin.conf")).toBe(unit)
	})
})
