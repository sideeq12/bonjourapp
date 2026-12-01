#!/usr/bin/env python3
"""Install a standalone Release build in a booted iOS simulator and check cold launches.

Development-server launches do not exercise the same native/JS startup path.
This deliberately requires an embedded main.jsbundle and checks the actual process.
"""
import argparse
import pathlib
import plistlib
import re
import subprocess
import time

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('app', type=pathlib.Path, help='Release-iphonesimulator .app bundle')
parser.add_argument('--device', default='booted', help='Simulator UDID, or booted')
parser.add_argument('--launches', type=int, default=3)
parser.add_argument('--settle-seconds', type=float, default=5)
args = parser.parse_args()
if not 1 <= args.launches <= 10 or not 3 <= args.settle_seconds <= 10:
    parser.error('Use 1–10 launches and 3–10 seconds per launch.')
if not (args.app / 'main.jsbundle').is_file():
    parser.error('Missing embedded main.jsbundle: this must be a standalone Release build.')
with (args.app / 'Info.plist').open('rb') as handle:
    info = plistlib.load(handle)
identifier = info['CFBundleIdentifier']
subprocess.run(['xcrun', 'simctl', 'install', args.device, str(args.app)], check=True)
for number in range(1, args.launches + 1):
    result = subprocess.run(['xcrun', 'simctl', 'launch', '--terminate-running-process', args.device, identifier], check=True, capture_output=True, text=True)
    match = re.search(r': (\d+)\s*$', result.stdout)
    if not match:
        raise SystemExit(f'Could not determine launch PID: {result.stdout} {result.stderr}')
    pid = match.group(1)
    time.sleep(args.settle_seconds)
    status = subprocess.run(['ps', '-p', pid, '-o', 'stat=,comm='], capture_output=True, text=True)
    if status.returncode or not status.stdout.strip() or status.stdout.lstrip().startswith('Z'):
        raise SystemExit(f'FAIL: launch {number} exited during startup. Inspect the simulator crash report.')
    print(f'PASS: standalone cold launch {number}/{args.launches}, PID {pid} remains running', flush=True)
print(f'PASS: {identifier} {info.get("CFBundleShortVersionString")} ({info.get("CFBundleVersion")})')
