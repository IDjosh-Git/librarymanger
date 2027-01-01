# V8.12 physical-device and authenticated production acceptance
The automated browser suite uses actual service worker engines on synthetic mobile viewports. This is not a physical phone or installed OS app.
## Live read-only checks
1. On the production URL, sign in with an existing authorized account. Do not provide passwords or tokens to support.
2. Open Library Assistant > Tools and conversation history > AI performance > Run device & account checks.
3. Confirm release current, service worker current, and preferences, conversations, metrics read passed. Browser display mode is expected in a browser. Installed-app display mode is expected from the Home Screen.
4. Administrator only: Check provider limits. Verify the OpenRouter counter, Gemini connection and Groq configuration. These calls only list models/read key metadata; they do not generate AI text. Gemini quota values remain in AI Studio.
5. For a generation test, start a new chat and ask a non-sensitive question. Confirm reply, historical writes confirmed, and refresh 30-day history. This is a real AI request and may consume quota. No synthetic traffic is inserted by the diagnostic.
## Android (Chrome) and iOS (Safari)
Open the production URL, use Install app / Add to Home Screen, launch it from the installed icon. Run the read-only checks; rotate portrait/landscape; open search and allowed filters, cancel without saving; close/reopen the app and verify the account and display mode. During a subsequent release, leave a draft open, verify it is not interrupted, then finish or confirm refresh. Verify the new release, no duplicate reload and the same signed-in account. Capture only the diagnostic text, not private records or credentials.
Record device OS, browser version, browser/installed mode, release status and pass/fail. Device diagnostics do not transmit these details or persist a device identifier. No physical hardware was connected for the automated run.
