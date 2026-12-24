window.TvpWithSessionId = function (url) {
  var sid = window.TVP_REPORT_SID;
  if (typeof sid !== 'string' || !/^[0-9a-z]{8,24}$/.test(sid)) {
    // TVP_SID_FALLBACK_V1(2026-11-05): p2p-report.js 가 막히거나 실패해도(광고 차단 등) 같은 형식으로 직접 만든다.
    // 원본은 sid 없는 c.html·키 요청을 플레이어 밖 도구로 본다(트래픽가드 sid 기준)
    sid = (Date.now().toString(36) + Math.random().toString(36).slice(2, 14)).slice(0, 24);
    window.TVP_REPORT_SID = sid;
  }
  if (typeof url !== 'string' || /[?&]sid=/.test(url)) return url;
  if (!/\/v\/key7\?/.test(url) && !/\/c\.html(?:\?|$)/.test(url)) return url;
  return url + (url.indexOf('?') < 0 ? '?' : '&') + 'sid=' + sid;
};
/* TVP_AIRPLAY_FALLBACK_V1: a receiver needs an HTTP HLS source, not an MSE blob. */
(function (root) {
  'use strict';

  function create(video, authorize, isCurrent) {
    var generation = 0, fallback = null, readyUrl = '', sourceChildren = false, preparing = false;
    function supported() {
      return typeof video.webkitShowPlaybackTargetPicker === 'function'
        && !!video.canPlayType('application/vnd.apple.mpegurl');
    }
    function reset() {
      generation++;
      readyUrl = '';
      preparing = false;
      sourceChildren = false;
      if (fallback && fallback.parentNode) fallback.parentNode.removeChild(fallback);
      fallback = null;
    }
    function attach(instance, source, refresh, legacyRegister) {
      reset();
      if (!supported()) return Promise.resolve(false);
      preparing = true;
      var gen = generation, snapshot = Object.assign({}, source);
      function stale() { return gen !== generation || !isCurrent(instance, snapshot); }
      function guardedRefresh(episode) {
        if (stale()) return Promise.reject(new Error('airplay_source_stale'));
        return refresh(episode);
      }
      var pending;
      try {
        pending = snapshot.pathType === 'e'
          ? authorize(snapshot, guardedRefresh)
          : Promise.resolve(snapshot.mode === 'direct' ? legacyRegister() : null).then(function () {
              return snapshot.src;
            });
      } catch (e) { pending = Promise.reject(e); }
      return Promise.resolve(pending).then(function (url) {
        if (stale()) return false;
        preparing = false;
        var origin = 'https://' + snapshot.host;
        if (snapshot.pathType === 'e') {
          if (typeof url !== 'string' || url.indexOf(origin + '/v/e/' + snapshot.contentId + '/c.html?cast=p1.') !== 0) return false;
          if (snapshot.mode === 'relay') url = '/player-stream/' + snapshot.host + url.slice(origin.length);
        } else if (url !== snapshot.src) return false;
        if (typeof url !== 'string' || !/^(https:\/\/|\/player-stream\/)/.test(url)) return false;
        // hls.js 1.6 uses source children for MMS, and resets disableRemotePlayback
        // during attachMedia. Install the alternative AFTER that attachment.
        sourceChildren = !video.getAttribute('src') && !!video.querySelector('source');
        fallback = video.ownerDocument.createElement('source');
        fallback.type = 'application/vnd.apple.mpegurl';
        fallback.src = window.TvpWithSessionId(url);
        video.appendChild(fallback);
        readyUrl = url;
        video.disableRemotePlayback = false;
        return true;
      }, function () { if (gen === generation) preparing = false; return false; });
    }
    return { attach: attach, reset: reset, supported: supported,
      url: function () { return readyUrl; }, sourceChildren: function () { return sourceChildren; },
      pending: function () { return preparing; } };
  }

  var api = { create: create };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TvpAirPlayFallback = api;
})(typeof window !== 'undefined' ? window : globalThis);

/* TVP_CAST_SENDER_V1: register a fresh, content-scoped grant before Cast LOAD. */
(function (root) {
  'use strict';

  function failure(code) {
    var error = new Error('cast_authorization_failed');
    error.code = code || 0;
    return error;
  }

  function request(fetcher, url, options) {
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer;
    if (controller) options.signal = controller.signal;
    return Promise.race([
      Promise.resolve().then(function () { return fetcher(url, options); }).then(function (response) {
        if (!response.ok) throw failure(response.status);
        return response.json();
      }),
      new Promise(function (resolve, reject) {
        timer = setTimeout(function () {
          if (controller) controller.abort();
          reject(failure(408));
        }, 8000);
      })
    ]).then(function (value) { clearTimeout(timer); return value; }, function (error) {
      clearTimeout(timer);
      throw failure(error && error.code);
    });
  }

  function issue(source, fetcher) {
    return request(fetcher, '/player/api/cast.php', {
      method: 'POST', cache: 'no-store', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-Player-Cast': '1' },
      body: JSON.stringify({ id: String(source.id || '') })
    });
  }

  function register(ticket, source, fetcher) {
    var expected = 'https://' + source.host;
    if (!ticket || ticket.version !== 1 || String(ticket.server) !== String(source.server)
        || ticket.contentId !== source.contentId || ticket.origin !== expected
        || ticket.registerUrl !== expected + '/v/cast-register'
        || !/^every[1-9]\.poorcdn\.com$/.test(source.host || '')
        || typeof ticket.grant !== 'string' || ticket.grant.length > 384 || ticket.grant.indexOf('r1.') !== 0) {
      return Promise.reject(failure(502));
    }
    return request(fetcher, ticket.registerUrl, {
      method: 'POST', mode: 'cors', cache: 'no-store', credentials: 'omit',
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cast_grant: ticket.grant })
    }).then(function (receipt) {
      if (!receipt || receipt.ok !== true || receipt.contentId !== source.contentId
          || typeof receipt.token !== 'string' || receipt.token.length > 384
          || !/^p1\.[A-Za-z0-9_.-]+$/.test(receipt.token)) throw failure(502);
      return expected + '/v/e/' + source.contentId + '/c.html?cast=' + encodeURIComponent(receipt.token);
    });
  }

  function prepare(source, refresh, fetcher) {
    // Snapshot the episode: an in-flight request must never cast the next episode by accident.
    var original = Object.assign({}, source);
    fetcher = fetcher || root.fetch.bind(root);
    if (original.pathType !== 'e') return Promise.reject(failure(422));
    function finish(ticket, current) { return register(ticket, current, fetcher); }
    return issue(original, fetcher).then(function (ticket) { return finish(ticket, original); }, function (error) {
      if (![403, 404, 410].includes(error.code) || typeof refresh !== 'function') throw error;
      return refresh({ idx: String(original.idx), title: original.title || '', url: '', castRefresh: true }).then(function (fresh) {
        var current = fresh && fresh.config;
        if (!current || !current.id || current.pathType !== 'e'
            || String(current.idx) !== String(original.idx) || current.contentId !== original.contentId) {
          throw failure(410);
        }
        return issue(current, fetcher).then(function (ticket) { return finish(ticket, current); });
      });
    });
  }

  var api = { prepare: prepare };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TvpCastAuth = api;
})(typeof window !== 'undefined' ? window : globalThis);

/*!
 * TVWiki HLS Player (2026-09-24 재구현)
 * - relay 모드(every1~8): /player-stream/ 매니페스트·키·c1~c8 조각 중계
 * - direct 모드(every1~8): everyN.poorcdn.com 직접, key7?mode=obfuscated JSON 을 Level7 역연산으로 복호화
 * - P2P: Novage p2p-media-loader hls.js 믹스인. 세그먼트(AES-128 암호문)만 피어끼리 공유, 키는 각자 key7 로 받음
 */
