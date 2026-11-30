#!/usr/bin/env bun
// libexec/mc-rcon.ts — send a command to a Minecraft server over RCON.
//
// Used by libexec/mc-stop.sh. Implements the RCON protocol directly, so
// there is no dependency on mcrcon, which is not packaged for openSUSE.
//
// The password comes from a file path in argv, not from argv itself, so it
// never appears in the process list.
//
//   bun mc-rcon.ts <host> <port> <password-file> <command>
//
// Failure here is not fatal: paper@.service also sets KillSignal=SIGTERM
// and TimeoutStopSec, and Paper saves the world on SIGTERM anyway.

import { readFile } from "node:fs/promises"
import net from "node:net"
import { encodePacket, PacketReader } from "./rcon-protocol.ts"

const host = process.argv[2] ?? "127.0.0.1"
const port = Number(process.argv[3] ?? 25575)
const passwordFile = process.argv[4]
const command = process.argv[5] ?? "stop"

if (!passwordFile) {
	console.error("mc-rcon: no password file given")
	process.exit(2)
}

const password = (await readFile(passwordFile, "utf8")).trim()

// RCON packet types
const AUTH = 3
const AUTH_RESPONSE = 2
const EXEC_COMMAND = 2
const RESPONSE_VALUE = 0

const sock = net.connect({ host, port })
sock.setTimeout(15000)

try {
	await new Promise<void>((resolve, reject) => {
		sock.once("connect", resolve)
		sock.once("error", reject)
		sock.once("timeout", () => reject(new Error("connection timed out")))
	})

	const reader = new PacketReader(sock)

	// Auth. The server replies with the same id on success, -1 on failure.
	// It may send a value packet first, so skip those.
	sock.write(encodePacket(1, AUTH, password))

	let auth = await reader.packet()
	while (auth.type !== AUTH_RESPONSE) {
		if (auth.type !== RESPONSE_VALUE) throw new Error(`unexpected packet type ${auth.type}`)
		auth = await reader.packet()
	}

	if (auth.id === -1) {
		console.error("mc-rcon: authentication failed")
		process.exit(1)
	}

	// Execute the command. The server answers with a value packet.
	sock.write(encodePacket(2, EXEC_COMMAND, command))
	await reader.packet()

	console.log(`mc-rcon: '${command}' sent`)
} catch (err) {
	console.error(`mc-rcon: ${err instanceof Error ? err.message : String(err)}`)
	process.exit(1)
} finally {
	sock.end()
}
