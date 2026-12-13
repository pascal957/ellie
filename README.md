# Ellie's logbook

A small dashboard for logging when Ellie the cat was fed (at most 6 g per meal, about every
2 hours), her daily medication, and a puke-free counter. Built for iPhone Safari and the home
screen. No build step, no libraries.

- `index.html`: the page. `logic.js`: the pure logic (tested by the check page in the factory).
- The log is kept on each phone. To share it between phones, each phone pastes a private
  "sharing link": the address of a small Google Apps Script web app that stores the log in
  a Google Sheet. The link is never in this code. Opening the page as `.../#join=<link>`
  turns sharing on in one tap; the part after `#` is not sent to the web server.
- Nothing else goes online.
