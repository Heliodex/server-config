#!/bin/sh
# Verify the two old compilers in the image. Two checks, with different consequences:
#
# 1. Static (strict). Each cl.exe must contain its own version number and not the other's. This reads the file's UTF-16 version text with `strings -el`, so it needs no Wine. A mismatch fails the build, because it means the wrong compiler is installed.
#
# 2. Wine (warning only). Runs cl.exe under Wine the way RoConstruct's fetcher does, with WINEPATH set. Wine crashes in this container, so a failure is reported as a WARNING and the build continues. The output says the check did not pass.
set -u

RTM="/opt/roconstruct-tools/vc2008rtm/Program Files/Microsoft Visual Studio 9.0/VC/bin/cl.exe"
SP1="/opt/roconstruct-tools/vc2008sp1/Microsoft/Visual C++ for Python/9.0/VC/bin/cl.exe"
RTM_VERSION=15.00.21022
SP1_VERSION=15.00.30729

# 1. Static check -------------------------------------------------------------

static_failed=""

# static_check FILE WANT OTHER: FILE must contain WANT and must not contain OTHER.
static_check() {
	file=$1
	want=$2
	other=$3
	if [ ! -f "$file" ]; then
		echo "FAILED (static): $file does not exist" >&2
		static_failed="$static_failed $file"
		return
	fi
	if ! strings -el "$file" | grep -qF "$want"; then
		echo "FAILED (static): $file does not contain version $want" >&2
		static_failed="$static_failed $file"
		return
	fi
	if strings -el "$file" | grep -qF "$other"; then
		echo "FAILED (static): $file contains $other, the other compiler's version" >&2
		static_failed="$static_failed $file"
		return
	fi
	echo "ok (static): $want in $file"
}

static_check "$RTM" "$RTM_VERSION" "$SP1_VERSION"
static_check "$SP1" "$SP1_VERSION" "$RTM_VERSION"

if [ -n "$static_failed" ]; then
	echo "" >&2
	echo "The compiler check failed. The wrong compiler, or none, is installed for:$static_failed" >&2
	exit 1
fi

# 2. Wine check (warning only) ------------------------------------------------

# Wine refuses to write its configuration to /tmp, which the build user doesn't own. Point HOME, the XDG directories and TMPDIR at the runtime user's home, so nothing Wine writes lands in /tmp.
export HOME=/home/bun
export XDG_CONFIG_HOME="$HOME/.config" XDG_CACHE_HOME="$HOME/.cache" XDG_DATA_HOME="$HOME/.local/share"
export TMPDIR="$HOME/tmp"
mkdir -p "$TMPDIR" "$XDG_CONFIG_HOME" "$XDG_CACHE_HOME" "$XDG_DATA_HOME"

# The prefix's parent must not be /tmp. It is throwaway, and removed on exit.
export WINEPREFIX="$HOME/roc-verify-prefix" WINEDEBUG=-all

# Wine's first run sets up its prefix through an X display. DISPLAY is :98 here, the same display RoConstruct uses, so start a throwaway X server on it.
Xvfb :98 -screen 0 1024x768x24 >"$TMPDIR/xvfb.log" 2>&1 &
XVFB_PID=$!
sleep 3
trap 'kill "$XVFB_PID" 2>/dev/null; rm -rf "$WINEPREFIX"' EXIT

wine_failed=""

report_env() {
	echo "--- environment wine saw (HOME=$HOME, TMPDIR=$TMPDIR, XDG_CONFIG_HOME=$XDG_CONFIG_HOME)" >&2
	ls -ld /tmp "$HOME" "$TMPDIR" >&2 2>&1
	id >&2
}

# A Unix path as a Windows path that Wine maps through Z:
winpath() {
	printf 'Z:%s' "$1" | tr '/' '\\'
}

# wine_check FILE WANT: run cl.exe under Wine and look for WANT in its output.
wine_check() {
	cl=$1
	want=$2
	bin=$(dirname "$cl")
	ide="$(dirname "$(dirname "$bin")")/Common7/IDE"
	path=$(winpath "$bin")
	if [ -d "$ide" ]; then
		path="$path;$(winpath "$ide")"
	fi
	out=$(WINEPATH="$path" timeout 300 wine "$cl" 2>&1)
	if printf '%s\n' "$out" | grep -q "$want"; then
		echo "ok (wine): $cl runs and reports $want"
	else
		echo "WARNING (wine): $cl did not report $want. Last lines of its output:" >&2
		printf '%s\n' "$out" | tail -n 30 >&2
		report_env
		wine_failed="$wine_failed $cl"
	fi
}

wine_check "$RTM" "$RTM_VERSION"
wine_check "$SP1" "$SP1_VERSION"

if [ -n "$wine_failed" ]; then
	echo "" >&2
	echo "WARNING: the Wine check did NOT pass for:$wine_failed" >&2
	echo "The static check passed, so the right compilers are installed, but they do not run under Wine in this container. The decomp pipeline may fail until this is fixed." >&2
fi
exit 0
