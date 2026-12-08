# Typing Master - Speed Tester

## Overview

A browser-based typing speed and accuracy tester built with vanilla HTML, CSS, and JavaScript. It gives instant character feedback, measures WPM and accuracy, and offers ten short passages. No install or account is needed.

## Demo

View the demo: https://rafayethossain.github.io/Speed-Typing-Test/

## Features

* **Character feedback:** Correct, mistyped, and current characters are colored as you type.
* **Live metrics:** WPM, accuracy, elapsed time, and your local personal best.
* **Passage choice:** Pick from ten curated passages or load a random one. Your choice is remembered.
* **Keypad sounds:** A subtle press sound plays on each key. Toggle it with the speaker button; the setting is saved in the browser.
* **Light and dark themes:** Use the theme button, or follow your system setting on first visit.
* **Keyboard guide:** The on-screen keyboard lights up with each key and can be hidden.
* **Progress bar:** See how much of the passage you have typed.
* **Result dialog:** WPM, accuracy, time, and character counts, with options to repeat the passage or start a new one.
* **Responsive layout:** Works on desktop, tablet, and mobile.

## How to use

1. Clone the repository:
   ```bash
   git clone https://github.com/rafayethossain/Speed-Typing-Test.git
   ```
2. Open `index.html` in your browser.
3. Click the passage text and start typing. The timer begins on the first key.
4. Read your result when the passage is done, then repeat it or move to the next one.

The optional three.js background loads from jsDelivr for a soft animated layer. The typing test still works if that CDN or WebGL is unavailable, or when reduced motion is enabled.

## Technologies used

* HTML5
* CSS3
* JavaScript (ES6+)
* three.js (optional ambient background)

## Verification

Run `node tools/verify.js` after any change. It checks syntax, element and keyboard wiring, and color contrast. The manual QA checklist is in `work-products/drafts/RELEASE_HANDOVER_2026-12-08.md`.

## Contributing

Found a bug or have an idea? [Open an issue](https://github.com/rafayethossain/Speed-Typing-Test/issues) or submit a pull request.

## License

MIT License. See [LICENSE](LICENSE) for details.

## Credits

Developed by [Gemini CLI](https://github.com/google-gemini/gemini-cli/) and [Rafayet Hossain](https://rafayethossain.github.io/).
