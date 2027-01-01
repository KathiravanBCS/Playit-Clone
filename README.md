# Pulse Player

An offline music and video player for Android and iOS, built with Expo (React Native).
It aims for the "one app for all my media" experience of popular all-in-one players,
without their ads, trackers or file lock-in.

> Working name. The app uses its own name, colors and icons and does not reuse any
> other app's branding or assets.

## What works in this first version

**Video**
- Lists every video on the device, grouped by folder, with search and sort
- Full-screen player with custom controls that auto-hide
- Gestures: double-tap left/right to seek, swipe sideways to scrub, swipe up/down on the left for brightness and on the right for volume
- Playback speed 0.25×–3×, aspect (fit / crop / stretch), loop, rotate, lock screen controls
- Resume where you left off, with a one-tap "Start over"
- "Continue watching" row
- Subtitles: embedded tracks, or load an external `.srt` / `.vtt` file with a delay adjustment
- Multiple audio tracks when the file has them
- Picture-in-picture, and optional background audio for videos
- Previous / next video in the same folder, auto-play next
- "Play as audio": send a video to the music player and keep listening with the screen off

**Music**
- Songs, artists and folders, search, shuffle all
- Background playback with lock-screen and notification controls (play, pause, next, previous)
- Pauses when headphones are unplugged (Android)
- Shuffle, repeat all / one, queue with "Play next" and "Add to queue"
- Playback speed and sleep timer (minutes or end of track)
- Restores the last queue and position when the app is reopened

**Library**
- Playlists (create, rename, delete, add, remove)
- Import files from the system file picker (the main way to add music on iPhone)
- Hide items from the library without touching the files
- Pull to rescan, and automatic rescan when the media store changes

## Privacy by design
- No ads, analytics, trackers or account
- Asks only for audio + video media access; camera, microphone, location, photos,
  "draw over other apps" and system settings permissions are blocked in `app.json`
- Never deletes, moves or re-encodes the user's files

## Run it

This app uses native modules, so it needs a development build (Expo Go is not enough
for background audio and picture-in-picture).

```bash
npm install
npx expo run:android   # or: npx expo run:ios  (needs Xcode)
# or build in the cloud:  npx eas-cli@latest build --profile development
```

Checks:

```bash
npm run check   # typecheck + lint + unit tests
```

## Project layout

```
src/app/            screens (Expo Router)
  (tabs)/           Videos, Music, Playlists, Settings
  video/[id].tsx    video player
  now-playing.tsx   music player
  queue.tsx         up-next queue
src/player/         music engine (expo-audio playlist), video gestures, subtitles
src/lib/            SQLite database, media library scanner, queue logic, subtitle parser
tests/              unit tests for the pure logic (node --test)
docs/PLAN.md        research on the original app, feature plan and bugs to avoid
```
