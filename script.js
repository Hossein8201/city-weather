"use strict";

const SEARCH_URL = "https://geocoding-api.open-meteo.com/v1/search";
const LOCATION_URL = "https://geocoding-api.open-meteo.com/v1/get";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const STORAGE_PREFIX = "my-city-weather:";
const CACHE_DURATION = 30 * 60 * 1000;
const CURRENT_FIELDS = [
  "temperature_2m", "apparent_temperature", "relative_humidity_2m",
  "wind_speed_10m", "weather_code", "is_day",
];
const DAILY_FIELDS = [
  "weather_code", "temperature_2m_max", "temperature_2m_min",
  "precipitation_probability_max",
];
const PLACE_TYPES = new Map([
  ["PPLC", { priority: 0, fa: "پایتخت", en: "Capital" }],
  ["PPLA", { priority: 1, fa: "مرکز استان", en: "Regional capital" }],
  ["PPLA2", { priority: 2, fa: "مرکز شهرستان", en: "County seat" }],
  ["PPL", { priority: 3, fa: "سکونتگاه", en: "Populated place" }],
  ["PPLX", { priority: 4, fa: "بخشی از شهر", en: "Part of a city" }],
  ["PPLL", { priority: 5, fa: "آبادی کوچک", en: "Small settlement" }],
]);
const WEATHER_GROUPS = [
  { codes: [0], label: { fa: "صاف", en: "Clear" }, icon: "☀️", nightIcon: "🌙" },
  { codes: [1, 2], label: { fa: "کمی ابری", en: "Partly cloudy" }, icon: "🌤️" },
  { codes: [3], label: { fa: "ابری", en: "Cloudy" }, icon: "☁️" },
  { codes: [45, 48], label: { fa: "مه", en: "Fog" }, icon: "🌫️" },
  { codes: [51, 53, 55, 56, 57], label: { fa: "نم‌نم باران", en: "Drizzle" }, icon: "🌦️" },
  { codes: [61, 63, 65, 66, 67], label: { fa: "باران", en: "Rain" }, icon: "🌧️" },
  { codes: [71, 73, 75, 77], label: { fa: "برف", en: "Snow" }, icon: "❄️" },
  { codes: [80, 81, 82], label: { fa: "رگبار باران", en: "Rain showers" }, icon: "🌧️" },
  { codes: [85, 86], label: { fa: "رگبار برف", en: "Snow showers" }, icon: "🌨️" },
  { codes: [95, 96, 99], label: { fa: "رعد و برق", en: "Thunderstorms" }, icon: "⛈️" },
];
const UNKNOWN_WEATHER = { label: { fa: "نامشخص", en: "Unknown" }, icon: "❔" };

