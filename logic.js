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

  return {
    MAX_GRAMS_PER_MEAL: MAX_GRAMS_PER_MEAL,
    FEED_INTERVAL_MIN: FEED_INTERVAL_MIN,
    clock: clock,
    sameDay: sameDay,
    newestFirst: newestFirst,
    todays: todays,
    todaysGrams: todaysGrams,
    lastFeed: lastFeed
  };
})();
// LOGIC END
