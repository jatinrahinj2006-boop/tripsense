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

        // Monthly climate strip, local essentials, and smart packing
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
    IN: { currency: 'INR (₹)', lang: 'Hindi / English', plug: 'Type C / D / M (230V)', emergency: '112' },
    US: { currency: 'USD ($)', lang: 'English', plug: 'Type A / B (120V)', emergency: '911' },
    GB: { currency: 'GBP (£)', lang: 'English', plug: 'Type G (230V)', emergency: '999 / 112' },
    FR: { currency: 'EUR (€)', lang: 'French', plug: 'Type C / E (230V)', emergency: '112' },
    DE: { currency: 'EUR (€)', lang: 'German', plug: 'Type C / F (230V)', emergency: '112' },
    IT: { currency: 'EUR (€)', lang: 'Italian', plug: 'Type C / F / L (230V)', emergency: '112' },
    ES: { currency: 'EUR (€)', lang: 'Spanish', plug: 'Type C / F (230V)', emergency: '112' },
    NL: { currency: 'EUR (€)', lang: 'Dutch', plug: 'Type C / F (230V)', emergency: '112' },
    CH: { currency: 'CHF (Fr)', lang: 'German / French', plug: 'Type C / J (230V)', emergency: '112' },
    JP: { currency: 'JPY (¥)', lang: 'Japanese', plug: 'Type A / B (100V)', emergency: '110 / 119' },
    AE: { currency: 'AED (د.إ)', lang: 'Arabic / English', plug: 'Type G (230V)', emergency: '999' },
    TH: { currency: 'THB (฿)', lang: 'Thai', plug: 'Type A / B / C (220V)', emergency: '191' },
    ID: { currency: 'IDR (Rp)', lang: 'Indonesian', plug: 'Type C / F (230V)', emergency: '112' },
    SG: { currency: 'SGD (S$)', lang: 'English / Malay', plug: 'Type G (230V)', emergency: '999' },
    MY: { currency: 'MYR (RM)', lang: 'Malay / English', plug: 'Type G (240V)', emergency: '999' },
    KR: { currency: 'KRW (₩)', lang: 'Korean', plug: 'Type C / F (220V)', emergency: '112' },
    VN: { currency: 'VND (₫)', lang: 'Vietnamese', plug: 'Type A / C (220V)', emergency: '113' },
    AU: { currency: 'AUD (A$)', lang: 'English', plug: 'Type I (230V)', emergency: '000' },
    CA: { currency: 'CAD (C$)', lang: 'English / French', plug: 'Type A / B (120V)', emergency: '911' },
    TR: { currency: 'TRY (₺)', lang: 'Turkish', plug: 'Type C / F (230V)', emergency: '112' },
    MV: { currency: 'MVR (Rf)', lang: 'Dhivehi / English', plug: 'Type G (230V)', emergency: '119' },
    NP: { currency: 'NPR (₨)', lang: 'Nepali', plug: 'Type C / D / M (230V)', emergency: '100' },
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

}); // end DOMContentLoaded