(function () {
  'use strict';

  var cfg = window.TVP_CONFIG;
  var root = document.getElementById('tvp');
  var video = document.getElementById('tvp-video');
  if (!cfg || !root || !video) return;

  var BEACON_URL = '/player/api/beacon.php';
  var SOURCE_URL = '/player/api/source.php?id=' + encodeURIComponent(cfg.id);
  var HLS_CDN = 'https://cdn.jsdelivr.net/npm/hls.js@1.6.15/dist/hls.min.js';
  var SEEK_STEP = 10;
  // 빈 응답이나 CDN 오류 HTML은 세그먼트로 쓰거나 피어에게 공유하지 않는다.
  var MIN_MEDIA_SEGMENT_BYTES = 1024;
  var IDLE_MS = 3000;
  /* 재생 전 배너(cfg.banner, 관리자 '플레이어(공통)'): 같은 브라우저에서 4시간에 한 번, 3초 뒤 닫고 재생 */
  var BANNER_KEY = 'tvp:banner:last';
  var BANNER_INTERVAL_MS = 4 * 60 * 60 * 1000;
  var BANNER_LOCK_SEC = 3;
  var bannerOpen = false;

  /* WebTorrent 호환 시그널링 트래커 (Novage P2P Media Loader) */
  // 2026-10-24 형님 지시: t.peertrk.com 을 버리고 우리 트래커(BunnyFrame P2P, 헬싱키 bf-tracker)를 1순위로.
  // 구버전(/home/bunny/index.php)과 같은 목록. 우리 트래커 장애 때만 공개 트래커로 이어진다.
  var P2P_TRACKERS = ['wss://tracker.bunny-frame.online/ws', 'wss://tracker.openwebtorrent.com'];

  var ua = navigator.userAgent;
  var isIOS = /iP(hone|od|ad)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isMobile = isIOS || /Android|Mobi/i.test(ua);
  var storageKey = 'tvp:pos:' + (cfg.idx || cfg.contentId);

  /* ------------------------------------------------------------------
   * Level7 키 복호화: hls_key_v7.lua obfuscate_key_ultimate() 의 역연산
   * ------------------------------------------------------------------ */
  function b64u(s) {
    s = String(s).replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function decodeL7(j) {
    var L = {};
    j.layers.forEach(function (l) { L[l.name] = l; });
    // 7단계: 최종 XOR (패딩은 segment_lengths 합으로 잘라냄)
    var data = b64u(j.encrypted_key), mask = b64u(L.final_encrypt.xor_mask), lens = L.decoy_shuffle.segment_lengths;
    var total = 0, i, k;
    lens.forEach(function (n) { total += n; });
    var comb = new Uint8Array(total);
    for (i = 0; i < total; i++) comb[i] = data[i] ^ mask[i % mask.length];
    // 6단계: 가짜 세그먼트 제거
    var fin = [], off = 0;
    lens.forEach(function (n) { fin.push(comb.subarray(off, off + n)); off += n; });
    var chained = L.decoy_shuffle.real_positions.map(function (p) { return fin[p]; });
    // 5단계: XOR 체인
    var prev = b64u(L.xor_chain.init_key), noisy = [];
    chained.forEach(function (c) {
      var n = new Uint8Array(c.length);
      for (var x = 0; x < c.length; x++) n[x] = c[x] ^ prev[x % prev.length];
      noisy.push(n);
      prev = c.subarray(0, Math.min(4, c.length));
    });
    // 4단계: 노이즈 제거 + 순열 복원
    var p1 = L.segment_noise.perm, l3 = new Uint8Array(16);
    for (i = 0; i < 16; i++) l3[p1[i]] = noisy[i][0];
    // 3단계: 비트 로테이션 복원
    var rots = L.bit_rotate.rotations, l2 = new Uint8Array(16);
    for (i = 0; i < 16; i++) {
      var r = rots[i % rots.length] % 8, b = l3[i];
      l2[i] = ((b >>> r) | (b << (8 - r))) & 255;
    }
    // 2단계: 역 S-Box
    var inv = b64u(L.sbox.inverse_sbox), l1 = new Uint8Array(16);
    for (i = 0; i < 16; i++) l1[i] = inv[l2[i]];
    // 1단계: 비트 인터리빙 복원
    var perm = L.bit_interleave.perm, bits = new Array(128);
    for (i = 0; i < 128; i++) bits[perm[i]] = (l1[i >> 3] >> (7 - (i & 7))) & 1;
    var key = new Uint8Array(16);
    for (i = 0; i < 16; i++) {
      var v = 0;
      for (k = 0; k < 8; k++) v = (v << 1) | bits[i * 8 + k];
      key[i] = v;
    }
    return key;
  }

  function bytesToText(u8) {
    if (window.TextDecoder) return new TextDecoder().decode(u8);
    var s = '';
    for (var i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
    return s;
  }

  function toKeyBuffer(data) {
    var u8 = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data.buffer || data);
    if (u8.length === 16) return u8.buffer.byteLength === 16 ? u8.buffer : u8.slice().buffer;
    var j = JSON.parse(bytesToText(u8));
    if (!j || !j.encrypted_key || !j.layers) throw new Error('unexpected key response');
    return decodeL7(j).buffer;
  }

  function isKeyUrl(url) { return /\/v\/key7\?/.test(url); }

  function validateMediaSegment(url, byteRange, data) {
    if (!data) return false;
    var view;
    try {
      view = data instanceof Uint8Array ? data : new Uint8Array(data);
    } catch (e) {
      return false;
    }
    if (view.byteLength < MIN_MEDIA_SEGMENT_BYTES) return false;
    // CDN 차단 HTML이 200으로 내려오는 경우도 세그먼트로 저장하지 않는다.
    if (view[0] === 0x3c && (view[1] === 0x21 || view[1] === 0x68 || view[1] === 0x48 || view[1] === 0x3f)) return false;
    return true;
  }

  // 중계 매니페스트의 조각은 cN.* 호스트로 절대 URL이 내려온다.
  // 브라우저 직결은 WAF에 막힐 수 있으므로, 중계 모드에서만 이 서버의
  // allowlist 프록시로 바꾼다. 원본 URL은 그대로 두어 P2P의 조각 식별자는
  // 모든 시청자 사이에서 같게 유지한다.
  function relayMediaUrl(url) {
    if (cfg.mode !== 'relay') return url;
    var parsed;
    try { parsed = new URL(String(url), window.location.href); } catch (e) { return url; }
    if (!/^c[1-8]\./i.test(parsed.hostname) || !/^\/v\//i.test(parsed.pathname)) return url;
    return '/player-stream/' + parsed.hostname + parsed.pathname + parsed.search;
  }

  /* 키는 hls.js 기본 loader, 세그먼트는 P2P fLoader가 담당하도록 분리 */
  function makeLoader(Hls) {
    var Base = Hls.DefaultConfig.loader;
    return class TvpLoader extends Base {
      load(context, config, callbacks) {
        if (context && context.url) context.url = window.TvpWithSessionId(String(context.url || ''));
        var mediaUrl = String(context && context.url || '');
        var isMediaSegment = /\.(?:gif|ts|m4s|mp4)(?:[?#]|$)/i.test(mediaUrl) && !isKeyUrl(mediaUrl);
        var requestContext = context;
        var proxiedUrl = isMediaSegment ? relayMediaUrl(mediaUrl) : mediaUrl;
        if (requestContext && proxiedUrl !== mediaUrl) {
          requestContext = Object.assign({}, requestContext, { url: proxiedUrl });
        }
        if (isKeyUrl(mediaUrl)) {
          if (cfg.mode === 'direct' && context.url.indexOf('mode=obfuscated') < 0) {
            context.url += (context.url.indexOf('?') < 0 ? '?' : '&') + 'mode=obfuscated';
          }
          var orig = callbacks;
          callbacks = {
            onSuccess: function (response, stats, ctx, net) {
              try {
                response.data = toKeyBuffer(response.data);
              } catch (e) {
                orig.onError({ code: 0, text: 'key decode: ' + e.message }, ctx, net, stats);
                return;
              }
              orig.onSuccess(response, stats, ctx, net);
            },
            onError: orig.onError,
            onTimeout: orig.onTimeout,
            onAbort: orig.onAbort,
            onProgress: orig.onProgress
          };
        }
        if (isMediaSegment) {
          var segmentOrig = callbacks;
          callbacks = {
            onSuccess: function (response, stats, ctx, net) {
              if (!validateMediaSegment(mediaUrl, null, response && response.data)) {
                if (segmentOrig.onError) segmentOrig.onError({ code: 0, text: 'segment response too small or invalid' }, ctx, net, stats);
                return;
              }
              segmentOrig.onSuccess(response, stats, ctx, net);
            },
            onError: segmentOrig.onError,
            onTimeout: segmentOrig.onTimeout,
            onAbort: segmentOrig.onAbort,
            onProgress: segmentOrig.onProgress
          };
        }
        super.load(requestContext, config, callbacks);
      }
    };
  }

  /* ------------------------------------------------------------------
   * 집계 비콘
   * ------------------------------------------------------------------ */
  var startedAt = Date.now();
  var sentOk = false;
  var engine = '';

  function beacon(ev, det, code, url, extra) {
    var body = {
      ev: ev, s: cfg.server, mode: cfg.mode, pt: cfg.pathType, eng: engine,
      det: det || '', code: code || 0, url: url ? String(url).replace(/\?.*$/, '') : ''
    };
    if (extra) for (var k in extra) body[k] = extra[k];
    var payload = JSON.stringify(body);
    try {
      if (navigator.sendBeacon && navigator.sendBeacon(BEACON_URL, new Blob([payload], { type: 'text/plain' }))) return;
    } catch (e) { /* 무시 */ }
    try { fetch(BEACON_URL, { method: 'POST', body: payload, keepalive: true, headers: { 'Content-Type': 'text/plain' } }); } catch (e) { /* 무시 */ }
  }

  function postParent(message) {
    try { if (window.parent !== window) window.parent.postMessage(message, '*'); } catch (e) { /* 무시 */ }
  }
  function notifyParent(type, extra) {
    var message = { source: 'tvp', type: type, idx: cfg.idx };
    if (extra) for (var key in extra) message[key] = extra[key];
    postParent(message);
  }

  /* ------------------------------------------------------------------
   * P2P (Novage p2p-media-loader)
   * ------------------------------------------------------------------ */
  var P2PEngine = (window.p2pml && window.p2pml.hlsjs && window.p2pml.hlsjs.HlsJsP2PEngine) || null;
  var p2pOk = !!(P2PEngine && window.RTCPeerConnection && window.WebSocket);
  var HlsWithP2P = null;
  var p2pStat = { http: 0, p2p: 0, up: 0, peers: 0, peerConnects: 0, peerErrors: 0, trackerErrors: 0 };
  var p2pSessionActive = false;
  var p2pReported = false;

  function p2pStats() {
    var downloaded = p2pStat.http + p2pStat.p2p;
    var ratio = downloaded > 0 ? (p2pStat.p2p / downloaded) * 100 : 0;
    return {
      httpBytes: p2pStat.http,
      p2pBytes: p2pStat.p2p,
      uploadedBytes: p2pStat.up,
      peers: p2pStat.peers,
      peerConnects: p2pStat.peerConnects,
      peerErrors: p2pStat.peerErrors,
      trackerErrors: p2pStat.trackerErrors,
      active: p2pSessionActive,
      downloadedBytes: downloaded,
      p2pSharePercent: Number(ratio.toFixed(2)),
      httpSavedBytes: p2pStat.p2p
    };
  }
  function p2pMB(bytes) { return Number((bytes / 1048576).toFixed(2)); }
  function logP2PStats() {
    if (!p2pOk) return;
    var s = p2pStats();
    var row = {
      'HTTP 다운로드(MB)': p2pMB(s.httpBytes),
      'P2P 다운로드(MB)': p2pMB(s.p2pBytes),
      '업로드(MB)': p2pMB(s.uploadedBytes),
      '전체 다운로드(MB)': p2pMB(s.downloadedBytes),
      'P2P 분담률(%)': s.p2pSharePercent,
      '현재 연결된 피어': s.peers,
      '피어 연결 이벤트': s.peerConnects,
      '피어 연결 실패': s.peerErrors,
      '트래커 오류': s.trackerErrors,
      '현재 P2P 사용': s.active
    };
    try {
      console.info('[P2P] HTTP 대비 P2P 효율', row);
      if (console.table) console.table([row]);
    } catch (e) { /* 무시 */ }
  }
  // 2026-10-26 조각 받는 시간 시험 측정(형님 지시 "테스트로 해봐"): 클플이 가끔 수십 초 멎는 것을 서버에서 보려고
  // 엔진 조각 이벤트(시작·완료·실패·중단)로 출처별 시도 시간을 잰다. 출처는 CDN 도메인, P2P 는 'p2p'.
  // 출처마다 [받음, 3초↑, 10초↑, 무응답 끊김, 그 밖의 실패, 중단, 최대 ms, 받은 ms 합, 받은 KB, 5초↑] 를 모아
  // p2p-report.js 가 30초 리포트(cs)에 붙인다. 세션 10%만. 재생·CDN 전환에는 관여하지 않는다.
  var SEG_SAMPLE = 0.1;
  var segOn = Math.random() < SEG_SAMPLE;
  var segStarts = {};
  var segAgg = {};
  var segHosts = 0;
  function segSource(params) {
    if (params.downloadSource === 'p2p') return 'p2p';
    // 중계 모드는 실제 요청이 플레이어 서버(/player-stream/…)로 가므로 그 호스트로 센다(CDN 도메인 몫과 섞이지 않게)
    try { return new URL(relayMediaUrl(params.segment.url), window.location.href).hostname; } catch (e) { return ''; }
  }
  function segAttemptStart(params) {
    // 화면이 숨겨진 동안(앱 전환 등)은 페이지가 멈춰 시간이 부풀므로 재지 않는다
    if (!params || !params.segment || document.hidden) return;
    segStarts[params.segment.runtimeId + '|' + params.downloadSource] = performance.now();
  }
  // kind: 0 받음, 1 실패, 2 중단
  function segAttemptEnd(params, kind) {
    if (!params || !params.segment) return;
    var id = params.segment.runtimeId + '|' + params.downloadSource;
    var t0 = segStarts[id];
    if (t0 === undefined) return;
    delete segStarts[id];
    var src = segSource(params);
    if (!src) return;
    var row = segAgg[src];
    if (!row) {
      if (segHosts >= 16) return;
      // 5초↑ 는 대시보드 '조각 속도' 화면용으로 나중에 더해 맨 뒤(10번째)에 둔다(수집기가 9칸 예전 형식도 받음)
      row = segAgg[src] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      segHosts++;
    }
    var ms = Math.round(performance.now() - t0);
    if (kind === 0) {
      row[0]++;
      if (ms >= 3000) row[1]++;
      if (ms >= 5000) row[9]++;
      if (ms >= 10000) row[2]++;
      row[7] += ms;
      row[8] += Math.round((params.bytesLength || 0) / 1024);
    } else if (kind === 1) {
      if (params.error && params.error.type === 'bytes-receiving-timeout') row[3]++;
      else row[4]++;
    } else {
      row[5]++;
    }
    // 최대 ms 는 받음·실패만(중단은 선행 받기 취소·P2P 전환 같은 정상 동작이라 뺀다)
    if (kind !== 2 && ms > row[6]) row[6] = ms;
  }
  // 30초 리포트가 부를 때마다 모은 값을 넘기고 비운다. 끝 이벤트가 오지 않은 시도는 2분 지나면 버린다.
  function takeSegStats() {
    var out = segAgg;
    segAgg = {};
    segHosts = 0;
    var old = performance.now() - 120000;
    for (var id in segStarts) if (segStarts[id] < old) delete segStarts[id];
    return out;
  }
  if (segOn) {
    // 숨겨지는 순간 진행 중인 시도는 버린다(돌아왔을 때 멈춰 있던 시간이 느린 조각으로 남지 않게)
    try { document.addEventListener('visibilitychange', function () { if (document.hidden) segStarts = {}; }); } catch (e) { /* 무시 */ }
  }

  window.TVP_P2P = {
    getStats: p2pStats,
    logStats: logP2PStats,
    takeSegStats: segOn ? takeSegStats : null,
    enabled: p2pOk,
    moduleVersion: '4.0.0'
  };
  try {
    console.info('[P2P] module=%s WebRTC=%s WebSocket=%s enabled=%s', !!P2PEngine, !!window.RTCPeerConnection, !!window.WebSocket, p2pOk);
  } catch (e) { /* 무시 */ }
  if (p2pOk) window.setInterval(logP2PStats, 10000);

  // 한국 사용자는 한국 사용자끼리만 피어로 연결한다 (해외 피어는 지연이 커서 느리다).
  // 서버가 CF-IPCountry로 판단한 값이 있으면 쓰고, 없으면 브라우저 시간대로 판단한다.
  function p2pRegion() {
    if (cfg.region) return cfg.region;
    try {
      if (Intl.DateTimeFormat().resolvedOptions().timeZone === 'Asia/Seoul') return 'kr';
    } catch (e) { /* 무시 */ }
    return 'etc';
  }

  // 세그먼트 URL → 시작 시각(초). 동시에 여러 개를 받을 때 곧 재생할 세그먼트가 대역폭을 먼저 쓰도록
  // 재생 위치에서 10초 넘게 떨어진 선행 다운로드는 낮은 우선순위로 요청한다.
  var fragStartByUrl = {};
  // 평소 동시 받기 수. 탐색 직후에는 seekFocus 가 잠시 1개·0개로 줄였다가 이 값으로 되돌린다.
  var P2P_HTTP_DOWNLOADS = 3;
  var P2P_PEER_DOWNLOADS = 10;
  // 2026-10-27 형님 결정 "보관 한도 A/B": 페이지마다 절반은 조각 메모리 한도를 올린다(PC 512→2048MB, 모바일 256→512MB).
  // 앞사람이 오래전에 본 조각을 지워 5~30분 뒤 시청자가 HTTP 로 받는 몫이 줄어드는지 본다. 엔진을 다시 만들어도 같은 판을 쓴다.
  // 판은 p2p-report.js 원인 계측이 엔진 설정에서 읽어 리포트 es 의 ml 로 보낸다(/home/downloader/docs/plans/p2p-cause-metrics-20261026.md).
  // 높은 판이라도 크롬이 메모리를 작게 알리는 기기(navigator.deviceMemory)는 덜 올린다: PC 4GB 이하 1024MB·2GB 이하 768MB,
  // 모바일 2GB 이하 384MB. 안드로이드 데스크톱 모드·TV 브라우저는 UA 로 PC 로 잡혀 PC 값을 쓴다. 값이 모두 달라 ml 로 판이 갈린다.
  var P2P_MEMORY_HIGH = Math.random() < 0.5;
  var P2P_RAM_GB = Number(navigator.deviceMemory) || 0;
  var P2P_MEMORY_MB = isMobile
    ? (P2P_MEMORY_HIGH ? (P2P_RAM_GB && P2P_RAM_GB <= 2 ? 384 : 512) : 256)
    : (P2P_MEMORY_HIGH ? (P2P_RAM_GB && P2P_RAM_GB <= 2 ? 768 : P2P_RAM_GB && P2P_RAM_GB <= 4 ? 1024 : 2048) : 512);
  function segmentFetchPriority(url) {
    var start = fragStartByUrl[url];
    if (start === undefined) return '';
    return start - (video.currentTime || 0) > 10 ? 'low' : 'high';
  }

  function p2pOptions() {
    return {
      core: {
        // 서버 번호·지역·c.html 토큰은 같은 콘텐츠의 피어를 나누므로 swarm ID에서 제외한다.
        // contentId가 콘텐츠 식별자이고 품질별 infoHash는 p2p-media-loader가 따로 만든다.
        swarmId: 'tvw-v5-' + cfg.pathType + '-' + cfg.contentId,
        announceTrackers: P2P_TRACKERS,
        // 2026-10-25 피어 ID 를 리포트 세션과 같게(p2p-report.js 의 TVP_PEER_ID, 20자): 트래커가 재생 위치·연결 수로 상대를 고른다.
        // 값이 없으면 undefined → 엔진이 기본 피어 ID 를 만든다
        trackerClientVersionPrefix: typeof window.TVP_PEER_ID === 'string' && window.TVP_PEER_ID.length === 20 ? window.TVP_PEER_ID : undefined,
        // 재생 직전 15초만 HTTP를 강하게 우선해 시작/탐색 직후의 버퍼를 보호한다.
        // 그 뒤 구간은 연결된 피어가 있으면 P2P가 우선하고, 피어가 없을 때만 HTTP가 채운다.
        highDemandTimeWindow: 15,
        httpDownloadTimeWindow: 30,
        // 피어에게서는 5분 앞까지 미리 받아 다음 시청자에게 공유할 조각을 만든다.
        p2pDownloadTimeWindow: 300,
        // HTTP 8개 동시 요청은 원본 WAF와 모바일 회선을 압박해 오히려 재생을 끊는다.
        simultaneousHttpDownloads: P2P_HTTP_DOWNLOADS,
        simultaneousP2PDownloads: P2P_PEER_DOWNLOADS,
        httpDownloadInitialTimeoutMs: 0,
        // 느린 모바일 피어를 1초 만에 버리지 않아 일시적인 무선 지연으로 재요청하지 않는다.
        p2pNotReceivingBytesTimeoutMs: 2500,
        // 원본 CDN의 첫 바이트 지연을 허용하되, 7초 이상 정지하면 다른 경로로 넘긴다.
        httpNotReceivingBytesTimeoutMs: 7000,
        validateP2PSegment: validateMediaSegment,
        validateHTTPSegment: validateMediaSegment,
        segmentMemoryStorageLimit: P2P_MEMORY_MB,
        // 피어 풀을 넓게 유지하되 연결 폭증은 막는다.
        // 2026-10-25 30→50: 30 상한 뒤 시청자당 평균 피어 24→16명·P2P 효율 하락(옛 플레이어는 상위 10%·1% 가 51·55명)
        p2pMaxPeers: 50,
        p2pChurnMaxPeersMultiplier: 1.5,
        p2pChurnCleanupIntervalMs: 30000,
        // 받다 끊긴 세그먼트를 Range로 이어받지 않고 항상 전체를 200으로 다시 받는다.
        // (엔진은 이어받기 요청에 200이 오면 받아둔 조각을 버리고 전체를 쓴다.)
        // no-store: 끊긴 조각이 디스크 캐시에 남으면 브라우저가 스스로 Range를 붙여 206으로 이어받는다.
        // Range는 플레이리스트 자체가 byte-range 세그먼트일 때만 보낸다.
        httpRequestSetup: function (url, byteRange, signal, requestByteRange) {
          var requestUrl = relayMediaUrl(url);
          var init = { cache: 'no-store' };
          var range = byteRange ? (requestByteRange || byteRange) : null;
          if (range) init.headers = { Range: 'bytes=' + range.start + '-' + (range.end === undefined ? '' : range.end) };
          var priority = segmentFetchPriority(url);
          if (priority) init.priority = priority;
          if (signal) init.signal = signal;
          return new Request(requestUrl, init);
        }
      },
      onHlsJsCreated: function (h) {
        var eng = h.p2pEngine;
        if (!eng) return;
        eng.addEventListener('onChunkDownloaded', function (bytes, src) {
          if (src === 'p2p') p2pStat.p2p += bytes; else p2pStat.http += bytes;
        });
        eng.addEventListener('onChunkUploaded', function (bytes) { p2pStat.up += bytes; });
        eng.addEventListener('onPeerConnect', function (params) {
          p2pStat.peers++;
          p2pStat.peerConnects++;
          try { console.info('[P2P] peer connected', params && params.peerId || ''); } catch (e) { /* 무시 */ }
        });
        eng.addEventListener('onPeerClose', function (params) {
          p2pStat.peers = Math.max(0, p2pStat.peers - 1);
          try { console.info('[P2P] peer closed', params && params.peerId || ''); } catch (e) { /* 무시 */ }
        });
        eng.addEventListener('onPeerConnectError', function (params) {
          p2pStat.peerErrors++;
          try { console.warn('[P2P] peer connection failed', params && params.trackerUrl || '', params && params.error || ''); } catch (e) { /* 무시 */ }
        });
        eng.addEventListener('onTrackerError', function (params) {
          p2pStat.trackerErrors++;
          try { console.warn('[P2P] tracker error', params && params.trackerUrl || '', params && params.error || ''); } catch (e) { /* 무시 */ }
        });
        if (segOn) {
          // 조각 받는 시간 시험 측정(위 takeSegStats 설명). 측정 오류가 재생에 번지지 않게 모두 감싼다.
          eng.addEventListener('onSegmentStart', function (params) { try { segAttemptStart(params); } catch (e) { /* 무시 */ } });
          eng.addEventListener('onSegmentLoaded', function (params) { try { segAttemptEnd(params, 0); } catch (e) { /* 무시 */ } });
          eng.addEventListener('onSegmentError', function (params) { try { segAttemptEnd(params, 1); } catch (e) { /* 무시 */ } });
          eng.addEventListener('onSegmentAbort', function (params) { try { segAttemptEnd(params, 2); } catch (e) { /* 무시 */ } });
        }
      }
    };
  }

  function reportP2P() {
    if (p2pReported || !p2pOk) return;
    if (p2pStat.http + p2pStat.p2p + p2pStat.up < 1024) return;
    p2pReported = true;
    var hadPeer = p2pStat.peerConnects > 0 || p2pStat.p2p > 0 || p2pStat.up > 0;
    beacon('p2p', hadPeer ? 'peers' : 'alone', 0, '', {
      h: Math.round(p2pStat.http / 1024), p: Math.round(p2pStat.p2p / 1024),
      u: Math.round(p2pStat.up / 1024), peers: p2pStat.peers,
      pc: p2pStat.peerConnects, pe: p2pStat.peerErrors, te: p2pStat.trackerErrors
    });
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') reportP2P(); });
  window.addEventListener('pagehide', reportP2P);

  /* ------------------------------------------------------------------
   * UI
   * ------------------------------------------------------------------ */
  var ICON = {
    play: '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z"/><text x="12" y="16.2" font-size="6.5" font-weight="700" text-anchor="middle">10</text></svg>',
    fwd: '<svg viewBox="0 0 24 24"><path d="M12 5V1l5 5-5 5V7c-3.31 0-6 2.69-6 6s2.69 6 6 6 6-2.69 6-6h2c0 4.42-3.58 8-8 8s-8-3.58-8-8 3.58-8 8-8z"/><text x="12" y="16.2" font-size="6.5" font-weight="700" text-anchor="middle">10</text></svg>',
    vol: '<svg viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>',
    mute: '<svg viewBox="0 0 24 24"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/></svg>',
    pip: '<svg viewBox="0 0 24 24"><path d="M19 7h-8v6h8V7zm2-4H3c-1.1 0-2 .9-2 2v14c0 1.1.9 1.98 2 1.98h18c1.1 0 2-.88 2-1.98V5c0-1.1-.9-2-2-2zm0 16.01H3V4.98h18v14.03z"/></svg>',
    fs: '<svg viewBox="0 0 24 24"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>',
    fsExit: '<svg viewBox="0 0 24 24"><path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z"/></svg>'
  };
  var CAST_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M1 18v3h3v-3H1zm0-4v2c2.76 0 5 2.24 5 5h2c0-3.87-3.13-7-7-7zm0-4v2c5.52 0 10 4.48 10 10h2c0-6.63-5.37-12-12-12zm20-7H3c-1.1 0-2 .9-2 2v3h2V5h18v14h-5v2h5c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2z"/></svg>';
var SUB_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 4H5c-1.11 0-2 .9-2 2v12c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm-8 7H9.5v-.5h-2v3h2V13H11v1c0 .55-.45 1-1 1H7c-.55 0-1-.45-1-1v-4c0-.55.45-1 1-1h3c.55 0 1 .45 1 1v1zm7 0h-1.5v-.5h-2v3h2V13H18v1c0 .55-.45 1-1 1h-3c-.55 0-1-.45-1-1v-4c0-.55.45-1 1-1h3c.55 0 1 .45 1 1v1z"/></svg>';
  var AIRPLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 22h12l-6-6-6 6zm-4-4h2V5h16v13h2V5c0-1.1-.9-2-2-2H4c-1.1 0-2 .9-2 2v13zm10 0 4 4H8l4-4z"/></svg>';

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  root.insertAdjacentHTML('beforeend',
    '<div class="tvp-hit" style="position:absolute;inset:0;z-index:1"></div>' +
    '<div class="tvp-seekfx is-left">-' + SEEK_STEP + '초</div><div class="tvp-seekfx is-right">+' + SEEK_STEP + '초</div>' +
    '<div class="tvp-top">' + esc(cfg.title || '') + '</div>' +
    '<button class="tvp-center" type="button" aria-label="재생">' + ICON.play + '</button>' +
    '<div class="tvp-spin"></div>' +
    '<div class="tvp-toast"><span class="tvp-toast-text"></span><button type="button" class="tvp-toast-btn"></button></div>' +
    '<div class="tvp-menu" role="menu"></div>' +
    '<div class="tvp-bottom">' +
      '<div class="tvp-progress"><div class="tvp-rail"><div class="tvp-buffered"></div><div class="tvp-played"></div><div class="tvp-knob"></div></div><div class="tvp-tip">0:00</div></div>' +
      '<div class="tvp-row">' +
        '<button class="tvp-btn tvp-play" type="button" aria-label="재생">' + ICON.play + '</button>' +
        '<button class="tvp-btn tvp-back" type="button" aria-label="10초 뒤로">' + ICON.back + '</button>' +
        '<button class="tvp-btn tvp-fwd" type="button" aria-label="10초 앞으로">' + ICON.fwd + '</button>' +
        '<div class="tvp-vol"><button class="tvp-btn tvp-mute" type="button" aria-label="음소거">' + ICON.vol + '</button><input class="tvp-volume" type="range" min="0" max="1" step="0.05" aria-label="볼륨"></div>' +
        '<span class="tvp-time">0:00 / 0:00</span>' +
        '<span class="tvp-spacer"></span>' +
        '<button class="tvp-btn tvp-sub" type="button" aria-label="자막" title="자막" hidden>' + SUB_ICON + '</button>' +
        '<button class="tvp-btn tvp-speed" type="button" aria-label="재생 속도">1x</button>' +
        '<button class="tvp-btn tvp-pip tvp-hide-sm" type="button" aria-label="PIP" hidden>' + ICON.pip + '</button>' +
        '<button class="tvp-btn tvp-cast" type="button" aria-label="크롬캐스트" title="크롬캐스트" hidden>' + CAST_ICON + '</button>' +
        '<button class="tvp-btn tvp-airplay" type="button" aria-label="AirPlay" title="AirPlay" hidden>' + AIRPLAY_ICON + '</button>' +
        '<button class="tvp-btn tvp-fs" type="button" aria-label="전체화면">' + ICON.fs + '</button>' +
      '</div>' +
    '</div>' +
    '<div class="tvp-next" aria-live="polite">' +
      '<div class="tvp-next-head"><span>다음화</span><button type="button" class="tvp-next-close" aria-label="다음화 자동재생 취소">×</button></div>' +
      '<div class="tvp-next-body"><img class="tvp-next-thumb" alt=""><div class="tvp-next-info"><strong class="tvp-next-title"></strong><span><b class="tvp-next-count">10</b>초 후 자동 재생</span></div></div>' +
      '<div class="tvp-next-actions"><button type="button" class="tvp-next-play">지금 재생</button><button type="button" class="tvp-next-cancel">취소</button></div>' +
      '<div class="tvp-next-progress"><i></i></div>' +
    '</div>' +
    '<div class="tvp-msg"><div class="tvp-msg-box"><p class="tvp-msg-text"></p><button type="button" class="tvp-retry">다시 시도</button><small class="tvp-msg-code"></small></div></div>'
  );

  function $(sel) { return root.querySelector(sel); }
  var ui = {
    hit: $('.tvp-hit'), center: $('.tvp-center'), play: $('.tvp-play'), back: $('.tvp-back'), fwd: $('.tvp-fwd'),
    mute: $('.tvp-mute'), volume: $('.tvp-volume'), time: $('.tvp-time'), speed: $('.tvp-speed'), sub: $('.tvp-sub'), pip: $('.tvp-pip'),
    top: $('.tvp-top'), fs: $('.tvp-fs'), cast: $('.tvp-cast'), airplay: $('.tvp-airplay'), progress: $('.tvp-progress'), buffered: $('.tvp-buffered'), played: $('.tvp-played'),
    knob: $('.tvp-knob'), tip: $('.tvp-tip'), menu: $('.tvp-menu'), toast: $('.tvp-toast'),
    toastText: $('.tvp-toast-text'), toastBtn: $('.tvp-toast-btn'), msgText: $('.tvp-msg-text'),
    msgCode: $('.tvp-msg-code'), retry: $('.tvp-retry'), fxL: $('.tvp-seekfx.is-left'), fxR: $('.tvp-seekfx.is-right'),
    next: $('.tvp-next'), nextClose: $('.tvp-next-close'), nextThumb: $('.tvp-next-thumb'), nextTitle: $('.tvp-next-title'),
    nextCount: $('.tvp-next-count'), nextPlay: $('.tvp-next-play'), nextCancel: $('.tvp-next-cancel'), nextProgress: $('.tvp-next-progress i')
  };

  function fmt(t) {
    if (!isFinite(t) || t < 0) t = 0;
    t = Math.floor(t);
    var h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), s = t % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  function setClass(name, on) { root.classList.toggle(name, !!on); }

  /* 재생 중 휴대폰 화면 유지 */
  var screenWakeLock = null;
  var screenWakeLockWanted = false;
  var screenWakeLockRequest = null;

  function releaseScreenWakeLock() {
    screenWakeLockWanted = false;
    var lock = screenWakeLock;
    screenWakeLock = null;
    if (!lock || lock.released) return;
    try {
      var released = lock.release();
      if (released && released.catch) released.catch(function () { /* 무시 */ });
    } catch (e) { /* 무시 */ }
  }

  function requestScreenWakeLock() {
    screenWakeLockWanted = true;
    if (!navigator.wakeLock || document.visibilityState !== 'visible' || video.paused || video.ended) return;
    if (screenWakeLock && !screenWakeLock.released) return;
    if (screenWakeLockRequest) return;
    try {
      screenWakeLockRequest = navigator.wakeLock.request('screen');
      screenWakeLockRequest.then(function (lock) {
        screenWakeLockRequest = null;
        if (!screenWakeLockWanted || document.visibilityState !== 'visible' || video.paused || video.ended) {
          try { lock.release(); } catch (e) { /* 무시 */ }
          return;
        }
        screenWakeLock = lock;
        lock.addEventListener('release', function () {
          if (screenWakeLock === lock) screenWakeLock = null;
          if (screenWakeLockWanted && document.visibilityState === 'visible' && !video.paused && !video.ended) {
            setTimeout(requestScreenWakeLock, 250);
          }
        });
      }).catch(function () { screenWakeLockRequest = null; });
    } catch (e) {
      screenWakeLockRequest = null;
    }
  }

  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') {
      if (!video.paused && !video.ended) requestScreenWakeLock();
    } else if (screenWakeLock) {
      // 브라우저가 백그라운드에서 자동 해제하므로 참조만 정리한다.
      screenWakeLock = null;
    }
  });
  window.addEventListener('pagehide', releaseScreenWakeLock);
  window.addEventListener('pageshow', function () {
    if (!video.paused && !video.ended) requestScreenWakeLock();
  });

  /* ------------------------------------------------------------------
   * 다음화 자동재생
   * 부모 페이지가 다음 회차의 메타데이터를 postMessage로 보내고,
   * 실제 전환 때는 새 HLS 토큰을 다시 받아 같은 video 요소에 교체한다.
   * 따라서 iframe·전체화면은 유지되고, 다음 회차도 새 P2P swarm을 사용한다.
   * ------------------------------------------------------------------ */
  var nextEpisode = null;
  var nextOverlayShown = false;
  var nextAutoplayCancelled = false;
  var nextCountdownTimer = null;
  var nextCountdownSeconds = 10;
  var nextSwitching = false;
  var nextFreshWait = null;
  var currentAutoplayEpisode = null;

  function clearNextCountdown() {
    if (nextCountdownTimer) clearInterval(nextCountdownTimer);
    nextCountdownTimer = null;
  }

  function hideNextOverlay(cancelled) {
    clearNextCountdown();
    nextOverlayShown = false;
    if (cancelled) nextAutoplayCancelled = true;
    if (ui.next) ui.next.classList.remove('is-show');
  }

  function showNextOverlay() {
    if (!nextEpisode || nextOverlayShown || nextAutoplayCancelled || nextSwitching || !ui.next) return;
    nextOverlayShown = true;
    nextCountdownSeconds = 10;
    ui.nextTitle.textContent = nextEpisode.title || '다음 회차';
    ui.nextCount.textContent = String(nextCountdownSeconds);
    ui.nextProgress.style.width = '0%';
    if (nextEpisode.thumb) {
      ui.nextThumb.src = nextEpisode.thumb;
      ui.nextThumb.style.display = '';
    } else {
      ui.nextThumb.removeAttribute('src');
      ui.nextThumb.style.display = 'none';
    }
    ui.next.classList.add('is-show');
    clearNextCountdown();
    nextCountdownTimer = setInterval(function () {
      nextCountdownSeconds--;
      if (nextCountdownSeconds <= 0) {
        clearNextCountdown();
        playNextEpisode('countdown');
        return;
      }
      ui.nextCount.textContent = String(nextCountdownSeconds);
      ui.nextProgress.style.width = String((10 - nextCountdownSeconds) * 10) + '%';
    }, 1000);
  }

  function normalizeNextEpisode(data) {
    if (!data || data.idx === undefined || data.idx === null || String(data.idx) === '') return null;
    return {
      idx: String(data.idx),
      url: data.url ? String(data.url) : '',
      title: data.title ? String(data.title) : '다음 회차',
      thumb: data.thumb ? String(data.thumb) : '',
      hlsUrl: data.hlsUrl ? String(data.hlsUrl) : '',
      srt: data.srt ? String(data.srt) : '',
      vtt: data.vtt ? String(data.vtt) : ''
    };
  }

  function setNextEpisode(data) {
    var normalized = normalizeNextEpisode(data);
    if (normalized && normalized.idx === String(cfg.idx)) return;
    if (normalized && nextEpisode && normalized.idx === nextEpisode.idx) {
      // 부모의 재전송으로 이미 열린 카운트다운을 초기화하지 않는다.
      nextEpisode = normalized;
      return;
    }
    hideNextOverlay(false);
    nextAutoplayCancelled = false;
    nextEpisode = normalized;
  }

  function sendFreshNextRequest(ep) {
    if (window.parent === window) {
      if (ep.hlsUrl) return Promise.resolve({ hlsUrl: ep.hlsUrl, idx: ep.idx, title: ep.title, url: ep.url });
      return Promise.reject(new Error('parent unavailable'));
    }
    if (nextFreshWait) {
      try { nextFreshWait.reject(new Error('superseded')); } catch (e) { /* 무시 */ }
      clearTimeout(nextFreshWait.timer);
      nextFreshWait = null;
    }
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () {
        if (!nextFreshWait || nextFreshWait.idx !== ep.idx) return;
        nextFreshWait = null;
        reject(new Error('fresh HLS timeout'));
      }, 7000);
      nextFreshWait = { idx: ep.idx, resolve: resolve, reject: reject, timer: timer };
      postParent({
        source: 'tvp', type: 'requestFreshHlsUrl', idx: ep.idx, castRefresh: ep.castRefresh === true,
        title: ep.title, url: ep.url
      });
    }).then(function (fresh) {
      // 2026-11-05 형님 지시: 원본 영상 주소(c.html 토큰)는 플레이어 세션(source.php)으로만 준다. 공개 다운로더가 이 값을 그대로 가져가 받았다 → 부모는 sessionId 만 보낸다(hlsUrl 빈 값)
      if (!fresh || (!fresh.hlsUrl && !fresh.sessionId)) throw new Error('next HLS source empty');
      if (!fresh.sessionId) return fresh;
      // 새 회차의 세션으로 소스, P2P 식별자, iOS 키 등록 정보를 함께 받는다.
      var sourceTimer;
      var sourceRequest = fetch('/player/api/source.php?id=' + encodeURIComponent(fresh.sessionId), {
        cache: 'no-store', credentials: 'same-origin'
      }).then(function (response) {
        if (!response.ok) throw new Error('next source ' + response.status);
        return response.json();
      }).then(function (config) {
        if (!config || !config.src || String(config.idx) !== ep.idx) throw new Error('next source mismatch');
        fresh.hlsUrl = config.src;
        fresh.config = config;
        return fresh;
      });
      return Promise.race([sourceRequest, new Promise(function (resolve, reject) {
        sourceTimer = setTimeout(function () { reject(new Error('next source timeout')); }, 5000);
      })]).then(function (result) {
        clearTimeout(sourceTimer);
        return result;
      }, function (error) {
        clearTimeout(sourceTimer);
        throw error;
      });
    });
  }

  function updateEpisodeConfig(ep, src, config) {
    if (config) {
      ['id', 'mode', 'server', 'pathType', 'contentId', 'host', 'poster', 'iosOld'].forEach(function (key) {
        if (Object.prototype.hasOwnProperty.call(config, key)) cfg[key] = config[key];
      });
      SOURCE_URL = '/player/api/source.php?id=' + encodeURIComponent(cfg.id);
    }
    // 다음 회차 자막: 새 세션 설정에 있으면 그것, 없으면 끈다
    cfg.subtitle = config && config.subtitle ? String(config.subtitle) : '';
    loadSubtitle(cfg.subtitle);
    cfg.idx = ep.idx;
    cfg.src = src;
    if (ep.title) cfg.title = ep.title;
    if (ui.top) ui.top.textContent = cfg.title || '';
    storageKey = 'tvp:pos:' + (cfg.idx || cfg.contentId);
    resumeAt = 0;
    try {
      var parsed = new URL(src, window.location.href);
      var hostMatch = parsed.hostname.match(/every([1-9])(?:\.|$)/i);
      var pathMatch = parsed.pathname.match(/\/v\/([a-z])\/(?:[0-9]{8,20}\/)?([A-Za-z0-9]{8,64})\//i);
      if (hostMatch) cfg.server = hostMatch[1];
      if (pathMatch) {
        cfg.pathType = pathMatch[1].toLowerCase();
        cfg.contentId = pathMatch[2];
      }
    } catch (e) { /* URL 형식은 HLS 로더가 최종 검증 */ }
  }

  function goToNextEpisode(ep) {
    if (!ep || !ep.url) return;
    if (window.parent !== window) postParent({ source: 'tvp', type: 'goNextEpisode', idx: ep.idx, url: ep.url });
    else window.location.href = ep.url;
  }

  function playNextEpisode(reason) {
    if (nextSwitching || !nextEpisode) return;
    var ep = nextEpisode;
    nextSwitching = true;
    nextEpisode = null;
    hideNextOverlay(false);
    setClass('is-error', false);
    setClass('is-loading', true);
    failed = false;
    sourceRetry = 0;
    netRetry = 0;
    mediaRecover = 0;
    relayFallbackTried = false;
    triedNativeFallback = false;

    sendFreshNextRequest(ep).then(function (fresh) {
      var src = fresh && fresh.hlsUrl;
      if (!src) throw new Error('next HLS source empty');
      updateEpisodeConfig(ep, src, fresh.config);
      currentAutoplayEpisode = ep;
      notifyParent('updatePageState', { idx: ep.idx, url: ep.url, title: ep.title });
      if (engine === 'native') startNative(src, -1);
      else startHls(src, -1);
      firstPlay = true;
      toast(ep.title + ' 재생 중', '', null, 3000);
    }).catch(function (err) {
      try { console.warn('[Next episode] source switch failed', reason || '', err); } catch (e) { /* 무시 */ }
      goToNextEpisode(ep);
    }).then(function () {
      nextSwitching = false;
    });
  }

  ui.nextClose.addEventListener('click', function (e) { e.stopPropagation(); hideNextOverlay(true); });
  ui.nextCancel.addEventListener('click', function (e) { e.stopPropagation(); hideNextOverlay(true); });
  ui.nextPlay.addEventListener('click', function (e) {
    e.stopPropagation();
    nextAutoplayCancelled = false;
    playNextEpisode('manual');
  });

  window.addEventListener('message', function (e) {
    var data = e && e.data;
    if (!data || !data.type) return;
    if (window.parent !== window && e.source !== window.parent) return;
    if (data.type === 'nextEpisodeInfo') {
      setNextEpisode(data);
      return;
    }
    if (data.type === 'freshHlsUrl' && nextFreshWait && String(data.idx) === String(nextFreshWait.idx)) {
      var wait = nextFreshWait;
      nextFreshWait = null;
      clearTimeout(wait.timer);
      wait.resolve(data);
      return;
    }
    if (data.type === 'updateTitle' && data.title) {
      cfg.title = String(data.title);
      if (ui.top) ui.top.textContent = cfg.title;
    }
  });

  /* 컨트롤 자동 숨김 */
  var idleTimer = null;
  function wake() {
    setClass('is-idle', false);
    clearTimeout(idleTimer);
    idleTimer = setTimeout(function () {
      if (!video.paused && !ui.menu.classList.contains('is-open') && !ui.progress.classList.contains('is-drag')) setClass('is-idle', true);
    }, IDLE_MS);
  }
  root.addEventListener('mousemove', wake);
  root.addEventListener('touchstart', function () { setClass('is-touch', true); }, { passive: true });

  /* 재생 / 일시정지 */
  function playSafe() {
	NativeApp.jsLog("player.js : playSafe 함수 실행");
    if (bannerOpen) return; // 배너가 떠 있는 동안 자동재생 보류 — 닫기 버튼이 재생한다
    var p = video.play();
    if (p && p.catch) p.catch(function () { setClass('is-paused', true); setClass('is-loading', false); });
  }
  function togglePlay() {
    if (video.paused || video.ended) playSafe(); else video.pause();
  }
  function syncPlayIcon() {
    var paused = video.paused;
    ui.play.innerHTML = paused ? ICON.play : ICON.pause;
    ui.play.setAttribute('aria-label', paused ? '재생' : '일시정지');
    setClass('is-paused', paused);
    if (paused) {
      setClass('is-idle', false);
      releaseScreenWakeLock();
    } else {
      wake();
      requestScreenWakeLock();
    }
  }
  video.addEventListener('play', syncPlayIcon);
  video.addEventListener('pause', syncPlayIcon);
  ui.center.addEventListener('click', function (e) { e.stopPropagation(); playSafe(); });
  ui.play.addEventListener('click', function (e) { e.stopPropagation(); togglePlay(); });

  /* 탐색 */
  function seekTo(t) {
    if (!isFinite(video.duration)) return;
    // 탐색 위치의 세그먼트는 highDemandTimeWindow 안이라 엔진이 HTTP로 먼저 받는다.
    video.currentTime = Math.max(0, Math.min(video.duration - 0.5, t));
    renderTime();
  }
  function seekBy(d) {
    seekTo(video.currentTime + d);
    var fx = d < 0 ? ui.fxL : ui.fxR;
    fx.classList.add('is-show');
    setTimeout(function () { fx.classList.remove('is-show'); }, 450);
    wake();
  }
  ui.back.addEventListener('click', function (e) { e.stopPropagation(); seekBy(-SEEK_STEP); });
  ui.fwd.addEventListener('click', function (e) { e.stopPropagation(); seekBy(SEEK_STEP); });

  /* 화면 탭/클릭: 데스크톱은 재생 토글, 터치는 컨트롤 표시 + 더블탭 ±10초 */
  var lastTap = 0, tapTimer = null;
  ui.hit.addEventListener('click', function (e) {
    closeMenu();
    if (!root.classList.contains('is-touch')) { togglePlay(); wake(); return; }
    var now = Date.now(), x = e.clientX / (root.clientWidth || 1);
    if (now - lastTap < 300) {
      clearTimeout(tapTimer);
      lastTap = 0;
      if (x < 0.4) seekBy(-SEEK_STEP); else if (x > 0.6) seekBy(SEEK_STEP); else togglePlay();
      return;
    }
    lastTap = now;
    tapTimer = setTimeout(function () {
      if (root.classList.contains('is-idle') || video.paused) wake();
      else { clearTimeout(idleTimer); setClass('is-idle', true); }
    }, 300);
  });
  ui.hit.addEventListener('dblclick', function () {
    if (!root.classList.contains('is-touch')) toggleFullscreen();
  });

  /* 진행바 */
  function renderTime() {
    var d = video.duration, t = video.currentTime;
    var pct = isFinite(d) && d > 0 ? (t / d) * 100 : 0;
    if (!ui.progress.classList.contains('is-drag')) {
      ui.played.style.width = pct + '%';
      ui.knob.style.left = pct + '%';
    }
    ui.time.textContent = fmt(t) + ' / ' + fmt(d);
  }
  function renderBuffered() {
    var d = video.duration, b = video.buffered, end = 0;
    if (!isFinite(d) || d <= 0) return;
    for (var i = 0; i < b.length; i++) {
      if (b.start(i) <= video.currentTime + 1) end = Math.max(end, b.end(i));
    }
    ui.buffered.style.width = (end / d) * 100 + '%';
  }
  video.addEventListener('timeupdate', renderTime);
  video.addEventListener('durationchange', renderTime);
  video.addEventListener('progress', renderBuffered);
  video.addEventListener('timeupdate', renderBuffered);

  function ratioAt(clientX) {
    var r = ui.progress.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - r.left) / (r.width || 1)));
  }
  function showTip(ratio) {
    ui.tip.textContent = fmt(ratio * (video.duration || 0));
    var r = ui.progress.getBoundingClientRect(), half = ui.tip.offsetWidth / 2;
    ui.tip.style.left = Math.max(half, Math.min(r.width - half, ratio * r.width)) + 'px';
  }
  ui.progress.addEventListener('pointermove', function (e) {
    var ratio = ratioAt(e.clientX);
    showTip(ratio);
    if (ui.progress.classList.contains('is-drag')) {
      ui.played.style.width = ratio * 100 + '%';
      ui.knob.style.left = ratio * 100 + '%';
    }
  });
  ui.progress.addEventListener('pointerdown', function (e) {
    e.stopPropagation();
    ui.progress.classList.add('is-drag');
    try { ui.progress.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
    var ratio = ratioAt(e.clientX);
    ui.played.style.width = ratio * 100 + '%';
    ui.knob.style.left = ratio * 100 + '%';
    showTip(ratio);
    wake();
  });
  function endDrag(e) {
    if (!ui.progress.classList.contains('is-drag')) return;
    ui.progress.classList.remove('is-drag');
    seekTo(ratioAt(e.clientX) * (video.duration || 0));
    wake();
  }
  ui.progress.addEventListener('pointerup', endDrag);
  ui.progress.addEventListener('pointercancel', function () { ui.progress.classList.remove('is-drag'); renderTime(); });

  /* 볼륨 (localStorage 는 막힐 수 있어 try) */
  function store(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, String(v)); } catch (e) { /* 무시 */ } }
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  var savedVol = parseFloat(load('tvp:vol'));
  if (isFinite(savedVol)) video.volume = Math.max(0, Math.min(1, savedVol));
  if (load('tvp:muted') === '1') video.muted = true;
  function syncVolume() {
    var muted = video.muted || video.volume === 0;
    ui.mute.innerHTML = muted ? ICON.mute : ICON.vol;
    ui.volume.value = video.muted ? 0 : video.volume;
    store('tvp:vol', video.volume);
    store('tvp:muted', video.muted ? '1' : '0');
  }
  video.addEventListener('volumechange', syncVolume);
  ui.mute.addEventListener('click', function (e) {
    e.stopPropagation();
    if (video.muted || video.volume === 0) { video.muted = false; if (video.volume === 0) video.volume = 0.5; } else video.muted = true;
  });
  ui.volume.addEventListener('input', function () {
    video.volume = parseFloat(ui.volume.value);
    video.muted = video.volume === 0;
  });
  ui.volume.addEventListener('click', function (e) { e.stopPropagation(); });
  syncVolume();

  /* 재생 속도 */
  var SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
  function closeMenu() { ui.menu.classList.remove('is-open'); }
  ui.speed.addEventListener('click', function (e) {
    e.stopPropagation();
    if (ui.menu.classList.contains('is-open')) { closeMenu(); return; }
    ui.menu.innerHTML = SPEEDS.map(function (s) {
      return '<button type="button" data-speed="' + s + '"' + (video.playbackRate === s ? ' class="is-on"' : '') + '>' + (s === 1 ? '보통' : s + 'x') + '</button>';
    }).join('');
    ui.menu.classList.add('is-open');
    wake();
  });
  ui.menu.addEventListener('click', function (e) {
    e.stopPropagation();
    var s = e.target && e.target.getAttribute('data-speed');
    if (!s) return;
    video.playbackRate = parseFloat(s);
    closeMenu();
  });
  video.addEventListener('ratechange', function () { ui.speed.textContent = video.playbackRate + 'x'; });

  /* 자막 (2026-10-04): 세션 srt 칸의 smi·srt·vtt 를 /player/api/subtitle.php 가 WebVTT 로 바꿔 준다.
     세션은 5분 뒤 사라지므로 처음에 받아 Blob 으로 붙인다. 켜기/끄기는 기기에 기억한다. */
  var SUB_PREF_KEY = 'tvp:sub';
  var subTrackEl = null;
  var subBlobUrl = '';
  var subSeq = 0;
  function subWanted() {
    try { return localStorage.getItem(SUB_PREF_KEY) !== '0'; } catch (e) { return true; }
  }
  function applySubMode() {
    var on = subWanted();
    if (subTrackEl && subTrackEl.track) subTrackEl.track.mode = on ? 'showing' : 'hidden';
    ui.sub.classList.toggle('is-on', !!subTrackEl && on);
    ui.sub.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  function clearSubtitle() {
    subSeq++;
    if (subTrackEl) {
      try { subTrackEl.track.mode = 'disabled'; } catch (e) { /* 무시 */ }
      if (subTrackEl.parentNode) subTrackEl.parentNode.removeChild(subTrackEl);
    }
    if (subBlobUrl) {
      try { URL.revokeObjectURL(subBlobUrl); } catch (e) { /* 무시 */ }
    }
    subTrackEl = null;
    subBlobUrl = '';
    ui.sub.hidden = true;
  }
  function loadSubtitle(url) {
    clearSubtitle();
    if (!url) return;
    var seq = subSeq;
    fetch(url, { cache: 'no-store', credentials: 'same-origin' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.text();
    }).then(function (text) {
      if (seq !== subSeq || !/^\s*WEBVTT/.test(text)) return;
      subBlobUrl = URL.createObjectURL(new Blob([text], { type: 'text/vtt' }));
      var el = document.createElement('track');
      el.kind = 'subtitles';
      el.label = '한국어';
      el.srclang = 'ko';
      el.src = subBlobUrl;
      el.default = true;
      video.appendChild(el);
      subTrackEl = el;
      ui.sub.hidden = false;
      el.addEventListener('load', applySubMode);
      applySubMode();
    }).catch(function (e) {
      try { console.warn('[TVP] subtitle', e && e.message || e); } catch (x) { /* 무시 */ }
    });
  }
  ui.sub.addEventListener('click', function (e) {
    e.stopPropagation();
    try { localStorage.setItem(SUB_PREF_KEY, subWanted() ? '0' : '1'); } catch (x) { /* 무시 */ }
    applySubMode();
    wake();
  });
  loadSubtitle(cfg.subtitle || '');

  /* PIP */
  if ((document.pictureInPictureEnabled && !video.disablePictureInPicture) ||
      (video.webkitSupportsPresentationMode && video.webkitSupportsPresentationMode('picture-in-picture'))) {
    ui.pip.hidden = false;
  }
  ui.pip.addEventListener('click', function (e) {
    e.stopPropagation();
    try {
      if (document.pictureInPictureElement) document.exitPictureInPicture();
      else if (video.requestPictureInPicture) video.requestPictureInPicture();
      else if (video.webkitSetPresentationMode) video.webkitSetPresentationMode(video.webkitPresentationMode === 'picture-in-picture' ? 'inline' : 'picture-in-picture');
    } catch (err) { /* 무시 */ }
  });

  /* AirPlay (Safari / WebKit) */
  var airPlayHlsSuspended = null;
  var airPlayFallback = window.TvpAirPlayFallback.create(video,
    function (source, refresh) { return window.TvpCastAuth.prepare(source, refresh); },
    function (instance, source) {
      return engine === 'hls' && hls === instance && String(cfg.idx) === String(source.idx)
        && cfg.contentId === source.contentId && cfg.host === source.host && cfg.mode === source.mode;
    });
  function syncAirPlay(available) {
    if (!ui.airplay) return;
    var supported = typeof video.webkitShowPlaybackTargetPicker === 'function';
    ui.airplay.hidden = !(supported && available !== false);
    ui.airplay.classList.toggle('is-on', !!video.webkitCurrentPlaybackTargetIsWireless);
  }
  syncAirPlay(false);
  video.addEventListener('webkitplaybacktargetavailabilitychanged', function (e) {
    syncAirPlay(e && e.availability === 'available');
  });
  video.addEventListener('webkitcurrentplaybacktargetiswirelesschanged', function () {
    syncAirPlay(true);
    if (engine === 'hls' && hls) {
      if (video.webkitCurrentPlaybackTargetIsWireless) {
        airPlayHlsSuspended = hls;
        hls.stopLoad();
      } else if (airPlayHlsSuspended === hls) {
        var returningInstance = hls, returningEpisode = String(cfg.idx), returningPosition = video.currentTime || 0;
        airPlayHlsSuspended = null;
        var canReturn = function () {
          return engine === 'hls' && hls === returningInstance && String(cfg.idx) === returningEpisode
            && !video.webkitCurrentPlaybackTargetIsWireless;
        };
        refreshSource(false, canReturn).then(function (src) {
          if (canReturn()) startHls(src, returningPosition);
        }).catch(function () { if (canReturn()) toast('재생을 다시 시작해 주세요', '', null, 3500); });
      }
    }
    try { beacon('cast', video.webkitCurrentPlaybackTargetIsWireless ? 'airplay_start' : 'airplay_stop'); } catch (e) { /* 무시 */ }
  });
  ui.airplay.addEventListener('click', function (e) {
    e.stopPropagation();
    try {
      if (engine === 'hls' && airPlayFallback.supported()) {
        var airPlayUrl = airPlayFallback.url();
        if (!airPlayUrl) {
          if (!airPlayFallback.pending()) airPlayFallback.attach(hls, cfg, sendFreshNextRequest, registerIosOld);
          toast('AirPlay 연결을 준비하고 있습니다. 잠시 후 다시 눌러 주세요', '', null, 3500);
          return;
        }
        // Older Safari uses a src=blob MediaSource rather than MMS source children.
        // Switch to the already prepared URL synchronously to preserve the user gesture.
        if (!airPlayFallback.sourceChildren()) {
          var airPlayPosition = video.currentTime || 0;
          destroyHls();
          startNative(airPlayUrl, airPlayPosition, true);
        }
      }
      if (typeof video.webkitShowPlaybackTargetPicker === 'function') video.webkitShowPlaybackTargetPicker();
    } catch (err) {
      try { console.warn('[AirPlay] picker failed', Number(err && err.code) || 0); } catch (e) { /* 무시 */ }
    }
  });

  /* 전체화면 (아이폰은 요소 전체화면이 없어 video 네이티브 전체화면) */
  function fsElement() { return document.fullscreenElement || document.webkitFullscreenElement; }
  function toggleFullscreen() {
    if (fsElement()) {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      return;
    }
    var req = root.requestFullscreen || root.webkitRequestFullscreen;
    if (req) {
      var p = req.call(root);
      if (p && p.then) p.then(function () {
        try { if (screen.orientation && screen.orientation.lock && root.classList.contains('is-touch')) screen.orientation.lock('landscape').catch(function () {}); } catch (e) { /* 무시 */ }
      }).catch(function () { if (video.webkitEnterFullscreen) video.webkitEnterFullscreen(); });
    } else if (video.webkitEnterFullscreen) {
      video.webkitEnterFullscreen();
    }
  }
  function syncFs() { ui.fs.innerHTML = fsElement() ? ICON.fsExit : ICON.fs; }
  document.addEventListener('fullscreenchange', syncFs);
  document.addEventListener('webkitfullscreenchange', syncFs);
  ui.fs.addEventListener('click', function (e) { e.stopPropagation(); toggleFullscreen(); });

  /* Chromecast (기본 미디어 리시버) */
  var castContext = null;
  var castSession = null;
  var castConfigured = false;
  var castLoading = false;
  function syncCastButton() {
    if (!ui.cast) return;
    var state = '';
    try { state = castContext && cast.framework && cast.framework.CastState && castContext.getCastState(); } catch (e) { state = ''; }
    // Cast SDK가 없는 환경에서는 버튼을 표시하지 않는다. 기기가 검색되면 자동으로 표시된다.
    ui.cast.hidden = !castConfigured || (state === 'NO_DEVICES_AVAILABLE' && !castSession);
    ui.cast.classList.toggle('is-on', !!castSession);
    ui.cast.setAttribute('aria-label', castSession ? '크롬캐스트 중지' : '크롬캐스트');
  }
  // TVP_CAST_PATCH_V1: create and register a fresh Cast grant before loading.
  function loadCastMedia(session) {
    if (!session || !window.chrome || !chrome.cast || !chrome.cast.media) return Promise.reject(new Error('Cast SDK unavailable'));
    var episode = String(cfg.idx), content = String(cfg.contentId);
    // Older non-Level7 streams retain their existing contract during this rollout.
    var sourceRequest = cfg.pathType === 'e'
      ? window.TvpCastAuth.prepare(cfg, sendFreshNextRequest)
      : Promise.resolve(String(cfg.src || ''));
    return sourceRequest.then(function (url) {
      if (String(cfg.idx) !== episode || String(cfg.contentId) !== content) throw new Error('cast_episode_changed');
      var info = new chrome.cast.media.MediaInfo(window.TvpWithSessionId(url), 'application/x-mpegurl');
      info.streamType = chrome.cast.media.StreamType.BUFFERED;
      var meta = new chrome.cast.media.GenericMediaMetadata();
      meta.title = String(cfg.title || 'TVWiki');
      info.metadata = meta;
      info.customData = { tvp: true };
      var req = new chrome.cast.media.LoadRequest(info);
      req.currentTime = isFinite(video.currentTime) ? Math.max(0, video.currentTime) : 0;
      return session.loadMedia(req);
    });
  }
  function setupCast() {
    if (castConfigured || !window.cast || !cast.framework || !window.chrome || !chrome.cast) return;
    try {
      castContext = cast.framework.CastContext.getInstance();
      castContext.setOptions({
        receiverApplicationId: chrome.cast.media.DEFAULT_MEDIA_RECEIVER_APP_ID,
        autoJoinPolicy: chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED
      });
      castConfigured = true;
      castContext.addEventListener(cast.framework.CastContextEventType.CAST_STATE_CHANGED, syncCastButton);
      castContext.addEventListener(cast.framework.CastContextEventType.SESSION_STATE_CHANGED, function (e) {
        var started = e && (e.sessionState === cast.framework.SessionState.SESSION_STARTED || e.sessionState === cast.framework.SessionState.SESSION_RESUMED);
        var ended = e && e.sessionState === cast.framework.SessionState.SESSION_ENDED;
        if (started) castSession = castContext.getCurrentSession();
        if (ended) castSession = null;
        syncCastButton();
      });
      syncCastButton();
    } catch (e) {
      castConfigured = false;
    }
  }
  function castClick(e) {
    e.stopPropagation();
    setupCast();
    if (!castContext || castLoading) return;
    if (castSession) {
      try { castContext.endCurrentSession(true); } catch (err) { /* 무시 */ }
      castSession = null;
      syncCastButton();
      beacon('cast', 'stop');
      return;
    }
    castLoading = true;
    castContext.requestSession().then(function () {
      castSession = castContext.getCurrentSession();
      return loadCastMedia(castSession);
    }).then(function () {
      video.pause();
      beacon('cast', 'start');
      toast('크롬캐스트로 재생 중입니다', '', null, 3500);
    }).catch(function (err) {
      try { console.warn('[Cast] load failed', Number(err && err.code) || 0); } catch (e) { /* 무시 */ }
      toast('크롬캐스트를 연결하지 못했습니다', '', null, 4500);
      beacon('cast', 'load_err', 0, '');
    }).then(function () {
      castLoading = false;
      syncCastButton();
    });
  }
  if (ui.cast) {
    ui.cast.addEventListener('click', castClick);
    window.addEventListener('tvp-cast-api', setupCast);
    setupCast();
  }

  /* 키보드 */
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key;
    if (k === ' ' || k === 'k' || k === 'K') { e.preventDefault(); togglePlay(); }
    else if (k === 'ArrowLeft' || k === 'j' || k === 'J') { e.preventDefault(); seekBy(-SEEK_STEP); }
    else if (k === 'ArrowRight' || k === 'l' || k === 'L') { e.preventDefault(); seekBy(SEEK_STEP); }
    else if (k === 'ArrowUp') { e.preventDefault(); video.muted = false; video.volume = Math.min(1, video.volume + 0.1); }
    else if (k === 'ArrowDown') { e.preventDefault(); video.volume = Math.max(0, video.volume - 0.1); }
    else if (k === 'f' || k === 'F') { e.preventDefault(); toggleFullscreen(); }
    else if (k === 'm' || k === 'M') { e.preventDefault(); video.muted = !video.muted; }
    else return;
    wake();
  });

  /* 이어보기 */
  var resumeAt = parseFloat(load(storageKey)) || 0;
  var lastSave = 0;
  video.addEventListener('timeupdate', function () {
    var now = Date.now();
    if (now - lastSave < 5000) return;
    lastSave = now;
    var d = video.duration, t = video.currentTime;
    if (!isFinite(d) || t < 10) return;
    if (d - t < 30) store(storageKey, null); else store(storageKey, Math.floor(t));
  });
  video.addEventListener('timeupdate', function () {
    if (!nextEpisode || nextOverlayShown || nextAutoplayCancelled || nextSwitching) return;
    var remaining = video.duration - video.currentTime;
    if (isFinite(remaining) && remaining > 0 && remaining <= 10) showNextOverlay();
  });
  video.addEventListener('ended', function () {
    store(storageKey, null);
    releaseScreenWakeLock();
    if (nextEpisode && !nextAutoplayCancelled && !nextSwitching) {
      playNextEpisode('ended');
      return;
    }
    notifyParent('ended');
  });

  var toastTimer = null;
  function toast(text, btnText, onBtn, ms) {
    ui.toastText.textContent = text;
    ui.toastBtn.textContent = btnText || '';
    ui.toastBtn.style.display = btnText ? '' : 'none';
    ui.toastBtn.onclick = function (e) { e.stopPropagation(); ui.toast.classList.remove('is-show'); if (onBtn) onBtn(); };
    ui.toast.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { ui.toast.classList.remove('is-show'); }, ms || 6000);
  }

  /* 로딩 상태 */
  setClass('is-paused', true);
  setClass('is-loading', true);
  video.addEventListener('waiting', function () { setClass('is-loading', true); });
  video.addEventListener('seeking', function () { setClass('is-loading', true); });
  ['playing', 'canplay', 'seeked', 'pause'].forEach(function (ev) {
    video.addEventListener(ev, function () { if (ev !== 'pause' || video.readyState >= 3) setClass('is-loading', false); });
  });

  var firstPlay = true;
  video.addEventListener('playing', function () {
    setClass('is-error', false);
	
	if (!fsElement()) {
		toggleFullscreen();
    }
	
	
    if (!firstPlay) return;
    firstPlay = false;
    if (!sentOk) {
      sentOk = true;
      var ms = Date.now() - startedAt;
      beacon('ok', ms < 2000 ? 'lt2s' : ms < 5000 ? 'lt5s' : ms < 10000 ? 'lt10s' : 'ge10s');
    }
    notifyParent('playing');
    if (resumeAt > 30 && Math.abs(video.currentTime - resumeAt) < 15) {
      toast(fmt(resumeAt) + '부터 이어서 재생합니다', '처음부터', function () { seekTo(0); });
    }
  });

  /* ------------------------------------------------------------------
   * 오류 표시 / 재시도
   * ------------------------------------------------------------------ */
  // 매니페스트·레벨·키 요청 실패 기록(진단용, err 비콘에 첨부): 코드/실패까지 걸린 ms/화면(v 보임, h 숨김)[/off 오프라인]
  var loadAttempts = [];
  function noteLoadAttempt(code, data) {
    var ms = -1;
    try {
      var st = data && data.stats;
      if (st && st.loading && st.loading.start) ms = Math.round(performance.now() - st.loading.start);
    } catch (e) { /* 무시 */ }
    loadAttempts.push((code || 0) + '/' + ms + '/' + (document.visibilityState === 'visible' ? 'v' : 'h') + (navigator.onLine === false ? '/off' : ''));
    if (loadAttempts.length > 8) loadAttempts.shift();
  }

  var failed = false;
  function fail(det, code, url) {
    if (failed) return;
    failed = true;
    setClass('is-error', true);
    setClass('is-loading', false);
    ui.msgText.textContent = code === 410 ? '재생 시간이 만료되었습니다. 페이지를 새로고침해 주세요.' : '영상을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.';
    ui.retry.style.display = code === 410 ? 'none' : '';
    ui.msgCode.textContent = 'S' + cfg.server + ' · ' + (det || 'error') + (code ? ' · ' + code : '');
    beacon('err', det, code, url, { att: loadAttempts.join(','), up: Math.round((Date.now() - startedAt) / 1000) });
  }

  function refreshSource(forceRelay, stillCurrent) {
    if (currentAutoplayEpisode) {
      // 긴 영상에서는 최초 세션이 만료되므로 현재 회차의 새 세션을 부모에 요청한다.
      return sendFreshNextRequest(currentAutoplayEpisode).then(function (fresh) {
        if (stillCurrent && !stillCurrent()) throw new Error('source_stale');
        updateEpisodeConfig(currentAutoplayEpisode, fresh.hlsUrl, fresh.config);
        return fresh.hlsUrl;
      });
    }
    var sourceUrl = SOURCE_URL;
    if (forceRelay && sourceUrl.indexOf('relay=1') < 0) {
      sourceUrl += (sourceUrl.indexOf('?') < 0 ? '?' : '&') + 'relay=1';
    }
    return fetch(sourceUrl, { cache: 'no-store', credentials: 'same-origin' }).then(function (r) {
      if (r.status === 410) { var e = new Error('expired'); e.code = 410; throw e; }
      if (!r.ok) { var e2 = new Error('source ' + r.status); e2.code = r.status; throw e2; }
      return r.json();
    }).then(function (j) {
      if (stillCurrent && !stillCurrent()) throw new Error('source_stale');
      if (!j || !j.src) throw new Error('source empty');
      cfg.src = j.src;
      ['mode', 'server', 'pathType', 'contentId', 'host', 'poster'].forEach(function (key) {
        if (Object.prototype.hasOwnProperty.call(j, key)) cfg[key] = j[key];
      });
      if (j.iosOld) cfg.iosOld = j.iosOld;
      else delete cfg.iosOld;
      return j.src;
    });
  }

  var hls = null;
  var HlsLib = null;
  var netRetry = 0, mediaRecover = 0, sourceRetry = 0;
  var relayFallbackTried = false;

  function reloadFromFreshSource(det, code, url) {
    if (sourceRetry >= 2) { fail(det, code, url); return; }
    sourceRetry++;
    setClass('is-loading', true);
    var pos = video.currentTime || 0;
    // 직결 매니페스트가 실패한 첫 재시도만 매니페스트·키 중계로 전환한다.
    var forceRelay = cfg.mode === 'direct' && !relayFallbackTried;
    if (forceRelay) relayFallbackTried = true;
    refreshSource(forceRelay).then(function (src) {
      if (engine === 'hls') startHls(src, pos > 1 ? pos : -1);
      else startNative(src, pos);
    }).catch(function (e) {
      if (e.code) { fail(det || 'source', e.code, url); return; }
      // 같은 도메인의 source.php 까지 응답 없이 실패하면 페이지가 닫히는 중이거나 오프라인이다.
      // Safari는 새로고침·iframe 교체 때 진행 중이던 요청을 네트워크 오류(코드 0)로 보고하므로
      // 바로 실패로 기록하지 않고, 3초 뒤에도 화면이 보일 때만 실패 처리한다(페이지가 없어졌으면 실행되지 않는다).
      setTimeout(function () {
        if (document.visibilityState === 'visible') fail(det || 'source', code, url);
      }, 3000);
    });
  }

  ui.retry.addEventListener('click', function (e) {
    e.stopPropagation();
    failed = false;
    loadAttempts = [];
    sourceRetry = 0; netRetry = 0; mediaRecover = 0;
    relayFallbackTried = false;
    setClass('is-error', false);
    reloadFromFreshSource('retry');
  });

  /* ------------------------------------------------------------------
   * 엔진
   * ------------------------------------------------------------------ */
  function destroyHls() {
    airPlayHlsSuspended = null;
    if (airPlayFallback) airPlayFallback.reset();
    p2pSessionActive = false;
    // 새 엔진은 p2pOptions() 의 평소 값으로 만들어지므로 탐색 집중 상태만 정리한다
    clearTimeout(seekFocusTimer);
    seekFocusOn = false;
    if (!hls) return;
    try { if (hls.p2pEngine) hls.p2pEngine.destroy(); } catch (e) { /* 무시 */ }
    try { hls.destroy(); } catch (e) { /* 무시 */ }
    hls = null;
  }

  function startHls(src, startPos) {
    engine = 'hls';
    // 새 매니페스트/릴레이로 갈아탈 때 이전 인스턴스의 재시도 횟수를 넘기지 않는다.
    netRetry = 0;
    mediaRecover = 0;
    destroyHls();
    fragStartByUrl = {};
    // AirPlay를 허용한다. P2P를 사용하는 HLS 재생에서도 Safari의 원격 재생 버튼을 유지한다.
    try { video.disableRemotePlayback = false; } catch (e) { /* 무시 */ }
    var opts = {
      loader: makeLoader(HlsLib),
      enableWorker: true,
      startPosition: typeof startPos === 'number' ? startPos : -1,
      maxBufferLength: 30,
      maxMaxBufferLength: 90,
      backBufferLength: 60,
      // 자막은 외부 파일을 <track>으로 붙인다(loadSubtitle). hls.js 자막 관리자는 매니페스트에 자막이 없으면
      // 영상의 자막 트랙을 모두 disabled 로 꺼 버리므로 만들지 않는다(2026-10-04, 이 사이트 매니페스트엔 자막 없음)
      subtitleStreamController: null,
      subtitleTrackController: null,
      timelineController: null
    };
    var Ctor = HlsLib;
    var useP2P = p2pOk;
    if (useP2P) {
      try {
        if (!HlsWithP2P) HlsWithP2P = P2PEngine.injectMixin(HlsLib);
        opts.p2p = p2pOptions();
        // high-demand 구간을 재생 버퍼보다 짧게 두고, 네트워크 순간 지연을 흡수할 여유를 확보한다.
        opts.maxBufferLength = 30;
        opts.maxMaxBufferLength = 60;
        Ctor = HlsWithP2P;
      } catch (e) {
        Ctor = HlsLib;
        delete opts.p2p;
        useP2P = false;
      }
    }
    try {
      hls = new Ctor(opts);
    } catch (e) {
      // P2P 믹스인에 문제가 있어도 일반 HLS 재생은 유지
      useP2P = false;
      delete opts.p2p;
      opts.maxBufferLength = 30;
      opts.maxMaxBufferLength = 90;
      hls = new HlsLib(opts);
    }
    p2pSessionActive = useP2P;
    var instance = hls;
    hls.on(HlsLib.Events.MANIFEST_PARSED, function () {
      if (hls !== instance) return;
      playSafe();
    });
    hls.on(HlsLib.Events.LEVEL_LOADED, function (ev, data) {
      if (hls !== instance || !data || !data.details) return;
      data.details.fragments.forEach(function (f) { fragStartByUrl[f.url] = f.start; });
    });
    hls.on(HlsLib.Events.FRAG_LOADED, function (ev, data) {
      if (hls === instance) netRetry = 0;
      // CDN 속도 실측(p2p-report.js __cdnRum → cdn_auto_switch.py)
      if (window.__cdnRum) window.__cdnRum.frag(data);
    });
    hls.on(HlsLib.Events.ERROR, function (ev, data) {
      if (hls !== instance) return;
      if (video.webkitCurrentPlaybackTargetIsWireless) return;
      if (data && data.type === HlsLib.ErrorTypes.NETWORK_ERROR && /^(manifest|level|key)/i.test(data.details || '')) {
        noteLoadAttempt(data.response && data.response.code, data);
      }
      if (!data || !data.fatal) return;
      var det = data.details || data.type;
      var code = data.response && data.response.code;
      var url = data.url || (data.frag && data.frag.url) || (data.context && data.context.url) || '';
      if (data.type === HlsLib.ErrorTypes.MEDIA_ERROR) {
        if (mediaRecover === 0) { mediaRecover++; hls.recoverMediaError(); return; }
        if (mediaRecover === 1) { mediaRecover++; hls.swapAudioCodec(); hls.recoverMediaError(); return; }
        fail(det, code, url);
        return;
      }
      if (data.type === HlsLib.ErrorTypes.NETWORK_ERROR) {
        // 매니페스트/키는 토큰이 1회성이라 새 토큰으로 다시 받는다
        if (/^(manifest|level|key)/i.test(det)) { reloadFromFreshSource(det, code, url); return; }
        if (netRetry < 3) {
          netRetry++;
          setTimeout(function () { if (hls === instance && !video.webkitCurrentPlaybackTargetIsWireless) instance.startLoad(video.currentTime > 0 ? video.currentTime : -1); }, 1000 * netRetry);
          return;
        }
        // 직결 세그먼트가 WAF/지역 정책으로 막히면 같은 URL만 반복하지 말고
        // 새 토큰을 발급해 원본 IP 릴레이로 전체 HLS 경로를 전환한다.
        if (cfg.mode === 'direct' && !relayFallbackTried) {
          // reloadFromFreshSource가 forceRelay를 계산해 새 토큰과 릴레이 URL을 발급한다.
          reloadFromFreshSource(det, code, url);
          return;
        }
      }
      if (isIOS && cfg.mode === 'direct' && video.canPlayType('application/vnd.apple.mpegurl') && !triedNativeFallback) {
        triedNativeFallback = true;
        beacon('fallback', det, code, url);
        destroyHls();
        refreshSource().then(function (s) { startNative(s, video.currentTime || 0); }).catch(function () { fail(det, code, url); });
        return;
      }
      fail(det, code, url);
    });
    instance.loadSource(src);
    instance.attachMedia(video);
    airPlayFallback.attach(instance, cfg, sendFreshNextRequest, registerIosOld);
  }

  /* 탐색 직후 집중 받기 (2026-10-25)
   * 버퍼 밖으로 탐색하면 두 가지 때문에 첫 화면이 늦었다(로컬 재현: 앞 2.4초·뒤 3.3초, 조각 하나 0.8초 회선).
   * ① hls.js 는 뒤로 탐색할 때 받던 조각(대개 15초 창 밖이라 대기하던 앞쪽 조각)을 취소하지 않아,
   *    그 조각을 다 받은 뒤에야 탐색 위치를 요청한다.
   * ② P2P 엔진은 highDemand 창 안 조각을 HTTP 로 3개 동시에(피어 조각 5개 추가) 받아 첫 조각이 회선을 나눠 쓴다.
   * 그래서 받던 것을 버리고 탐색 위치부터 다시 받게 하고(stopLoad/startLoad, VOD 라 재생목록은 다시 받지 않음),
   * 앞쪽 버퍼가 SEEK_FOCUS_BUFFER 초 찰 때까지 HTTP 1개·피어 0개로 한 조각씩 받는다.
   * 버퍼 안 탐색은 hls.js 가 바로 재생하므로 건드리지 않는다. 이 리스너는 attachMedia 전에 등록돼 hls.js 보다 먼저 돈다. */
  var SEEK_FOCUS_BUFFER = 10;
  var SEEK_FOCUS_MAX_MS = 15000;
  var seekFocusOn = false;
  var seekFocusTimer = null;

  function bufferedAhead(t) {
    var b = video.buffered;
    for (var i = 0; i < b.length; i++) {
      if (b.start(i) - 0.5 <= t && t < b.end(i)) return b.end(i) - t;
    }
    return 0;
  }

  function applySeekFocus(on) {
    var eng = hls && hls.p2pEngine;
    if (!eng || !eng.applyDynamicConfig) return;
    try {
      eng.applyDynamicConfig({ core: {
        simultaneousHttpDownloads: on ? 1 : P2P_HTTP_DOWNLOADS,
        simultaneousP2PDownloads: on ? 0 : P2P_PEER_DOWNLOADS
      } });
    } catch (e) { /* 무시 */ }
  }

  function endSeekFocus() {
    clearTimeout(seekFocusTimer);
    if (!seekFocusOn) return;
    seekFocusOn = false;
    applySeekFocus(false);
  }

  video.addEventListener('seeking', function () {
    if (video.webkitCurrentPlaybackTargetIsWireless || engine !== 'hls' || !hls || hls.media !== video || !hls.levels || !hls.levels.length) return;
    if (!isFinite(video.duration) || video.readyState < 1) return;
    var t = video.currentTime;
    if (bufferedAhead(t) > 0) return;
    seekFocusOn = true;
    applySeekFocus(true);
    clearTimeout(seekFocusTimer);
    seekFocusTimer = setTimeout(endSeekFocus, SEEK_FOCUS_MAX_MS);
    try {
      hls.stopLoad();
      hls.startLoad(t, true);
    } catch (e) { /* 무시 */ }
  });
  ['progress', 'timeupdate'].forEach(function (ev) {
    video.addEventListener(ev, function () {
      if (seekFocusOn && !video.seeking && bufferedAhead(video.currentTime) >= SEEK_FOCUS_BUFFER) endSeekFocus();
    });
  });
  var triedNativeFallback = false;

  function registerIosOld() {
    var r = cfg.iosOld;
    if (!r || !window.fetch) return Promise.resolve();
    return fetch(r.url, {
      method: 'POST', mode: 'cors', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ c: r.c, auth: r.auth, t: r.t })
    }).then(function () {}, function () {});
  }

  var nativeErrorBound = false;
  var nativeGrantGen = 0;
  function startNative(src, startPos, airPlayReady) {
    engine = 'native';
    var go = function () {
      video.src = window.TvpWithSessionId(src);
      if (startPos > 1) {
        video.addEventListener('loadedmetadata', function once() {
          video.removeEventListener('loadedmetadata', once);
          try { video.currentTime = startPos; } catch (e) { /* 무시 */ }
        });
      }
      video.load();
      playSafe();
    };
    if (!nativeErrorBound) {
      nativeErrorBound = true;
      video.addEventListener('error', function () {
        if (engine !== 'native') return;
        var err = video.error;
        reloadFromFreshSource('native_' + (err ? err.code : 0), 0, cfg.src);
      });
    }
    if (airPlayReady === true) { ++nativeGrantGen; go(); return; }
    // TVP_NATIVE_GRANT_V1: 기본 플레이어는 재생목록·키를 사파리가 직접 받아 토큰을 새로 받지 못한다.
    // IP·UA와 무관한 4시간 서명 재생권 주소로 열어 재요청·망 변경·AirPlay 전달에도 끊기지 않게 한다.
    // relay 모드는 같은 재생권을 54 중계 경로로 연다(중계가 키 주소도 중계로 바꾼다).
    // 발급·등록이 실패하거나 8초가 지나면 기존 토큰 주소(직결은 ios-old 등록 후)로 연다.
    var grantGen = ++nativeGrantGen;
    var grantRelay = cfg.mode === 'relay' ? '/player-stream/' + cfg.host : '';
    if (cfg.pathType === 'e' && window.TvpCastAuth && (cfg.mode === 'direct'
        || (grantRelay && String(src).indexOf(grantRelay + '/v/e/') === 0))) {
      var grantEpisode = String(cfg.idx), grantContent = String(cfg.contentId), grantDone = false;
      var grantStale = function () { return grantDone || grantGen !== nativeGrantGen || engine !== 'native'; };
      var grantFallback = function () {
        if (grantStale()) return;
        grantDone = true;
        if (cfg.mode === 'direct') registerIosOld().then(go); else go();
      };
      // 시간 초과·교체된 발급이 부모 창 세션 갱신(다음 화 요청과 공유)을 건드리지 않게 한다.
      var grantRefresh = function (ep) {
        return grantStale() ? Promise.reject(new Error('native_grant_stale')) : sendFreshNextRequest(ep);
      };
      var grantTimer = setTimeout(grantFallback, 8000);
      window.TvpCastAuth.prepare(cfg, grantRefresh).then(function (url) {
        clearTimeout(grantTimer);
        if (grantStale()) return;
        if (String(cfg.idx) !== grantEpisode || String(cfg.contentId) !== grantContent) return;
        var direct = 'https://' + cfg.host;
        if (grantRelay) {
          if (url.indexOf(direct + '/v/e/') !== 0) { grantFallback(); return; }
          url = grantRelay + url.slice(direct.length);
        }
        grantDone = true;
        src = url;
        go();
      }, function () {
        clearTimeout(grantTimer);
        grantFallback();
      });
    } else if (cfg.mode === 'direct') registerIosOld().then(go); else go();
  }

  function boot() {
    HlsLib = window.Hls || null;
    var nativeOk = !!video.canPlayType('application/vnd.apple.mpegurl');
    var hlsOk = !!(HlsLib && HlsLib.isSupported());
    var startPos = resumeAt > 30 ? resumeAt : -1;
    if (cfg.mode === 'relay' && isIOS && nativeOk) startNative(cfg.src, startPos);
    else if (hlsOk) startHls(cfg.src, startPos);
    else if (nativeOk) startNative(cfg.src, startPos);
    else fail('unsupported');
  }

  /* 재생 전 배너: 영상은 뒤에서 미리 불러오고, 닫기 버튼(사용자 동작)으로 소리와 함께 재생한다 */
  function showBanner() {
    var b = cfg.banner;
    if (!b || !b.img || !/^https?:\/\//i.test(b.url || '')) return;
    var last = parseInt(load(BANNER_KEY), 10);
    if (last > 0 && Date.now() - last < BANNER_INTERVAL_MS) return;
    store(BANNER_KEY, Date.now());
    bannerOpen = true;

    var box = document.createElement('div');
    box.className = 'tvp-ad';
    box.innerHTML =
      '<a class="tvp-ad-link" href="' + esc(b.url) + '" target="_blank" rel="noopener nofollow" referrerpolicy="no-referrer">' +
        '<img class="tvp-ad-img" src="' + esc(isMobile && b.imgMobile ? b.imgMobile : b.img) + '" alt="' + esc(b.alt || '') + '">' +
      '</a>' +
      '<span class="tvp-ad-label">광고</span>' +
      '<button type="button" class="tvp-ad-close" disabled></button>';
    var btn = box.querySelector('.tvp-ad-close');
    var left = BANNER_LOCK_SEC;
    var timer = null;
    function tick() {
      if (left > 0) {
        btn.textContent = left + '초 후 재생할 수 있습니다';
        left -= 1;
        return;
      }
      clearInterval(timer);
      btn.disabled = false;
      btn.innerHTML = '닫고 재생 ' + ICON.play;
    }
    function close() {
      if (!bannerOpen) return;
      clearInterval(timer);
      bannerOpen = false;
      if (box.parentNode) box.parentNode.removeChild(box);
      playSafe();
    }
    // 배너 위 클릭·더블클릭이 플레이어 재생 토글/전체화면으로 새지 않게 막는다
    ['click', 'dblclick', 'pointerdown', 'touchstart'].forEach(function (type) {
      box.addEventListener(type, function (e) { e.stopPropagation(); }, { passive: true });
    });
    btn.addEventListener('click', function () { if (!btn.disabled) close(); });
    // 이미지가 안 뜨면 재생을 막지 않고, 다음 접속에 다시 보여준다
    box.querySelector('.tvp-ad-img').addEventListener('error', function () {
      store(BANNER_KEY, null);
      close();
    });
    tick();
    timer = setInterval(tick, 1000);
    root.appendChild(box);
  }
  showBanner();

  if (window.Hls) {
    boot();
  } else {
    var s = document.createElement('script');
    s.src = HLS_CDN;
    s.onload = boot;
    s.onerror = boot;
    document.head.appendChild(s);
  }
})();


