// ads.js — 옛 광고.js 그대로 옮김 (port2, 12/31). 광고·결제 훅. 승인 전에는 준비됨 false → 브라우저 미리보기에선 광고 0.
//  · 웹: Google H5 Games Ads (adBreak/adConfig) — 옛 설정 그대로 승인됨 false (승인 메일 오면 true). ?adtest=1 이면 시험 광고.
//  · 앱(Capacitor 안): AdMob (Capacitor.Plugins.AdMob, admob_ids.json) — 아이 대상 표시·G 등급·npa. 옛 앱광고 스위치 그대로.
//  · 하루 셈은 옛 저장 칸 그대로 save.v5.광고 {날, 횟수, 뽑기} (옛 판과 같은 자리라 이어받은 셈이 그대로 이어짐)
'use strict';
const AD_CFG = {
  게시자: 'ca-pub-2824624880449066',
  승인됨: false,      // ← H5 Games Ads 승인 뒤 true
  앱에서도: false,    // ← 앱(TWA)에서도 낼지
  전면_간격판: 3, 전면_간격초: 180, 전면_첫판: 3,
  앱광고: true,       // 진짜 앱(AdMob) 안 광고 스위치
};
const AD_DAY_MAX = 5, AD_GACHA_MAX = 3; // 옛 광고_하루상한 · 광고_뽑기상한
function adDay() { const v = save.v5; if (!v.광고 || v.광고.날 !== today()) v.광고 = { 날: today(), 횟수: 0, 뽑기: 0 }; return v.광고; }
const AD = {
  준비됨: false, 결제준비됨: false, 보는중: false, 마지막상태: '',
  자리: { 뼈다귀: 'bone', 뽑기: 'gacha_more', 이어하기: 'revive', 두배: 'double', 전면: 'interstitial' },
  시험: params.get('adtest') === '1',
  앱안: (() => { try {
    if ((document.referrer || '').startsWith('android-app://')) sessionStorage.setItem('양몰이_앱', '1');
    return sessionStorage.getItem('양몰이_앱') === '1';
  } catch (e) { return false; } })(),
  켜기() {
    if (AD._켬) return; AD._켬 = true;
    if (APP_NATIVE) { if (AD_CFG.앱광고) AD.앱_켜기(); return; }
    const on = AD.시험 || (AD_CFG.승인됨 && (!AD.앱안 || AD_CFG.앱에서도));
    if (!on) return;
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adBreak = window.adConfig = function (o) { window.adsbygoogle.push(o); };
      const s = document.createElement('script'); s.async = true; s.crossOrigin = 'anonymous';
      s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + AD_CFG.게시자;
      s.setAttribute('data-ad-client', AD_CFG.게시자); s.setAttribute('data-ad-frequency-hint', AD_CFG.전면_간격초 + 's');
      s.setAttribute('data-tag-for-child-directed-treatment', '1');
      if (AD.시험) s.setAttribute('data-adbreak-test', 'on');
      s.onerror = () => { AD.준비됨 = false; };
      document.head.appendChild(s);
      window.adConfig({ preloadAdBreaks: 'on', sound: 'on', onReady: () => { AD.준비됨 = true; } });
    } catch (e) { AD.준비됨 = false; }
  },
  준비됨확인() { return AD.준비됨 && (APP_NATIVE || typeof window.adBreak === 'function'); },
  앱: null, 앱아이디: null,
  async 앱_켜기() {
    try {
      const A = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.AdMob; if (!A) return;
      const r = await fetch('admob_ids.json', { cache: 'no-store' }); const id = await r.json();
      await A.initialize({ initializeForTesting: !!id.test, tagForChildDirectedTreatment: true, tagForUnderAgeOfConsent: true, maxAdContentRating: 'General' });
      AD.앱 = A; AD.앱아이디 = id; AD.준비됨 = true;
    } catch (e) { AD.준비됨 = false; }
  },
  _앱옵션(k) { const id = AD.앱아이디; return { adId: id[k], isTesting: !!id.test, npa: true }; },
  async _앱띄우기(rewarded) {
    const A = AD.앱, ev = rewarded ? { 상: 'onRewardedVideoAdReward', 닫: 'onRewardedVideoAdDismissed', 실: 'onRewardedVideoAdFailedToShow' }
      : { 닫: 'interstitialAdDismissed', 실: 'interstitialAdFailedToShow' };
    try { rewarded ? await A.prepareRewardVideoAd(AD._앱옵션('rewarded')) : await A.prepareInterstitial(AD._앱옵션('interstitial')); }
    catch (e) { AD.마지막상태 = 'notReady'; return false; }
    const hs = []; let seen = false, end = false, tm = 0, done;
    const res = new Promise(r => done = r);
    const fin = (v, st) => { if (end) return; end = true; clearTimeout(tm); AD.마지막상태 = st; hs.forEach(h => { try { h.remove(); } catch (e) {} }); bgmResume(); done(v); };
    if (ev.상) hs.push(await A.addListener(ev.상, () => { seen = true; }));
    hs.push(await A.addListener(ev.닫, () => fin(rewarded ? seen : true, rewarded ? (seen ? 'viewed' : 'dismissed') : 'viewed')));
    hs.push(await A.addListener(ev.실, () => fin(false, 'other')));
    tm = setTimeout(() => fin(false, 'other'), 180000);
    bgmPause();
    (rewarded ? A.showRewardVideoAd() : A.showInterstitial()).catch(() => fin(false, 'other'));
    return res;
  },
  재생(place) { // 보상형: 끝까지 봤을 때만 true
    AD.마지막상태 = 'notReady';
    if (!AD.준비됨확인()) return Promise.resolve(false);
    if (APP_NATIVE) return AD._앱띄우기(true);
    return new Promise(res => {
      let seen = false, end = false; const fin = v => { if (end) return; end = true; clearTimeout(tm); res(v); };
      const tm = setTimeout(() => fin(false), 90000);
      try { window.adBreak({ type: 'reward', name: place, beforeReward: show => show(), beforeAd: bgmPause, afterAd: bgmResume,
        adViewed: () => { seen = true; }, adDismissed: () => { seen = false; },
        adBreakDone: p => { AD.마지막상태 = (p && p.breakStatus) || 'other'; fin(seen && AD.마지막상태 === 'viewed'); } }); } catch (e) { fin(false); }
    });
  },
  전면(name) {
    if (!AD.준비됨확인()) return Promise.resolve(false);
    if (APP_NATIVE) return AD._앱띄우기(false);
    return new Promise(res => { let end = false; const fin = v => { if (end) return; end = true; clearTimeout(tm); res(v); };
      const tm = setTimeout(() => fin(false), 30000);
      try { window.adBreak({ type: 'next', name, beforeAd: bgmPause, afterAd: bgmResume, adBreakDone: p => fin(!!p && p.breakStatus === 'viewed') }); } catch (e) { fin(false); } });
  },
  광고없음알림() { note(LG('지금은 광고가 없어요', 'No ads right now')); },
  async 뼈다귀() { // 광고 🦴 (하루 5)
    const a = adDay();
    if (!AD.준비됨확인()) return { 됨: false, 이유: '준비중' };
    if (a.횟수 >= AD_DAY_MAX) return { 됨: false, 이유: '다봄' };
    const ok = await AD.재생(AD.자리.뼈다귀);
    if (ok) { a.횟수++; save.bones += 1; writeSave(); }
    return { 됨: ok, 이유: ok ? '' : '취소' };
  },
  async 뽑기한번더() { // 광고 보고 한 번 더 뽑기 (하루 3)
    const a = adDay(); if ((a.뽑기 || 0) >= AD_GACHA_MAX) return { 됨: false, 이유: '다봄' };
    let got = false; await showRewardedAd(() => { got = true; }, AD.자리.뽑기);
    if (got) { a.뽑기 = (a.뽑기 || 0) + 1; writeSave(); }
    return { 됨: got, 이유: got ? '' : '취소' };
  },
  async 이어하기() { return AD.준비됨확인() ? AD.재생(AD.자리.이어하기) : false; },
  async 코인두배() { return AD.준비됨확인() ? AD.재생(AD.자리.두배) : false; },
  깬판: 0, 마지막전면: 0,
  async 전면_시도(stage) { // 판 깨고 「다음」 누를 때만. 3판마다·3분 간격·1~2탄 뒤엔 안 냄
    AD.깬판++;
    if ((stage || 0) < AD_CFG.전면_첫판 || AD.깬판 < AD_CFG.전면_간격판 || Date.now() - AD.마지막전면 < AD_CFG.전면_간격초 * 1000 || !AD.준비됨확인()) return false;
    AD.깬판 = 0; AD.마지막전면 = Date.now(); return AD.전면(AD.자리.전면);
  },
  async 뼈다귀팩() { return false; }, // 결제 자리 (옛 판도 꺼짐)
};
function bgmPause() { try { if (MASTER) MASTER.gain.value = 0; } catch (e) {} }
function bgmResume() { try { if (MASTER) MASTER.gain.value = SOUND_ON ? 1 : 0; } catch (e) {} }
async function showRewardedAd(onReward, place) {
  if (AD.보는중) return false; AD.보는중 = true;
  try { const ok = await AD.재생(place || 'reward');
    if (ok) { if (typeof onReward === 'function') onReward(); } else if (AD.마지막상태 !== 'dismissed') AD.광고없음알림();
    return ok; } finally { AD.보는중 = false; }
}
AD.켜기();