// both languages use the same keys so labels and messages can change together
const COPY = {
  fa: {
    brand: "وب سایت اب و هوا",
    searchTitle: "هوای کدام شهر؟",
    intro: "وضعیت فعلی هوا و پیش‌بینی هفت‌روزه",
    cityLabel: "نام شهر",
    placeholder: "مثلاً تبریز یا Tabriz",
    language: "زبان رابط",
    search: "جست‌وجو",
    busy: "در حال دریافت…",
    recent: "شهرهای اخیر",
    chooseCity: "شهر مورد نظر را انتخاب کنید",
    empty: "برای دیدن وضعیت هوا، نام شهر را جست‌وجو کنید.",
    current: "هوای فعلی",
    feelsLike: "دمای احساسی",
    humidity: "رطوبت",
    wind: "سرعت باد",
    forecast: "پیش‌بینی هفت‌روزه",
    high: "بیشینه",
    low: "کمینه",
    rain: "احتمال بارش",
    today: "امروز",
    missingRegion: "استان نامشخص",
    missingCountry: "کشور نامشخص",
    unknownPlaceType: "نوع مکان نامشخص",
    windUnit: "کیلومتر بر ساعت",
    percent: "٪",
    separator: "، ",
    cache: "از حافظهٔ موقت",
    stale: "دادهٔ قدیمی",
    minutesAgo: "دقیقه پیش",
    fetchingWeather: "در حال دریافت وضعیت هوا…",
    weatherError: "دریافت وضعیت هوا ممکن نشد. دوباره تلاش کنید.",
    emptyQuery: "نام شهر را وارد کنید.",
    searching: "در حال جست‌وجوی شهر…",
    noResults: "شهری با این نام پیدا نشد.",
    searchError: "جست‌وجوی شهر ممکن نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.",
    fahrenheit: "نمایش دما بر حسب فارنهایت",
  },
  en: {
    brand: "Weather Website",
    searchTitle: "Which city's weather?",
    intro: "Current conditions and a seven-day forecast",
    cityLabel: "City name",
    placeholder: "e.g. Tabriz or تبریز",
    language: "Interface language",
    search: "Search",
    busy: "Loading…",
    recent: "Recent cities",
    chooseCity: "Choose a city",
    empty: "Search for a city to see its weather.",
    current: "Current conditions",
    feelsLike: "Apparent temperature",
    humidity: "Humidity",
    wind: "Wind speed",
    forecast: "Seven-day forecast",
    high: "High",
    low: "Low",
    rain: "Chance of rain",
    today: "Today",
    missingRegion: "Unknown region",
    missingCountry: "Unknown country",
    unknownPlaceType: "Unknown place type",
    windUnit: "km/h",
    percent: "%",
    separator: ", ",
    cache: "From cache",
    stale: "Older data",
    minutesAgo: "min ago",
    fetchingWeather: "Fetching the forecast…",
    weatherError: "Weather data is unavailable. Please try again.",
    emptyQuery: "Enter a city name.",
    searching: "Searching for cities…",
    noResults: "No city found with that name.",
    searchError: "City search failed. Check your connection and try again.",
    fahrenheit: "Show temperatures in Fahrenheit",
  },
};
const form = document.getElementById("search-form");
const cityInput = document.getElementById("city");
const searchButton = document.getElementById("search-button");
const message = document.getElementById("message");
const choices = document.getElementById("choices");
const cityList = document.getElementById("city-list");
const recent = document.getElementById("recent");
const recentList = document.getElementById("recent-list");
const unitToggle = document.getElementById("unit-toggle");
const languagePicker = document.getElementById("language-picker");
const emptyCard = document.getElementById("empty-card");
const weather = document.getElementById("weather");
const currentCard = document.getElementById("current-card");
const cityTitle = document.getElementById("city-title");
const dataSource = document.getElementById("data-source");
const forecastDays = document.getElementById("forecast-days");
const dayTemplate = document.getElementById("day-template");

let unit = readStorage("unit") === "F" ? "F" : "C";
const savedHistory = readStorage("recent");
let recentCities = Array.isArray(savedHistory) ? savedHistory.filter(isCity).slice(0, 5) : [];
let language = readStorage("language") === "en" ? "en" : "fa";
let copy = COPY[language];
let number;
let weekday;
let busy = false;
let activeMessage = "";
let displayedWeather = null;
let searchResults = [];
const placeLabels = new Map();
const pendingLabels = new Set();

// return null when saved data is missing, invalid, or blocked by the browser
function readStorage(key) {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_PREFIX + key));
  } catch {
    return null;
  }
}

// saving data is optional. The page can still work if storage is unavailable
function writeStorage(key, value) {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
  } catch {
    // storage may be blocked or full
  }
}

// a usable city needs a name and numeric coordinates
function isCity(city) {
  return typeof city?.name === "string" &&
    Number.isFinite(city.latitude) && Number.isFinite(city.longitude);
}

// use coordinates so different spellings share the same forecast cache
function cityKey(city) {
  return `${city.latitude},${city.longitude}`;
}

// give the API 12 seconds to respond and send HTTP errors to the caller
async function requestJSON(endpoint, params) {
  const url = new URL(endpoint);
  url.search = new URLSearchParams(params);
  const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  return await response.json();
}

// validate current conditions and the seven daily entries before use
function isForecast(data) {
  return Boolean(data?.current && Array.isArray(data.daily?.time) &&
    data.daily.time.length >= 7 &&
    data.daily.time.slice(0, 7).every(date => typeof date === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date))) &&
    DAILY_FIELDS.every(field => Array.isArray(data.daily[field]) && data.daily[field].length >= 7));
}

// keep the message key so it can be translated if the user switches languages
function showMessage(key = "", isError = false) {
  activeMessage = key;
  message.textContent = copy[key] ?? "";
  message.dataset.error = String(isError);
}

// block duplicate searches and city selections while a request runs
function setBusy(value) {
  busy = value;
  searchButton.disabled = value;
  searchButton.textContent = copy[value ? "busy" : "search"];
  emptyCard.hidden = value || !weather.hidden || !choices.hidden;
  for (const button of document.querySelectorAll("#recent-list button, #city-list button")) {
    button.disabled = value;
  }
}

// place IDs distinguish cities with the same name, even across languages
function placeKey(city, locale) {
  return `${city.id}:${locale}`;
}

// use the localized location when it is available
function placeName(city) {
  return placeLabels.get(placeKey(city, language)) ?? city;
}

