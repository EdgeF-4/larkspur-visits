// OWASP MASVS v2.1.0 (8 categories, 24 controls, includes MASVS-PRIVACY).
// Source: github.com/OWASP/masvs, release v2.1.0. Retrieved 2027-01-01.
//
// Two result columns: `before` is the vulnerable build, `after` is the fixed
// build, both from this assessment's own evidence, never from memory. Five
// values: pass, fail (a finding id is open), gap (a control the app simply
// does not implement, not a coded defect this assessment can fix by itself),
// not-applicable (the control does not apply to what this app does), and
// not-tested (nobody tried; the note says what it would take).
// Which findings belong to a control is read from findings.mjs, in one place.
import { FINDINGS } from './findings.mjs';

export const MASVS_VERSION = 'OWASP MASVS v2.1.0';

const CONTROLS = [
  { id: 'MASVS-STORAGE-1', title: 'The app securely stores sensitive data.', before: 'fail', after: 'pass' },
  { id: 'MASVS-STORAGE-2', title: 'The app prevents leakage of sensitive data.', before: 'fail', after: 'pass' },
  { id: 'MASVS-CRYPTO-1', title: 'The app employs current strong cryptography, used per best practice.', before: 'fail', after: 'pass' },
  { id: 'MASVS-CRYPTO-2', title: 'The app performs key management per best practice.', before: 'not-applicable', after: 'not-applicable', note: "The app manages no keys of its own. Stored data relies on the phone's keystore (STORAGE-1)." },
  { id: 'MASVS-AUTH-1', title: 'The app uses secure authentication and authorization protocols.', before: 'fail', after: 'pass' },
  { id: 'MASVS-AUTH-2', title: 'The app performs local authentication securely.', before: 'not-applicable', after: 'not-applicable', note: "The app has no PIN or fingerprint step." },
  { id: 'MASVS-AUTH-3', title: 'The app secures sensitive operations with additional authentication.', before: 'gap', after: 'gap', note: "Nothing asks the user to confirm who they are before a sensitive change, such as a new door code." },
  { id: 'MASVS-NETWORK-1', title: 'The app secures all network traffic.', before: 'fail', after: 'pass' },
  { id: 'MASVS-NETWORK-2', title: 'The app performs identity pinning for its own endpoints.', before: 'gap', after: 'gap', note: "Read in the generated Android project: no pinning configuration or code in either build." },
  { id: 'MASVS-PLATFORM-1', title: 'The app uses IPC mechanisms securely.', before: 'fail', after: 'pass' },
  { id: 'MASVS-PLATFORM-2', title: 'The app uses WebViews securely.', before: 'not-applicable', after: 'not-applicable', note: 'No screen of the app uses a WebView. An empty WebView folder in the app\'s files comes from a library.' },
  { id: 'MASVS-PLATFORM-3', title: 'The app uses the user interface securely.', before: 'gap', after: 'pass', note: "Password fields are hidden as typed on both builds. The fixed build also blocks screenshots of the door code screen and blanks it in the list of recent apps." },
  { id: 'MASVS-CODE-1', title: 'The app requires an up-to-date platform version.', before: 'fail', after: 'fail', note: "Read in the generated Android project: the lowest version allowed is API 24 (Android 7.0, 2016), the default. Neither build raises it." },
  { id: 'MASVS-CODE-2', title: 'The app has a mechanism for enforcing app updates.', before: 'gap', after: 'gap', note: "No update channel is set up." },
  { id: 'MASVS-CODE-3', title: 'The app only uses software components without known vulnerabilities.', before: 'not-tested', after: 'not-tested', note: "npm audit shows 3 moderate warnings, all in a build tool that does not ship, with no fix released. No scan of native packages was done, so this is not scored." },
  { id: 'MASVS-CODE-4', title: 'The app validates and sanitizes all untrusted inputs.', before: 'fail', after: 'pass' },
  { id: 'MASVS-RESILIENCE-1', title: 'The app validates the integrity of the platform.', before: 'gap', after: 'gap', note: "Both builds ran on a rooted emulator without noticing. There is no check for root." },
  { id: 'MASVS-RESILIENCE-2', title: 'The app implements anti-tampering mechanisms.', before: 'not-tested', after: 'not-tested', note: "Needs a signed build to repackage and run." },
  { id: 'MASVS-RESILIENCE-3', title: 'The app implements anti-static analysis mechanisms.', before: 'fail', after: 'fail', note: "The JavaScript bundle has no obfuscation beyond the Hermes bytecode format, in both builds. That is how the key in F-01 was found. This control is optional for most apps." },
  { id: 'MASVS-RESILIENCE-4', title: 'The app implements anti-dynamic analysis techniques.', before: 'not-tested', after: 'not-tested', note: "The app ran on an emulator, but nothing was attached to it, such as Frida." },
  { id: 'MASVS-PRIVACY-1', title: 'The app minimizes access to sensitive data and resources.', before: 'fail', after: 'pass' },
  { id: 'MASVS-PRIVACY-2', title: 'The app prevents identification of the user.', before: 'not-tested', after: 'not-tested', note: "No analytics or advertising package ships. Confirming it needs a traffic capture on a device." },
  { id: 'MASVS-PRIVACY-3', title: 'The app is transparent about data collection and usage.', before: 'gap', after: 'gap', note: "The app has no privacy notice or consent screen." },
  { id: 'MASVS-PRIVACY-4', title: 'The app offers user control over their data.', before: 'gap', after: 'gap', note: "The app has no account deletion or data export." },
];

export const MASVS = CONTROLS.map((c) => ({ ...c, ids: FINDINGS.filter((f) => f.masvs.includes(c.id)).map((f) => f.id) }));
for (const c of MASVS) {
  const failsByFinding = c.ids.length > 0;
  if (failsByFinding && c.before !== 'fail') throw new Error(`${c.id}: has findings but is not marked fail`);
  if (c.before === 'fail' && c.after === 'pass' && !failsByFinding) throw new Error(`${c.id}: marked fixed without a finding`);
}
