/* FAZARA shared text helpers — used by the public magazine AND the admin dashboard.
   No dependencies. Works in every modern mobile browser. */
var FZText = (function () {
  'use strict';

  var DIACRITICS = /[ً-ٰٟـۖ-ۭ]/g; // harakat, dagger alef, tatweel, quranic marks

  /* Normalise text for searching / duplicate detection:
     - strips harakat + tatweel
     - unifies alef forms (أ إ آ ٱ → ا), ى/ی → ي, ة → ه, ؤ → و, ئ → ي, Persian ک → ك
     - converts Arabic-Indic and Persian digits to Latin digits
     - lowercases Latin, drops punctuation, collapses spaces (keeps decimals such as 2.8) */
  function norm(s) {
    s = String(s == null ? '' : s).toLowerCase();
    s = s.replace(DIACRITICS, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/[ىی]/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(/ک/g, 'ك')
      .replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 0x660); })
      .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 0x6F0); });
    s = s.replace(/(\d)\.(\d)/g, '$1\u0001$2');
    s = s.replace(/[^\p{L}\p{N}\u0001\s]/gu, ' ');
    s = s.replace(/\u0001/g, '.');
    return s.replace(/\s+/g, ' ').trim();
  }

  var fmtCache = {};
  /* Price / number formatting. arabicDigits=true gives ٢٥ instead of 25 (Arabic UI only). */
  function fmtNum(n, lang, arabicDigits) {
    if (typeof n !== 'number' || !isFinite(n)) return '';
    var loc = (lang === 'ar' && arabicDigits) ? 'ar-EG' : 'en-US';
    var frac = (Math.round(n * 100) % 100 === 0) ? 0 : 2;
    var key = loc + frac;
    if (!fmtCache[key]) {
      try { fmtCache[key] = new Intl.NumberFormat(loc, { minimumFractionDigits: frac, maximumFractionDigits: frac }); }
      catch (e) { fmtCache[key] = { format: function (x) { return frac ? x.toFixed(2) : String(x); } }; }
    }
    return fmtCache[key].format(n);
  }

  /* Arabic count phrases with correct grammatical number (1 / 2 / 3-10 / 11+). */
  function countPhrase(n, lang, forms, arabicDigits) {
    var num = fmtNum(n, lang, arabicDigits);
    if (lang !== 'ar') return n === 1 ? ('1 ' + forms.en[0]) : (num + ' ' + forms.en[1]);
    var f = forms.ar; // [none, one, two, few, many]
    if (n === 0) return f[0];
    if (n === 1) return f[1];
    if (n === 2) return f[2];
    if (n >= 3 && n <= 10) return num + ' ' + f[3];
    return num + ' ' + f[4];
  }

  return { norm: norm, fmtNum: fmtNum, countPhrase: countPhrase };
})();
if (typeof module !== 'undefined') module.exports = FZText;
