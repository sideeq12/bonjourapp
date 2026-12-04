#!/usr/bin/env python3
"""Check the exported IPA, including capabilities that export can silently omit."""
import argparse
import json
import pathlib
import plistlib
import subprocess
import tempfile
import zipfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('ipa', type=pathlib.Path)
args = parser.parse_args()
config = json.loads((pathlib.Path(__file__).resolve().parents[1] / 'app.json').read_text())['expo']
ios = config['ios']
with tempfile.TemporaryDirectory(prefix='bonjour-ipa-check-') as directory:
    with zipfile.ZipFile(args.ipa) as archive:
        archive.extractall(directory)
    apps = list((pathlib.Path(directory) / 'Payload').glob('*.app'))
    if len(apps) != 1:
        raise SystemExit('FAIL: expected exactly one packaged application')
    app = apps[0]
    subprocess.run(['codesign', '--verify', '--deep', '--strict', str(app)], check=True)
    result = subprocess.run(['codesign', '-d', '--entitlements', ':-', str(app)], check=True, capture_output=True)
    entitlements = plistlib.loads(result.stdout)
    identifier = ios['appleTeamId'] + '.' + ios['bundleIdentifier']
    if entitlements.get('application-identifier') != identifier:
        raise SystemExit('FAIL: unexpected distribution identity')
    if entitlements.get('get-task-allow', False):
        raise SystemExit('FAIL: distribution build allows debugging')
    if ios.get('usesAppleSignIn') and entitlements.get('com.apple.developer.applesignin') != ['Default']:
        raise SystemExit('FAIL: exported app lost Sign in with Apple entitlement')
    if identifier not in entitlements.get('keychain-access-groups', []):
        raise SystemExit('FAIL: exported app lost its private Keychain group')
    subprocess.run(['python3', str(pathlib.Path(__file__).with_name('check_ios_archive.py')), str(app), '--expected-build', ios['buildNumber']], check=True)
print('PASS: IPA signature, production runtime, Apple and Keychain entitlements')
