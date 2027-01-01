# Plan: an all-in-one music and video player

## 1. What the reference app does

From the official site (playit.app) the reference "all-in-one" player offers:

- Plays most formats: MP3, AAC, WAV for music; MP4, MKV, FLV, 3GP, M4V, TS, MPG and up to 4K for video
- Finds all local videos and music automatically, including on SD cards
- Floating (pop-up) video over other apps, and background play
- Video to MP3 conversion
- Playback speed control, gesture controls
- Music player with lyrics, sleep timer and pause on headphone unplug
- Online search, streaming and a downloader (with a proprietary "Smart Muxer" format)

## 2. What users complain about (the bugs and problems to avoid)

Sources: Google Play listing (4.4 stars, ~7M reviews, 500M+ downloads), App Store listing,
AppVulture review analysis, Exodus Privacy report.

| Problem reported | How this app avoids it |
| --- | --- |
| **Too many ads**: 6+ ads on first open, pop-up game ads after every video | No ads at all. No ad SDK in the dependency tree. |
| **Ads covering the video with no close button** (the most-liked review, 1,000+ helpful votes) | Nothing is ever drawn over the video except the player's own controls. |
| **"Take a break" pop-ups interrupting playback** | No nag or interruption screens. |
| **Media files deleted / lost** | The app only reads files. "Hide" removes an item from the list, not from disk. Deleting a playlist never touches songs. |
| **Downloads only play inside the app** (proprietary muxed format = lock-in) | No private formats. Imported files are plain copies and stay playable anywhere. |
| **13 trackers and 32 permissions** (ads, analytics, profiling, identification), including location, camera, microphone, Bluetooth, overlay and system settings | Zero trackers. Only audio + video media access, foreground media service and notifications. Everything else is explicitly blocked in `app.json`. |
| **"Data can't be deleted"** (Play data safety) | All data lives in one local SQLite database; uninstalling or clearing app data removes it. |
| Generic **crash fixes** in many releases | Pure logic (queue, subtitles) is unit tested; the library scan is paged and in transactions so big libraries don't freeze or half-write; unplayable files show a clear error instead of crashing. |

Common player bugs we also design against:

- **Music stops after a few minutes in the background on Android** → the native playlist is registered for lock-screen controls, which starts the media foreground service (expo-audio requires this for sustained background playback).
- **Lost position after a phone call or app restart** → position is saved every ~5s for videos and every ~10s for music, and on exit.
- **Shuffle restarting the current song** → shuffle keeps the playing track and reorders the rest (tested).
- **Subtitle files that won't load** (BOM, Windows line endings, HTML tags) → tolerant parser with tests; bad blocks are skipped, not fatal.
- **Scanner freezing on large libraries** → 300-item pages, one transaction per page, change listener debounced.

## 3. Tech stack (chosen)

**Expo SDK 58 / React Native 0.88, TypeScript, Expo Router.** One codebase for Android and iOS.

| Need | Library |
| --- | --- |
| Music, background, lock screen, next/previous | `expo-audio` (`AudioPlaylist`) |
| Video, PiP, subtitles and audio tracks, background | `expo-video` |
| Find media on the device | `expo-media-library` |
| Library index, playlists, resume positions, settings | `expo-sqlite` |
| Import files, load subtitle files | `expo-document-picker`, `expo-file-system` |
| Rotation, brightness | `expo-screen-orientation`, `expo-brightness` |

Why not Flutter: both work. Expo was picked because its first-party media modules
now cover background audio with lock-screen controls, PiP and subtitle tracks, so
no unmaintained third-party player plugin is needed (react-native-track-player has
had no stable release since 2025).

Known limit: `expo-video` uses the platform decoders (ExoPlayer / AVPlayer). Most
MP4, MKV (Android), WebM, TS and HLS files play, but some codecs (e.g. AC3/DTS audio,
some AVI/FLV/WMV) will not. If wide codec support matters, the next step is an
optional libVLC or mpv-based player for those files.

## 4. Roadmap

**Done in the first PR:** everything listed in the README.

**Next**
1. Video thumbnails in lists (`generateThumbnailsAsync`, cached on disk) and album art from file tags
2. Read ID3 / MP4 tags for title, artist, album (currently guessed from file name)
3. Albums view, recently added, most played
4. Drag to reorder playlists and the queue
5. Equalizer and bass boost (needs a native module)
6. Lyrics (`.lrc` next to the song)
7. Extra codec support through an optional VLC-based player
8. Private folder with PIN, without hiding the files from the system
9. Android Auto / CarPlay and home-screen widget
10. Chromecast / AirPlay

**Deliberately left out:** online video search/streaming and downloading from other
sites. Those features carry copyright and store-policy risk and are the source of
most of the reference app's ads and trackers.
