// OWASP MASVS v2.1.0 (8 categories, 24 controls, includes MASVS-PRIVACY).
// Source: github.com/OWASP/masvs, release v2.1.0. Retrieved 2027-01-01.
export const MASVS_VERSION = 'OWASP MASVS v2.1.0';

export const MASVS = [
  { id: 'MASVS-STORAGE-1', title: 'The app securely stores sensitive data.', result: 'fail', ids: ['F-08'] },
  { id: 'MASVS-STORAGE-2', title: 'The app prevents leakage of sensitive data.', result: 'fail', ids: ['F-11', 'F-17'] },
  { id: 'MASVS-CRYPTO-1', title: 'The app employs current strong cryptography, used per best practice.', result: 'fail', ids: ['F-06'] },
  { id: 'MASVS-CRYPTO-2', title: 'The app performs key management per best practice.', result: 'not-tested', note: 'No app-managed cryptographic keys were found to assess (data at rest relies on the OS keystore; see STORAGE-1). Would need a feature that handles its own key material.' },
  { id: 'MASVS-AUTH-1', title: 'The app uses secure authentication and authorization protocols.', result: 'fail', ids: ['F-01', 'F-02', 'F-05', 'F-04', 'F-12'] },
  { id: 'MASVS-AUTH-2', title: 'The app performs local authentication securely.', result: 'not-tested', note: 'The app has no PIN or biometric unlock step today. Not tested because there is nothing yet to test; build the feature, then retest.' },
  { id: 'MASVS-AUTH-3', title: 'The app secures sensitive operations with additional authentication.', result: 'not-tested', note: 'No step-up confirmation exists before a sensitive action (for example, changing a door code). Flagged as a gap for a future assessment rather than scored, since it is not a coded defect.' },
  { id: 'MASVS-NETWORK-1', title: 'The app secures all network traffic.', result: 'fail', ids: ['F-16'] },
  { id: 'MASVS-NETWORK-2', title: 'The app performs identity pinning for its own endpoints.', result: 'not-tested', note: 'Certificate pinning needs a signed release build installed on a device or emulator to verify, which this environment cannot run (see Not tested below).' },
  { id: 'MASVS-PLATFORM-1', title: 'The app uses IPC mechanisms securely.', result: 'pass', ids: ['C-3', 'F-09'] },
  { id: 'MASVS-PLATFORM-2', title: 'The app uses WebViews securely.', result: 'not-tested', note: 'The app has no WebView. Nothing to test.' },
  { id: 'MASVS-PLATFORM-3', title: 'The app uses the user interface securely.', result: 'pass', ids: ['F-09'], note: 'Password fields use secureTextEntry; the fixed deep link handler performs no action on its own (see F-09).' },
  { id: 'MASVS-CODE-1', title: 'The app requires an up-to-date platform version.', result: 'not-tested', note: 'Needs a signed build installed on a real or emulated device to check the OS version gate; blocked here (no Android SDK host).' },
  { id: 'MASVS-CODE-2', title: 'The app has a mechanism for enforcing app updates.', result: 'not-tested', note: 'No update channel (for example EAS Update) is wired up in this demo; would need that service connected, then a test that an old build is pushed to update.' },
  { id: 'MASVS-CODE-3', title: 'The app only uses software components without known vulnerabilities.', result: 'not-tested', note: 'npm audit (evidence/npm-audit.txt) shows 3 moderate advisories, all in a build-time-only transitive dependency (@expo/fingerprint to minimatch) with no fix released yet; nothing reaches the shipped app. Counted as not tested rather than pass or fail because only one scanner was run and no native (Gradle/CocoaPods) dependency scan was done.' },
  { id: 'MASVS-CODE-4', title: 'The app validates and sanitizes all untrusted inputs.', result: 'pass', ids: ['F-04', 'F-09'] },
  { id: 'MASVS-RESILIENCE-1', title: 'The app validates the integrity of the platform.', result: 'not-tested', note: 'Needs a signed release build on a rooted/jailbroken device or emulator; blocked in this environment (Android SDK host not reachable, no on-device test run). See COMMON.md network limits.' },
  { id: 'MASVS-RESILIENCE-2', title: 'The app implements anti-tampering mechanisms.', result: 'not-tested', note: 'Same limit as RESILIENCE-1: needs a signed build and a device to attempt repackaging against.' },
  { id: 'MASVS-RESILIENCE-3', title: 'The app implements anti-static analysis mechanisms.', result: 'not-tested', note: 'The app in fact has none (no obfuscation beyond what Hermes bytecode gives by default), which this assessment used to extract findings F-01 and the key material. Marked not tested rather than fail because MASVS-R is an optional, app-specific profile control, not assumed for a line-of-business app like this one.' },
  { id: 'MASVS-RESILIENCE-4', title: 'The app implements anti-dynamic analysis techniques.', result: 'not-tested', note: 'Would need a running instrumented build (for example under Frida) on a device; blocked here for the same reason as RESILIENCE-1.' },
  { id: 'MASVS-PRIVACY-1', title: 'The app minimizes access to sensitive data and resources.', result: 'pass', ids: ['F-17'] },
  { id: 'MASVS-PRIVACY-2', title: 'The app prevents identification of the user.', result: 'not-tested', note: 'No analytics or advertising SDK ships in this app to check; would need a device-level network capture to confirm nothing else is added later.' },
  { id: 'MASVS-PRIVACY-3', title: 'The app is transparent about data collection and usage.', result: 'not-tested', note: 'The app has no privacy notice or consent screen built yet. This is a product and policy gap worth closing before launch, but it is not a coded defect, so it carries no CVSS score here.' },
  { id: 'MASVS-PRIVACY-4', title: 'The app offers user control over their data.', result: 'not-tested', note: 'No account deletion or personal data export feature exists yet. Build it, then retest.' },
];
