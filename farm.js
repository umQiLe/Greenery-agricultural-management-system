(async () => {
  'use strict';
  await Greenery.ready;
  const form = document.getElementById('farm');
  const fields = form.elements;
  const submit = document.getElementById('compare');
  const destination = Greenery.member ? 'to your account' : 'in this browser';
  document.getElementById('plan-storage').textContent = 'Save one plan ' + destination + '.';
  const status = document.getElementById('saved');
  const weather = document.getElementById('weather');
  const forecast = document.getElementById('forecast');
  const heading = document.getElementById('matches');
  const example = { town:'Alor Setar', temperature:'30', humidity:'High', soil:'Loam', previous:'Spinach' };
  const crops = [
    { name:'Okra', min:25, max:35, soil:'Loam', humidity:'High', light:'Full sun' },
    { name:'Spinach', min:15, max:20, soil:'Loam', humidity:'Medium', light:'Partial shade in warmer climates, full sun in cooler climates' },
    { name:'Radish', min:15, max:25, soil:'Sandy', humidity:'Medium', light:'Full sun to partial shade' }
  ];

  function compare(plan, focus) {
    const results = document.getElementById('results');
    const list = document.getElementById('crops');
    list.replaceChildren();
    document.getElementById('empty').hidden = true;
    results.hidden = false;
    document.getElementById('summary').textContent =
      [plan.town, plan.temperature + ' °C', plan.humidity + ' humidity', plan.soil + ' soil'].join(' · ');
    const ranked = crops.map(crop => {
      const fits = plan.temperature >= crop.min && plan.temperature <= crop.max;
      const reasons = [];
      if (fits) reasons.push('temperature');
      if (plan.soil === crop.soil) reasons.push('soil');
      if (plan.humidity === crop.humidity) reasons.push('humidity');
      const repeat = crop.name === plan.previous;
      return {crop, reasons, repeat, fits, score: Number(fits) * 5 + reasons.length * 2 - Number(repeat)};
    }).sort((a,b) => b.score - a.score);
    heading.textContent = ranked[0].fits ? 'Crop matches' : 'Outside all three temperature ranges';
    for (const {crop, reasons, repeat} of ranked) {
      const card = document.getElementById('crop').content.cloneNode(true);
      card.querySelector('img').src = 'images/' + crop.name.toLowerCase() + '.jpg';
      card.querySelector('h3').textContent = crop.name;
      card.querySelector('p').textContent = reasons.length ? 'Matches ' + reasons.join(', ') + '.' : 'No matching conditions.';
      const [conditions, rotation] = card.querySelectorAll('details p');
      conditions.textContent = crop.min + '–' + crop.max + ' °C · ' + crop.humidity + ' humidity · Well-drained ' +
        crop.soil.toLowerCase() + ' soil. ' + crop.light + '.';
      if (repeat) rotation.textContent = 'Same as the previous crop. The planner favours a different crop when scores tie.';
      else rotation.remove();
      list.append(card);
    }
    if (focus) heading.focus();
  }

  function load(plan, message) {
    for (const key of Object.keys(example)) fields[key].value = plan[key] ?? '';
    if (!form.checkValidity()) return;
    compare(plan, false);
    status.textContent = message;
  }
  let pending;
  let revision = 0;
  function cancelLookup() {
    pending?.abort();
    pending = null;
    weather.disabled = false;
  }
  function edited() {
    revision++;
    cancelLookup();
    status.textContent = 'Unsaved changes. Compare again to update the results.';
    document.getElementById('results').hidden = true;
    document.getElementById('empty').hidden = false;
  }
  function showSample() {
    revision++;
    cancelLookup();
    forecast.textContent = 'Sample conditions. You can also look up current weather.';
    load(example, 'Sample preview. Save to replace your current plan.');
  }
  document.getElementById('example').onclick = showSample;
  form.addEventListener('input', event => {
    if (pending || event.target === fields.town) forecast.textContent = 'Use a town name for Open-Meteo or enter conditions manually.';
    edited();
  });
  form.onsubmit = async event => {
    event.preventDefault();
    if (submit.disabled) return;
    if (pending) forecast.textContent = 'Weather lookup cancelled. Using the conditions entered below.';
    cancelLookup();
    const plan = Object.fromEntries(new FormData(form));
    plan.town = plan.town.trim();
    const submitted = revision;
    submit.disabled = true;
    status.textContent = 'Saving plan…';
    compare(plan, true);
    let saved = false;
    try {
      saved = await Greenery.set('farm', plan);
    } catch {
      // The comparison is still usable without a saved plan.
    } finally {
      submit.disabled = false;
    }
    if (submitted !== revision) {
      if (!saved) Greenery.notify('Could not save the previous plan.');
      return;
    }
    status.textContent = saved ? 'Plan saved ' + destination + '.' : 'Preview only. Could not save your plan.';
    if (saved && location.search) history.replaceState(null, '', location.pathname);
  };

  async function request(url, signal) {
    const response = await fetch(url, {signal, referrerPolicy:'no-referrer'});
    if (!response.ok) throw new Error();
    return response.json();
  }
  weather.onclick = async () => {
    if (!fields.town.reportValidity()) return;
    const lookup = new AbortController();
    pending = lookup;
    const timeout = setTimeout(() => lookup.abort(), 12000);
    weather.disabled = true;
    forecast.textContent = 'Looking up conditions…';
    try {
      const query = new URLSearchParams({name:fields.town.value.trim(), count:1});
      const places = await request('https://geocoding-api.open-meteo.com/v1/search?' + query, lookup.signal);
      if (pending !== lookup) return;
      const place = places.results?.[0];
      if (!place) {
        forecast.textContent = 'Town not found. Try a nearby city or enter conditions manually.';
        return;
      }
      const params = new URLSearchParams({
        latitude:place.latitude, longitude:place.longitude,
        current:'temperature_2m,relative_humidity_2m,wind_speed_10m', wind_speed_unit:'kmh'
      });
      const {current} = await request('https://api.open-meteo.com/v1/forecast?' + params, lookup.signal);
      if (pending !== lookup) return;
      const {temperature_2m:t, relative_humidity_2m:h, wind_speed_10m:w} = current;
      if (![t,h,w].every(Number.isFinite) || h < 0 || h > 100) throw new Error();
      edited();
      fields.temperature.value = t.toFixed(1);
      fields.humidity.value = h >= 70 ? 'High' : h >= 40 ? 'Medium' : 'Low';
      forecast.textContent = [place.name,place.admin1,place.country].filter(Boolean).join(', ') +
        ' · ' + t + ' °C · ' + h + '% humidity · Wind ' + w + ' km/h · Open-Meteo';
    } catch {
      if (pending === lookup) forecast.textContent = 'Weather unavailable. Enter conditions manually or try again.';
    } finally {
      clearTimeout(timeout);
      if (pending === lookup) cancelLookup();
    }
  };
  const saved = Greenery.get('farm', null);
  if (new URLSearchParams(location.search).get('example') === '1') showSample();
  else if (saved) load(saved, 'Saved plan restored.');
  form.removeAttribute('inert');
})();
