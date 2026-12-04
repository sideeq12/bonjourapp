#!/usr/bin/env python3
"""Preserve requested capabilities before Xcode re-signs an unsigned archive.

This ad-hoc signature is only an intermediate packaging step. App Store export
must subsequently provision and sign the app using the real developer team.
"""
import argparse
import pathlib
import plistlib
import subprocess
import tempfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('archive', type=pathlib.Path)
parser.add_argument('--team', required=True)
parser.add_argument('--entitlements', type=pathlib.Path, required=True)
args = parser.parse_args()
apps = list((args.archive / 'Products/Applications').glob('*.app'))
if len(apps) != 1:
    parser.error('Expected exactly one application in the archive.')
app = apps[0]
info = plistlib.loads((app / 'Info.plist').read_bytes())
identifier = args.team + '.' + info['CFBundleIdentifier']
entitlements = plistlib.loads(args.entitlements.read_bytes())
entitlements.update({
    'application-identifier': identifier,
    'com.apple.developer.team-identifier': args.team,
    'keychain-access-groups': [identifier],
    'get-task-allow': False,
})
# Sign inside-out; do not apply application entitlements to vendor frameworks.
for framework in sorted(app.rglob('*.framework'), key=lambda p: len(p.parts), reverse=True):
    subprocess.run(['codesign', '--force', '--sign', '-', str(framework)], check=True)
with tempfile.NamedTemporaryFile(suffix='.plist') as handle:
    handle.write(plistlib.dumps(entitlements))
    handle.flush()
    subprocess.run(['codesign', '--force', '--sign', '-', '--entitlements', handle.name, str(app)], check=True)
print('Preserved requested capabilities; distribution export/signature verification still required.')
