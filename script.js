(function () {
  'use strict';

  // ---------- נתונים ----------

  const PLACES = [
    { id: 'port', name: 'נמל תל אביב', english: 'Tel Aviv Port', short: 'הנמל', category: 'food', lat: 32.0965, lng: 34.7733, kids: true,
      text: 'מסעדות ובתי קפה על טיילת עץ רחבה מול הים.' },
    { id: 'sarona', name: 'שרונה מרקט', english: 'Sarona Market', short: 'שרונה', category: 'food', lat: 32.0715, lng: 34.7868, kids: true,
      text: 'שוק אוכל מקורה וממוזג, ליד בתי המושבה הטמפלרית ששופצו.' },
    { id: 'carmel', name: 'שוק הכרמל', english: 'Carmel Market', short: 'שוק הכרמל', category: 'food', lat: 32.0687, lng: 34.7690, kids: false,
      text: 'השוק הגדול של העיר: דוכני פירות, תבלינים ואוכל רחוב, והרבה צפיפות.' },
    { id: 'levinsky', name: 'שוק לוינסקי', english: 'Levinsky Market', short: 'לוינסקי', category: 'food', lat: 32.0602, lng: 34.7726, kids: false,
      text: 'רחוב של חנויות תבלינים, מעדניות ובתי קפה קטנים בשכונת פלורנטין.' },
    { id: 'metzitzim', name: 'חוף מציצים', english: 'Metzitzim Beach', short: 'מציצים', category: 'beach', lat: 32.0936, lng: 34.7710, kids: true,
      text: 'חוף במפרץ קטן ונעים, במרחק הליכה מנמל תל אביב.' },
    { id: 'gordon', name: 'חוף גורדון', english: 'Gordon Beach', short: 'גורדון', category: 'beach', lat: 32.0828, lng: 34.7675, kids: true,
      text: 'חוף מרכזי ותוסס, עם מגרשי כדורעף וטיילת לאורכו.' },
    { id: 'frishman', name: 'חוף פרישמן', english: 'Frishman Beach', short: 'פרישמן', category: 'beach', lat: 32.0803, lng: 34.7669, kids: true,
      text: 'חוף רחב במרכז העיר, קרוב לבתי קפה ולמלונות.' },
    { id: 'jerusalem', name: 'חוף ירושלים', english: 'Jerusalem Beach', short: 'ירושלים', category: 'beach', lat: 32.0739, lng: 34.7642, kids: true,
      text: 'חוף עירוני בקצה רחוב אלנבי, נוח לשילוב עם ביקור בשוק הכרמל.' },
    { id: 'art-museum', name: 'מוזיאון תל אביב לאמנות', english: 'Tel Aviv Museum of Art', short: 'מוזיאון תל אביב', category: 'culture', lat: 32.0773, lng: 34.7869, kids: true,
      text: 'אמנות ישראלית ובינלאומית, מודרנית ועכשווית, במבנה מרשים.' },
    { id: 'habima', name: 'תיאטרון הבימה', english: 'Habima Theatre', short: 'הבימה', category: 'culture', lat: 32.0725, lng: 34.7793, kids: false,
      text: 'התיאטרון הלאומי, ולידו כיכר עם גינה שקועה בקצה שדרות רוטשילד.' },
    { id: 'eretz-israel', name: 'מוזיאון ארץ ישראל', english: 'Eretz Israel Museum', short: 'ארץ ישראל', category: 'culture', lat: 32.1028, lng: 34.7956, kids: true,
      text: 'ביתנים וגן פתוח על ההיסטוריה והתרבות של הארץ, סביב תל קסילה.' },
    { id: 'clock-tower', name: 'מגדל השעון ביפו', english: 'Jaffa Clock Tower', short: 'מגדל השעון', category: 'culture', lat: 32.0556, lng: 34.7566, kids: true,
      text: 'מגדל מהתקופה העות\'מאנית, ונקודת פתיחה טובה לסיור ביפו העתיקה.' }
  ];

  const CATEGORY_NAMES = { food: 'אוכל', beach: 'חופים', culture: 'תרבות' };
  const CENTER = { lat: 32.0790, lng: 34.7760 };
  const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent';
  const STORAGE = { maps: 'tlv-guide-maps-key', chat: 'tlv-guide-chat-key' };
  const RETRY_DELAY = 2000;
  const ANSWER_TIMEOUT = 40000; // זמן מרבי לשאלה אחת, כולל הניסיון החוזר
  const MAX_HISTORY = 20; // 10 שאלות ו-10 תשובות

  const $ = (id) => document.getElementById(id);
  const findPlace = (id) => PLACES.find((place) => place.id === id);

  // ---------- מפתחות ----------

  function readKey(name) {
    try { return localStorage.getItem(STORAGE[name]) || ''; } catch (error) { return ''; }
  }

  // מסיר רווחים וגם תווי כיוון נסתרים שמצטרפים לפעמים בהעתקה
  function cleanKey(value) {
    return value.replace(/[^\x21-\x7E]/g, '');
  }

  function saveKeys(keys) {
    try {
      Object.keys(STORAGE).forEach((name) => {
        if (keys[name]) localStorage.setItem(STORAGE[name], keys[name]);
        else localStorage.removeItem(STORAGE[name]);
      });
      return Object.keys(STORAGE).every((name) => readKey(name) === keys[name]);
    } catch (error) {
      return false;
    }
  }

  let mapsKey = readKey('maps');
  const chatKey = readKey('chat');
  // ב-Vercel המפתחות שמורים בהגדרות של האתר, ואז לא מבקשים אותם מהמבקרים
  let sharedMaps = false;
  let sharedChat = false;

  async function loadSharedKeys() {
    try {
      const response = await fetch('api/config', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
      if (!response.ok) return;
      const config = await response.json();
      sharedMaps = Boolean(config.mapsKey);
      sharedChat = Boolean(config.chat);
      if (sharedMaps) mapsKey = config.mapsKey;
    } catch (error) { /* אין מפתחות משותפים, למשל ב-Live Server */ }
  }
  let setupOpener = null;

  function openSetup(event) {
    setupOpener = event ? event.currentTarget : null;
    $('maps-key').value = readKey('maps');
    $('chat-key').value = readKey('chat');
    $('setup-error').textContent = '';
    $('setup-cancel').hidden = !(mapsKey || chatKey || sharedChat);
    $('app').inert = true;
    $('setup').hidden = false;
    $('maps-key').focus();
  }

  function closeSetup() {
    $('setup').hidden = true;
    $('app').inert = false;
    if (setupOpener) setupOpener.focus();
  }

  $('setup-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const keys = { maps: cleanKey($('maps-key').value), chat: cleanKey($('chat-key').value) };
    if (!keys.maps && !keys.chat) {
      $('setup-error').textContent = 'צריך להדביק לפחות מפתח אחד.';
      $('maps-key').focus();
      return;
    }
    if (!saveKeys(keys)) {
      $('setup-error').textContent = 'הדפדפן לא מאפשר לשמור את המפתחות. כדאי לנסות חלון רגיל ולא חלון פרטי.';
      return;
    }
    location.reload();
  });

  $('setup-cancel').addEventListener('click', closeSetup);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !$('setup').hidden && !$('setup-cancel').hidden) closeSetup();
  });
  document.querySelectorAll('[data-open-setup]').forEach((button) => button.addEventListener('click', openSetup));

  // ---------- רשימה, סינון ובחירה ----------

  const listButtons = {};
  const markers = {};
  let map = null;
  let infoWindow = null;
  let selectedId = null;
  let activeFilter = 'all';

  const isVisible = (place) => activeFilter === 'all' || place.category === activeFilter;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function buildList() {
    PLACES.forEach((place) => {
      const item = element('li');
      const button = element('button', 'place ' + place.category);
      button.type = 'button';
      const names = element('span');
      const english = element('span', 'place-english', place.english);
      english.lang = 'en';
      names.append(element('span', 'place-name', place.name), english);
      button.append(element('span', 'place-dot'), names);
      button.addEventListener('click', () => selectPlace(place.id));
      item.append(button);
      $('places').append(item);
      listButtons[place.id] = button;
    });
  }

  function setFilter(filter) {
    activeFilter = filter;
    document.querySelectorAll('[data-filter]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.filter === filter));
    });
    PLACES.forEach((place) => {
      const visible = isVisible(place);
      listButtons[place.id].parentElement.hidden = !visible;
      if (markers[place.id]) markers[place.id].marker.map = visible ? map : null;
    });
    if (selectedId && !isVisible(findPlace(selectedId))) clearSelection();
  }

  function paintSelection() {
    PLACES.forEach((place) => {
      const selected = place.id === selectedId;
      if (selected) listButtons[place.id].setAttribute('aria-current', 'true');
      else listButtons[place.id].removeAttribute('aria-current');
      if (markers[place.id]) {
        markers[place.id].sign.classList.toggle('is-selected', selected);
        markers[place.id].marker.zIndex = selected ? 1000 : null;
      }
    });
  }

  function clearSelection() {
    selectedId = null;
    if (infoWindow) infoWindow.close();
    paintSelection();
  }

  function selectPlace(id) {
    const place = findPlace(id);
    if (!isVisible(place)) setFilter('all');
    selectedId = id;
    paintSelection();
    listButtons[id].scrollIntoView({ block: 'nearest' });
    showOnMap(place);
  }

  $('filters').addEventListener('click', (event) => {
    const button = event.target.closest('[data-filter]');
    if (button) setFilter(button.dataset.filter);
  });

  // ---------- מפה ----------

  function showOnMap(place) {
    if (!map) return; // אם המפה עוד נטענת, הבחירה תוצג כשהיא תהיה מוכנה
    if (map.getZoom() < 15) map.setZoom(15);
    map.panTo({ lat: place.lat, lng: place.lng });

    const content = element('div', 'info');
    content.append(
      element('p', '', place.text),
      element('p', 'info-kids', place.kids ? 'מתאים לילדים' : 'פחות מתאים לילדים')
    );
    infoWindow.setHeaderContent(element('div', 'info-title', place.name));
    infoWindow.setContent(content);
    infoWindow.open({ map: map, anchor: markers[place.id].marker });
  }

  function showMapMessage(text, buttonText) {
    $('map-message-text').textContent = text;
    $('map-message-button').hidden = !buttonText;
    if (buttonText) $('map-message-button').textContent = buttonText;
    $('map-message').hidden = false;
  }

  function initMap() {
    const AdvancedMarkerElement = google.maps.marker.AdvancedMarkerElement;
    map = new google.maps.Map($('map'), {
      center: CENTER,
      zoom: 13,
      mapId: 'DEMO_MAP_ID',
      gestureHandling: 'greedy',
      clickableIcons: false,
      mapTypeControl: false,
      streetViewControl: false
    });
    infoWindow = new google.maps.InfoWindow();
    infoWindow.addListener('closeclick', clearSelection);

    PLACES.forEach((place) => {
      const sign = element('div', 'sign ' + place.category, place.short);
      const marker = new AdvancedMarkerElement({
        map: isVisible(place) ? map : null,
        position: { lat: place.lat, lng: place.lng },
        title: place.name,
        content: sign,
        gmpClickable: true
      });
      marker.addEventListener('gmp-click', () => selectPlace(place.id));
      markers[place.id] = { marker: marker, sign: sign };
    });

    $('map-message').hidden = true;
    if (selectedId) selectPlace(selectedId);
  }

  function loadMap() {
    if (!mapsKey) {
      showMapMessage('המפה עוד לא פעילה, כי חסר המפתח למפה.', 'הוספת מפתח למפה');
      return;
    }
    showMapMessage('המפה נטענת…');

    // Google קוראת לפונקציה הזו כשהמפתח לא מתקבל
    window.gm_authFailure = () => {
      if (sharedMaps) showMapMessage('המפה לא זמינה כרגע. נסו שוב מאוחר יותר.');
      else showMapMessage('Google לא קיבלה את המפתח למפה. כדאי לבדוק שהוא הועתק במלואו.', 'החלפת המפתח למפה');
    };
    window.initTelAvivMap = () => {
      try {
        initMap();
      } catch (error) {
        console.error(error);
        showMapMessage('המפה לא נטענה. נסו לרענן את העמוד.');
      }
    };

    const params = new URLSearchParams({
      key: mapsKey, v: 'weekly', language: 'he', region: 'IL',
      libraries: 'marker', loading: 'async', callback: 'initTelAvivMap'
    });
    const script = document.createElement('script');
    script.src = 'https://maps.googleapis.com/maps/api/js?' + params;
    script.async = true;
    script.onerror = () => showMapMessage('המפה לא נטענה. בדקו את החיבור לאינטרנט ורעננו את העמוד.');
    document.head.append(script);
  }

  // ---------- מזג אוויר ----------

  const WEATHER_URL = 'https://api.open-meteo.com/v1/forecast?' + new URLSearchParams({
    latitude: CENTER.lat, longitude: CENTER.lng, timezone: 'Asia/Jerusalem', forecast_hours: 12,
    current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day',
    hourly: 'apparent_temperature,precipitation_probability,uv_index,wind_speed_10m'
  });
  const WEATHER_REFRESH = 30 * 60 * 1000;
  let weatherSummary = '';

  // קודי מזג האוויר הבינלאומיים (WMO)
  function describeWeather(code, isDay) {
    if (code === 0) return isDay ? ['☀️', 'שמיים בהירים'] : ['🌙', 'לילה בהיר'];
    if (code <= 2) return [isDay ? '🌤️' : '☁️', 'מעונן חלקית'];
    if (code === 3) return ['☁️', 'מעונן'];
    if (code <= 48) return ['🌫️', 'ערפל'];
    if (code <= 57) return ['🌦️', 'טפטוף'];
    if (code <= 67) return ['🌧️', 'גשם'];
    if (code <= 77) return ['🌨️', 'שלג'];
    if (code <= 82) return ['🌧️', 'ממטרים'];
    if (code <= 86) return ['🌨️', 'שלג'];
    return ['⛈️', 'סופת רעמים'];
  }

  // הכול לפי "מרגיש כמו" ב-12 השעות הקרובות
  function whatToWear(day) {
    const tips = [];
    if (day.high >= 27) tips.push('בגדים קצרים, קלים ובהירים');
    else if (day.high >= 21) tips.push('חולצה קצרה ומכנסיים נוחים');
    else if (day.high >= 15) tips.push('חולצה ארוכה ומכנסיים ארוכים');
    else if (day.high >= 10) tips.push('סוודר ומעיל');
    else tips.push('מעיל חם, צעיף ושכבות');

    if (day.high >= 21 && day.low < 18) tips.push('קפוצ\'ון או ז\'קט קל, כי יתקרר בהמשך');
    else if (day.high >= 15 && day.high < 21 && day.low < 15) tips.push('ז\'קט חם, כי יהיה קריר');

    if (day.rain >= 40) tips.push('מטרייה ונעליים סגורות שלא נרטבות');
    else tips.push('נעליים נוחות להליכה');
    if (day.wind >= 35) tips.push('מעיל רוח, כי הרוח חזקה');
    if (day.uv >= 3) tips.push('כובע, משקפי שמש וקרם הגנה');
    return tips;
  }

  async function loadWeather() {
    try {
      const response = await fetch(WEATHER_URL, { signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error('weather ' + response.status);
      const data = await response.json();
      const now = data.current;
      const max = (name) => Math.max(...data.hourly[name]);
      const day = {
        high: Math.max(now.apparent_temperature, max('apparent_temperature')),
        low: Math.min(now.apparent_temperature, ...data.hourly.apparent_temperature),
        rain: now.weather_code >= 51 ? 100 : max('precipitation_probability'),
        wind: Math.max(now.wind_speed_10m, max('wind_speed_10m')),
        uv: max('uv_index')
      };
      if (![now.temperature_2m, day.high, day.low, day.rain, day.wind, day.uv].every(Number.isFinite)) throw new Error('weather data');

      const [icon, condition] = describeWeather(now.weather_code, now.is_day === 1);
      const temperature = Math.round(now.temperature_2m);
      const feels = Math.round(now.apparent_temperature);
      const rain = max('precipitation_probability');
      const tips = whatToWear(day);

      $('weather-icon').textContent = icon;
      $('weather-temp').textContent = temperature + '°';
      $('weather-condition').textContent = condition;
      $('weather-details').textContent = 'מרגיש כמו ' + feels + '°, סיכוי לגשם ' + rain + '%';
      $('wear').replaceChildren(...tips.map((tip) => element('li', '', tip)));
      $('weather-status').hidden = true;
      $('weather-content').hidden = false;

      weatherSummary = 'עכשיו ' + condition + ', ' + temperature + ' מעלות, מרגיש כמו ' + feels +
        '. ב-12 השעות הקרובות: מרגיש כמו ' + Math.round(day.low) + ' עד ' + Math.round(day.high) +
        ' מעלות, סיכוי מרבי לגשם ' + rain + '%. מומלץ ללבוש: ' + tips.join('; ') + '.';
    } catch (error) {
      console.warn('Weather is unavailable', error);
      weatherSummary = '';
      $('weather-content').hidden = true;
      $('weather-status').textContent = 'התחזית לא זמינה כרגע.';
      $('weather-status').hidden = false;
    }
  }

  // ---------- צ'אט ----------

  const history = [];

  const SYSTEM_PROMPT = [
    'אתה מדריך טיולים ידידותי בתל אביב.',
    'בכל תשובה בחר מקום אחד בלבד מהרשימה שלמטה, המתאים ביותר לשאלה ולהמשך השיחה.',
    'החזר רק JSON במבנה הזה, בלי טקסט נוסף: {"placeId": "ה-id מהרשימה", "answer": "תשובה"}',
    'התשובה בעברית, משפט אחד עד שלושה, בלי Markdown, ומזכירה את שם המקום שנבחר.',
    'אל תמציא שעות פתיחה, מחירים או אירועים. אם שואלים עליהם, אמור שכדאי לבדוק מראש.',
    'על מזג אוויר ולבוש ענה רק לפי נתוני התחזית שבסוף. אם אין נתונים, אמור שכדאי לבדוק תחזית.',
    'כשיש סיכוי גבוה לגשם העדף מקום מקורה, אלא אם ביקשו אחרת.',
    'אם השאלה לא קשורה לטיול, ענה בקצרה שאתה עוזר בטיולים בתל אביב והצע מקום מהרשימה.',
    'רשימת המקומות:',
    JSON.stringify(PLACES.map((place) => ({
      id: place.id, name: place.name, category: CATEGORY_NAMES[place.category],
      description: place.text, goodForKids: place.kids, lat: place.lat, lng: place.lng
    })))
  ].join('\n');

  class ChatError extends Error {}

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  async function sendOnce(contents, signal) {
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (!sharedChat) headers['x-goog-api-key'] = chatKey;
      const response = await fetch(sharedChat ? 'api/chat' : GEMINI_URL, {
        method: 'POST',
        headers: headers,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT + '\nתחזית לתל אביב: ' + (weatherSummary || 'אין נתונים') }] },
          contents: contents,
          generationConfig: {
            responseMimeType: 'application/json',
            thinkingConfig: { thinkingLevel: 'low' } // חשיבה קצרה, כדי שהתשובה תגיע מהר
          }
        }),
        signal: signal
      });
      const data = await response.json().catch(() => null);
      if (signal.aborted) throw new Error('timeout');
      return { status: response.status, ok: response.ok, data: data };
    } catch (error) {
      throw new ChatError(signal.aborted
        ? 'המדריך חשב יותר מדי זמן, אז עצרנו אותו. נסו לשאול שוב.'
        : 'אין חיבור למדריך כרגע. בדקו את האינטרנט ונסו שוב.');
    }
  }

  function errorFor(result) {
    const details = JSON.stringify(result.data || '');
    if (result.status === 429) return 'נשלחו יותר מדי שאלות, או שנגמרה המכסה של המפתח. נסו שוב מאוחר יותר.';
    if (result.status === 503) return 'המדריך עמוס כרגע. נסו שוב בעוד דקה.';
    if (result.status === 401 || result.status === 403 || /API_KEY_INVALID|API key/i.test(details)) {
      if (sharedChat) return 'הצ\'אט לא זמין כרגע. נסו שוב מאוחר יותר.';
      return 'Google לא קיבלה את המפתח לצ\'אט. אפשר להחליף אותו בכפתור "החלפת מפתחות" בתחתית העמודה.';
    }
    return 'משהו השתבש אצל המדריך (שגיאה ' + result.status + '). נסו שוב.';
  }

  // מוצא JSON תקין עם מקום מהרשימה, גם אם יש טקסט לפניו או אחריו
  function extractReply(text) {
    for (let start = text.indexOf('{'); start !== -1; start = text.indexOf('{', start + 1)) {
      for (let end = text.indexOf('}', start); end !== -1; end = text.indexOf('}', end + 1)) {
        try {
          const reply = JSON.parse(text.slice(start, end + 1));
          if (findPlace(reply.placeId) && typeof reply.answer === 'string' && reply.answer.trim()) {
            return { placeId: reply.placeId, answer: reply.answer.trim() };
          }
        } catch (error) { /* ממשיכים לחפש */ }
      }
    }
    return null;
  }

  async function askGemini(question) {
    const userTurn = { role: 'user', parts: [{ text: question }] };
    const contents = history.concat(userTurn);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ANSWER_TIMEOUT);
    let result;
    try {
      result = await sendOnce(contents, controller.signal);
      if (result.status === 429 || result.status === 503) {
        await wait(RETRY_DELAY);
        result = await sendOnce(contents, controller.signal);
      }
    } finally {
      clearTimeout(timer);
    }
    if (!result.ok) throw new ChatError(errorFor(result));

    const candidate = result.data && result.data.candidates && result.data.candidates[0];
    const parts = (candidate && candidate.content && candidate.content.parts) || [];
    const text = parts.filter((part) => part.text && !part.thought).map((part) => part.text).join('');
    const reply = extractReply(text);
    if (!reply) throw new ChatError('לא הצלחתי למצוא מקום מתאים. נסו לשאול במילים אחרות.');

    history.push(userTurn, { role: 'model', parts: [{ text: JSON.stringify(reply) }] });
    while (history.length > MAX_HISTORY) history.splice(0, 2);
    return reply;
  }

  function setBusy(busy) {
    $('ask-button').disabled = busy;
    $('question').readOnly = busy;
    $('answer').classList.toggle('is-loading', busy);
  }

  $('ask-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const question = $('question').value.trim();
    if ($('ask-button').disabled) return;
    if (!question) { $('question').focus(); return; }

    setBusy(true);
    $('answer').textContent = 'המדריך חושב…';
    try {
      const reply = await askGemini(question);
      $('answer').textContent = reply.answer;
      $('question').value = '';
      selectPlace(reply.placeId);
      $('answer').scrollIntoView({ block: 'nearest' }); // התשובה חשובה יותר מהמיקום ברשימה
    } catch (error) {
      if (!(error instanceof ChatError)) console.error(error);
      $('answer').textContent = error instanceof ChatError ? error.message : 'משהו השתבש. נסו שוב.';
    } finally {
      setBusy(false);
    }
  });

  // ---------- התחלה ----------

  async function start() {
    buildList();
    loadWeather();
    setInterval(loadWeather, WEATHER_REFRESH);
    $('ask-button').disabled = true;
    showMapMessage('המפה נטענת…');
    await loadSharedKeys();

    if (sharedChat || chatKey) {
      $('ask-button').disabled = false;
    } else {
      $('chat-notice').hidden = false;
      $('answer').hidden = true;
      $('question').disabled = true;
    }
    $('change-keys').hidden = sharedMaps && sharedChat;

    loadMap();
    if (!mapsKey && !chatKey && !sharedChat) openSetup();
  }

  start();
})();
