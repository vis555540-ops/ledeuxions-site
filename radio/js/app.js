/* ============================================================================
 * World Radio — vanilla JS app
 * Data source: Radio Browser public API (https://api.radio-browser.info),
 *   an open community directory of publicly available radio streams.
 *   Free, no API key. We only link to the streams each station publishes;
 *   we do not host or re-stream anything.
 *
 * API etiquette we follow:
 *   - descriptive User-Agent (sent as a request header where the browser allows)
 *   - resolve a working mirror from all.api.radio-browser.info/json/servers
 *   - cache every response in memory (no hammering) + debounce the search box
 *   - count a click via /json/url/{uuid} only when a station is actually played
 * ==========================================================================*/
(function () {
  "use strict";

  /* ---------- Config ---------- */
  // Browsers forbid setting User-Agent via fetch(), so we also pass it as a
  // query param (the API accepts this) and send it where headers are allowed.
  var UA = "WorldRadio/1.0 (ledeuxions.com)";
  // Known-good fallback hosts if the server-list lookup fails.
  var FALLBACK_HOSTS = ["de1.api.radio-browser.info", "de2.api.radio-browser.info", "nl1.api.radio-browser.info"];
  var STATION_LIMIT = 60; // cap per view, ordered by votes

  // Popular genre chips. tag = exact Radio Browser tag; label = EN display.
  var GENRES = [
    { tag: "news", en: "News", ko: "뉴스", icon: "📰" },
    { tag: "pop", en: "Pop", ko: "팝", icon: "🎤" },
    { tag: "rock", en: "Rock", ko: "록", icon: "🎸" },
    { tag: "jazz", en: "Jazz", ko: "재즈", icon: "🎷" },
    { tag: "classical", en: "Classical", ko: "클래식", icon: "🎻" },
    { tag: "lofi", en: "Lo-fi", ko: "로파이", icon: "🌙" },
    { tag: "kpop", en: "K-Pop", ko: "K-팝", icon: "💜" },
    { tag: "electronic", en: "Electronic", ko: "일렉트로닉", icon: "🎛️" },
    { tag: "dance", en: "Dance", ko: "댄스", icon: "🕺" },
    { tag: "hiphop", en: "Hip-Hop", ko: "힙합", icon: "🎧" },
    { tag: "country", en: "Country", ko: "컨트리", icon: "🤠" },
    { tag: "jpop", en: "J-Pop", ko: "J-팝", icon: "🌸" },
    { tag: "talk", en: "Talk", ko: "토크", icon: "🗣️" },
    { tag: "oldies", en: "Oldies", ko: "올디스", icon: "📼" },
    { tag: "ambient", en: "Ambient", ko: "앰비언트", icon: "🌊" }
  ];

  /* ---------- Fallback stations (used only if the API is unreachable) ---------
   * ~10 well-known public stations with direct stream URLs. Clearly flagged
   * in the UI as an offline fallback list. */
  var FALLBACK_STATIONS = [
    { name: "BBC World Service", country: "United Kingdom", countrycode: "GB", tags: "news,talk,english", bitrate: 96, votes: 0, url_resolved: "http://stream.live.vc.bbcmedia.co.uk/bbc_world_service", type: "audio" },
    { name: "NPR Program Stream", country: "United States", countrycode: "US", tags: "news,talk", bitrate: 128, votes: 0, url_resolved: "https://npr-ice.streamguys1.com/live.mp3", type: "audio" },
    { name: "France Inter", country: "France", countrycode: "FR", tags: "news,talk,french", bitrate: 128, votes: 0, url_resolved: "https://icecast.radiofrance.fr/franceinter-midfi.mp3", type: "audio" },
    { name: "FIP", country: "France", countrycode: "FR", tags: "eclectic,jazz,pop", bitrate: 128, votes: 0, url_resolved: "https://icecast.radiofrance.fr/fip-midfi.mp3", type: "audio" },
    { name: "Deutschlandfunk", country: "Germany", countrycode: "DE", tags: "news,talk,german", bitrate: 128, votes: 0, url_resolved: "https://st01.sslstream.dlf.de/dlf/01/128/mp3/stream.mp3", type: "audio" },
    { name: "KEXP 90.3 Seattle", country: "United States", countrycode: "US", tags: "indie,eclectic,rock", bitrate: 128, votes: 0, url_resolved: "https://kexp.streamguys1.com/kexp128.mp3", type: "audio" },
    { name: "WNYC FM", country: "United States", countrycode: "US", tags: "news,talk,public radio", bitrate: 128, votes: 0, url_resolved: "https://fm939.wnyc.org/wnycfm", type: "audio" },
    { name: "Radio Swiss Jazz", country: "Switzerland", countrycode: "CH", tags: "jazz", bitrate: 128, votes: 0, url_resolved: "https://stream.srg-ssr.ch/m/rsj/mp3_128", type: "audio" },
    { name: "Radio Paradise (Main Mix)", country: "United States", countrycode: "US", tags: "eclectic,rock,pop", bitrate: 128, votes: 0, url_resolved: "https://stream.radioparadise.com/mp3-128", type: "audio" },
    { name: "ABC Jazz", country: "Australia", countrycode: "AU", tags: "jazz", bitrate: 96, votes: 0, url_resolved: "https://live-radio01.mediahubaustralia.com/JAZW/mp3/", type: "audio" }
  ];

  /* ---------- i18n ---------- */
  var I18N = {
    en: {
      tagline: "Free live radio from around the world",
      intro: "Browse and listen to free, legal live radio streams worldwide — by country and genre. Pick a station and it plays right here. No sign-up, no apps.",
      searchPlaceholder: "Search by station name, tag or country...",
      allCountries: "🌍 All countries",
      popular: "Popular stations worldwide",
      genre: function (g) { return g + " stations"; },
      inCountry: function (c) { return "Stations in " + c; },
      searchResults: function (q) { return 'Results for "' + q + '"'; },
      favorites: "⭐ Favorites",
      count: function (n) { return n + (n === 1 ? " station" : " stations"); },
      empty: "No stations match. Try another genre, country or search term.",
      emptyFav: "No favorites yet. Tap the ☆ on a station to save it here.",
      loading: "Loading stations…",
      usingServer: function (h) { return "Connected to " + h; },
      apiDown: "Could not reach the Radio Browser directory — showing a small offline fallback list.",
      fallbackBadge: "FALLBACK",
      hls: "HLS",
      favChip: "Favorites",
      votes: "votes",
      playerNote: "This is the station's own public stream from the Radio Browser directory. If it stalls or is silent, the station paused it, changed its URL, or it is unavailable in your region.",
      playerErr: "This stream would not load — the station may be offline, geo-blocked, or served over insecure HTTP that your browser blocked on this HTTPS page.",
      disclaimer: '<strong>Disclaimer:</strong> Station streams come from the <a href="https://www.radio-browser.info" target="_blank" rel="noopener">Radio Browser</a> community directory — an open, crowd-sourced index of publicly available radio streams. We do not host, re-stream, or control any of them. Availability, content, and geo-restrictions are entirely up to each station, so a stream may be offline or blocked in your region at any time. Data source: Radio Browser (radio-browser.info), openly licensed.',
      footer: 'World Radio — free public live radio streams, indexed by the open <a href="https://www.radio-browser.info" target="_blank" rel="noopener">Radio Browser</a> community directory. Not affiliated with any station. All station names and logos belong to their respective owners.'
    },
    ko: {
      tagline: "전 세계 무료 라이브 라디오",
      intro: "전 세계의 무료·합법 라이브 라디오를 나라와 장르별로 듣습니다. 방송국을 고르면 바로 여기서 재생됩니다. 가입도 앱도 필요 없습니다.",
      searchPlaceholder: "방송국 이름·태그·나라로 검색...",
      allCountries: "🌍 전체 국가",
      popular: "전 세계 인기 방송국",
      genre: function (g) { return g + " 방송국"; },
      inCountry: function (c) { return c + " 방송국"; },
      searchResults: function (q) { return '"' + q + '" 검색 결과'; },
      favorites: "⭐ 즐겨찾기",
      count: function (n) { return n + "개 방송국"; },
      empty: "결과가 없습니다. 다른 장르·나라·검색어를 시도해 보세요.",
      emptyFav: "아직 즐겨찾기가 없습니다. 방송국의 ☆ 를 눌러 저장하세요.",
      loading: "방송국 불러오는 중…",
      usingServer: function (h) { return "연결됨: " + h; },
      apiDown: "Radio Browser 디렉터리에 연결하지 못했습니다 — 소규모 오프라인 대체 목록을 보여줍니다.",
      fallbackBadge: "대체목록",
      hls: "HLS",
      favChip: "즐겨찾기",
      votes: "추천",
      playerNote: "Radio Browser 디렉터리에서 가져온 방송국 자체 공개 스트림입니다. 끊기거나 소리가 없으면 방송국이 멈췄거나 주소가 바뀌었거나 지역 제한일 수 있습니다.",
      playerErr: "스트림을 불러오지 못했습니다 — 방송국이 꺼져 있거나, 지역 차단이거나, HTTPS 페이지에서 차단되는 HTTP 주소일 수 있습니다.",
      disclaimer: '<strong>안내:</strong> 방송국 스트림은 <a href="https://www.radio-browser.info" target="_blank" rel="noopener">Radio Browser</a> 커뮤니티 디렉터리(공개 라디오 스트림을 모은 오픈·집단 색인)에서 가져옵니다. 우리는 이 스트림을 직접 호스팅·재송출·통제하지 않습니다. 재생 가능 여부·내용·지역 제한은 전적으로 각 방송국에 달려 있어, 언제든 꺼져 있거나 지역 차단될 수 있습니다. 데이터 출처: Radio Browser (radio-browser.info), 오픈 라이선스.',
      footer: 'World Radio — 오픈 <a href="https://www.radio-browser.info" target="_blank" rel="noopener">Radio Browser</a> 커뮤니티 디렉터리가 색인한 무료 공개 라이브 라디오. 어느 방송국과도 무관합니다. 모든 방송국 이름·로고는 각 소유자에게 있습니다.'
    }
  };

  /* ---------- State ---------- */
  var state = {
    lang: "en",
    mode: "popular",   // popular | genre | country | search | favorites
    genre: null,       // active genre tag
    country: "",       // active country code
    query: "",
    host: null,        // resolved API host
    apiOk: true,
    playingUuid: null
  };
  var cache = {};                 // in-memory response cache (key -> stations[])
  var countriesCache = null;
  var favorites = loadFavorites();
  var hls = null;
  var searchTimer = null;

  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); }

  /* ---------- Country code -> flag emoji ---------- */
  function flag(cc) {
    if (!cc || cc.length !== 2) return "📻";
    var A = 0x1F1E6;
    cc = cc.toUpperCase();
    return String.fromCodePoint(A + cc.charCodeAt(0) - 65, A + cc.charCodeAt(1) - 65);
  }

  /* ---------- Favorites (localStorage) ---------- */
  function loadFavorites() {
    try { return JSON.parse(localStorage.getItem("wr_favorites") || "{}"); }
    catch (e) { return {}; }
  }
  function saveFavorites() {
    try { localStorage.setItem("wr_favorites", JSON.stringify(favorites)); } catch (e) {}
  }
  function isFav(st) { return !!favorites[favKey(st)]; }
  function favKey(st) { return st.stationuuid || ("fb:" + st.name); }
  function toggleFav(st) {
    var k = favKey(st);
    if (favorites[k]) { delete favorites[k]; }
    else {
      favorites[k] = {
        stationuuid: st.stationuuid, name: st.name, country: st.country,
        countrycode: st.countrycode, tags: st.tags, bitrate: st.bitrate,
        votes: st.votes, url_resolved: st.url_resolved || st.url, type: st.type || ""
      };
    }
    saveFavorites();
  }

  /* ---------- API helpers ---------- */
  function apiUrl(path) {
    var host = state.host || FALLBACK_HOSTS[0];
    var sep = path.indexOf("?") > -1 ? "&" : "?";
    return "https://" + host + path + sep + "limit=" + STATION_LIMIT +
           "&hidebroken=true&order=votes&reverse=true";
  }

  // Resolve a working mirror; prefer the DNS-balanced "all" list, else fallback.
  function resolveHost() {
    return fetch("https://all.api.radio-browser.info/json/servers", {
      headers: { "Accept": "application/json" }
    })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(); })
      .then(function (list) {
        if (list && list.length) {
          var pick = list[Math.floor(Math.random() * list.length)];
          state.host = pick.name;
        } else { state.host = FALLBACK_HOSTS[0]; }
      })
      .catch(function () { state.host = FALLBACK_HOSTS[0]; });
  }

  // Cached fetch of a station list. Returns Promise<stations[]>.
  function fetchStations(path) {
    if (cache[path]) return Promise.resolve(cache[path]);
    var url = apiUrl(path) + "&UA=" + encodeURIComponent(UA);
    return fetch(url, { headers: { "Accept": "application/json" } })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(new Error("HTTP " + r.status)); })
      .then(function (arr) {
        var list = (arr || []).map(normalize).filter(function (s) { return s.url_resolved; });
        cache[path] = list;
        state.apiOk = true;
        return list;
      });
  }

  function normalize(s) {
    var url = s.url_resolved || s.url || "";
    return {
      stationuuid: s.stationuuid,
      name: (s.name || "Unknown").trim(),
      country: s.country || "",
      countrycode: s.countrycode || "",
      tags: s.tags || "",
      bitrate: s.bitrate || 0,
      votes: s.votes || 0,
      url_resolved: url,
      type: /\.m3u8(\?|$)/i.test(url) || /hls/i.test(s.hls ? "hls" : "") ? "hls" : (s.hls === 1 ? "hls" : "audio")
    };
  }

  // Click counter — ping on actual play (respectful, one call per play).
  function countClick(uuid) {
    if (!uuid || !state.host) return;
    fetch("https://" + state.host + "/json/url/" + encodeURIComponent(uuid), {
      headers: { "Accept": "application/json" }
    }).catch(function () {});
  }

  /* ---------- Countries dropdown ---------- */
  function loadCountries() {
    var sel = $("country-select");
    function fillFallback() {
      var common = [["US","United States"],["GB","United Kingdom"],["FR","France"],["DE","Germany"],["JP","Japan"],["KR","South Korea"],["IT","Italy"],["ES","Spain"],["CA","Canada"],["AU","Australia"],["BR","Brazil"],["IN","India"],["MX","Mexico"],["NL","Netherlands"],["RU","Russia"]];
      renderCountryOptions(common.map(function (c) { return { code: c[0], name: c[1] }; }));
    }
    if (countriesCache) { renderCountryOptions(countriesCache); return; }
    fetch("https://" + (state.host || FALLBACK_HOSTS[0]) + "/json/countries?hidebroken=true", {
      headers: { "Accept": "application/json" }
    })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(); })
      .then(function (list) {
        var out = (list || [])
          .filter(function (c) { return c.iso_3166_1 && c.name && c.stationcount > 2; })
          .map(function (c) { return { code: c.iso_3166_1, name: c.name, n: c.stationcount }; })
          .sort(function (a, b) { return a.name.localeCompare(b.name); });
        countriesCache = out;
        renderCountryOptions(out);
      })
      .catch(fillFallback);
  }

  function renderCountryOptions(list) {
    var t = I18N[state.lang];
    var sel = $("country-select");
    sel.innerHTML = "";
    var opt0 = document.createElement("option");
    opt0.value = ""; opt0.textContent = t.allCountries;
    sel.appendChild(opt0);
    list.forEach(function (c) {
      var o = document.createElement("option");
      o.value = c.code;
      o.textContent = flag(c.code) + " " + c.name + (c.n ? " (" + c.n + ")" : "");
      sel.appendChild(o);
    });
    sel.value = state.country;
  }

  /* ---------- Data loading per mode ---------- */
  function loadCurrentView() {
    setStatus(I18N[state.lang].loading, false);

    if (state.mode === "favorites") { renderFavorites(); return; }

    if (!state.apiOk) { renderStations(FALLBACK_STATIONS, true); return; }

    var path;
    if (state.mode === "genre" && state.genre) {
      path = "/json/stations/bytagexact/" + encodeURIComponent(state.genre);
    } else if (state.mode === "country" && state.country) {
      path = "/json/stations/bycountrycodeexact/" + encodeURIComponent(state.country);
    } else if (state.mode === "search" && state.query) {
      path = "/json/stations/search?name=" + encodeURIComponent(state.query);
    } else {
      path = "/json/stations/topvote"; // default popular view
    }

    fetchStations(path)
      .then(function (list) {
        setStatus(I18N[state.lang].usingServer(state.host), false);
        renderStations(list, false);
      })
      .catch(function () {
        state.apiOk = false;
        setStatus(I18N[state.lang].apiDown, true);
        renderStations(FALLBACK_STATIONS, true);
      });
  }

  function setStatus(msg, isError) {
    var el = $("status-bar");
    el.textContent = msg;
    el.classList.toggle("is-error", !!isError);
  }

  /* ---------- Rendering ---------- */
  function headingText() {
    var t = I18N[state.lang];
    if (state.mode === "favorites") return t.favorites;
    if (state.mode === "search") return t.searchResults(state.query);
    if (state.mode === "genre") {
      var g = GENRES.filter(function (x) { return x.tag === state.genre; })[0];
      return t.genre(g ? g[state.lang] : state.genre);
    }
    if (state.mode === "country") {
      var opt = $("country-select");
      var label = opt.options[opt.selectedIndex] ? opt.options[opt.selectedIndex].textContent.replace(/\s*\(\d+\)\s*$/, "") : state.country;
      return t.inCountry(label);
    }
    return t.popular;
  }

  function renderFavorites() {
    var list = Object.keys(favorites).map(function (k) { return favorites[k]; });
    list.sort(function (a, b) { return (b.votes || 0) - (a.votes || 0); });
    renderStations(list, false, true);
  }

  function renderStations(list, isFallback, isFavView) {
    var t = I18N[state.lang];
    $("section-heading").innerHTML = esc(headingText()) +
      " <span class='count'>" + esc(t.count(list.length)) + "</span>";

    var grid = $("station-grid");
    grid.innerHTML = "";
    var empty = $("results-empty");

    if (!list.length) {
      empty.hidden = false;
      empty.textContent = isFavView ? t.emptyFav : t.empty;
      return;
    }
    empty.hidden = true;

    list.forEach(function (st) {
      grid.appendChild(buildCard(st, isFallback));
    });
  }

  function buildCard(st, isFallback) {
    var t = I18N[state.lang];
    var card = document.createElement("div");
    card.className = "card" + (state.playingUuid && favKey(st) === state.playingUuid ? " is-playing" : "");

    // Badges: bitrate, HLS marker, fallback marker (shape+text, not color-only)
    var badges = "";
    if (st.bitrate) badges += "<span class='card-bitrate'>" + esc(st.bitrate) + "k</span>";
    if ((st.type || "") === "hls") badges += "<span class='card-hls'>▶ " + esc(t.hls) + "</span>";
    if (isFallback) badges += "<span class='card-fallback'>⚠ " + esc(t.fallbackBadge) + "</span>";

    var tags = (st.tags || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 3);
    var tagHtml = tags.map(function (x) { return "<span class='card-tag'>" + esc(x) + "</span>"; }).join("");

    var votesHtml = (st.votes != null && !isFallback)
      ? "<span class='card-votes' title='" + esc(t.votes) + "'>▲ " + esc(formatVotes(st.votes)) + "</span>" : "";

    card.innerHTML =
      "<button class='fav-star" + (isFav(st) ? " is-fav" : "") + "' type='button' aria-label='Favorite' aria-pressed='" + isFav(st) + "'>" + (isFav(st) ? "★" : "☆") + "</button>" +
      "<div class='card-top'><span class='card-flag'>" + flag(st.countrycode) + "</span>" +
      "<span class='card-badges'>" + badges + "</span></div>" +
      "<div class='card-name'>" + esc(st.name) + "</div>" +
      "<div class='card-sub'><span>" + esc(st.country || "—") + "</span>" +
      (votesHtml ? "<span class='dot'>·</span>" + votesHtml : "") + "</div>" +
      (tagHtml ? "<div class='card-tags'>" + tagHtml + "</div>" : "");

    st._cardEl = card;
    // Play on card click (but not when the star is clicked)
    card.addEventListener("click", function (e) {
      if (e.target.closest(".fav-star")) return;
      play(st);
    });
    var star = card.querySelector(".fav-star");
    star.addEventListener("click", function (e) {
      e.stopPropagation();
      toggleFav(st);
      var now = isFav(st);
      star.classList.toggle("is-fav", now);
      star.textContent = now ? "★" : "☆";
      star.setAttribute("aria-pressed", now);
      if (state.mode === "favorites") renderFavorites();
    });
    return card;
  }

  function formatVotes(v) {
    v = v || 0;
    if (v >= 1000) return (v / 1000).toFixed(v >= 10000 ? 0 : 1) + "k";
    return String(v);
  }

  /* ---------- Player (one stream at a time) ---------- */
  function stopHls() { if (hls) { try { hls.destroy(); } catch (e) {} hls = null; } }

  function play(st) {
    var t = I18N[state.lang];
    var audio = $("audio");
    stopHls();
    audio.pause();
    audio.removeAttribute("src");

    var url = st.url_resolved || st.url;
    state.playingUuid = favKey(st);

    if ((st.type || "") === "hls" && !audio.canPlayType("application/vnd.apple.mpegurl") && window.Hls && window.Hls.isSupported()) {
      hls = new window.Hls();
      hls.loadSource(url);
      hls.attachMedia(audio);
      hls.on(window.Hls.Events.MANIFEST_PARSED, function () { audio.play().catch(function () {}); });
      hls.on(window.Hls.Events.ERROR, function (ev, data) { if (data && data.fatal) setPlayerError(); });
    } else {
      audio.src = url;
      audio.play().catch(function () {/* user gesture already given via click */});
    }

    // click-count once per play
    if (st.stationuuid) countClick(st.stationuuid);

    $("player-flag").textContent = flag(st.countrycode);
    $("player-name").textContent = st.name;
    $("player-name").title = st.name;
    var sub = [st.country, st.bitrate ? st.bitrate + "kbps" : "", (st.tags || "").split(",")[0]].filter(Boolean).join(" · ");
    $("player-sub").textContent = sub;
    var note = $("player-note");
    note.textContent = t.playerNote;
    note.classList.remove("is-error");
    $("player-bar").hidden = false;
    document.body.style.paddingBottom = "130px";
    setPlayBtn(true);

    // highlight the card now playing
    var cards = document.querySelectorAll("#station-grid .card");
    cards.forEach(function (c) { c.classList.remove("is-playing"); });
    if (st._cardEl) st._cardEl.classList.add("is-playing");
  }

  function setPlayerError() {
    var note = $("player-note");
    note.textContent = I18N[state.lang].playerErr;
    note.classList.add("is-error");
    setPlayBtn(false);
  }

  function setPlayBtn(isPlaying) { $("play-toggle").textContent = isPlaying ? "⏸" : "▶"; }

  function togglePlay() {
    var audio = $("audio");
    if (audio.paused) { audio.play().catch(function () {}); setPlayBtn(true); }
    else { audio.pause(); setPlayBtn(false); }
  }

  function closePlayer() {
    var audio = $("audio");
    stopHls();
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
    state.playingUuid = null;
    $("player-bar").hidden = true;
    document.body.style.paddingBottom = "";
  }

  /* ---------- Genre chips ---------- */
  function renderGenreChips() {
    var t = I18N[state.lang];
    var box = $("genre-filters");
    box.innerHTML = "";

    // Favorites chip first
    var favBtn = document.createElement("button");
    favBtn.type = "button";
    favBtn.className = "genre-btn fav-chip" + (state.mode === "favorites" ? " is-active" : "");
    favBtn.textContent = "⭐ " + t.favChip;
    favBtn.setAttribute("aria-pressed", state.mode === "favorites");
    favBtn.addEventListener("click", function () {
      state.mode = "favorites"; state.genre = null;
      refreshChipStates(); renderFavorites();
    });
    box.appendChild(favBtn);

    GENRES.forEach(function (g) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "genre-btn" + (state.mode === "genre" && state.genre === g.tag ? " is-active" : "");
      b.textContent = g.icon + " " + g[state.lang];
      b.setAttribute("aria-pressed", state.mode === "genre" && state.genre === g.tag);
      b.addEventListener("click", function () {
        state.mode = "genre"; state.genre = g.tag; state.query = ""; state.country = "";
        $("search").value = ""; $("country-select").value = "";
        refreshChipStates(); loadCurrentView();
      });
      box.appendChild(b);
    });
  }

  function refreshChipStates() {
    var btns = $("genre-filters").querySelectorAll(".genre-btn");
    btns.forEach(function (b) { b.classList.remove("is-active"); b.setAttribute("aria-pressed", "false"); });
    renderGenreChips();
  }

  /* ---------- Language ---------- */
  function applyLang() {
    var t = I18N[state.lang];
    document.documentElement.lang = state.lang;
    $("tagline").textContent = t.tagline;
    $("intro-text").textContent = t.intro;
    $("search").placeholder = t.searchPlaceholder;
    $("disclaimer").innerHTML = t.disclaimer;
    $("footer-text").innerHTML = t.footer;
    $("lang-en").classList.toggle("is-active", state.lang === "en");
    $("lang-ko").classList.toggle("is-active", state.lang === "ko");
    $("lang-en").setAttribute("aria-pressed", state.lang === "en");
    $("lang-ko").setAttribute("aria-pressed", state.lang === "ko");
    renderGenreChips();
    renderCountryOptions(countriesCache || []);
    loadCurrentView();
  }

  function setLang(lang) { state.lang = lang; applyLang(); }

  /* ---------- Init ---------- */
  function init() {
    $("lang-en").addEventListener("click", function () { setLang("en"); });
    $("lang-ko").addEventListener("click", function () { setLang("ko"); });
    $("play-toggle").addEventListener("click", togglePlay);
    $("player-close").addEventListener("click", closePlayer);
    $("volume").addEventListener("input", function (e) { $("audio").volume = parseFloat(e.target.value); });
    $("audio").volume = parseFloat($("volume").value);
    $("audio").addEventListener("playing", function () { setPlayBtn(true); });
    $("audio").addEventListener("pause", function () { setPlayBtn(false); });
    $("audio").addEventListener("error", setPlayerError);

    // Debounced search (400ms)
    $("search").addEventListener("input", function (e) {
      var q = e.target.value.trim();
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        state.query = q;
        if (q) { state.mode = "search"; state.genre = null; state.country = ""; $("country-select").value = ""; }
        else { state.mode = "popular"; }
        refreshChipStates();
        loadCurrentView();
      }, 400);
    });

    $("country-select").addEventListener("change", function (e) {
      state.country = e.target.value;
      if (state.country) { state.mode = "country"; state.genre = null; state.query = ""; $("search").value = ""; }
      else { state.mode = "popular"; }
      refreshChipStates();
      loadCurrentView();
    });

    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closePlayer(); });

    renderGenreChips();
    // Resolve host, then load countries + default popular view.
    resolveHost().then(function () {
      loadCountries();
      loadCurrentView();
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
