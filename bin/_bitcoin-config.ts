export function selectedZmqSettings(config: string): string {
	return config
		.split("\n")
		.filter(line => /^zmqpub(raw)?(block|tx)=/.test(line))
		.join("\n")
}

export function stripRpcCredentials(config: string): string {
	return config
		.split("\n")
		.filter(line => !/^(rpcuser|rpcpassword|rpcauth|daemon)=/.test(line))
		.join("\n")
}

export function redactRpcPassword(config: string): string {
	return config.replaceAll(/^(rpcpassword=).*$/gm, "$1<redacted>")
}

export function redactLndRpcPassword(config: string): string {
	return config.replaceAll(/^(bitcoind\.rpcpass=).*$/gm, "$1<redacted>")
}

export function patchBitcoindUnit(unit: string, configPath: string): string {
	if (unit.includes("-conf=")) return unit
	return unit.replace(/^(ExecStart=.*bitcoind)/m, `$1 -conf=${configPath}`)
}
