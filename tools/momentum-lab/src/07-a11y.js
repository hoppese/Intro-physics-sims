// =====================================================================
// A11y -- what every bench does for a student who uses the keyboard or a screen reader. Nothing here is seen by a
// student with a mouse. (docs/CONVENTIONS.md, "Keyboard and screen reader")
//   * a focus ring on whatever the keyboard is on (never shown for a mouse press);
//   * the picture's description (the canvas's aria-label), kept up to date with the set-up;
//   * one polite spoken line (role="status"): the result, said once a change or a run has settled, never frame by frame;
//   * a button that is only a sign (↺, ×, −) is named by its tip (title);
//   * buttons that are lit say so (aria-pressed): a style from the panel's UI.chip/UI.pick carries --lit:1 or 0;
//   * a dialog takes the focus when the keyboard opened it, keeps Tab inside, and gives the focus back; so does a menu.
// What is spoken is read from the page itself: every element marked data-say (its value adds words in front, such as
// data-say="Score"; data-say-list: a comma before each symbol in it;
// data-say-as: the panel's own wording of that element, hidden values left hidden). So a number the page
// hides, in a graded task or behind Show values, cannot be spoken.
// Master copy: tools/bench-a11y.js; each bench carries it as src/07-a11y.js. Keep every copy identical to this one.
// =====================================================================
class A11y {
  static SETTLE = 900;         // ms without a change before the result is spoken
  static EVERY = 250;          // ms between looks at the page
  static UNITS = { 'm': 'meters', 'cm': 'centimeters', 'mm': 'millimeters', 'km': 'kilometers', 'nm': 'nanometers', 'µm': 'micrometers', 's': 'seconds', 'ms': 'milliseconds', 'm/s': 'meters per second', 'cm/s': 'centimeters per second', 'km/s': 'kilometers per second',
    'm/s²': 'meters per second squared', 'rad/s': 'radians per second', 'rad/s²': 'radians per second squared', 'rpm': 'revolutions per minute', 'rev/s': 'revolutions per second', 'kg': 'kilograms', 'g': 'grams', 'N': 'newtons', 'kN': 'kilonewtons', 'N/m': 'newtons per meter', 'N·m': 'newton meters',
    'N·s': 'newton seconds', 'kg·m/s': 'kilogram meters per second', 'kg·m²': 'kilogram meters squared', 'kg/m': 'kilograms per meter', 'g/m': 'grams per meter', 'kg/s': 'kilograms per second', 'kg·m²/s': 'kilogram meters squared per second', 'J': 'joules', 'kJ': 'kilojoules', 'mJ': 'millijoules', 'W': 'watts',
    'Pa': 'pascals', 'kPa': 'kilopascals', 'MPa': 'megapascals', 'atm': 'atmospheres', 'L': 'liters', 'L/s': 'liters per second', 'mL': 'milliliters', 'cm²': 'square centimeters', 'm²': 'square meters', 'cm³': 'cubic centimeters', 'm³': 'cubic meters', 'kg/m³': 'kilograms per cubic meter', 'g/cm³': 'grams per cubic centimeter', 'mol': 'moles', 'K': 'kelvins', '°C': 'degrees Celsius',
    'h': 'hours', '°': 'degrees', 'rad': 'radians', 'Hz': 'hertz', 'kHz': 'kilohertz', 'dB': 'decibels', '%': 'percent', 'C': 'coulombs', 'nC': 'nanocoulombs', 'µC': 'microcoulombs', 'nC/m': 'nanocoulombs per meter', 'µC/m': 'microcoulombs per meter', 'nC/m²': 'nanocoulombs per square meter', 'µC/m²': 'microcoulombs per square meter',
    'V': 'volts', 'kV': 'kilovolts', 'mV': 'millivolts', 'V/m': 'volts per meter', 'N/C': 'newtons per coulomb', 'kN/C': 'kilonewtons per coulomb', 'A': 'amperes', 'mA': 'milliamperes', 'µA': 'microamperes', 'Ω': 'ohms', 'kΩ': 'kilohms', 'MΩ': 'megohms', 'F': 'farads', 'mF': 'millifarads', 'µF': 'microfarads', 'nF': 'nanofarads', 'pF': 'picofarads',
    'H': 'henries', 'mH': 'millihenries', 'T': 'teslas', 'mT': 'milliteslas', 'µT': 'microteslas', 'nT': 'nanoteslas', 'Wb': 'webers', 'mWb': 'milliwebers', 'µWb': 'microwebers', 'T/s': 'teslas per second', '/mm': 'per millimeter', 'µrad': 'microradians', 'mC': 'millicoulombs', 'µH': 'microhenries', 'pC': 'picocoulombs', 'stops': 'stops', 'λ': 'wavelengths', 'mN': 'millinewtons', 'µN': 'micronewtons', 'nN': 'nanonewtons', 'pN': 'piconewtons', 'fN': 'femtonewtons', 'µJ': 'microjoules', 'nJ': 'nanojoules', 'pJ': 'picojoules', 'N·m²/C': 'newton meters squared per coulomb', 'A·m²': 'ampere meters squared', 'T·m': 'tesla meters', 'nC/m³': 'nanocoulombs per cubic meter', 'µC/m³': 'microcoulombs per cubic meter', 'mN·m': 'millinewton meters', 'µN·m': 'micronewton meters', 'mN/m': 'millinewtons per meter', 'µN/m': 'micronewtons per meter', 'µs': 'microseconds', 'ns': 'nanoseconds', 'mW': 'milliwatts', 'µV': 'microvolts', 'nV': 'nanovolts', 'µW': 'microwatts' };
  static GREEK = { '\\Delta': 'change in', '\\theta': 'theta', '\\phi': 'phi', '\\lambda': 'lambda', '\\omega': 'omega', '\\alpha': 'alpha', '\\mu': 'mu', '\\rho': 'rho', '\\tau': 'tau', '\\pi': 'pi', '\\varepsilon': 'emf', '\\Phi': 'flux', '\\sigma': 'sigma', '\\beta': 'beta', '\\gamma': 'gamma', '\\eta': 'eta', '\\Sigma': 'the sum of', '\\sum': 'the sum of', '\\int': 'the integral of' };
  static UNI = { 'Δ': 'change in ', 'θ': 'theta', 'φ': 'phi', 'λ': 'lambda', 'ω': 'omega', 'α': 'alpha', 'μ': 'mu', 'ρ': 'rho', 'τ': 'tau', 'π': 'pi', 'Σ': 'the sum of ', '₀': ' zero', '₁': ' 1', '₂': ' 2', '₃': ' 3', '₄': ' 4', '₅': ' 5', '₆': ' 6', '₇': ' 7', '₈': ' 8', '₉': ' 9', 'ₓ': ' x', 'ᵧ': ' y', '²': ' squared', '³': ' cubed', '×': ' times ', '≈': ' is about ', '≤': ' is at most ', '≥': ' is at least ', '→': ' to ', '✓': '', '✗': '', '★': '', '☆': '', '▶': '', '▾': '', '▴': '' };

