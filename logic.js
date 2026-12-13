// Ellie's logbook: pure logic, no screen code.
// Used by app/index.html and tested by checks/index.html.
// LOGIC START
var EllieLogic = (function () {
  var MAX_GRAMS_PER_MEAL = 6;
  var FEED_INTERVAL_MIN = 120;

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  // "14:10" for a Date
  function clock(date) {
    return pad(date.getHours()) + ':' + pad(date.getMinutes());
  }

  function sameDay(a, b) {
    return a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate();
  }

  // Entries look like { type: 'feed' | 'med', time: <ms since 1970>, grams: <number> }.
  // Returns a new list, newest first. The input list is not changed.
  function newestFirst(entries) {
    return entries.slice().sort(function (a, b) { return b.time - a.time; });
  }

  // Only entries from the same calendar day as `now`, newest first.
  function todays(entries, now) {
    return newestFirst(entries).filter(function (e) {
      return sameDay(new Date(e.time), now);
    });
  }

  // Total grams of food eaten on the day of `now`.
  function todaysGrams(entries, now) {
    var total = 0;
    var list = todays(entries, now);
    for (var i = 0; i < list.length; i++) {
      if (list[i].type === 'feed') { total += list[i].grams || 0; }
    }
    return total;
  }

  // The newest feeding (any day), or null.
  function lastFeed(entries) {
    var list = newestFirst(entries);
    for (var i = 0; i < list.length; i++) {
      if (list[i].type === 'feed') { return list[i]; }
    }
    return null;
  }

  // True only for a whole number of grams from 1 up to the maximum per meal.
  function validGrams(g) {
    return typeof g === 'number' && isFinite(g) && Math.floor(g) === g &&
      g >= 1 && g <= MAX_GRAMS_PER_MEAL;
  }

  // Adds a feeding. Returns { ok, entries, message }. The input list is not changed.
  function addFeed(entries, grams, time) {
    if (!validGrams(grams)) {
      return { ok: false, entries: entries,
        message: 'Choose 1 to ' + MAX_GRAMS_PER_MEAL + ' g. The maximum is ' + MAX_GRAMS_PER_MEAL + ' g per meal.' };
    }
    var copy = entries.slice();
    copy.push({ type: 'feed', time: time, grams: grams });
    return { ok: true, entries: copy, message: '' };
  }

  // Adds a medication entry at the given time. The input list is not changed.
  function addMed(entries, time) {
    var copy = entries.slice();
    copy.push({ type: 'med', time: time });
    return copy;
  }

  // The newest medication entry (any day), or null.
  function lastMed(entries) {
    var list = newestFirst(entries);
    for (var i = 0; i < list.length; i++) {
      if (list[i].type === 'med') { return list[i]; }
    }
    return null;
  }

  // Ellie gets medication once a day: removes any dose from the same day as `time`
  // and logs the new one. The input list is not changed.
  function replaceTodaysMed(entries, time) {
    var day = new Date(time);
    var copy = [];
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      if (e.type === 'med' && sameDay(new Date(e.time), day)) { continue; }
      copy.push(e);
    }
    copy.push({ type: 'med', time: time });
    return copy;
  }

  // Today's dose, or null.
  function todaysMed(entries, now) {
    var med = lastMed(entries);
    return med && sameDay(new Date(med.time), now) ? med : null;
  }

  // The small text inside the medication button.
  function medStatus(entries, now) {
    var med = lastMed(entries);
    if (med && sameDay(new Date(med.time), now)) { return 'Today at ' + clock(new Date(med.time)); }
    if (med && dayLabel(new Date(med.time), now) === 'Yesterday') {
      return 'Not yet today (yesterday ' + clock(new Date(med.time)) + ')';
    }
    return 'Not yet today';
  }

  // Removes one entry, found by its kind and exact time. The input list is not changed.
  function removeEntry(entries, type, time) {
    var copy = [];
    var removed = false;
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i];
      if (!removed && e.type === type && e.time === time) { removed = true; continue; }
      copy.push(e);
    }
    return copy;
  }

  // Logs that Ellie threw up. The input list is not changed.
  function addPuke(entries, time) {
    var copy = entries.slice();
    copy.push({ type: 'puke', time: time });
    return copy;
  }

  // The newest "threw up" entry, or null.
  function lastPuke(entries) {
    var list = newestFirst(entries);
    for (var i = 0; i < list.length; i++) {
      if (list[i].type === 'puke') { return list[i]; }
    }
    return null;
  }

  // Whole calendar days from the day of `a` to the day of `b` (safe across clock changes).
  function daysBetween(a, b) {
    var da = new Date(a.getFullYear(), a.getMonth(), a.getDate());
    var db = new Date(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round((db.getTime() - da.getTime()) / 86400000);
  }

  // The puke-free counter: { value, detail }.
  function pukeFree(entries, now) {
    var p = lastPuke(entries);
    if (!p) { return { value: '—', detail: 'No puke logged yet' }; }
    var d = new Date(p.time);
    var days = daysBetween(d, now);
    if (days <= 0) { return { value: '0 days', detail: 'Threw up today at ' + clock(d) }; }
    return { value: days + (days === 1 ? ' day' : ' days'),
      detail: 'Last time: ' + dayLabel(d, now) + ' ' + clock(d) };
  }

  // Applies changes to a log: [{ op: 'add', entry }] or [{ op: 'remove', type, time }].
  // Adding something already there (same kind, same time) does nothing. The input is not changed.
  function applyOps(entries, ops) {
    var list = entries.slice();
    for (var i = 0; i < ops.length; i++) {
      var op = ops[i];
      if (op.op === 'add' && validEntry(op.entry)) {
        var there = false;
        for (var j = 0; j < list.length; j++) {
          if (list[j].type === op.entry.type && list[j].time === op.entry.time) { there = true; break; }
        }
        if (!there) { list.push(op.entry); }
      } else if (op.op === 'remove') {
        list = removeEntry(list, op.type, op.time);
      }
    }
    return list;
  }

  // The sharing link is the address of Pascal's Google Sheet script. Only that shape is accepted.
  function validSyncUrl(url) {
    return typeof url === 'string' &&
      /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url);
  }

  // Reads a sharing link from the end of the page address: #join=<link>. Returns '' if none.
  function joinLinkFromHash(hash) {
    if (!hash || hash.indexOf('#join=') !== 0) { return ''; }
    var url;
    try { url = decodeURIComponent(hash.slice(6)); } catch (err) { return ''; }
    return validSyncUrl(url) ? url : '';
  }

  // "45 min" or "1 h 5 min" for a number of minutes.
  function duration(min) {
    if (min < 60) { return min + ' min'; }
    var h = Math.floor(min / 60), m = min % 60;
    return h + ' h' + (m ? ' ' + m + ' min' : '');
  }

  // When the next feeding is due: 2 hours after the last one.
  // state is 'none' (nothing logged), 'early', 'due' (the first 5 minutes) or 'late'.
  var DUE_WINDOW_MIN = 5;
  function nextFeed(entries, now) {
    var last = lastFeed(entries);
    if (!last) { return { state: 'none', text: 'Log a feeding to see when the next one is due' }; }
    var due = new Date(last.time + FEED_INTERVAL_MIN * 60000);
    // Whole minutes, counted on the clock, so "in 45 min" matches the times shown.
    var dueMin = Math.floor(due.getTime() / 60000);
    var nowMin = Math.floor(now.getTime() / 60000);
    var diff = dueMin - nowMin;
    if (diff > 0) {
      return { state: 'early', due: due, text: 'Next feeding at ' + clock(due) + ' (in ' + duration(diff) + ')' };
    }
    if (-diff < DUE_WINDOW_MIN) {
      return { state: 'due', due: due, text: 'Feeding due now' };
    }
    if (-diff >= 12 * 60) {
      var label = dayLabel(new Date(last.time), now);
      if (label === 'Today' || label === 'Yesterday') { label = label.toLowerCase(); }
      return { state: 'late', due: due, text: 'No feeding logged since ' + label + ' ' + clock(new Date(last.time)) };
    }
    return { state: 'late', due: due, text: 'Feeding ' + duration(-diff) + ' late (due at ' + clock(due) + ')' };
  }

  // True for an entry we can trust to show on screen.
  function validEntry(e) {
    if (!e || typeof e.time !== 'number' || !isFinite(e.time)) { return false; }
    if (e.type === 'feed') { return validGrams(e.grams); }
    return e.type === 'med' || e.type === 'puke';
  }

  // Reads the saved text back into a list. Anything broken is left out, never shown.
  function parseEntries(text) {
    if (!text) { return []; }
    var data;
    try { data = JSON.parse(text); } catch (err) { return []; }
    if (!data || !data.length) { return []; }
    var list = [];
    for (var i = 0; i < data.length; i++) {
      if (validEntry(data[i])) { list.push(data[i]); }
    }
    return list;
  }

  var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // "Today", "Yesterday" or "Fri 11 Dec".
  function dayLabel(date, now) {
    if (sameDay(date, now)) { return 'Today'; }
    var y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    if (sameDay(date, y)) { return 'Yesterday'; }
    return DAYS[date.getDay()] + ' ' + date.getDate() + ' ' + MONTHS[date.getMonth()];
  }

  // The whole log, newest first, split into days: [{ label, entries }].
  function groupByDay(entries, now) {
    var groups = [];
    var list = newestFirst(entries);
    for (var i = 0; i < list.length; i++) {
      var label = dayLabel(new Date(list[i].time), now);
      var g = groups[groups.length - 1];
      if (!g || g.label !== label) { g = { label: label, entries: [] }; groups.push(g); }
      g.entries.push(list[i]);
    }
    return groups;
  }

  // "14:10" from a time box -> { h: 14, m: 10 }, or null if it isn't a time.
  function parseClock(text) {
    var m = /^(\d{1,2}):(\d{2})/.exec(String(text || ''));
    if (!m) { return null; }
    var h = parseInt(m[1], 10), min = parseInt(m[2], 10);
    if (h > 23 || min > 59) { return null; }
    return { h: h, m: min };
  }

  // When was Ellie fed? pick is { ago: minutes } or { h, m } (a clock time).
  // A clock time later than now means yesterday: a feeding can't be in the future.
  // Returns { time, label, yesterday }; label is "Now", "Today 14:50" or "Yesterday 23:40".
  function pickTime(pick, now) {
    var d;
    if (pick && typeof pick.h === 'number') {
      d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), pick.h, pick.m);
      if (d.getTime() > now.getTime()) {
        d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, pick.h, pick.m);
      }
      // Entries are told apart by their exact time, so two feedings picked for the same
      // minute must not get the very same time: borrow the seconds of the moment of logging.
      d = new Date(Math.min(d.getTime() + now.getSeconds() * 1000 + now.getMilliseconds(), now.getTime()));
    } else {
      var ago = pick && pick.ago > 0 ? pick.ago : 0;
      if (!ago) { return { time: now.getTime(), label: 'Now', yesterday: false }; }
      d = new Date(now.getTime() - ago * 60000);
    }
    var day = dayLabel(d, now);
    return { time: d.getTime(), label: day + ' ' + clock(d), yesterday: day === 'Yesterday' };
  }

  // A time no other entry of this type has yet (moves on by a millisecond if needed),
  // so adding it never collides with, and Undo never removes, someone else's entry.
  function freeTime(entries, type, time) {
    var t = time, taken = true;
    while (taken) {
      taken = false;
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].type === type && entries[i].time === t) { taken = true; t++; break; }
      }
    }
    return t;
  }

  // Should the page load a newer version? serverVersion comes from version.json on the web.
  // lastTry = { v, at } from the last attempt, so a phone that still gets the old page
  // from its cache doesn't reload over and over (at most once per version per 10 minutes).
  function shouldUpdate(serverVersion, appVersion, lastTry, nowMs) {
    if (typeof serverVersion !== 'number' || !(serverVersion > appVersion)) { return false; }
    if (lastTry && lastTry.v === serverVersion && nowMs - lastTry.at < 10 * 60000) { return false; }
    return true;
  }

  return {
    MAX_GRAMS_PER_MEAL: MAX_GRAMS_PER_MEAL,
    shouldUpdate: shouldUpdate,
    freeTime: freeTime,
    parseClock: parseClock,
    pickTime: pickTime,
    FEED_INTERVAL_MIN: FEED_INTERVAL_MIN,
    clock: clock,
    sameDay: sameDay,
    newestFirst: newestFirst,
    todays: todays,
    todaysGrams: todaysGrams,
    lastFeed: lastFeed,
    addMed: addMed,
    lastMed: lastMed,
    medStatus: medStatus,
    duration: duration,
    removeEntry: removeEntry,
    applyOps: applyOps,
    validSyncUrl: validSyncUrl,
    joinLinkFromHash: joinLinkFromHash,
    addPuke: addPuke,
    lastPuke: lastPuke,
    daysBetween: daysBetween,
    pukeFree: pukeFree,
    nextFeed: nextFeed,
    replaceTodaysMed: replaceTodaysMed,
    todaysMed: todaysMed,
    validGrams: validGrams,
    addFeed: addFeed,
    parseEntries: parseEntries,
    dayLabel: dayLabel,
    groupByDay: groupByDay
  };
})();
// LOGIC END