/*추가기능 시작*/

(function () {
	
    /* 중복 실행 방지 */
    if (window.__TVWIKI_EXTRA_FEATURES__) {
        return;
    }
    window.__TVWIKI_EXTRA_FEATURES__ = true;

    /* 기본 객체 */
    var root = document.getElementById('tvp');
    var video = document.getElementById('tvp-video');
    if (!root || !video) {
        return;
    }


	function isFullscreen() {

	return !!(
		document.fullscreenElement ||
		document.webkitFullscreenElement
	);

}	
	
	function nativeLog(message) {

	try {

		if (
			window.NativeApp &&
			typeof window.NativeApp.jsLog === 'function'
		) {
			window.NativeApp.jsLog(message);
		}

	} catch (e) {
		/* 무시 */
	}

}	
	
    function postTop(message) {

        try {

            window.top.postMessage(message, '*');

        } catch (e) {
            /* 무시 */
        }

    }
	
	function isPlayKey(event) {

	return (
		event.code === 'KeyF' ||
		event.code === 'Enter' ||
		event.code === 'NumpadEnter' ||
		event.code === 'Space' ||
		event.key === 'Enter' ||
		event.key === 'Select' ||
		event.keyCode === 23 ||      // DPAD_CENTER
		event.keyCode === 66 ||      // ENTER
		event.key === 'MediaPlayPause'
	);

}
	
	function playPause() {

	nativeLog("player.js : playPause 실행");
	if (video.paused || video.ended) {
	nativeLog("player.js : 현재 비디오 정지 상태, 재생 시작");
		var p = video.play();
		if (p && p.catch) {

			p.catch(function () {});

		}

	} else {
		nativeLog("player.js : 비디오 재생 상태, 정지 실행");
		video.pause();

	}

}
	
	
	/*전체화면 상태 변경 이벤트 시 실행되는 함수*/
    function handleFullscreenChange() {

        if (
            !isFullscreen() &&
            !video.paused
        ) {

            video.pause();

        }

    }
	
	/*키 입력 이벤트 등록 */
    document.addEventListener(
        'keydown',
        function (event) {

            /* Ctrl / Alt / Meta 조합은 건드리지 않는다. */
            if (
                event.ctrlKey ||
                event.altKey ||
                event.metaKey
            ) {
                return;
            }


            /* ----------------------------------------------------
             * 전체화면
             *
             * 좌우 방향키는 Virtual Seek에서 처리
             * ---------------------------------------------------- */

            if (isFullscreen()) {

				nativeLog('TVWiki Player: 키 수신');

				if (isPlayKey(event)) {
					event.preventDefault();
					event.stopPropagation();
					event.stopImmediatePropagation();

					nativeLog('TVWiki Player: 확인/재생 키 수신');

					// 전체화면 여부와 관계없이 재생/일시정지
					playPause();
					return;
				}


                if (
                    event.code === 'ArrowLeft' ||
                    event.key === 'ArrowLeft' ||
                    event.keyCode === 21 ||
                    event.code === 'ArrowRight' ||
                    event.key === 'ArrowRight' ||
                    event.keyCode === 22
                ) {

                    return;
                }
				
				

				

            }


            /* ----------------------------------------------------
             * 비전체화면
             *
             * 확인키 → 재생/일시정지
             * ---------------------------------------------------- */

            if (!isFullscreen() && isPlayKey(event)) {

                event.preventDefault();
                event.stopPropagation();
                event.stopImmediatePropagation();


                nativeLog(
                    'TVWiki Player: 풀스크린 아닌 상태, 확인키 수신'
                );


                postTop({
                    action: 'sendWatchListAddSignToNative'
                });


                playPause();

                return;

            }
			

            /* ----------------------------------------------------
             * 비전체화면 ↑↓
             *
             * 부모 iframe에 포커스 이동
             * ---------------------------------------------------- */

            if (!isFullscreen()) {

                if (
                    event.code === 'ArrowUp' ||
                    event.code === 'ArrowDown'
                ) {

                    event.preventDefault();
                    event.stopPropagation();
                    event.stopImmediatePropagation();


                    nativeLog(
                        'TVWiki Player: 풀스크린 아닌 상태, 방향키 수신'
                    );


                    postTop({
                        action: 'IFRAME_MOVE_FOCUS',
                        direction: event.code
                    });


                    return;

                }

            }

        },
        true
    );
	/*전체화면 상태 변경시 실행되는 이벤트 등록*/
    document.addEventListener(
        'fullscreenchange',
        handleFullscreenChange
    );
	/*전체화면 상태 변경시 실행되는 이벤트 등록*/
    document.addEventListener(
        'webkitfullscreenchange',
        handleFullscreenChange
    );
	
	/*동영상 재생 준비 완료되면 부모 프레임으로 메시지 보내기*/
	{
	  var video = document.getElementById('tvp-video');
	  if (!video) {
		nativeLog("[player.js] 비디오 재생준비 중 video 요소를 찾을 수 없음.");
		return;
	  }

	  var videoReadySent = false;

	  function onVideoReady() {
		if (videoReadySent) return;
		if (video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA) return;

		videoReadySent = true;
		nativeLog("[player.js] onVideoReady 실행");

		// Android NativeApp 로그
		try {
		  if (window.NativeApp &&
			  typeof window.NativeApp.jsLog === 'function') {
			window.NativeApp.jsLog('video 재생 준비 완료');
			nativeLog("[player.js] onVideoReady 실행, 비디오 재생 준비 완료.");
		  }
		} catch (e) {
		  console.warn('[player.js] NativeApp 로그 오류', e);
		}

		// 부모 프레임에 준비 완료 알림
		try {
		  window.top.postMessage({
			action: 'VIDEO_READY'
		  }, '*');
		} catch (e) {
		  console.warn('[player.js] postMessage 오류', e);
		}
	  }

	  video.addEventListener('canplay', onVideoReady);

	  // 이벤트 등록 전에 이미 준비된 경우도 처리
	  onVideoReady();
  
	}
	
})();