  static unit(u) { const k = String(u || '').trim().replace('μ', 'µ').replace(/⋅/g, '·'); return A11y.UNITS[k] || k; }
  // a control's name: what it sets and in what unit, "Launch speed, in meters per second"
  static name(label, unit) { const l = A11y.words(String(label || '')).replace(/[:,]\s*$/, ''), u = A11y.unit(unit); return l ? l.charAt(0).toUpperCase() + l.slice(1) + (u ? ', in ' + u : '') : u; }
  // a line of text as it should be said: 3.2 m/s² is "3.2 meters per second squared", − before a number is "minus"
  static words(t) { let s = String(t == null ? '' : t).replace(/[\u00a0\u2009\u202f]/g, ' ').replace(/[•●]{2,}/g, 'hidden').replace(/(^|[\s:])\?(?=$|[\s,])/g, '$1hidden').replace(/[⟨⟩]/g, ' ').replace(/\s*×\s*10([⁻⁰¹²³⁴⁵⁶⁷⁸⁹]+)/g, (m, e) => ' times 10 to the ' + [...e].map((c) => (c === '⁻' ? '−' : '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c))).join(''));
    s = s.replace(/(\d)\s*([a-zA-Zµμ°Ω%][a-zA-Zµμ°Ω%²³/·⋅]*)(?![a-zA-Z0-9₀-₉ₓ²³/])/g, (m, d, u) => { const w = A11y.UNITS[u.replace('μ', 'µ').replace(/⋅/g, '·')]; return w ? d + ' ' + w : m; });
    s = s.replace(/[−-](?=\s?[\d.])/g, (m, i) => (i > 0 && /[\w)]/.test(s[i - 1]) ? m : 'minus ')).replace(/−/g, ' minus ');
    s = s.replace(/\s+[—–]\s+(?=[A-Za-z])/g, ', ').replace(/=/g, ' = ');
    return s.replace(/[ΔθφλωαμρτπΣ₀₁₂₃₄₅₆₇₈₉ₓᵧ²³×≈≤≥→✓✗★☆▶▾▴]/g, (c) => A11y.UNI[c]).replace(/\s+/g, ' ').replace(/\s+([.,;:])/g, '$1').trim(); }
  // simple TeX as words: v_{0x} = 3.2\text{ m/s} is "v 0 x = 3.2 meters per second"
  static tex(t) { let was, s = String(t || '').split(/(\\(?:text|mathrm)\{[^{}]*\})/).map((p, i) => (i % 2 ? p : p.replace(/(\d)\s*(?=[a-zA-Z])/g, '$1\u2063'))).join('');   // (5 g r is a product, not 5 grams)
    s = s.replace(/_\\(?:text|mathrm)\{([^{}]*)\}/g, '_{$1}').replace(/\\varepsilon_0/g, ' epsilon 0 ').replace(/\\widehat/g, '\\hat').replace(/\\textstyle/g, ' ').replace(/_\\(perp|parallel)/g, ' $1 ').replace(/\|\\varepsilon\|/g, 'magnitude of the \\varepsilon ');
    s = s.replace(/\\(?:left|right|,|;|!|:|quad|qquad|displaystyle|bigl|bigr|big|Big)(?![a-zA-Z])/g, ' ').replace(/\\langle|\\rangle/g, ' ').replace(/\\ /g, ' ').replace(/\\%/g, '%').replace(/\\(?:t|d)frac/g, '\\frac').replace(/\\frac12/g, ' one half ').replace(/\\frac32/g, ' three halves ').replace(/ - /g, ' minus ').replace(/\^\{?\\circ\}?/g, '°').replace(/\\degree/g, '°');
    s = s.replace(/\\vec\{([^{}]*)\}/g, ' $1').replace(/\\hat\{([^{}]*)\}/g, '$1 hat');
    do { was = s; s = s.replace(/\\(?:text|mathrm|textbf|mathbf|mathit|operatorname|boxed)\{([^{}]*)\}/g, '$1').replace(/\\color\{[^{}]*\}/g, '').replace(/\\textcolor\{[^{}]*\}\{([^{}]*)\}/g, '$1')
      .replace(/\\sqrt\{([^{}]*)\}/g, ' the square root of $1 ').replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, ' $1 over $2 ').replace(/_\{([^{}]*)\}/g, (m, a) => ' ' + a.replace(/^(\d)([a-z])/, '$1 $2').replace(/,/g, ' ') + ' ').replace(/\^\{([^{}]*)\}/g, (m, a) => (a === '2' ? '²' : a === '3' ? '³' : ' to the power ' + a + ' ')); } while (s !== was);
    s = s.replace(/_(\w)/g, ' $1 ').replace(/\^2/g, '²').replace(/\^3/g, '³').replace(/(\\text\{[^{}]*)?\\cdot(?![a-zA-Z])/g, (m, t) => (t ? t + '·' : ' dot ')).replace(/(^|[=(])\s*-\s*(?=[\\a-zA-Z])/g, '$1 minus ').replace(/\\times/g, ' times ').replace(/\\approx/g, ' ≈ ').replace(/\\leq?(?![a-z])/g, ' ≤ ').replace(/\\geq?(?![a-z])/g, ' ≥ ').replace(/\\to(?![a-z])/g, ' to ').replace(/\\pm/g, ' plus or minus ').replace(/\\(sin|cos|tan)/g, ' $1 ').replace(/\\infty/g, 'infinity');
    s = s.replace(/\\[a-zA-Z]+/g, (m) => (A11y.GREEK[m] != null ? ' ' + A11y.GREEK[m] + ' ' : ' ')).replace(/[{}\\]/g, ' ');
    return A11y.words(s).replace(/\u2063/g, ' ').replace(/ +/g, ' ').trim(); }

  // the panel's own settings as a phrase: "Mass 40 kilograms, Start height 12.6 meters" (f: { label, unit, fixedText or text })
  static list(fields) { return (fields || []).filter((f) => f && f.label).map((f) => A11y.words(f.label + ' ' + (f.fixedText || f.text) + (f.unit ? ' ' + f.unit : ''))).join(', '); }

  // a color as text on the panel's white or pale gray: darkened, only as far as needed, until it reads (4.5 to 1)
  static ink(col) { let c = String(col), m; if ((m = /^#([0-9a-f]{6})$/i.exec(c))) c = [0, 2, 4].map((i) => parseInt(m[1].substr(i, 2), 16)); else if ((m = c.match(/[\d.]+/g)) && m.length >= 3) c = m.slice(0, 3).map(Number); else return col;
    const lum = (v) => { const f = v.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; }, paper = lum([246, 248, 250]) + 0.05;
    if (paper / (lum(c) + 0.05) >= 4.55) return col; let k = 1; while (k > 0.1 && paper / (lum(c.map((x) => x * k)) + 0.05) < 4.55) k -= 0.01; return 'rgb(' + c.map((x) => Math.round(x * k)).join(',') + ')'; }

  // ---- reading the page ----
  static shown(el) { return !!(el && el.getClientRects && el.getClientRects().length); }
  // the text of an element as words: a formula by its TeX, a box by its value
  static text(el) { const out = []; const walk = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3) { const t = c.nodeValue.trim(); if (t) out.push(A11y.words(t)); continue; } if (c.nodeType !== 1) continue; const tag = c.tagName.toLowerCase();
        if (tag === 'button' || tag === 'script' || tag === 'style' || (tag !== 'x-formula' && c.getAttribute('aria-hidden') === 'true')) continue;
        if (c.hasAttribute('data-tex')) { if (!c.getAttribute('data-tex')) continue; if (out.length && el.hasAttribute('data-say-list')) out.push(','); out.push(A11y.tex(c.getAttribute('data-tex'))); continue; } if (tag === 'input') { out.push(A11y.words(c.value)); continue; } walk(c); } };
    if (el.hasAttribute('data-tex')) return A11y.tex(el.getAttribute('data-tex')); walk(el); return out.filter(Boolean).join(' ').replace(/\s+([.,;:])/g, '$1').replace(/\s+/g, ' ').trim(); }
  // (an element with nothing in it, or only a dash, is passed over; one with no word in front carries on the
  // sentence before; data-say="-" is one not to say just now)
  static LONG = 200;
  static read(doc) { const parts = []; let n = 0; for (const el of doc.querySelectorAll('[data-say]')) { if (n > A11y.LONG || el.getAttribute('data-say') === '-' || !A11y.shown(el)) continue; const as = el.getAttribute('data-say-as'), t = (as != null ? A11y.words(as) : A11y.text(el)).replace(/[.;,\s]+$/, ''); if (!t || /(^|\s)[–—]$/.test(t)) continue; const w = el.getAttribute('data-say'); parts.push([w ? (parts.length ? '. ' : '') + w + ': ' : parts.length ? ', ' : '', t.replace(/(^|\s)[–—](?=\s)/g, '')]); n += t.length; }
    return A11y.join(parts); }
  static join(parts) { return parts.length ? parts.map((p) => p[0] + p[1]).join('') + '.' : ''; }

  // when to speak (no page needed, so the tests can run it): look(now, busy, text) hands back what to say, or ''
  static Teller = class { constructor() { this.told = null; this.last = null; this.at = 0; this.ran = false; }
    look(now, busy, text) { if (busy) { this.ran = true; this.last = null; return ''; }
      if (text !== this.last) { this.last = text; this.at = now; return ''; }
      if (now - this.at < A11y.SETTLE) return '';
      if (this.told === null) { this.told = text; this.ran = false; return ''; }        // (what the page opened with is not news)
      if (!text || (text === this.told && !this.ran)) { this.ran = false; return ''; }
      this.told = text; this.ran = false; return text; } };

  // o: { canvas() -> the picture, scene() -> its description, busy() -> is a run or a drag going on, notice() -> the
  //      picture's passing message { text }, result(read) -> the sentence to speak (read: what the page's data-say elements say; left out, that is the sentence) }
  static start(o) { const a = new A11y(o, document, window); a.wire(); return a; }
  constructor(o, doc, win) { this.o = o; this.doc = doc; this.win = win; this.teller = new A11y.Teller(); this.trail = []; this.byKey = false; this.dialog = null; }
  wire() { const d = this.doc, on = (type, fn) => d.addEventListener(type, fn, true);
    if (!d.documentElement.lang) d.documentElement.lang = 'en';
    const css = d.createElement('style'); css.setAttribute('data-a11y', '');
    css.textContent = ':focus-visible{outline:3px solid #1a5fb4!important;outline-offset:1px!important;box-shadow:0 0 0 1px #fff,0 0 0 5px #fff!important}'
      + 'html[data-mouse] :focus-visible{outline:none!important;box-shadow:none!important}';
    d.head.appendChild(css);
    const live = this.live = d.createElement('div'); live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'polite'); live.setAttribute('data-a11y-live', '');
    live.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;margin:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap;pointer-events:none;'; d.body.appendChild(live);
    const root = d.documentElement, keyed = (e) => { if (e.key === 'Tab') { this.byKey = true; root.removeAttribute('data-mouse'); } };
    on('pointerdown', () => { this.byKey = false; root.setAttribute('data-mouse', ''); }); on('keyup', keyed);
    on('focusin', (e) => { const t = this.trail; if (t[t.length - 1] !== e.target) t.push(e.target); if (t.length > 12) t.shift(); });
    on('keydown', (e) => { keyed(e); this.byKey = true;
      if (e.key === 'Tab') return this.keepIn(e);
      if ((e.key === 'Enter' || e.key === ' ') && e.target.getAttribute && /^(button|link)$/.test(e.target.getAttribute('role')) && !/^(BUTTON|A)$/.test(e.target.tagName)) { e.preventDefault(); e.stopImmediatePropagation(); e.target.click(); } });
    this.timer = this.win.setInterval(() => this.look(), A11y.EVERY); }
  stop() { this.win.clearInterval(this.timer); if (this.live) this.live.remove(); }
  static STOPS = 'button:not([disabled]),input:not([disabled]),select,textarea,a[href],[tabindex="0"]';
  stops(el) { return Array.from(el.querySelectorAll(A11y.STOPS)).filter(A11y.shown); }
  keepIn(e) { const g = this.dialog; if (!g || !g.isConnected) return; const s = this.stops(g); if (!s.length) return; const at = s.indexOf(this.doc.activeElement);
    if (at < 0 || (e.shiftKey ? at === 0 : at === s.length - 1)) { e.preventDefault(); s[e.shiftKey ? s.length - 1 : 0].focus(); } }

  look() { const d = this.doc, o = this.o; try {
      for (const b of d.querySelectorAll('button[style*="--lit"]')) { if (/^\s*[▶❚]/.test(b.textContent)) continue; const v = b.style.getPropertyValue('--lit').trim() === '1' ? 'true' : 'false'; if (b.getAttribute('aria-pressed') !== v) b.setAttribute('aria-pressed', v); }   // (Run says Pause while it runs, so it is not marked pressed as well)
      // a button that is only a sign (↺, ×, −) is named by its tip, without the tip's keys in parentheses
      for (const b of d.querySelectorAll('button[title]')) { const t = b.getAttribute('title'); if (b.a11yTip === t || (b.hasAttribute('aria-label') && b.a11yTip == null) || /[A-Za-z0-9½¼]/.test(b.textContent)) continue; b.a11yTip = t; b.setAttribute('aria-label', A11y.words(t.replace(/\s*\([^()]*\)\s*$/, ''))); }
      // the bench's own name, which opens it in a new tab when clicked
      for (const t of d.querySelectorAll('[data-openbig-wired]:not([role])')) { t.setAttribute('role', 'link'); t.setAttribute('tabindex', '0'); t.setAttribute('aria-label', A11y.text(t) + ', open in a new tab'); }
      const g = Array.from(d.querySelectorAll('[role="dialog"]')).find(A11y.shown) || null; if (g !== this.dialog) { this.dialog = g; if (g && this.byKey) { const s = this.stops(g); if (s.length) s[0].focus(); } }
      // what had the focus is gone (a menu closed, a dialog shut): back to where the keyboard came from
      if (this.byKey && this.trail.length && (d.activeElement === d.body || !d.activeElement) && !(this.trail[this.trail.length - 1].isConnected && A11y.shown(this.trail[this.trail.length - 1]))) {
        while (this.trail.length && !(this.trail[this.trail.length - 1].isConnected && A11y.shown(this.trail[this.trail.length - 1]))) this.trail.pop(); if (this.trail.length) this.trail[this.trail.length - 1].focus({ preventScroll: true }); }
      // a message the picture shows for a moment ("Mass goes from 1 to 200 kg here."): at once
      const nt = o.notice && o.notice(), nk = nt && nt.text ? nt.text + '|' + (nt.at || nt.t || '') : ''; if (nk && nk !== this.notice) this.say(A11y.words(nt.text)); this.notice = nk;
      const busy = !!(o.busy && o.busy()); if (busy) { this.teller.look(0, true, ''); return; }
      const c = o.canvas(), scene = o.scene ? o.scene() : ''; if (c && scene && c.getAttribute('aria-label') !== scene) c.setAttribute('aria-label', scene);
      const read = A11y.read(d), say = this.teller.look(this.win.performance.now(), false, o.result ? o.result(read) : read); if (say) this.say(say);
    } catch (e) { if (!this.warned) { this.warned = true; if (this.win.console) this.win.console.warn('a11y', e); } } }
  // (cleared first, so that the same sentence is spoken again after a second run)
  say(t) { this.live.textContent = ''; this.win.setTimeout(() => { this.live.textContent = t; }, 60); }
}
