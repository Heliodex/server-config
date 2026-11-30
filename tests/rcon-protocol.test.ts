import { describe, expect, test } from "bun:test"
import type { Socket } from "node:net"
import { PassThrough } from "node:stream"
import { encodePacket, PacketReader } from "../libexec/rcon-protocol.ts"

function socketForTest(): PassThrough & { asSocket: Socket } {
	const socket = new PassThrough()
	return Object.assign(socket, { asSocket: socket as unknown as Socket })
}

async function rejectionMessage(promise: Promise<unknown>): Promise<string> {
	try {
		await promise
	} catch (error) {
		if (error instanceof Error) return error.message
		throw error
	}
	throw new Error("expected promise to reject")
}

describe("RCON protocol", () => {
	test("encodes UTF-8 bytes with the RCON length, id, type, and terminators", () => {
		expect(encodePacket(1, 3, "päss").toString("hex")).toBe("0f000000010000000300000070c3a473730000")
	})

	test("reads a packet split across multiple socket chunks", async () => {
		const socket = socketForTest()
		const reader = new PacketReader(socket.asSocket)
		const pending = reader.packet()
		const packet = encodePacket(41, 2, "reply")

		socket.write(packet.subarray(0, 2))
		socket.write(packet.subarray(2, 11))
		socket.write(packet.subarray(11))

		expect(await pending).toEqual({ id: 41, type: 2 })
	})

	test("keeps successive packets buffered when they arrive together", async () => {
		const socket = socketForTest()
		const reader = new PacketReader(socket.asSocket)
		socket.write(Buffer.concat([encodePacket(1, 0, "first"), encodePacket(2, 2, "second")]))

		expect(await reader.packet()).toEqual({ id: 1, type: 0 })
		expect(await reader.packet()).toEqual({ id: 2, type: 2 })
	})

	test.each([9, 1_048_577])("rejects an invalid packet length of %i", async length => {
		const socket = socketForTest()
		const reader = new PacketReader(socket.asSocket)
		const header = Buffer.alloc(4)
		header.writeInt32LE(length)
		socket.write(header)

		expect(await rejectionMessage(reader.packet())).toBe(`bad packet length ${length}`)
	})

	test("rejects when the connection closes before the packet body arrives", async () => {
		const socket = socketForTest()
		const reader = new PacketReader(socket.asSocket)
		const header = Buffer.alloc(4)
		header.writeInt32LE(10)
		const pending = reader.packet()

		socket.write(header)
		socket.end()

		expect(await rejectionMessage(pending)).toBe("connection closed")
	})
})
