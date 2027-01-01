// OWASP MASVS v2.1.0 (8 categories, 24 controls, includes MASVS-PRIVACY).
// Source: github.com/OWASP/masvs, release v2.1.0. Retrieved 2027-01-01.
//
// Two result columns: `before` is the vulnerable build, `after` is the fixed
// build, both from this assessment's own evidence, never from memory. Five
// values: pass, fail (a finding id is open), gap (a control the app simply
// does not implement, not a coded defect this assessment can fix by itself),
// not-applicable (the control does not apply to what this app does), and
// not-tested (would need a signed build on a real or emulated device, which
// this environment cannot run; stated plainly, not guessed around).
// `ids`, when present, are this assessment's own finding or checked-and-fine
// ids for that column; a control can use `idsBefore`/`idsAfter` when they
// differ between builds.
export const MASVS_VERSION = 'OWASP MASVS v2.1.0';

export const MASVS = [
  { id: 'MASVS-STORAGE-1', title: 'The app securely stores sensitive data.', before: 'fail', after: 'pass', ids: ['F-08'] },
  { id: 'MASVS-STORAGE-2', title: 'The app prevents leakage of sensitive data.', before: 'fail', after: 'pass', ids: ['F-11', 'F-17'] },
  { id: 'MASVS-CRYPTO-1', title: 'The app employs current strong cryptography, used per best practice.', before: 'fail', after: 'pass', ids: ['F-06'] },
  { id: 'MASVS-CRYPTO-2', title: 'The app performs key management per best practice.', before: 'not-applicable', after: 'not-applicable', note: 'No app-managed cryptographic keys exist to assess; data at rest relies on the OS keystore (see STORAGE-1).' },
  { id: 'MASVS-AUTH-1', title: 'The app uses secure authentication and authorization protocols.', before: 'fail', after: 'pass', ids: ['F-01', 'F-02', 'F-05', 'F-04', 'F-12', 'F-13', 'F-07', 'F-10'] },
  { id: 'MASVS-AUTH-2', title: 'The app performs local authentication securely.', before: 'not-applicable', after: 'not-applicable', note: 'The app has no PIN or biometric unlock step; it is not part of this product\u2019s design, not an absent control being scored here.' },
  { id: 'MASVS-AUTH-3', title: 'The app secures sensitive operations with additional authentication.', before: 'gap', after: 'gap', note: 'No step-up confirmation exists before a sensitive action (for example, changing a door code). This is an absent feature, not a coded defect that this round of fixes addressed; it stays open on both builds.' },
  { id: 'MASVS-NETWORK-1', title: 'The app secures all network traffic.', before: 'fail', after: 'pass', ids: ['F-16'] },
  { id: 'MASVS-NETWORK-2', title: 'The app performs identity pinning for its own endpoints.', before: 'gap', after: 'gap', note: 'Checked statically: no network security config, TrustKit, or certificate-pinning code exists in either build\u2019s generated Android project. Absent on both; not part of this round\u2019s fixes.' },
  { id: 'MASVS-PLATFORM-1', title: 'The app uses IPC mechanisms securely.', before: 'fail', after: 'pass', ids: ['F-09'] },
  { id: 'MASVS-PLATFORM-2', title: 'The app uses WebViews securely.', before: 'not-applicable', after: 'not-applicable', note: 'The app has no WebView.' },
  { id: 'MASVS-PLATFORM-3', title: 'The app uses the user interface securely.', before: 'pass', after: 'pass', ids: ['C-3'], note: 'Password fields use secureTextEntry on both builds; the exported main activity is needed for the launcher icon and the larkspur:// link and takes no unvalidated data from the intent (see F-09, a different control, for what that link is allowed to do).' },
  { id: 'MASVS-CODE-1', title: 'The app requires an up-to-date platform version.', before: 'fail', after: 'fail', note: 'Checked statically in the generated Android project (`android/build.gradle`): minSdkVersion resolves to 24 (Android 7.0, first released 2016), the autolinking plugin\u2019s own default; neither app.json nor the build-properties plugin raises it. Unaddressed on both builds; not part of this round\u2019s fixes.' },
  { id: 'MASVS-CODE-2', title: 'The app has a mechanism for enforcing app updates.', before: 'gap', after: 'gap', note: 'No update channel (for example EAS Update) is wired up in this demo. An absent feature, not a coded defect; open on both builds.' },
  { id: 'MASVS-CODE-3', title: 'The app only uses software components without known vulnerabilities.', before: 'not-tested', after: 'not-tested', note: 'npm audit (evidence/npm-audit.txt) shows 3 moderate advisories, all in a build-time-only transitive dependency (@expo/fingerprint to minimatch) with no fix released yet; nothing reaches the shipped app. Counted as not tested, not pass or fail, because only one scanner ran and no native (Gradle/CocoaPods) dependency scan was done.' },
  { id: 'MASVS-CODE-4', title: 'The app validates and sanitizes all untrusted inputs.', before: 'fail', after: 'pass', ids: ['F-04', 'F-09', 'F-14'] },
  { id: 'MASVS-RESILIENCE-1', title: 'The app validates the integrity of the platform.', before: 'not-tested', after: 'not-tested', note: 'Needs a signed release build on a rooted/jailbroken device or emulator; blocked here (the Android SDK host is not reachable from this environment, so there is no on-device test run).' },
  { id: 'MASVS-RESILIENCE-2', title: 'The app implements anti-tampering mechanisms.', before: 'not-tested', after: 'not-tested', note: 'Same limit as RESILIENCE-1: needs a signed build and a device to attempt repackaging against.' },
  { id: 'MASVS-RESILIENCE-3', title: 'The app implements anti-static analysis mechanisms.', before: 'fail', after: 'fail', note: 'Observed absent, not assumed: the JS bundle used to extract F-01 and the other client-side findings has no obfuscation beyond Hermes\u2019s own bytecode form, in both builds (minifyEnabled=true only affects the native Kotlin/Java layer, not the JS bundle\u2019s own strings and structure). MASVS-R is an optional, app-specific profile; scored here as a real gap rather than not tested, since it was checked, not skipped.' },
  { id: 'MASVS-RESILIENCE-4', title: 'The app implements anti-dynamic analysis techniques.', before: 'not-tested', after: 'not-tested', note: 'Would need a running instrumented build (for example under Frida) on a device; blocked here for the same reason as RESILIENCE-1.' },
  { id: 'MASVS-PRIVACY-1', title: 'The app minimizes access to sensitive data and resources.', before: 'fail', after: 'pass', ids: ['F-17'] },
  { id: 'MASVS-PRIVACY-2', title: 'The app prevents identification of the user.', before: 'not-tested', after: 'not-tested', note: 'No analytics or advertising SDK ships in this app to check; would need a device-level network capture to confirm nothing else is added later.' },
  { id: 'MASVS-PRIVACY-3', title: 'The app is transparent about data collection and usage.', before: 'gap', after: 'gap', note: 'The app has no privacy notice or consent screen. A product and policy gap worth closing before launch, but not a coded defect; open on both builds.' },
  { id: 'MASVS-PRIVACY-4', title: 'The app offers user control over their data.', before: 'gap', after: 'gap', note: 'No account deletion or personal data export feature exists. An absent feature, not a coded defect; open on both builds.' },
];
