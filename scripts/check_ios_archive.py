#!/usr/bin/env python3
"""Reject the debug React Native runtime that caused Bonjours build 1 to crash.

React Native 0.88's REACT_NATIVE_DEBUG flag changes the Sealable/Props C++
layout. A Release app must not link a React.framework compiled with that flag.
This inspects the actual packaged runtime, not just Xcode's configuration name.
"""
import argparse
import pathlib
import plistlib
import subprocess
import sys

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('archive', type=pathlib.Path, help='.xcarchive directory or .app bundle')
parser.add_argument('--expected-build')
args = parser.parse_args()
app = args.archive
if app.suffix == '.xcarchive':
    apps = list((app / 'Products' / 'Applications').glob('*.app'))
    if len(apps) != 1:
        parser.error('Expected exactly one app in archive.')
    app = apps[0]
with (app / 'Info.plist').open('rb') as handle:
    info = plistlib.load(handle)
if args.expected_build and info.get('CFBundleVersion') != args.expected_build:
    raise SystemExit(f'FAIL: expected build {args.expected_build}, found {info.get("CFBundleVersion")}')
if not (app / 'main.jsbundle').is_file():
    raise SystemExit('FAIL: no embedded JavaScript bundle; this is not a standalone release.')
react = app / 'Frameworks' / 'React.framework' / 'React'
if not react.is_file():
    raise SystemExit('FAIL: expected the pinned prebuilt React.framework; recheck this guard if changing the native build architecture.')
symbols = subprocess.run(['nm', '-gU', str(react)], check=True, capture_output=True, text=True).stdout
# These constructors exist only under REACT_NATIVE_DEBUG (Sealable.h).
if '__ZN8facebook5react8SealableC1Ev' in symbols:
    raise SystemExit('FAIL: packaged React.framework has the debug C++ Props layout. Do not upload. Remove local runtime overrides and refresh the runtime pods.')
print(f'PASS: production React runtime and embedded JS verified for {info["CFBundleIdentifier"]} {info["CFBundleShortVersionString"]} ({info["CFBundleVersion"]})')
