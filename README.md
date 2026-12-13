# 🎹 piano-sheet-wire

Wiring my brain to read sheet music and play it on the piano.

**[▶ Try it here](https://nicolasbonnin.github.io/piano-sheet-wire/)**. It's free, with nothing to install and no account.

[![A note on a treble staff above a piano, with a wrong key marked in red](docs/screenshot.png)](https://nicolasbonnin.github.io/piano-sheet-wire/)

See a note, press its key. The app learns which notes you miss or read slowly and brings them back until they stick.

- Treble and bass clef, with a real piano sound
- New notes join as you improve
- See your progress and your weakest notes
- Works on phones too
- Your answers stay in your browser

## Coming later

- [ ] MIDI keyboard input
- [ ] Computer keyboard input
- [ ] Both clefs at once
- [ ] Key signatures

## Run it locally

```sh
npm install
npm run dev
```

`npm test` runs the tests. Curious how it picks the next note? See [ENGINE.md](ENGINE.md).

## Contributing

Contributions are welcome! Open an issue with a bug or an idea, or send a pull request. MIDI would be a great place to start.

## Credits

Piano sound by Alexander Holm (CC BY 3.0). Music symbols from Bravura (OFL). [Full credits](public/credits.txt).

## License

[MIT](LICENSE)
