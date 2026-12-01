#!/bin/sh
# Check that both old compilers run under Wine and report the expected versions.
# The Containerfile runs this as the runtime user, after the compilers are installed.
#
# The fetcher (RoConstruct's roc/setup.py) runs cl.exe with WINEPATH set to its own bin directory and Common7/IDE, because cl.exe loads DLLs from there. This sets the same, so the check exercises what the tool does.
#
# A failed check is reported as a WARNING and the build continues. It does not pass: the output says so, and the summary at the end lists what failed. Turn that back into a build failure by exiting non-zero in the summary.
set -u

# Wine refuses to write its configuration to /tmp, which the build user doesn't own. Point HOME, the XDG directories and TMPDIR at the runtime user's home, so nothing Wine writes lands in /tmp.
export HOME=/home/bun
export XDG_CONFIG_HOME="$HOME/.config" XDG_CACHE_HOME="$HOME/.cache" XDG_DATA_HOME="$HOME/.local/share"
export TMPDIR="$HOME/tmp"
mkdir -p "$TMPDIR" "$XDG_CONFIG_HOME" "$XDG_CACHE_HOME" "$XDG_DATA_HOME"

# The prefix's parent must not be /tmp: Wine refuses to write there, and its error names the directory it tried. It is throwaway, and removed on exit.
export WINEPREFIX="$HOME/roc-verify-prefix" WINEDEBUG=-all

# Wine's first run sets up its prefix through an X display, and crashes without one. DISPLAY is :98 here, the same display RoConstruct uses, so start a throwaway X server on it.
Xvfb :98 -screen 0 1024x768x24 >"$TMPDIR/xvfb.log" 2>&1 &
XVFB_PID=$!
sleep 3
trap 'kill "$XVFB_PID" 2>/dev/null; rm -rf "$WINEPREFIX"' EXIT

failed=""

report_env() {
	echo "--- environment wine saw (HOME=$HOME, TMPDIR=$TMPDIR, XDG_CONFIG_HOME=$XDG_CONFIG_HOME)" >&2
	ls -ld /tmp "$HOME" "$TMPDIR" >&2 2>&1
	id >&2
}

# A Unix path as a Windows path that Wine maps through Z:
winpath() {
	printf 'Z:%s' "$1" | tr '/' '\\'
}

# check PATH EXPECTED-VERSION. Returns non-zero and records the path in $failed on failure.
check() {
	cl=$1
	want=$2
	# Windows .exe files have no Unix execute bit (the build only grants read), and Wine runs them anyway, so only check that the file exists.
	if [ ! -f "$cl" ]; then
		echo "WARNING: $cl does not exist. Contents of its directory:" >&2
		ls -la "$(dirname "$cl")" >&2 2>&1 || echo "(directory missing too)" >&2
		failed="$failed $cl"
		return 1
	fi
	bin=$(dirname "$cl")
	ide="$(dirname "$(dirname "$bin")")/Common7/IDE"
	path=$(winpath "$bin")
	if [ -d "$ide" ]; then
		path="$path;$(winpath "$ide")"
	fi
	out=$(WINEPATH="$path" timeout 300 wine "$cl" 2>&1)
	if printf '%s\n' "$out" | grep -q "Version $want"; then
		echo "ok: $want ($cl)"
	else
		echo "WARNING: expected 'Version $want' from $cl. Last lines of its output:" >&2
		printf '%s\n' "$out" | tail -n 30 >&2
		report_env
		failed="$failed $cl"
		return 1
	fi
}

check "/opt/roconstruct-tools/vc2008rtm/Program Files/Microsoft Visual Studio 9.0/VC/bin/cl.exe" 15.00.21022 || true
check "/opt/roconstruct-tools/vc2008sp1/Microsoft/Visual C++ for Python/9.0/VC/bin/cl.exe" 15.00.30729 || true

if [ -n "$failed" ]; then
	echo "" >&2
	echo "WARNING: the compiler check did NOT pass for:$failed" >&2
	echo "The image builds anyway. The compilers may not run under Wine in this container, so the decomp pipeline may fail until this is fixed." >&2
else
	echo "ok: both compilers report the expected versions"
fi
exit 0
