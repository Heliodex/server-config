/** Units included in both status and reboot diagnostics. Keep start order in 60-enable-all.ts separate. */
export const CHECKED_UNITS = [
	"radicle-node.service",
	"bitcoind.service",
	"lnd.service",
	"lnbits.service",
	"albyhub.service",
	"radicle-httpd.service",
	"peaks.service",
	"mercury-core.service",
	"defector.service",
	"coputer-gateway@coputer.heliodex.cf.service",
	"coputer-wallflower@coputer.heliodex.cf.service",
	"coputer-litecode.service",
	"paper@LHCRJpaper.service",
	"urbit.service",
	"caddy.service",
] as const
