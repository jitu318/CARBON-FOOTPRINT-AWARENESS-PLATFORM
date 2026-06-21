/* ===================================================================
   CARBONWISE — APPLICATION LOGIC
   Sections: Helpers > Navigation > Scroll Reveals > Animated Counters >
   Gauge Helper > Calculator Scoring Engine > Recommendations >
   Challenges > Dashboard > Tips Tabs > Init
   =================================================================== */

(function () {
  'use strict';

  /* ---------- HELPERS ---------- */
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const clamp = (val, min, max) => Math.min(Math.max(val, min), max);

  const STORAGE_KEYS = {
    results: 'carbonwise_results',
    challenges: 'carbonwise_challenges'
  };

  /* ===================================================================
     NAVIGATION — sticky shadow, mobile menu, smooth scroll active state
     =================================================================== */
  function initNavigation() {
    const navbar = $('#navbar');
    const toggle = $('#nav-toggle');
    const links = $('#nav-links');
    const navAnchors = $$('.nav-link');

    // Sticky shadow on scroll
    window.addEventListener('scroll', () => {
      navbar.classList.toggle('scrolled', window.scrollY > 12);
    });

    // Mobile hamburger toggle
    toggle.addEventListener('click', () => {
      const isOpen = links.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(isOpen));
    });

    // Close mobile menu after clicking a link
    navAnchors.forEach((a) => {
      a.addEventListener('click', () => {
        links.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });

    // Active link highlighting via IntersectionObserver
    const sections = navAnchors
      .map((a) => document.getElementById(a.getAttribute('href').slice(1)))
      .filter(Boolean);

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.id;
            navAnchors.forEach((a) => {
              a.classList.toggle('active', a.getAttribute('href') === `#${id}`);
            });
          }
        });
      },
      { rootMargin: '-45% 0px -50% 0px', threshold: 0 }
    );
    sections.forEach((s) => observer.observe(s));
  }

  /* ===================================================================
     SCROLL REVEALS — fade/slide elements in as they enter the viewport
     =================================================================== */
  function initScrollReveals() {
    const items = $$('.reveal');
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    items.forEach((el) => observer.observe(el));
  }

  /* ===================================================================
     ANIMATED COUNTERS — count up stat numbers when scrolled into view
     =================================================================== */
  function initCounters() {
    const counters = $$('.stat-counter');
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          animateCounter(entry.target);
          observer.unobserve(entry.target);
        });
      },
      { threshold: 0.5 }
    );
    counters.forEach((el) => observer.observe(el));
  }

  function animateCounter(el) {
    const target = Number(el.dataset.target || 0);
    const suffix = el.dataset.suffix || '';
    const duration = 1400;
    const start = performance.now();

    function tick(now) {
      const progress = clamp((now - start) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
      const value = Math.round(target * eased);
      el.textContent = `${value}${suffix}`;
      if (progress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  /* ===================================================================
     GAUGE HELPER — drives the circular "carbon meter" SVG rings
     =================================================================== */
  const GAUGE_CIRCUMFERENCE = 2 * Math.PI * 82; // r = 82

  function setGauge(circleEl, percent) {
    if (!circleEl) return;
    const pct = clamp(percent, 0, 100);
    const offset = GAUGE_CIRCUMFERENCE - (pct / 100) * GAUGE_CIRCUMFERENCE;
    circleEl.style.strokeDasharray = `${GAUGE_CIRCUMFERENCE}`;
    circleEl.style.strokeDashoffset = `${offset}`;
  }

  /* ===================================================================
     CALCULATOR SCORING ENGINE
     Each category is scored 0–30 using simple, modular logic.
     Total footprint score is out of 150 (5 categories × 30).
     Each scorer also returns "reasons" — contributing factors with a
     weight, later combined and sorted to surface the top 3 reasons.
     =================================================================== */
  const CATEGORY_MAX = 30;
  const TOTAL_MAX = CATEGORY_MAX * 5;

  function scoreTransport(d) {
    const modeScores = { car: 18, bus: 9, train: 7, bike: 1, walking: 0 };
    const base = modeScores[d.mode] ?? 10;
    const distanceFactor = clamp((d.distance / 10) * 1.2, 0, 8);
    const flightFactor = clamp(d.flights * 2.5, 0, 12);

    const reasons = [];
    if (d.mode === 'car' && base >= 15) {
      reasons.push({ text: 'Daily car travel is a major source of your transport emissions.', weight: base });
    }
    if (d.flights >= 2) {
      reasons.push({ text: `Flying ${d.flights} time(s) a year adds a large, concentrated emissions spike.`, weight: flightFactor * 2.2 });
    }
    if (d.distance >= 30) {
      reasons.push({ text: `Your daily travel distance of ${d.distance}km adds up significantly over a year.`, weight: distanceFactor });
    }

    return { score: clamp(base + distanceFactor + flightFactor, 0, CATEGORY_MAX), reasons };
  }

  function scoreEnergy(d) {
    let elecScore;
    if (d.electricity < 100) elecScore = 4;
    else if (d.electricity < 300) elecScore = 13;
    else if (d.electricity < 600) elecScore = 21;
    else elecScore = 27;

    let acScore;
    if (d.ac <= 0) acScore = 0;
    else if (d.ac <= 3) acScore = 5;
    else if (d.ac <= 6) acScore = 10;
    else acScore = 14;

    const cookingScores = { low: 2, medium: 5, high: 9 };
    const cookingScore = cookingScores[d.cooking] ?? 5;
    const renewableBonus = d.renewable === 'yes' ? 9 : 0;

    const raw = elecScore * 0.55 + acScore * 0.55 + cookingScore - renewableBonus;

    const reasons = [];
    if (elecScore >= 21) {
      reasons.push({ text: `Monthly electricity usage of ${d.electricity}kWh is driving up your energy footprint.`, weight: elecScore });
    }
    if (acScore >= 10) {
      reasons.push({ text: `Heavy AC usage (${d.ac} hrs/day) adds significant energy demand.`, weight: acScore });
    }
    if (d.renewable === 'no') {
      reasons.push({ text: 'Not using renewable energy means a more carbon-intensive electricity mix.', weight: 7 });
    }

    return { score: clamp(raw, 0, CATEGORY_MAX), reasons };
  }

  function scoreFood(d) {
    const dietScores = { vegan: 3, vegetarian: 10, mixed: 20, highmeat: 28 };
    const freqScores = { rarely: 0, sometimes: 3, often: 6, daily: 9 };

    const dietScore = dietScores[d.diet] ?? 15;
    const deliveryScore = freqScores[d.delivery] ?? 3;
    const packagedScore = freqScores[d.packaged] ?? 3;

    const raw = dietScore * 0.75 + deliveryScore * 0.7 + packagedScore * 0.6;

    const reasons = [];
    if (d.diet === 'highmeat') {
      reasons.push({ text: 'A high-meat diet is one of the single biggest contributors to food emissions.', weight: dietScore });
    } else if (d.diet === 'mixed') {
      reasons.push({ text: 'A meat-inclusive diet contributes meaningfully to your food footprint.', weight: dietScore * 0.6 });
    }
    if (d.delivery === 'often' || d.delivery === 'daily') {
      reasons.push({ text: 'Frequent food delivery adds packaging and transport emissions.', weight: deliveryScore });
    }
    if (d.packaged === 'often' || d.packaged === 'daily') {
      reasons.push({ text: 'High packaged food consumption increases manufacturing emissions.', weight: packagedScore });
    }

    return { score: clamp(raw, 0, CATEGORY_MAX), reasons };
  }

  function scoreShopping(d) {
    const onlineScores = { rarely: 2, monthly: 7, weekly: 13, multiple: 19 };
    const gadgetScores = { rarely: 1, sometimes: 6, often: 12 };
    const plasticScores = { low: 2, medium: 7, high: 13 };

    const onlineScore = onlineScores[d.online] ?? 7;
    const clothingScore = clamp(d.clothing * 2.4, 0, 13);
    const gadgetScore = gadgetScores[d.gadget] ?? 4;
    const plasticScore = plasticScores[d.plastic] ?? 7;

    const raw = onlineScore * 0.45 + clothingScore * 0.45 + gadgetScore * 0.35 + plasticScore * 0.35;

    const reasons = [];
    if (d.online === 'weekly' || d.online === 'multiple') {
      reasons.push({ text: 'Frequent online shopping adds repeated packaging and delivery emissions.', weight: onlineScore });
    }
    if (d.clothing >= 3) {
      reasons.push({ text: `Buying ${d.clothing} clothing items a month points to fast-fashion habits, a high-emission industry.`, weight: clothingScore });
    }
    if (d.plastic === 'high') {
      reasons.push({ text: 'High plastic usage reflects more single-use, petroleum-based consumption.', weight: plasticScore });
    }

    return { score: clamp(raw, 0, CATEGORY_MAX), reasons };
  }

  function scoreWaste(d) {
    const foodWasteScores = { low: 4, medium: 12, high: 22 };
    const foodWasteScore = foodWasteScores[d.foodwaste] ?? 12;
    const segregationPenalty = d.segregation === 'no' ? 6 : 0;
    const recyclingPenalty = d.recycling === 'no' ? 6 : 0;

    const raw = foodWasteScore + segregationPenalty + recyclingPenalty;

    const reasons = [];
    if (d.foodwaste === 'high') {
      reasons.push({ text: 'High food waste releases methane, a potent greenhouse gas, from landfills.', weight: foodWasteScore });
    }
    if (d.segregation === 'no') {
      reasons.push({ text: 'Not segregating waste reduces how much can be effectively recycled.', weight: segregationPenalty + 4 });
    }
    if (d.recycling === 'no') {
      reasons.push({ text: 'Skipping recycling sends more reusable material straight to landfill.', weight: recyclingPenalty + 4 });
    }

    return { score: clamp(raw, 0, CATEGORY_MAX), reasons };
  }

  const CATEGORY_LABELS = {
    transport: 'Transportation',
    energy: 'Home Energy',
    food: 'Food Habits',
    shopping: 'Shopping & Lifestyle',
    waste: 'Waste'
  };

  /** Reads the form and returns a structured input object. */
  function readFormInputs(form) {
    const fd = new FormData(form);
    return {
      transport: {
        distance: Number(fd.get('t-distance')) || 0,
        mode: fd.get('t-mode'),
        flights: Number(fd.get('t-flights')) || 0
      },
      energy: {
        electricity: Number(fd.get('e-electricity')) || 0,
        ac: Number(fd.get('e-ac')) || 0,
        cooking: fd.get('e-cooking'),
        renewable: fd.get('e-renewable')
      },
      food: {
        diet: fd.get('f-diet'),
        delivery: fd.get('f-delivery'),
        packaged: fd.get('f-packaged')
      },
      shopping: {
        online: fd.get('s-online'),
        clothing: Number(fd.get('s-clothing')) || 0,
        gadget: fd.get('s-gadget'),
        plastic: fd.get('s-plastic')
      },
      waste: {
        segregation: fd.get('w-segregation'),
        recycling: fd.get('w-recycling'),
        foodwaste: fd.get('w-foodwaste')
      }
    };
  }

  /** Core calculation: combines all category scorers into one result object. */
  function calculateFootprint(inputs) {
    const transport = scoreTransport(inputs.transport);
    const energy = scoreEnergy(inputs.energy);
    const food = scoreFood(inputs.food);
    const shopping = scoreShopping(inputs.shopping);
    const waste = scoreWaste(inputs.waste);

    const categories = { transport, energy, food, shopping, waste };
    const total = Object.values(categories).reduce((sum, c) => sum + c.score, 0);

    let level;
    if (total <= 50) level = 'Low';
    else if (total <= 95) level = 'Moderate';
    else level = 'High';

    const biggest = Object.entries(categories).sort((a, b) => b[1].score - a[1].score)[0][0];

    // Combine every category's reasons, sort by weight, take top 3
    const allReasons = Object.values(categories).flatMap((c) => c.reasons);
    const topReasons = allReasons.sort((a, b) => b.weight - a.weight).slice(0, 3).map((r) => r.text);

    return {
      categories: {
        transport: transport.score,
        energy: energy.score,
        food: food.score,
        shopping: shopping.score,
        waste: waste.score
      },
      total: Math.round(total),
      level,
      biggest,
      topReasons,
      inputs,
      calculatedAt: Date.now()
    };
  }

  /* ===================================================================
     RECOMMENDATION LIBRARY — keyed by category, tiered by severity
     Each item: title, description, difficulty, impact, reduction (kg CO2e/yr)
     =================================================================== */
  const RECOMMENDATIONS = {
    transport: [
      { title: 'Carpool or use public transport', desc: 'Swapping solo car trips for buses, trains, or carpooling cuts per-trip emissions significantly.', difficulty: 'Medium', impact: 'High', reduction: 420 },
      { title: 'Walk or cycle short trips', desc: 'For trips under 3km, walking or cycling produces zero direct emissions and is often just as fast.', difficulty: 'Easy', impact: 'Medium', reduction: 180 },
      { title: 'Bundle or reduce flights', desc: 'Combining trips or choosing direct routes reduces the outsized impact of frequent flying.', difficulty: 'Hard', impact: 'High', reduction: 650 }
    ],
    energy: [
      { title: 'Switch to LED lighting', desc: 'LEDs use up to 80% less energy than incandescent bulbs and last far longer.', difficulty: 'Easy', impact: 'Medium', reduction: 90 },
      { title: 'Use energy-efficient appliances', desc: 'Star-rated appliances cut electricity draw without changing your routine.', difficulty: 'Medium', impact: 'High', reduction: 310 },
      { title: 'Reduce AC running hours', desc: 'Using fans, shade, and natural ventilation before reaching for the AC saves real energy.', difficulty: 'Easy', impact: 'Medium', reduction: 220 }
    ],
    food: [
      { title: 'Add more plant-based meals', desc: 'Swapping a few meat-heavy meals a week for plant-based ones meaningfully lowers food emissions.', difficulty: 'Medium', impact: 'High', reduction: 380 },
      { title: 'Plan meals to cut food waste', desc: 'A little planning prevents over-buying and food spoilage, the source of avoidable emissions.', difficulty: 'Easy', impact: 'Medium', reduction: 150 },
      { title: 'Choose local, seasonal produce', desc: 'Local produce travels shorter distances and usually needs less energy-intensive storage.', difficulty: 'Easy', impact: 'Low', reduction: 70 }
    ],
    shopping: [
      { title: 'Slow down fast fashion', desc: 'Buying fewer, more durable clothing items reduces manufacturing and shipping emissions.', difficulty: 'Medium', impact: 'High', reduction: 260 },
      { title: 'Repair instead of replace', desc: 'Extending a product\u2019s life avoids the emissions of manufacturing a new one.', difficulty: 'Medium', impact: 'Medium', reduction: 140 },
      { title: 'Cut down on single-use plastic', desc: 'Reusable bags, bottles, and containers reduce petroleum-based consumption over time.', difficulty: 'Easy', impact: 'Low', reduction: 60 }
    ],
    waste: [
      { title: 'Segregate your waste', desc: 'Separating wet, dry, and recyclable waste makes effective recycling possible.', difficulty: 'Easy', impact: 'Medium', reduction: 100 },
      { title: 'Recycle consistently', desc: 'Consistent recycling keeps reusable material out of landfills and reduces methane output.', difficulty: 'Easy', impact: 'Medium', reduction: 120 },
      { title: 'Start composting food scraps', desc: 'Composting prevents food waste from releasing methane in landfill conditions.', difficulty: 'Medium', impact: 'High', reduction: 200 }
    ]
  };

  /** Picks recommendations for each category based on how severe its score is. */
  function generateRecommendations(results) {
    const ordered = Object.entries(results.categories).sort((a, b) => b[1] - a[1]);
    const picks = [];

    ordered.forEach(([cat, score]) => {
      const severity = score / CATEGORY_MAX; // 0–1
      const library = RECOMMENDATIONS[cat];
      if (severity >= 0.55) {
        picks.push(...library.slice(0, 3).map((r) => ({ ...r, category: cat })));
      } else if (severity >= 0.3) {
        picks.push(...library.slice(0, 2).map((r) => ({ ...r, category: cat })));
      } else if (severity >= 0.12) {
        picks.push({ ...library[0], category: cat });
      }
    });

    // Always return at least one recommendation, even for very low footprints
    if (picks.length === 0) {
      picks.push({ title: 'Keep up the great habits', desc: 'Your footprint is already low across the board — small consistent choices are working.', difficulty: 'Easy', impact: 'Low', reduction: 0, category: 'general' });
    }

    return picks;
  }

  function renderResults(results) {
    // Gauge + score
    setGauge($('#resultGaugeFill'), (results.total / TOTAL_MAX) * 100);
    $('#resultScore').textContent = results.total;

    // Level badge
    const levelBadge = $('#resultLevelBadge');
    levelBadge.textContent = `${results.level} Footprint`;
    levelBadge.className = 'result-level-badge';
    if (results.level === 'Moderate') levelBadge.classList.add('level-moderate');
    if (results.level === 'High') levelBadge.classList.add('level-high');

    $('#resultBiggestArea').textContent = `Your biggest impact area: ${CATEGORY_LABELS[results.biggest]}`;

    const levelDescriptions = {
      Low: 'Your footprint is on the lower end \u2014 keep reinforcing these habits.',
      Moderate: 'There\u2019s real room to improve, mostly concentrated in one or two areas.',
      High: 'Your footprint is high relative to average \u2014 the recommendations below target your biggest sources.'
    };
    $('#resultLevelDesc').textContent = levelDescriptions[results.level];

    // Category breakdown bars
    const barsHTML = Object.entries(results.categories)
      .sort((a, b) => b[1] - a[1])
      .map(([cat, score]) => {
        const pct = Math.round((score / CATEGORY_MAX) * 100);
        const highClass = pct >= 60 ? ' bar-high' : '';
        return `
          <div class="bar-row">
            <div class="bar-row-top"><span>${CATEGORY_LABELS[cat]}</span><span>${Math.round(score)} / ${CATEGORY_MAX}</span></div>
            <div class="bar-track"><div class="bar-fill${highClass}" data-pct="${pct}"></div></div>
          </div>`;
      })
      .join('');
    $('#breakdownBars').innerHTML = barsHTML;
    // Animate bar fills on next frame so the transition is visible
    requestAnimationFrame(() => {
      $$('#breakdownBars .bar-fill').forEach((el) => { el.style.width = `${el.dataset.pct}%`; });
    });

    // Top reasons
    $('#topReasons').innerHTML = results.topReasons.map((r) => `<li>${r}</li>`).join('') || '<li>No major outliers \u2014 your habits are fairly balanced.</li>';

    // Reveal results, hide empty state
    $('#calc-empty-state').hidden = true;
    const content = $('#calc-results-content');
    content.hidden = false;
    content.classList.remove('success-pop');
    void content.offsetWidth; // restart animation
    content.classList.add('success-pop');
  }

  function renderRecommendations(recs) {
    const grid = $('#recommendations-grid');
    if (!recs || recs.length === 0) {
      grid.innerHTML = `<div class="rec-empty-state" id="rec-empty-state"><span class="empty-icon">🌱</span><p>Calculate your footprint above to unlock personalized recommendations.</p></div>`;
      return;
    }
    const icons = { transport: '🚗', energy: '⚡', food: '🍽️', shopping: '🛍️', waste: '♻️', general: '🌿' };
    grid.innerHTML = recs.map((r) => `
      <article class="rec-card">
        <span class="rec-card-icon">${icons[r.category] || '🌿'}</span>
        <h4>${r.title}</h4>
        <p>${r.desc}</p>
        <div class="rec-badges">
          <span class="badge badge-difficulty-${r.difficulty.toLowerCase()}">${r.difficulty}</span>
          <span class="badge badge-impact-${r.impact.toLowerCase()}">${r.impact} Impact</span>
        </div>
      </article>`).join('');
  }

  function downloadSummary(results) {
    const lines = [
      'CARBONWISE — ECO SUMMARY',
      '=========================',
      `Generated: ${new Date(results.calculatedAt).toLocaleString()}`,
      '',
      `Total footprint score: ${results.total} / ${TOTAL_MAX}`,
      `Footprint level: ${results.level}`,
      `Biggest impact area: ${CATEGORY_LABELS[results.biggest]}`,
      '',
      'Category breakdown:',
      ...Object.entries(results.categories).map(([cat, score]) => `  - ${CATEGORY_LABELS[cat]}: ${Math.round(score)} / ${CATEGORY_MAX}`),
      '',
      'Top reasons:',
      ...results.topReasons.map((r, i) => `  ${i + 1}. ${r}`),
      '',
      'Generated by CarbonWise \u2014 figures are awareness-oriented demo estimates.'
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'carbonwise-eco-summary.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  /* ===================================================================
     CHALLENGES
     =================================================================== */
  const CHALLENGES = [
    { id: 'bottle', icon: '🚰', title: 'Carry a reusable bottle today', difficulty: 'Easy', impact: 1 },
    { id: 'plastic', icon: '🛍️', title: 'Avoid single-use plastic for one day', difficulty: 'Medium', impact: 2 },
    { id: 'walk', icon: '🚶', title: 'Walk or cycle for a short trip', difficulty: 'Easy', impact: 2 },
    { id: 'appliances', icon: '🔌', title: 'Switch off unused appliances', difficulty: 'Easy', impact: 1 },
    { id: 'plantmeal', icon: '🥗', title: 'Eat one plant-based meal today', difficulty: 'Medium', impact: 2 },
    { id: 'aircon', icon: '🌬️', title: 'Skip the AC for a few hours', difficulty: 'Medium', impact: 2 },
    { id: 'compost', icon: '🍂', title: 'Compost your food scraps today', difficulty: 'Hard', impact: 3 },
    { id: 'noshop', icon: '🚫', title: 'Have a no-spend, no-shopping day', difficulty: 'Medium', impact: 2 }
  ];

  function loadCompletedChallenges() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.challenges);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveCompletedChallenges(ids) {
    localStorage.setItem(STORAGE_KEYS.challenges, JSON.stringify(ids));
  }

  function renderChallenges() {
    const completed = new Set(loadCompletedChallenges());
    const grid = $('#challenges-grid');

    grid.innerHTML = CHALLENGES.map((c) => {
      const isDone = completed.has(c.id);
      return `
        <article class="challenge-card${isDone ? ' completed' : ''}" data-id="${c.id}">
          <span class="challenge-icon">${c.icon}</span>
          <h4>${c.title}</h4>
          <div class="challenge-meta">
            <span class="badge badge-difficulty-${c.difficulty.toLowerCase()}">${c.difficulty}</span>
            <span class="badge badge-impact-${c.impact >= 3 ? 'high' : c.impact === 2 ? 'medium' : 'low'}">Impact ${c.impact}/3</span>
          </div>
          <button type="button" class="challenge-toggle" data-id="${c.id}">
            <span class="check-icon">${isDone ? '✓' : ''}</span>
            <span>${isDone ? 'Completed today' : 'Mark as done'}</span>
          </button>
        </article>`;
    }).join('');

    $$('.challenge-toggle', grid).forEach((btn) => {
      btn.addEventListener('click', () => toggleChallenge(btn.dataset.id));
    });

    updateChallengeProgress();
  }

  function toggleChallenge(id) {
    const completed = new Set(loadCompletedChallenges());
    if (completed.has(id)) completed.delete(id);
    else completed.add(id);
    saveCompletedChallenges([...completed]);
    renderChallenges();
    updateDashboard();
  }

  function updateChallengeProgress() {
    const completedCount = loadCompletedChallenges().length;
    const total = CHALLENGES.length;
    $('#challenge-progress-text').textContent = `${completedCount} of ${total} completed`;
    $('#challenge-progress-fill').style.width = `${(completedCount / total) * 100}%`;
  }

  /* ===================================================================
     DASHBOARD — reflects latest calculator results + challenge progress
     =================================================================== */
  function updateDashboard() {
    const results = loadResults();
    const completedCount = loadCompletedChallenges().length;

    if (!results) {
      $('#dashboard-empty-state').hidden = false;
      $('#dashboard-grid').hidden = true;
      return;
    }

    $('#dashboard-empty-state').hidden = true;
    $('#dashboard-grid').hidden = false;

    setGauge($('#dashGaugeFill'), (results.total / TOTAL_MAX) * 100);
    $('#dashScore').textContent = results.total;

    const levelBadge = $('#dashLevelBadge');
    levelBadge.textContent = `${results.level} Footprint`;
    levelBadge.className = 'result-level-badge';
    if (results.level === 'Moderate') levelBadge.classList.add('level-moderate');
    if (results.level === 'High') levelBadge.classList.add('level-high');

    const barsHTML = Object.entries(results.categories)
      .sort((a, b) => b[1] - a[1])
      .map(([cat, score]) => {
        const pct = Math.round((score / CATEGORY_MAX) * 100);
        const highClass = pct >= 60 ? ' bar-high' : '';
        return `
          <div class="bar-row">
            <div class="bar-row-top"><span>${CATEGORY_LABELS[cat]}</span><span>${Math.round(score)} / ${CATEGORY_MAX}</span></div>
            <div class="bar-track"><div class="bar-fill${highClass}" data-pct="${pct}"></div></div>
          </div>`;
      })
      .join('');
    $('#dashBreakdownBars').innerHTML = barsHTML;
    requestAnimationFrame(() => {
      $$('#dashBreakdownBars .bar-fill').forEach((el) => { el.style.width = `${el.dataset.pct}%`; });
    });

    $('#dashBiggestArea').textContent = CATEGORY_LABELS[results.biggest];
    $('#dashChallengeCount').textContent = `${completedCount} / ${CHALLENGES.length}`;

    const recs = generateRecommendations(results);
    const totalReduction = recs.reduce((sum, r) => sum + (r.reduction || 0), 0);
    $('#dashReduction').textContent = `${totalReduction.toLocaleString()} kg CO₂e`;
  }

  /* ===================================================================
     PERSISTENCE
     =================================================================== */
  function saveResults(results) {
    localStorage.setItem(STORAGE_KEYS.results, JSON.stringify(results));
  }

  function loadResults() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.results);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function applyInputsToForm(form, inputs) {
    if (!inputs) return;
    $('#t-distance', form).value = inputs.transport.distance;
    $('#t-mode', form).value = inputs.transport.mode;
    $('#t-flights', form).value = inputs.transport.flights;
    $('#e-electricity', form).value = inputs.energy.electricity;
    $('#e-ac', form).value = inputs.energy.ac;
    $('#e-cooking', form).value = inputs.energy.cooking;
    $('#e-renewable', form).value = inputs.energy.renewable;
    $('#f-diet', form).value = inputs.food.diet;
    $('#f-delivery', form).value = inputs.food.delivery;
    $('#f-packaged', form).value = inputs.food.packaged;
    $('#s-online', form).value = inputs.shopping.online;
    $('#s-clothing', form).value = inputs.shopping.clothing;
    $('#s-gadget', form).value = inputs.shopping.gadget;
    $('#s-plastic', form).value = inputs.shopping.plastic;
    $('#w-segregation', form).value = inputs.waste.segregation;
    $('#w-recycling', form).value = inputs.waste.recycling;
    $('#w-foodwaste', form).value = inputs.waste.foodwaste;
  }

  /* ===================================================================
     CALCULATOR WIRING
     =================================================================== */
  function initCalculator() {
    const form = $('#footprint-form');
    const resetBtn = $('#reset-calc');
    const downloadBtn = $('#download-summary');

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const inputs = readFormInputs(form);
      const results = calculateFootprint(inputs);
      saveResults(results);
      renderResults(results);
      renderRecommendations(generateRecommendations(results));
      updateDashboard();
    });

    resetBtn.addEventListener('click', () => {
      form.reset();
      localStorage.removeItem(STORAGE_KEYS.results);
      $('#calc-results-content').hidden = true;
      $('#calc-empty-state').hidden = false;
      renderRecommendations([]);
      updateDashboard();
    });

    downloadBtn.addEventListener('click', () => {
      const results = loadResults();
      if (results) downloadSummary(results);
    });

    // Load last saved result on page reload
    const saved = loadResults();
    if (saved) {
      applyInputsToForm(form, saved.inputs);
      renderResults(saved);
      renderRecommendations(generateRecommendations(saved));
    }
  }

  /* ===================================================================
     TIPS TABS
     =================================================================== */
  function initTipsTabs() {
    const tabs = $$('.tip-tab');
    const panels = $$('.tip-panel');

    tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        const category = tab.dataset.category;

        tabs.forEach((t) => {
          t.classList.toggle('active', t === tab);
          t.setAttribute('aria-selected', String(t === tab));
        });
        panels.forEach((p) => p.classList.toggle('active', p.dataset.panel === category));
      });
    });
  }

  /* ===================================================================
     INIT
     =================================================================== */
  document.addEventListener('DOMContentLoaded', () => {
    initNavigation();
    initScrollReveals();
    initCounters();
    initTipsTabs();
    initCalculator();
    renderChallenges();
    updateDashboard();
  });
})();