// group identical addresses without moving entries that belong to other places
function rankSearchResults(cities) {
  const keys = cities.map(city =>
    JSON.stringify([displayCityName(city.name), city.admin1 ?? "", city.country ?? ""]));
  const groups = new Map();
  for (const [index, city] of cities.entries()) {
    const key = keys[index];
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(city);
  }
  for (const group of groups.values()) {
    group.sort((first, second) =>
      (PLACE_TYPES.get(first.feature_code)?.priority ?? PLACE_TYPES.size) -
      (PLACE_TYPES.get(second.feature_code)?.priority ?? PLACE_TYPES.size));
  }
  return keys.map(key => groups.get(key).shift());
}

// Use bdi so a city name in English reads correctly within a Persian address.
function writeLocationParts(element, parts) {
  const fragment = document.createDocumentFragment();
  for (const part of parts) {
    if (fragment.hasChildNodes()) fragment.append(copy.separator);
    const name = document.createElement("bdi");
    name.textContent = part;
    fragment.append(name);
  }
  element.replaceChildren(fragment);
}

// resolve the names of existing locations by ID in the active language
async function localizePlaces() {
  const targetLanguage = language;
  const visibleResults = choices.hidden ? [] : searchResults;
  const visibleCity = !weather.hidden && displayedWeather ? [displayedWeather.city] : [];
  const cities = [...recentCities, ...visibleResults, ...visibleCity];
  // the same city can appear in both recent cities and search results
  const translations = cities.map(async city => {
    const key = placeKey(city, targetLanguage);
    if (!Number.isInteger(city.id) || (city.locale ?? "fa") === targetLanguage ||
        placeLabels.has(key) || pendingLabels.has(key)) return;

    pendingLabels.add(key);
    try {
      const translated = await requestJSON(LOCATION_URL, { id: city.id, language: targetLanguage });
      if (typeof translated?.name === "string") {
        placeLabels.set(key, translated);
        if (language === targetLanguage) updatePlaceLabels();
      }
    } catch {
      // keep the original name when a translation is unavailable
    } finally {
      pendingLabels.delete(key);
    }
  });
  await Promise.all(translations);
}

// update labels in place without moving keyboard focus
function updatePlaceLabels() {
  for (const [list, cities] of [[recentList, recentCities], [cityList, searchResults]]) {
    if (list === cityList && choices.hidden) continue;
    const details = locationDetails(cities);
    for (const [index, button] of [...list.querySelectorAll("button")].entries()) {
      writeCityLabel(button, cities[index], details[index]);
    }
  }
  if (displayedWeather && !weather.hidden) writeCityTitle(displayedWeather.city);
}

// remove trailing numeric suffixes from the displayed name
function displayCityName(name) {
  return name.replace(/\s+\(\p{Nd}+\)\s*$/u, "");
}

// build the visible location label using the best translation currently available
function cityAddress(city) {
  const place = placeName(city);
  return [displayCityName(place.name), place.admin1 || city.admin1 || copy.missingRegion,
    place.country || city.country || copy.missingCountry];
}

// recheck visible labels after translation because it can introduce or resolve ties
function locationDetails(cities) {
  const counts = new Map();
  const labels = cities.map(city => {
    const type = PLACE_TYPES.get(city.feature_code)?.[language] ?? (city.feature_code || copy.unknownPlaceType);
    const key = JSON.stringify([...cityAddress(city), type]);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    return { type, key };
  });
  return labels.map(({ type, key }, index) => ({
    type,
    showCoordinates: cities[index].showCoordinates === true || counts.get(key) > 1,
  }));
}

// use the same address and location details in both lists and the weather card
function writeCityLabel(element, city, details) {
  writeLocationParts(element, cityAddress(city));

  const description = document.createElement("span");
  description.className = "place-detail";
  writeLocationParts(description, [details.type]);
  if (details.showCoordinates) {
    const coordinates = document.createElement("bdi");
    coordinates.dir = "ltr";
    coordinates.textContent = `${city.latitude}, ${city.longitude}`;
    description.append(" · ", coordinates);
  }
  element.append(" ", description);
}

// the selected city is also the first entry in recent cities
function writeCityTitle(city) {
  writeCityLabel(cityTitle, city, locationDetails(recentCities)[0]);
}

// build city choices as keyboard-accessible buttons with text-only labels
function renderCityButtons(list, cities) {
  list.replaceChildren();
  const details = locationDetails(cities);
  for (const [index, city] of cities.entries()) {
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    writeCityLabel(button, city, details[index]);
    button.disabled = busy;
    // Keep coordinates visible after selection if they distinguished this result.
    button.addEventListener("click", () => {
      const { showCoordinates } = locationDetails(cities)[index];
      void openCity({ ...city, showCoordinates });
    });
    item.append(button);
    list.append(item);
  }
}

