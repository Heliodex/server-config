/** Canonical service names used by setup and diagnostics. */
export const UNIT = {
	albyhub: "albyhub.service",
	bitcoind: "bitcoind.service",
	caddy: "caddy.service",
	coputerGateway: "coputer-gateway@coputer.heliodex.cf.service",
	coputerLitecode: "coputer-litecode.service",
	coputerWallflower: "coputer-wallflower@coputer.heliodex.cf.service",
	defector: "defector.service",
	lnbits: "lnbits.service",
	lnd: "lnd.service",
	mercuryCore: "mercury-core.service",
	paper: "paper@LHCRJpaper.service",
	peaks: "peaks.service",
	radicleHttpd: "radicle-httpd.service",
	radicleNode: "radicle-node.service",
	urbit: "urbit.service",
} as const

/** Units included in both status and reboot diagnostics. */
export const CHECKED_UNITS = [
	UNIT.radicleNode,
	UNIT.bitcoind,
	UNIT.lnd,
	UNIT.lnbits,
	UNIT.albyhub,
	UNIT.radicleHttpd,
	UNIT.peaks,
	UNIT.mercuryCore,
	UNIT.defector,
	UNIT.coputerGateway,
	UNIT.coputerWallflower,
	UNIT.coputerLitecode,
	UNIT.paper,
	UNIT.urbit,
	UNIT.caddy,
] as const

/** Explicit dependency/start order; do not sort this list. */
export const START_ORDER = [
	UNIT.radicleNode,
	UNIT.bitcoind,
	UNIT.lnd,
	UNIT.lnbits,
	UNIT.albyhub,
	UNIT.radicleHttpd,
	UNIT.peaks,
	UNIT.mercuryCore,
	UNIT.defector,
	UNIT.coputerLitecode,
	UNIT.coputerGateway,
	UNIT.coputerWallflower,
	UNIT.paper,
	UNIT.urbit,
	UNIT.caddy,
] as const
