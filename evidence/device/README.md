# The installed app, 1 January 2027

Raw logs of release APKs running on an Android emulator. Tokens are cut, nothing else is.

| Check | First build | Fixed build | File |
|---|---|---|---|
| F-15, door codes and notes on disk after signing out | not run on its own, same code as the next column before its fix | before the fix: 5 matches and the note's photo. After it: none | f15-before.log, f15-after.log, final.log |
| F-15, the photo picker's own copy of an attached photo | not run on its own | before the fix: still there after signing out. After it: gone as soon as the photo is read | picker-before.log, picker-final.log |
| F-08, session readable in the app's files | yes, in the AsyncStorage database `databases/RKStorage` | no, encrypted with the keystore | first-build.log, final.log |
| F-11, tokens in the device log | yes | no | first-build-logcat.txt, final.log |
| F-09, link marks a visit done and opens an outside page | yes, both | no, neither | first-build.log, final.log |
| F-16, plain HTTP | allowed in the manifest | refused by Android | apk-static.txt, final-http.log |
| F-17, Android backup | allowed in the manifest | refused: "Backup is not allowed" | apk-static.txt, final.log |
| F-01, master key in the APK | yes | no | apk-static.txt |
| Screenshot of the door code screen | not tried | blocked, the picture comes back empty | picker-final.log |

final-http.log is the same code built with a plain http address. The other `final` logs are from the app code that is tagged `fixed`, APK 06133ceed2b0e32f, run against the database with
every migration in it. `fixed-build.log`, `fixed-build-http.log` and the `before` logs are from earlier fixed builds.

One bug here was not about security: on Android, a note with a photo could not be saved, because React Native sends
a Blob to the storage service in a form it refuses. The Node run uses a different Blob and passed. The photo is now
sent as bytes, and picker-final.log shows it arriving (200, 4555 bytes).

What to know when reading the logs:

- An emulator, not a phone: Android 11, x86_64, a debug image with root. Root is the attacker in F-08 and F-15.
  Another app on a locked phone cannot read these files.
- The first build talked to a local Supabase with the fixed database rules, so its run says nothing about the
  back end findings. Part 3 of first-build.log (a photo by public link) got a 400 for that reason and is not used.
- In part 1 of first-build.log the last line counts 0 because that search for a whole token did not match. The line
  above it shows the start of the token, read from the same database.
- In part 4 of first-build.log the counter for the outside page stayed at 0, because nothing was listening there.
  The proof is the screen text on the last line: the browser is open on the outside address.
- The server functions did not run here, and the data was a cut-down set with drawn placeholder photos.
- The fixed build reached its server over HTTPS with a test certificate added to the emulator.
- The app first had to be made to build: two native packages had drifted to versions that do not compile with this
  Expo release. They are pinned in package.json. The APKs were built from those pins without the lockfile.