// move the viewed city to the front and keep at most five unique cities
function rememberCity(city) {
  recentCities = [city, ...recentCities.filter(entry => cityKey(entry) !== cityKey(city))].slice(0, 5);
  writeStorage("recent", recentCities);
  renderCityButtons(recentList, recentCities);
  recent.hidden = false;
}

// share one weather-code mapping between current and daily conditions
function weatherInfo(code) {
  return WEATHER_GROUPS.find(group => group.codes.includes(code)) ?? UNKNOWN_WEATHER;
}

// store Celsius values and convert only for display
function temperature(value) {
  if (!Number.isFinite(value)) return "—";
  const converted = unit === "F" ? value * 9 / 5 + 32 : value;
  const symbol = unit === "F" ? "F" : "C";
  return `${number.format(converted)}\u00a0°${symbol}`;
}

// show a dash for missing readings so they cannot be mistaken for zero
function measurement(value, symbol) {
  return Number.isFinite(value) ? `${number.format(value)} ${symbol}` : "—";
}

// Open-Meteo sends a separate array for each reading, The date index ties them together
function renderForecast(daily) {
  forecastDays.replaceChildren();
  for (const [index, date] of daily.time.slice(0, 7).entries()) {
    const card = dayTemplate.content.cloneNode(true);
    const info = weatherInfo(daily.weather_code[index]);
    // use UTC here so the browser cannot shift a date-only value to the previous day
    card.querySelector(".day-name").textContent = index === 0 ? copy.today : weekday.format(new Date(date));
    const icon = card.querySelector(".day-icon");
    icon.textContent = info.icon;
    icon.setAttribute("aria-label", info.label[language]);
    translateText(card);
    card.querySelector(".day-high").textContent = temperature(daily.temperature_2m_max[index]);
    card.querySelector(".day-low").textContent = temperature(daily.temperature_2m_min[index]);
    card.querySelector(".day-rain").textContent = measurement(daily.precipitation_probability_max[index], copy.percent);
    forecastDays.append(card);
  }
}

// populate current conditions and the seven-day forecast from one response
function renderWeather({ city, data, source, fetchedAt }) {
  const { current, daily } = data;
  const info = weatherInfo(current.weather_code);
  const isNight = current.is_day === 0;
  currentCard.classList.toggle("is-night", isNight);
  writeCityTitle(city);
  document.getElementById("current-description").textContent = info.label[language];
  document.getElementById("current-icon").textContent = isNight ? (info.nightIcon ?? info.icon) : info.icon;
  document.getElementById("current-temperature").textContent = temperature(current.temperature_2m);
  document.getElementById("feels-like").textContent = temperature(current.apparent_temperature);
  document.getElementById("humidity").textContent = measurement(current.relative_humidity_2m, copy.percent);
  document.getElementById("wind").textContent = measurement(current.wind_speed_10m, copy.windUnit);

  const age = number.format(Math.max(0, Math.floor((Date.now() - fetchedAt) / 60000)));
  dataSource.textContent = source === "live" ? "" : `${copy[source]} · ${age} ${copy.minutesAgo}`;
  dataSource.hidden = source === "live";
  dataSource.dataset.stale = String(source === "stale");

  renderForecast(daily);
  weather.hidden = false;
  emptyCard.hidden = true;
}

// Keep the current response available for unit changes without a new request
function showWeather(city, entry, source) {
  displayedWeather = { city, ...entry, source };
  rememberCity(city);
  renderWeather(displayedWeather);
  if ((city.locale ?? "fa") !== language) void localizePlaces();
}

// reuse data for 30 minutes. If a refresh fails, show the older forecast with its age
async function loadWeather(city) {
  const key = `forecast:${cityKey(city)}`;
  const saved = readStorage(key);
  const cached = Number.isFinite(saved?.fetchedAt) && isForecast(saved.data) ? saved : null;
  const age = cached ? Date.now() - cached.fetchedAt : Infinity;

  if (age >= 0 && age < CACHE_DURATION) {
    showWeather(city, cached, "cache");
    return;
  }

  showMessage("fetchingWeather");
  let data;
  try {
    data = await requestJSON(FORECAST_URL, {
      latitude: city.latitude,
      longitude: city.longitude,
      current: CURRENT_FIELDS.join(","),
      daily: DAILY_FIELDS.join(","),
      timezone: "auto",
      forecast_days: "7",
      temperature_unit: "celsius",
      wind_speed_unit: "kmh",
    });
    if (!isForecast(data)) throw new Error("Invalid forecast");
  } catch {
    showMessage("weatherError", true);
    if (cached) showWeather(city, cached, "stale");
    return;
  }

  const entry = { data, fetchedAt: Date.now() };
  writeStorage(key, entry);
  showMessage();
  showWeather(city, entry, "live");
}

