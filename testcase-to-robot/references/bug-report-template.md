# Bug report template

Fill from the test run. Use the title format from `tickets.bug_title_format` in the team config. Write in the user's language (Thai by default). Show the draft to the user before filing anything.

```
Title: <bug_title_format filled in>

Environment
- Device: <model> (<screen size if known>)
- OS: <Android/iOS version>
- App version: <version (build)>
- Environment: <SIT / UAT / ... if known>

Steps to Reproduce
1. ...
2. ...
3. ...

Actual Result
- <what the app showed / did, quoted exactly where possible>

Expected Result
- <expected result from the original test case, unchanged>

Evidence
- Screenshot: <path in the results folder> (attach manually if the tool cannot upload)
- Automated test: <suite file> → <test name> (branch <branch> if pushed)

Notes
- Reproduced <N>/<M> runs.
- <anything else relevant, e.g. only happens on one device>
```

Before filing: search the ticket system for duplicates (same screen + same symptom). If a likely duplicate exists, propose adding a comment there instead of a new ticket.
