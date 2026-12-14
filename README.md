# Gali Ovidhan (গালি অভিধান)

An offline dictionary of Bangla slang, swear words and regional words. Over 4,300 words, each with its meaning, region and example sentences.

Since v1.3 it also has **Gali De**: make your own link, put it on your Instagram story, and friends send you anonymous messages. The send page lives at [gali-de.vercel.app](https://gali-de.vercel.app).

> ⚠️ **Adults only (18+).** This app contains vulgar and offensive language. It was made to document the Bangla language and its folk culture, not to insult anyone.

## Download

**[⬇️ Download the APK (Android)](https://github.com/Fatin007/gali-ovidhan/releases/latest/download/gali-ovidhan.apk)** (about 26 MB). Open the file on your phone and allow installing from this source if asked. All versions are on the [Releases page](https://github.com/Fatin007/gali-ovidhan/releases).

| Home | Search | Word page | Settings |
|:---:|:---:|:---:|:---:|
| <img src="docs/screenshots/home.png" width="200" alt="Home screen"> | <img src="docs/screenshots/search.png" width="200" alt="Searching chudanir in Banglish"> | <img src="docs/screenshots/word.png" width="200" alt="Word page for চুদানির পোয়া"> | <img src="docs/screenshots/settings.png" width="200" alt="Settings"> |

## Features

- **Search in Bangla or Banglish.** Type `chudanir`, `boka` or `ghagu` and it finds the word, even if the spelling is a little off.
- **Browse by region.** See words from Chattogram, Dhaka, Sylhet, Mymensingh, Rangpur, Barishal, Noakhali and many more.
- **Jump by letter.** Tap অ, আ, ক, খ… to go straight to words starting with that letter.
- **Similar words.** Every word page lists other words with the same meaning.
- **Bookmarks and history.** Save words you like and find the ones you looked at before.
- **Word of the day.** A new word every day, with an optional 9 AM notification.
- **Share as an image.** Turn any word into a neat card and send it to friends.
- **Make it yours.** Light, dark and black themes, five accent colours and four text sizes.
- **Fully offline.** No internet needed, no ads, and nothing about you is sent anywhere.

## Source

Most of the words come from the book **“Gali Ovidhan” (গালি অভিধান)** compiled by Abdul Mannan Swapan. The book's copyright belongs to its compiler and publisher.

For that reason **the word database (`assets/gali.db`) is not included in this repository.** Only the app's code is here.

## For developers

Built with Expo (React Native), Expo Router, NativeWind and expo-sqlite.

```bash
npm install --legacy-peer-deps
# add your own assets/gali.db (not included in this repository)
npx expo run:android
```

The app won't start without the database. It expects `entries`, `codes` and `terms` tables; see [`src/search.ts`](src/search.ts) and [`src/app/word/[id].tsx`](src/app/word/[id].tsx) for how each column is used.

## License

The app's code is released under the [MIT License](LICENSE), © 2026 Mohammad Fatin Nur. The word list (database) is not covered by this license.
