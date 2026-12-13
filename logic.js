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

  return {
    MAX_GRAMS_PER_MEAL: MAX_GRAMS_PER_MEAL,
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
