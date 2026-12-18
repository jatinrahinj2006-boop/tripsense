/* ============================================================
   TripSense — Enhancements
   All updates from Updates.txt implemented as a drop-in file.
   Add <script src="enhancements.js"></script> AFTER script.js.
   Does NOT modify script.js at all.
   ============================================================ */

document.addEventListener('DOMContentLoaded', () => {

  // ── 1. SCROLL-AWARE NAVBAR ───────────────────────────────────
  const navbar = document.querySelector('.navbar');
  window.addEventListener('scroll', () => {
    navbar?.classList.toggle('scrolled', window.scrollY > 50);
  }, { passive: true });


  // ── 2. DESTINATION CARD PARALLAX TILT ───────────────────────
  document.querySelectorAll('.dest-card').forEach(card => {
    card.style.transformStyle = 'preserve-3d';
    card.style.perspective = '800px';
    card.addEventListener('mouseenter', () => {
      card.style.transition = 'transform 0.1s ease';
    });
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      card.style.transform = `translateY(-8px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg) scale(1.02)`;
    });
    card.addEventListener('mouseleave', () => {
      card.style.transition = 'transform 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)';
      card.style.transform = 'translateY(0) rotateY(0) rotateX(0) scale(1)';
    });
  });


  // ── 3. TOAST NOTIFICATION SYSTEM ────────────────────────────
  // Exposed globally so other code can call showToast()
  window.showToast = function(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    const icons = { error: 'alert-circle', success: 'check-circle', info: 'info' };
    toast.innerHTML = `<i data-lucide="${icons[type] || 'info'}"></i><span>${message}</span>`;
    container.appendChild(toast);
    if (window.lucide) lucide.createIcons({ el: toast });
    setTimeout(() => { toast.style.opacity = '0'; toast.style.transform = 'translateX(60px) scale(0.9)'; setTimeout(() => toast.remove(), 350); }, 3800);
  };


  // ── 4. RECENT SEARCHES ───────────────────────────────────────
  function getRecentSearches() {
    try { return JSON.parse(localStorage.getItem('ts_recent') || '[]'); } catch { return []; }
  }
  function saveRecentSearch(city) {
    let recent = getRecentSearches().filter(c => c.toLowerCase() !== city.toLowerCase());
    recent.unshift(city);
    recent = recent.slice(0, 5);
    localStorage.setItem('ts_recent', JSON.stringify(recent));
    renderRecentSearches();
  }
  function renderRecentSearches() {
    const recent = getRecentSearches();
    const wrap = document.getElementById('recentSearches');
    const list = document.getElementById('recentList');
    if (!wrap || !list) return;
    if (!recent.length) { wrap.classList.add('hidden'); return; }
    wrap.classList.remove('hidden');
    list.innerHTML = recent.map(city =>
      `<button class="recent-chip" onclick="quickSearch('${city}')">
        <i data-lucide="clock" style="width:12px;height:12px;flex-shrink:0"></i>${city}
      </button>`
    ).join('');
    if (window.lucide) lucide.createIcons({ el: list });
  }
  window._saveRecentSearch = saveRecentSearch;
  renderRecentSearches();


  // ── 5. KEYBOARD SHORTCUTS ────────────────────────────────────
  document.addEventListener('keydown', (e) => {
    if (e.key === '/' && document.activeElement !== cityInput) {
      e.preventDefault();
      cityInput?.focus();
      showToast('Search focused — type a city!', 'info');
    }
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-overlay').forEach(m => m.classList.add('hidden'));
    }
  });


  // ── 6. COUNT-UP ANIMATION ────────────────────────────────────
  window.animateValue = function(el, start, end, duration, suffix = '') {
    if (!el || isNaN(end)) return;
    const startTime = performance.now();
    function update(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(start + (end - start) * eased) + suffix;
      if (progress < 1) requestAnimationFrame(update);
    }
    requestAnimationFrame(update);
  };


  // ── 7. TRAVEL SCORE RING ─────────────────────────────────────
  window.getTravelScore = function(data) {
    let score = 100;
    score -= (data.aqi - 1) * 12;
    if (data.temp > 42) score -= 20; else if (data.temp > 38) score -= 10;
    else if (data.temp < -5) score -= 15; else if (data.temp < 5) score -= 5;
    if (data.humidity > 90) score -= 10; else if (data.humidity > 80) score -= 5;
    if (data.windSpeed > 15) score -= 10; else if (data.windSpeed > 10) score -= 5;
    score = Math.max(0, Math.min(100, score));
    let label, color;
    if (score >= 80) { label = 'Excellent'; color = '#10b981'; }
    else if (score >= 60) { label = 'Good'; color = '#f59e0b'; }
    else if (score >= 40) { label = 'Moderate'; color = '#f97316'; }
    else { label = 'Challenging'; color = '#ef4444'; }
    return { score, label, color };
  };

  window.displayTravelScore = function(data) {
    const { score, label, color } = getTravelScore(data);
    const numEl = document.getElementById('scoreNumber');
    const ring = document.getElementById('scoreRingFill');
    const labelEl = document.getElementById('scoreLabel');
    if (!numEl || !ring) return;
    numEl.textContent = score;
    ring.style.stroke = color;
    if (labelEl) { labelEl.textContent = label; labelEl.style.color = color; }
    setTimeout(() => ring.setAttribute('stroke-dasharray', `${score}, 100`), 200);
  };


  // ── 8. LOCAL TIME + SUNRISE/SUNSET ──────────────────────────
  let _timeInterval;
  window.updateTimeInfo = function(data) {
    clearInterval(_timeInterval);
    function renderTime() {
      const now = new Date();
      const utc = now.getTime() + now.getTimezoneOffset() * 60000;
      const local = new Date(utc + (data.timezone || 0) * 1000);
      const el = document.getElementById('localTime');
      if (el) el.textContent = local.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    }
    renderTime();
    _timeInterval = setInterval(renderTime, 60000);

    if (data.sunrise && data.sunset) {
      const tz = data.timezone || 0;
      const sr = new Date((data.sunrise + tz) * 1000);
      const ss = new Date((data.sunset  + tz) * 1000);
      const opts = { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'UTC' };
      const srEl = document.getElementById('sunriseTime');
      const ssEl = document.getElementById('sunsetTime');
      if (srEl) srEl.textContent = sr.toLocaleTimeString('en-US', opts);
      if (ssEl) ssEl.textContent = ss.toLocaleTimeString('en-US', opts);
    }
    const visEl = document.getElementById('visibilityValue');
    if (visEl && data.visibility) visEl.textContent = `${(data.visibility / 1000).toFixed(1)} km`;
  };


  // ── 9. COMPARE CITIES MODAL ─────────────────────────────────
  const WEATHER_PROXY = 'https://tripsense-weather.jatinrahinj2006.workers.dev';

  async function compareCities() {
    const city1 = document.getElementById('compareCity1')?.value.trim();
    const city2 = document.getElementById('compareCity2')?.value.trim();
    if (!city1 || !city2) { showToast('Please enter both cities', 'error'); return; }

    const resultsDiv = document.getElementById('compareResults');
    if (!resultsDiv) return;
    resultsDiv.innerHTML = '<p style="text-align:center;color:var(--text-gray);padding:1rem">Comparing…</p>';
    resultsDiv.classList.remove('hidden');

    try {
      const [geo1, geo2] = await Promise.all([
        fetch(`${WEATHER_PROXY}?endpoint=geo&params=q=${encodeURIComponent(city1)}%26limit=1`).then(r => r.json()),
        fetch(`${WEATHER_PROXY}?endpoint=geo&params=q=${encodeURIComponent(city2)}%26limit=1`).then(r => r.json()),
      ]);
      if (!geo1.length || !geo2.length) {
        resultsDiv.innerHTML = '<p style="text-align:center;color:#ef4444;">One or both cities not found.</p>';
        return;
      }
      const [w1, w2, aq1, aq2] = await Promise.all([
        fetch(`${WEATHER_PROXY}?endpoint=weather&params=lat=${geo1[0].lat}%26lon=${geo1[0].lon}%26units=metric`).then(r => r.json()),
        fetch(`${WEATHER_PROXY}?endpoint=weather&params=lat=${geo2[0].lat}%26lon=${geo2[0].lon}%26units=metric`).then(r => r.json()),
        fetch(`${WEATHER_PROXY}?endpoint=air_pollution&params=lat=${geo1[0].lat}%26lon=${geo1[0].lon}`).then(r => r.json()),
        fetch(`${WEATHER_PROXY}?endpoint=air_pollution&params=lat=${geo2[0].lat}%26lon=${geo2[0].lon}`).then(r => r.json()),
      ]);
      const d1 = { name: geo1[0].name, temp: Math.round(w1.main.temp), humidity: w1.main.humidity, wind: w1.wind.speed.toFixed(1), aqi: aq1.list[0].main.aqi };
      const d2 = { name: geo2[0].name, temp: Math.round(w2.main.temp), humidity: w2.main.humidity, wind: w2.wind.speed.toFixed(1), aqi: aq2.list[0].main.aqi };
      const aqiLabels = { 1:'Good',2:'Fair',3:'Moderate',4:'Poor',5:'Very Poor' };
      const rows = [
        { label:'Temperature', k:'temp', suffix:'°C', lower:false },
        { label:'Humidity',    k:'humidity', suffix:'%', lower:true },
        { label:'Wind Speed',  k:'wind', suffix:' m/s', lower:true },
        { label:'Air Quality', k:'aqi', suffix:'', lower:true, sub:true },
      ];
      let html = `<div class="compare-city-header">${d1.name}</div><div></div><div class="compare-city-header">${d2.name}</div>`;
      rows.forEach(row => {
        const v1 = d1[row.k], v2 = d2[row.k];
        const b1 = row.lower ? v1 <= v2 : v1 >= v2;
        html += `
          <div class="compare-cell ${b1 ? 'compare-winner' : ''}">
            <div class="compare-cell-value">${v1}${row.suffix}</div>
            ${row.sub ? `<div class="compare-cell-sub">${aqiLabels[v1]||''}</div>` : ''}
          </div>
          <div class="compare-row-label">${row.label}</div>
          <div class="compare-cell ${!b1 ? 'compare-winner' : ''}">
            <div class="compare-cell-value">${v2}${row.suffix}</div>
            ${row.sub ? `<div class="compare-cell-sub">${aqiLabels[v2]||''}</div>` : ''}
          </div>`;
      });
      resultsDiv.innerHTML = html;
    } catch(err) {
      resultsDiv.innerHTML = '<p style="text-align:center;color:#ef4444">Error. Please try again.</p>';
      console.error(err);
    }
  }

  document.getElementById('compareBtn')?.addEventListener('click', () => {
    document.getElementById('compareModal')?.classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
  });
  document.getElementById('closeCompareModal')?.addEventListener('click', () =>
    document.getElementById('compareModal')?.classList.add('hidden'));
  document.getElementById('compareModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'compareModal') document.getElementById('compareModal')?.classList.add('hidden');
  });
  document.getElementById('runCompare')?.addEventListener('click', compareCities);


  // ── 10. HOOK INTO RESULTS DISPLAY ────────────────────────────
  // Intercept the resultsSection becoming visible to run all our enhancements
  const resultsEl = document.getElementById('resultsSection');
  if (resultsEl) {
    new MutationObserver(() => {
      if (!resultsEl.classList.contains('hidden')) {
        const data = window.currentCityData;
        if (!data) return;

        // Count-up animations
        const aqiEl   = document.getElementById('aqiValue');
        const tempEl  = document.getElementById('tempValue');
        const humEl   = document.getElementById('humidityValue');
        const unit    = typeof window.getTempUnit === 'function' ? window.getTempUnit() : 'C';
        const dispTemp = typeof window.convertTemp === 'function' ? window.convertTemp(data.temp) : data.temp;
        if (aqiEl && !isNaN(data.aqi))      animateValue(aqiEl, 0, data.aqi, 900);
        if (tempEl && !isNaN(data.temp))    animateValue(tempEl, 0, dispTemp, 900, `°${unit}`);
        if (humEl && !isNaN(data.humidity)) animateValue(humEl, 0, data.humidity, 900, '%');

        // Dynamic progress bars
        setTimeout(() => {
          const aqiBar  = document.querySelector('.aqi-bar');
          const tempBar = document.querySelector('.temp-bar');
          const humBar  = document.querySelector('.humidity-bar');
          if (aqiBar)  { aqiBar.style.transition  = 'width 1s cubic-bezier(0.4,0,0.2,1)'; aqiBar.style.width  = `${Math.min((data.aqi / 5) * 100, 100)}%`; }
          if (tempBar) { tempBar.style.transition = 'width 1s cubic-bezier(0.4,0,0.2,1)'; tempBar.style.width = `${Math.min(Math.max((data.temp / 50) * 100, 5), 100)}%`; }
          if (humBar)  { humBar.style.transition  = 'width 1s cubic-bezier(0.4,0,0.2,1)'; humBar.style.width  = `${data.humidity}%`; }
        }, 300);

        // Travel score ring
        displayTravelScore(data);

        // Local time
        updateTimeInfo(data);

        // Monthly climate strip, local essentials, smart packing, backdrop, and AQI/UV breakdown
        applyWeatherBackdrop(data);
        renderAqiUvBreakdown(data);
        renderMonthlyClimate();
        renderLocalEssentials(data);
        renderSmartPacking(data);

        // Recent searches
        _saveRecentSearch(data.city);

        // Toast welcome
        showToast(`Loaded data for ${data.city} 🌍`, 'success');

        // Re-run scroll reveal on new cards
        setTimeout(() => {
          document.querySelectorAll('.reveal:not(.active)').forEach(el => revealObserver?.observe(el));
        }, 150);

        // Auto-scroll
        setTimeout(() => resultsEl.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
      }
    }).observe(resultsEl, { attributes: true, attributeFilter: ['class'] });
  }

  // ── 11. MONTHLY CLIMATE STRIP ─────────────────────────────────
  const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  function parseBestMonths(text) {
    const active = new Set();
    const parts = (text || '').split(',').map(s => s.trim());
    parts.forEach(part => {
      const range = part.split('-').map(m => MONTHS.findIndex(x => m.toLowerCase().startsWith(x.toLowerCase())));
      if (range.length === 2 && range[0] >= 0 && range[1] >= 0) {
        let i = range[0];
        while (true) {
          active.add(i);
          if (i === range[1]) break;
          i = (i + 1) % 12;
        }
      } else if (range[0] >= 0) {
        active.add(range[0]);
      }
    });
    return active;
  }

  function renderMonthlyClimate() {
    const strip = document.getElementById('monthlyClimateStrip');
    const badge = document.getElementById('seasonBadge');
    const bestText = document.getElementById('bestMonth')?.textContent || '';
    if (!strip) return;

    const bestSet = parseBestMonths(bestText);
    const nowMonth = new Date().getMonth();

    strip.innerHTML = MONTHS.map((m, idx) => {
      const cls = ['month-pill'];
      if (bestSet.has(idx)) cls.push('best');
      if (idx === nowMonth) cls.push('current');
      return `<div class="${cls.join(' ')}" title="${idx === nowMonth ? 'Current month' : m}">${m}</div>`;
    }).join('');

    if (badge) {
      badge.classList.remove('shoulder', 'offpeak');
      if (bestSet.has(nowMonth)) {
        badge.textContent = 'Peak Season Now';
      } else if (bestSet.has((nowMonth + 1) % 12) || bestSet.has((nowMonth + 11) % 12)) {
        badge.textContent = 'Shoulder Season';
        badge.classList.add('shoulder');
      } else {
        badge.textContent = 'Off-Peak Now';
        badge.classList.add('offpeak');
      }
    }
  }

  // ── 12. LOCAL ESSENTIALS STRIP ────────────────────────────────
  const COUNTRY_INFO = {
    IN: { code: 'INR', currency: 'INR (₹)', lang: 'Hindi / English', plug: 'Type C / D / M (230V)', emergency: '112' },
    US: { code: 'USD', currency: 'USD ($)', lang: 'English', plug: 'Type A / B (120V)', emergency: '911' },
    GB: { code: 'GBP', currency: 'GBP (£)', lang: 'English', plug: 'Type G (230V)', emergency: '999 / 112' },
    FR: { code: 'EUR', currency: 'EUR (€)', lang: 'French', plug: 'Type C / E (230V)', emergency: '112' },
    DE: { code: 'EUR', currency: 'EUR (€)', lang: 'German', plug: 'Type C / F (230V)', emergency: '112' },
    IT: { code: 'EUR', currency: 'EUR (€)', lang: 'Italian', plug: 'Type C / F / L (230V)', emergency: '112' },
    ES: { code: 'EUR', currency: 'EUR (€)', lang: 'Spanish', plug: 'Type C / F (230V)', emergency: '112' },
    NL: { code: 'EUR', currency: 'EUR (€)', lang: 'Dutch', plug: 'Type C / F (230V)', emergency: '112' },
    CH: { code: 'CHF', currency: 'CHF (Fr)', lang: 'German / French', plug: 'Type C / J (230V)', emergency: '112' },
    JP: { code: 'JPY', currency: 'JPY (¥)', lang: 'Japanese', plug: 'Type A / B (100V)', emergency: '110 / 119' },
    AE: { code: 'AED', currency: 'AED (د.إ)', lang: 'Arabic / English', plug: 'Type G (230V)', emergency: '999' },
    TH: { code: 'THB', currency: 'THB (฿)', lang: 'Thai', plug: 'Type A / B / C (220V)', emergency: '191' },
    ID: { code: 'IDR', currency: 'IDR (Rp)', lang: 'Indonesian', plug: 'Type C / F (230V)', emergency: '112' },
    SG: { code: 'SGD', currency: 'SGD (S$)', lang: 'English / Malay', plug: 'Type G (230V)', emergency: '999' },
    MY: { code: 'MYR', currency: 'MYR (RM)', lang: 'Malay / English', plug: 'Type G (240V)', emergency: '999' },
    KR: { code: 'KRW', currency: 'KRW (₩)', lang: 'Korean', plug: 'Type C / F (220V)', emergency: '112' },
    VN: { code: 'VND', currency: 'VND (₫)', lang: 'Vietnamese', plug: 'Type A / C (220V)', emergency: '113' },
    AU: { code: 'AUD', currency: 'AUD (A$)', lang: 'English', plug: 'Type I (230V)', emergency: '000' },
    CA: { code: 'CAD', currency: 'CAD (C$)', lang: 'English / French', plug: 'Type A / B (120V)', emergency: '911' },
    TR: { code: 'TRY', currency: 'TRY (₺)', lang: 'Turkish', plug: 'Type C / F (230V)', emergency: '112' },
    MV: { code: 'MVR', currency: 'MVR (Rf)', lang: 'Dhivehi / English', plug: 'Type G (230V)', emergency: '119' },
    NP: { code: 'NPR', currency: 'NPR (₨)', lang: 'Nepali', plug: 'Type C / D / M (230V)', emergency: '100' },
  };

  function renderLocalEssentials(data) {
    const grid = document.getElementById('essentialsGrid');
    if (!grid) return;
    const code = (data.country || '').toUpperCase();
    const info = COUNTRY_INFO[code] || {
      currency: code ? `Local (${code})` : 'Local Currency',
      lang: 'Local / English',
      plug: 'Universal Adapter',
      emergency: '112 / 911'
    };

    const userOffsetMin = -new Date().getTimezoneOffset();
    const cityOffsetMin = Math.round((data.timezone || 0) / 60);
    const diffHours = (cityOffsetMin - userOffsetMin) / 60;
    const diffStr = diffHours === 0
      ? 'Same as your time'
      : `${diffHours > 0 ? '+' : ''}${Number.isInteger(diffHours) ? diffHours : diffHours.toFixed(1)}h from you`;

    const items = [
      { icon: '💱', label: 'Currency', val: info.currency },
      { icon: '🗣️', label: 'Language', val: info.lang },
      { icon: '🔌', label: 'Power Plug', val: info.plug },
      { icon: '🕒', label: 'Time Diff', val: `${diffStr} · SOS ${info.emergency}` },
    ];

    const esc = typeof window.escapeHtml === 'function' ? window.escapeHtml : (s => String(s ?? ''));
    grid.innerHTML = items.map(it => `
      <div class="essential-item">
        <div class="essential-icon">${esc(it.icon)}</div>
        <div>
          <div class="essential-label">${esc(it.label)}</div>
          <div class="essential-val">${esc(it.val)}</div>
        </div>
      </div>
    `).join('');

    renderCurrencyConverter(info.code);
  }

  // ── 13. SMART PACKING CHECKLIST ───────────────────────────────
  function renderSmartPacking(data) {
    const list = document.getElementById('packingList');
    if (!list) return;

    const items = ['Passport / ID & Travel Docs', 'Phone Charger & Power Bank'];
    const maxPop = Math.max(0, ...(data.hourly || []).map(h => h.pop || 0));
    const desc = (data.description || '').toLowerCase();

    if (maxPop >= 0.35 || desc.includes('rain') || desc.includes('drizzle') || desc.includes('storm')) {
      items.push('Compact Umbrella / Rain Jacket');
    }
    if (data.temp >= 26) {
      items.push('Breathable Cotton / Linen Wear', 'Reusable Water Bottle');
    } else if (data.temp <= 14) {
      items.push('Warm Jacket / Thermal Layers', 'Lip Balm & Moisturizer');
    } else {
      items.push('Light Layer / Windbreaker');
    }
    if ((data.uvIndex || 0) >= 5) {
      items.push('SPF 50+ Sunscreen & Sunglasses');
    }
    if (data.aqi >= 4) {
      items.push('KN95 / N95 Air Mask');
    }
    if (data.humidity >= 75) {
      items.push('Quick-Dry Clothing & Wipes');
    }
    items.push('Comfortable Walking Shoes');

    const storageKey = `packing_${(data.city || '').toLowerCase()}`;
    const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');

    const esc = typeof window.escapeHtml === 'function' ? window.escapeHtml : (s => String(s ?? ''));
    list.innerHTML = items.map((item) => {
      const checked = !!saved[item];
      return `
        <label class="packing-item ${checked ? 'checked' : ''}">
          <input type="checkbox" data-item="${esc(item)}" ${checked ? 'checked' : ''}>
          <span>${esc(item)}</span>
        </label>
      `;
    }).join('');

    list.querySelectorAll('input[type="checkbox"]').forEach(cb => {
      cb.addEventListener('change', () => {
        const label = cb.closest('.packing-item');
        label?.classList.toggle('checked', cb.checked);
        saved[cb.dataset.item] = cb.checked;
        localStorage.setItem(storageKey, JSON.stringify(saved));
      });
    });
  }

  document.getElementById('askAiItineraryBtn')?.addEventListener('click', () => {
    const city = window.currentCityData?.city;
    if (!city) return;
    const toggle = document.getElementById('chatbotToggle');
    const container = document.getElementById('chatbotContainer');
    const input = document.getElementById('chatbotInput');
    const sendBtn = document.getElementById('chatbotSend');

    if (container?.classList.contains('hidden')) {
      toggle?.click();
    }
    if (input) {
      input.value = `Create a smart 3-day itinerary and packing tips for ${city} based on the current weather.`;
      setTimeout(() => sendBtn?.click(), 150);
    }
  });

  // ── 14. WEATHER-REACTIVE & DAY/NIGHT BACKDROP ─────────────────
  function applyWeatherBackdrop(data) {
    const backdrop = document.getElementById('weatherBackdrop');
    const badge = document.getElementById('cityDayNightBadge');
    const body = document.body;

    body.classList.remove(
      'weather-clear-day', 'weather-clear-night',
      'weather-rain', 'weather-clouds', 'weather-snow', 'weather-mist'
    );

    const nowSec = Math.floor(Date.now() / 1000);
    const isNight = (data.sunrise && data.sunset)
      ? (nowSec < data.sunrise || nowSec > data.sunset)
      : Boolean(data.icon && data.icon.endsWith('n'));

    const desc = (data.description || '').toLowerCase();
    let stateClass = isNight ? 'weather-clear-night' : 'weather-clear-day';
    let particleType = isNight ? 'star' : 'none';

    if (desc.includes('rain') || desc.includes('drizzle') || desc.includes('thunder')) {
      stateClass = 'weather-rain';
      particleType = 'rain';
    } else if (desc.includes('snow') || desc.includes('sleet')) {
      stateClass = 'weather-snow';
      particleType = 'snow';
    } else if (desc.includes('mist') || desc.includes('fog') || desc.includes('haze') || desc.includes('smoke')) {
      stateClass = 'weather-mist';
      particleType = 'none';
    } else if (desc.includes('cloud') || desc.includes('overcast')) {
      stateClass = 'weather-clouds';
      particleType = isNight ? 'star' : 'none';
    }

    body.classList.add(stateClass);

    if (badge) {
      badge.classList.remove('hidden', 'night');
      if (isNight) {
        badge.classList.add('night');
        badge.textContent = '🌙 Local Night';
      } else {
        badge.textContent = '☀️ Local Day';
      }
    }

    if (!backdrop) return;
    backdrop.innerHTML = '';
    const count = particleType === 'rain' ? 28 : particleType === 'snow' ? 22 : particleType === 'star' ? 24 : 0;
    for (let i = 0; i < count; i++) {
      const el = document.createElement('span');
      el.className = `backdrop-particle backdrop-${particleType}`;
      el.style.left = `${(i * 37 + (i % 5) * 11) % 100}%`;
      if (particleType === 'star') {
        el.style.top = `${(i * 23 + (i % 7) * 9) % 65}%`;
        el.style.animationDelay = `${(i % 6) * 0.5}s`;
      } else {
        el.style.top = `${-((i * 19) % 40)}px`;
        el.style.animationDelay = `${(i % 8) * 0.35}s`;
      }
      backdrop.appendChild(el);
    }
  }

  // ── 15. INTERACTIVE AQI & UV BREAKDOWN ────────────────────────
  function renderAqiUvBreakdown(data) {
    const box = document.getElementById('aqiUvBreakdown');
    const toggleBtn = document.getElementById('toggleBreakdownBtn');
    if (!box) return;

    const c = data.aqiComponents || {};
    const pollutants = [
      { label: 'PM2.5', val: c.pm2_5, max: 75, unit: 'µg/m³' },
      { label: 'PM10',  val: c.pm10,  max: 150, unit: 'µg/m³' },
      { label: 'NO₂',   val: c.no2,   max: 200, unit: 'µg/m³' },
      { label: 'O₃',    val: c.o3,    max: 180, unit: 'µg/m³' },
    ];

    const esc = typeof window.escapeHtml === 'function' ? window.escapeHtml : (s => String(s ?? ''));
    const chipsHtml = pollutants.map(p => {
      const num = typeof p.val === 'number' ? p.val.toFixed(1) : '--';
      const pct = typeof p.val === 'number' ? Math.min(Math.max((p.val / p.max) * 100, 6), 100) : 0;
      const color = pct < 40 ? '#10b981' : pct < 75 ? '#f59e0b' : '#ef4444';
      return `
        <div class="pollutant-chip">
          <div class="pollutant-top"><span>${esc(p.label)}</span><span>${esc(p.unit)}</span></div>
          <div class="pollutant-val">${esc(num)}</div>
          <div class="pollutant-bar-bg">
            <div class="pollutant-bar-fill" style="width:${pct}%;background:${color}"></div>
          </div>
        </div>
      `;
    }).join('');

    const uv = data.uvIndex || 0;
    const uvAdvice = uv <= 2
      ? 'UV is low — great anytime for outdoor sightseeing.'
      : uv <= 5
        ? 'UV is moderate — wear sunglasses around midday.'
        : 'UV is high — best outdoor window is before 10 AM or after 4 PM; use SPF 30+.';

    box.innerHTML = `
      <div class="pollutant-grid">${chipsHtml}</div>
      <div class="uv-window-tip">☀️ <span><strong>UV ${uv}:</strong> ${esc(uvAdvice)}</span></div>
    `;

    if (toggleBtn && !toggleBtn.dataset.bound) {
      toggleBtn.dataset.bound = '1';
      toggleBtn.addEventListener('click', () => {
        const isHidden = box.classList.toggle('hidden');
        toggleBtn.textContent = isHidden ? 'Show Details' : 'Hide Details';
        toggleBtn.setAttribute('aria-expanded', String(!isHidden));
      });
    }
  }

  // ── 16. LIVE CURRENCY CONVERTER ───────────────────────────────
  let cachedUsdRates = null;
  async function getUsdRates() {
    if (cachedUsdRates) return cachedUsdRates;
    const res = await fetch('https://open.er-api.com/v6/latest/USD');
    if (!res.ok) throw new Error('Rate fetch failed');
    const json = await res.json();
    cachedUsdRates = { USD: 1, ...json.rates };
    return cachedUsdRates;
  }

  async function renderCurrencyConverter(targetCurrency) {
    const container = document.getElementById('currencyConverter');
    if (!container) return;

    if (!targetCurrency) {
      container.innerHTML = `<span class="converter-label">💱 Live currency converter unavailable for this destination.</span>`;
      return;
    }

    container.innerHTML = `<span class="converter-label">💱 Loading live ${targetCurrency} rate…</span>`;

    try {
      const rates = await getUsdRates();
      if (!rates[targetCurrency]) {
        container.innerHTML = `<span class="converter-label">💱 Live ECB rate unavailable for ${targetCurrency}.</span>`;
        return;
      }

      const baseChoices = ['USD', 'INR', 'EUR', 'GBP', 'JPY', 'AUD'].filter(c => rates[c]);
      const defaultFrom = targetCurrency === 'USD' ? 'INR' : 'USD';
      const esc = typeof window.escapeHtml === 'function' ? window.escapeHtml : (s => String(s ?? ''));

      container.innerHTML = `
        <div class="converter-controls">
          <span class="converter-label">💱 Quick Convert</span>
          <input type="number" id="convAmount" class="converter-input" value="100" min="0" step="any" aria-label="Amount to convert">
          <select id="convFrom" class="converter-select" aria-label="Source currency">
            ${baseChoices.map(c => `<option value="${c}" ${c === defaultFrom ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </div>
        <div class="converter-result" id="convResult">-- ${esc(targetCurrency)}</div>
      `;

      const amountEl = document.getElementById('convAmount');
      const fromEl = document.getElementById('convFrom');
      const resultEl = document.getElementById('convResult');

      function updateConv() {
        const amt = parseFloat(amountEl?.value) || 0;
        const from = fromEl?.value || 'USD';
        const inUsd = amt / rates[from];
        const converted = inUsd * rates[targetCurrency];
        if (resultEl) {
          resultEl.textContent = `${amt} ${from} = ${converted.toLocaleString('en-US', { maximumFractionDigits: 2 })} ${targetCurrency}`;
        }
      }

      amountEl?.addEventListener('input', updateConv);
      fromEl?.addEventListener('change', updateConv);
      updateConv();
    } catch {
      container.innerHTML = `<span class="converter-label">💱 Could not load live exchange rates right now.</span>`;
    }
  }

}); // end DOMContentLoaded
