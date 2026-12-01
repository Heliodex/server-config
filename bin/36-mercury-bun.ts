#!/usr/bin/env bun
// bin/36-mercury-bun.ts — let the mercury user reach the bun binary.
//
// Run:  sudo bun bin/36-mercury-bun.ts
//
// mercury-core.service runs as mercury and executes /home/heliodex/.bun/bin/bun. /home/heliodex is 0750, so mercury cannot traverse into it, and systemd fails the exec with 203/EXEC "Permission denied". This grants mercury execute-only (traverse, no read or list) on the directories between the home directory and bun, through POSIX ACLs. The binary itself is already 0755, and nothing else in the home directory becomes readable: every other file keeps its own mode.

import { $ } from "bun"
import { label, root, section } from "./_lib.ts"

root()

const USER = "mercury"
const BUN = "/home/heliodex/.bun/bin/bun"
// Each directory on the way to bun. The home directory is the one that blocks mercury.
const DIRS = ["/home/heliodex", "/home/heliodex/.bun", "/home/heliodex/.bun/bin"]

section(`ACCESS FOR ${USER}`)
let fail = false
for (const dir of DIRS) {
	const r = await $`setfacl -m u:${USER}:x ${dir}`.nothrow().quiet()
	if (r.exitCode !== 0) fail = true
	const status = r.exitCode === 0 ? "u:mercury:x set" : `FAILED: ${r.stderr.toString().trim()}`
	console.log(`  ${label(dir, 36)} ${status}`)
}

section("CHECK")
// Run the check as the service user, the same way the unit will reach bun.
const check = await $`su -s /bin/sh ${USER} -c ${`test -x '${BUN}' && '${BUN}' --version`}`.nothrow().quiet()
if (check.exitCode === 0)
	console.log(`  ${label(`${USER} can run ${BUN}`, 52)} ok (bun ${check.stdout.toString().trim()})`)
else {
	console.log(`  ${label(`${USER} can run ${BUN}`, 52)} BLOCKED`)
	console.error(check.stderr.toString().trim())
	fail = true
}

if (fail) {
	console.error("\n!! mercury still cannot reach bun. Check the filesystem supports ACLs (mount -o acl).")
	process.exit(1)
}

console.log(`
Now restart the service:
  sudo systemctl restart mercury-core.service

=== DONE ===
`)
