# V8.22 — Premium colour and modal experience

Theme-aware metric cards, frosted backdrops, nested scroll locking and custom modal focus containment. Retain existing native dialog, assistant, mobile menu and inventory controllers. Reduced-transparency and smaller mobile blur fallbacks. Session restoration hides private content; routine activity remains nonblocking. No schema changes or credentials.

## Google SMTP for Supabase Auth

Use a dedicated Google mailbox with 2-Step Verification. Create an app password at https://myaccount.google.com/apppasswords and enter it only in Supabase Authentication email SMTP settings. Host: smtp.gmail.com; port: 587 (STARTTLS); sender email and username: same Google mailbox; sender name: Library Manager. Verify by requesting an authentication email for a controlled test account. Respect Google and Supabase rate limits. Never commit credentials.
