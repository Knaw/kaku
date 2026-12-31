# Kaku kanji notepad

A handwriting notepad for iPad (iPadOS 17.5 or later). No build step and no server code: it is a folder of static files.

## Put it on the iPad

1. Open https://knaw.github.io/kaku/ in Safari on the iPad.
2. Tap Share, then Add to Home Screen.

After the first full load it opens and reads handwriting offline.

## Using it

- The arrow in a square's left corner lists similar-looking characters. Tap one to use it instead of the automatic reading.
- The switch in the right corner sets the script. Outlined means the reader decides and shows what it read; tap to fix the square to 漢 kanji, あ hiragana or ア katakana.
- Romaji appears under each word. Turn it off in Options.

- Save phrase, under a translation, keeps the phrase, its reading and its meaning. Flashcards opens the saved list, flip cards and a matching game. Phrases you know come back after 1, 3, 7, 14 and 30 days.

## What runs where

- Handwriting recognition, readings and word meanings: on the iPad.
- Whole-sentence translation: on unless you turn it off in the side panel. It sends the recognised text to MyMemory (mymemory.translated.net), which is free and has a daily limit. To use another service, change `viaWeb` in `translate.js`.
- Pages and saved phrases: stored in the app on that iPad only (two IndexedDB databases, `kaku` and `kaku-phrases`). Removing the app removes them.

## Files

`recog.js` matches strokes, `reader.js` handles small kana and punctuation, `engine.js` finds words and conjugations, `app.js` is the paper and panel, `phrases.js` is saved phrases and practice, `store.js` saves them. After changing any file, run `python3 stamp.py` before you push, or installed copies won't update.

## Data credits

- Stroke shapes: KanjiVG, Ulrich Apel, CC BY-SA 3.0. https://kanjivg.tagaini.net
- Words: JMdict (EDRDG), English Wiktionary, FrequencyWords, Leipzig Corpora Collection and Tatoeba, through @langle/ja and @langle/ja-en, CC BY-SA 4.0. Some meanings were written by AI.
- Kanji readings and meanings: KANJIDIC (EDRDG, CC BY-SA 4.0) through kanji-data (MIT).

The data was selected and reformatted. The files in `data/` stay under these licences.