// use the same forecast path for search results and recent cities
async function openCity(city) {
  if (busy) return;
  setBusy(true);
  choices.hidden = true;
  cityInput.value = displayCityName(placeName(city).name);
  cityInput.removeAttribute("aria-invalid");
  cityInput.focus();
  weather.hidden = true;
  showMessage();

  try {
    await loadWeather(city);
  } finally {
    setBusy(false);
  }
}

// open a single match immediately, Ask the user to choose if several cities match
async function searchCity(event) {
  event.preventDefault();
  if (busy) return;
  const query = cityInput.value.trim().replaceAll("ي", "ی").replaceAll("ك", "ک");
  choices.hidden = true;
  if (!query) {
    cityInput.setAttribute("aria-invalid", "true");
    showMessage("emptyQuery", true);
    setBusy(false);
    cityInput.focus();
    return;
  }

  cityInput.removeAttribute("aria-invalid");
  setBusy(true);
  weather.hidden = true;
  showMessage("searching");
  try {
    // search Persian names with the Persian API locale even in the English interface
    const requestedLanguage = /\p{Script=Arabic}/u.test(query) ? "fa" : language;
    const data = await requestJSON(SEARCH_URL, { name: query, count: "5", language: requestedLanguage });
    const cities = Array.isArray(data?.results)
      ? data.results.filter(isCity).map(city => ({ ...city, locale: requestedLanguage }))
      : [];
    searchResults = rankSearchResults(cities);
    if (cities.length === 0) {
      showMessage("noResults", true);
    } else if (cities.length === 1) {
      showMessage();
      await loadWeather(cities[0]);
    } else {
      renderCityButtons(cityList, searchResults);
      choices.hidden = false;
      showMessage();
      if (document.activeElement === cityInput || document.activeElement === document.body) {
        document.getElementById("choices-title").focus();
      }
    }
    if (requestedLanguage !== language) void localizePlaces();
  } catch {
    showMessage("searchError", true);
  } finally {
    setBusy(false);
  }
}

// keep the pressed state in sync with the Fahrenheit selection
function updateUnitButton() {
  unitToggle.setAttribute("aria-pressed", String(unit === "F"));
  unitToggle.setAttribute("aria-label", copy.fahrenheit);
}

// render the current data again in the newly selected unit
function toggleUnit() {
  unit = unit === "C" ? "F" : "C";
  writeStorage("unit", unit);
  updateUnitButton();
  if (displayedWeather && !weather.hidden) renderWeather(displayedWeather);
}

// translate static labels in the page or in a cloned forecast card
function translateText(root) {
  for (const element of root.querySelectorAll("[data-text]")) {
    element.textContent = copy[element.dataset.text];
  }
}

// apply the active language, text direction, and number and date formats
function renderLanguage() {
  copy = COPY[language];
  const locale = language === "fa" ? "fa-IR" : "en";
  number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  weekday = new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" });
  document.documentElement.lang = language;
  document.documentElement.dir = language === "fa" ? "rtl" : "ltr";
  document.title = copy.brand;
  translateText(document);
  languagePicker.setAttribute("aria-label", copy.language);
  for (const button of languagePicker.querySelectorAll("button")) {
    button.setAttribute("aria-pressed", String(button.dataset.language === language));
  }
  cityInput.placeholder = copy.placeholder;
  showMessage(activeMessage, message.dataset.error === "true");
  setBusy(busy);
  updateUnitButton();
  updatePlaceLabels();
  if (displayedWeather && !weather.hidden) renderWeather(displayedWeather);
}

// switch the interface language and look up place names without reloading the forecast
function changeLanguage(event) {
  const selected = event.target.closest("button")?.dataset.language;
  if (!selected || selected === language) return;
  language = selected;
  writeStorage("language", language);
  renderLanguage();
  void localizePlaces();
}

form.addEventListener("submit", searchCity);
unitToggle.addEventListener("click", toggleUnit);
languagePicker.addEventListener("click", changeLanguage);
renderCityButtons(recentList, recentCities);
recent.hidden = recentCities.length === 0;
renderLanguage();
void localizePlaces();
