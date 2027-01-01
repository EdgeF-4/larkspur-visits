# The installed app, 1 January 2027

Raw logs of both builds running as release APKs on an Android emulator. Tokens are cut, nothing else is.

| Check | First build | Fixed build | File |
|---|---|---|---|
| F-15, door codes and notes on disk after signing out | not run on its own, same code as the next column before its fix | before the fix: 5 matches and the note's photo. After it: none | f15-before.log, f15-after.log |
| F-08, session readable in the app's files | yes, in `databases/RKStorage` | no, encrypted with the keystore | first-build.log, fixed-build.log |
| F-11, tokens in the device log | yes | no | first-build-logcat.txt, fixed-build.log |
| F-09, link marks a visit done and opens an outside page | yes, both | no, neither | first-build.log, fixed-build.log |
| F-16, plain HTTP | allowed, this build talked to its server that way | refused by Android | first-build.log, fixed-build-http.log |
| F-17, Android backup | allowed in the manifest | refused: "Backup is not allowed" | apk-static.txt, fixed-build.log |
| F-01, master key in the APK | yes | no | apk-static.txt |

What to know when reading them:

- An emulator, not a phone: Android 11, x86_64, a debug image with root. Root is the attacker in F-08 and F-15.
  Another app on a locked phone cannot read these files.
- Both app builds talked to a local Supabase with the fixed database rules, so this run says nothing about the
  back end findings. Part 3 of first-build.log (a photo by public link) got a 400 for that reason and is not used.
- In part 4 of first-build.log the counter for the outside page stayed at 0, because nothing was listening there.
  The proof is the screen text on the last line: the browser is open on the outside address.
- The server functions did not run here, and the data was a cut-down set with a drawn placeholder photo.
- The fixed build reached its server over HTTPS with a test certificate added to the emulator.
- The app first had to be made to build: two native packages had drifted to versions that do not compile with this
  Expo release. They are pinned in package.json. The APKs were built from those pins without the lockfile.
- f15-before.log and fixed-build.log are from the fixed build as it was before F-15 was found.
