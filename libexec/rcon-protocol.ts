import type { Socket } from "node:net"

/** A reply from the server: an id and packet type, with the body ignored. */
export interface Packet {
	id: number
	type: number
}

// RCON packet:
//   int32 length  - size of everything after this field
//   int32 id
//   int32 type     - 3 = auth, 2 = exec command
//   body          - null-terminated UTF-8 plus one padding null
// so length = 4 (id) + 4 (type) + strlen + 2 (the two nulls).
export function encodePacket(id: number, type: number, body: string): Buffer {
	const text = Buffer.from(body, "utf8")
	const length = text.length + 10
	const buf = Buffer.alloc(length + 4)
	buf.writeInt32LE(length, 0)
	buf.writeInt32LE(id, 4)
	buf.writeInt32LE(type, 8)
	text.copy(buf, 12)
	buf[12 + text.length] = 0
	buf[12 + text.length + 1] = 0
	return buf
}

/** Buffers socket data so packet fields can be read across chunk boundaries. */
export class PacketReader {
	private buf = Buffer.alloc(0)
	private waiter: (() => void) | null = null
	private ended = false

	constructor(sock: Socket) {
		sock.on("data", (chunk: Buffer) => {
			this.buf = Buffer.concat([this.buf, chunk])
			this.wake()
		})
		sock.on("end", () => {
			this.ended = true
			this.wake()
		})
		sock.on("error", () => {
			this.ended = true
			this.wake()
		})
	}

	private wake(): void {
		if (this.waiter) {
			const w = this.waiter
			this.waiter = null
			w()
		}
	}

	async exact(n: number): Promise<Buffer> {
		while (this.buf.length < n) {
			if (this.ended) throw new Error("connection closed")
			await new Promise<void>(resolve => {
				this.waiter = resolve
			})
		}
		const out = this.buf.subarray(0, n)
		this.buf = this.buf.subarray(n)
		return out
	}

	async packet(): Promise<Packet> {
		const length = (await this.exact(4)).readInt32LE(0)
		if (length < 10 || length > 1024 * 1024) throw new Error(`bad packet length ${length}`)
		const body = await this.exact(length)
		return { id: body.readInt32LE(0), type: body.readInt32LE(4) }
	}
}
