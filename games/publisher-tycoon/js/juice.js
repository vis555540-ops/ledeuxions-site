/* ============================================================================
 * juice.js — Publisher Tycoon daily-settlement "juice" (browser-only, cosmetic)
 * ----------------------------------------------------------------------------
 * On every day-advance game.js hands us a read-only settlement summary. We make
 * the numbers FEEL like money changing hands: the header cash COUNTS UP, each
 * earning title floats a "+$X" popup, a 대박 (big hit) sets off a quick flash +
 * sparkles + the 'hit' jingle, and every 7 days a 결산 카드 (weekly report)
 * summarises income / expenses / net + notable beats. Everything is skippable
 * and quick so the day loop never drags. We never mutate game state.
 *
 * Headless sim never loads this file; game.js calls window.Juice.settle() behind
 * a typeof-guard, so the balance sim is untouched.
 * ==========================================================================*/
(function(){
  "use strict";
  var reduced = false;
  try{ reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){}

  function money(n){ return "$" + Math.round(n).toLocaleString(); }
  function tr(en, ko){ try{ return (typeof lang!=="undefined" && lang==="ko") ? ko : en; }catch(e){ return en; } }
  function TT(k, fallback){ try{ if(typeof T==="function"){ var v=T(k); if(v && v!==k) return v; } }catch(e){} return fallback; }

  /* a fixed layer for floating popups / sparkles (created once) */
  function layer(){
    var el = document.getElementById("juice-layer");
    if(!el){ el = document.createElement("div"); el.id = "juice-layer"; el.className = "juice-layer"; document.body.appendChild(el); }
    return el;
  }

  /* header cash counts up (or down) to the already-rendered final value */
  function countUp(from, to){
    var el = document.getElementById("stat-cash"); if(!el) return;
    if(reduced || from === to){ el.textContent = money(to); return; }
    el.classList.add("counting");
    var start = performance.now(), dur = 520;
    function frame(t){
      var k = Math.min(1, (t - start)/dur);
      var e = 1 - Math.pow(1-k, 3);                 // ease-out
      el.textContent = money(from + (to-from)*e);
      if(k < 1) requestAnimationFrame(frame);
      else { el.textContent = money(to); el.classList.remove("counting"); el.classList.add("cash-pop");
             setTimeout(function(){ el.classList.remove("cash-pop"); }, 260); }
    }
    requestAnimationFrame(frame);
  }

  /* float a "+$X" (or "−$X") popup near the header cash stat, staggered */
  function floatPop(text, idx, good){
    var host = layer();
    var anchor = document.getElementById("stat-cash");
    var r = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : {left:20, top:60, width:80};
    var p = document.createElement("div");
    p.className = "settle-pop " + (good ? "pos" : "neg");
    p.textContent = text;
    p.style.left = (r.left + r.width/2 + (idx%2?18:-18)) + "px";
    p.style.top  = (r.top + r.height + 2) + "px";
    p.style.animationDelay = (idx*0.09) + "s";
    host.appendChild(p);
    setTimeout(function(){ if(p.parentNode) p.parentNode.removeChild(p); }, 1500 + idx*90);
  }

  /* 대박 celebration: a quick screen flash, a banner, and a few sparkles */
  function bigHitFlourish(){
    var host = layer();
    if(!reduced){
      var flash = document.createElement("div"); flash.className = "big-hit-flash";
      host.appendChild(flash);
      setTimeout(function(){ if(flash.parentNode) flash.parentNode.removeChild(flash); }, 650);
      for(var i=0;i<14;i++){
        var s = document.createElement("div"); s.className = "spark";
        var ang = (Math.PI*2)*(i/14), dist = 60 + Math.random()*70;
        s.style.left = "50%"; s.style.top = "40%";
        s.style.setProperty("--dx", Math.cos(ang)*dist + "px");
        s.style.setProperty("--dy", Math.sin(ang)*dist + "px");
        s.style.animationDelay = (Math.random()*0.1) + "s";
        host.appendChild(s);
        (function(sp){ setTimeout(function(){ if(sp.parentNode) sp.parentNode.removeChild(sp); }, 900); })(s);
      }
    }
    var banner = document.createElement("div"); banner.className = "big-hit-banner";
    banner.textContent = "🎉 " + TT("settleBigHit", "대박! BIG HIT");
    host.appendChild(banner);
    setTimeout(function(){ if(banner.parentNode) banner.parentNode.removeChild(banner); }, 1600);
  }

  /* ---- weekly report accumulation (module-level; cosmetic, resets on reload) -- */
  var wk = { income:0, expense:0, net:0, best:null, bestRev:0, hits:0, notable:[] };
  function resetWeek(){ wk = { income:0, expense:0, net:0, best:null, bestRev:0, hits:0, notable:[] }; }

  function showWeeklyCard(dayNum){
    // don't stack on top of a decision / award / ending modal — defer (cosmetic)
    var m = document.getElementById("modal");
    if(m && m.classList && m.classList.contains("show")){ resetWeek(); return; }
    var host = layer();
    var old = document.getElementById("weekly-card-ov"); if(old && old.parentNode) old.parentNode.removeChild(old);

    var weekNo = Math.floor(dayNum/7);
    var row = function(lbl, val, cls){ return '<div class="wk-row"><span class="wk-k">'+lbl+'</span><strong class="wk-v '+(cls||"")+'">'+val+'</strong></div>'; };
    var notable = wk.notable.length ? wk.notable.map(function(n){ return '<li>'+n+'</li>'; }).join("")
                                    : '<li class="wk-quiet">'+TT("weeklyNone","a quiet week — nothing blew up")+'</li>';
    var bestLine = wk.best ? row(TT("weeklyBest","Top earner"), wk.best+" ("+money(wk.bestRev)+")", "") : "";

    var ov = document.createElement("div");
    ov.id = "weekly-card-ov"; ov.className = "weekly-ov";
    ov.innerHTML =
      '<div class="weekly-card">' +
        '<div class="wk-tag">'+TT("weeklyH","📊 Weekly Report")+' · '+TT("weekLbl","Week")+' '+weekNo+'</div>' +
        row(TT("weeklyIncome","Income"),   "+"+money(wk.income),  "good") +
        row(TT("weeklyExpenses","Expenses"),"−"+money(wk.expense), "badnum") +
        '<div class="wk-sep"></div>' +
        row(TT("weeklyNet","Net"), (wk.net>=0?"+":"−")+money(Math.abs(wk.net)), wk.net>=0?"good":"badnum") +
        bestLine +
        (wk.hits>0 ? row(TT("weeklyHits","big hits"), "🎉 "+wk.hits, "good") : "") +
        '<div class="wk-note-h">'+TT("weeklyNote","notable this week")+'</div>' +
        '<ul class="wk-note">'+notable+'</ul>' +
        '<div class="wk-foot">'+TT("weeklyTap","tap to continue")+'</div>' +
      '</div>';
    function close(){ if(ov.parentNode) ov.parentNode.removeChild(ov); }
    ov.addEventListener("click", close);
    host.appendChild(ov);
    if(!reduced) requestAnimationFrame(function(){ ov.classList.add("show"); });
    else ov.classList.add("show");
    setTimeout(close, 7000);                     // short duration auto-advance
    resetWeek();
  }

  /* ---- the public hand-off from game.js ---- */
  window.Juice = {
    settle: function(d){
      if(!d) return;
      // 1) cash count-up
      countUp(d.cashBefore, d.cashAfter);
      // 2) per-title "+$X" popups (top few earners, so it never floods)
      var earners = (d.titles||[]).filter(function(t){ return t.rev >= 0.5; })
                                   .sort(function(a,b){ return b.rev - a.rev; }).slice(0,4);
      earners.forEach(function(t,i){ floatPop("+"+money(t.rev), i, true); });
      // 3) settlement sound (bigger jingle on a 대박)
      try{
        if(window.Sfx){
          if(d.bigHit || d.newHit) window.Sfx.play("hit");
          else if(d.dayRev >= 0.5 || earners.length) window.Sfx.play("settle");
        }
      }catch(e){}
      // 4) 대박 flourish
      if(d.bigHit || d.newHit) bigHitFlourish();
      // 5) weekly accumulation + report card every 7 days
      wk.income  += Math.max(0, d.dayRev||0);
      wk.expense += Math.max(0, (d.dayServer||0) + (d.fixed||0) + (d.loanInterest||0));
      wk.net     += (d.dayNet||0);
      (d.titles||[]).forEach(function(t){ if(t.rev > wk.bestRev){ wk.bestRev = t.rev; wk.best = t.name; } });
      if(d.newHit) wk.notable.push(tr("First hit — a title blew up!","첫 대박 — 작품이 떡상!"));
      (d.titles||[]).forEach(function(t){ if(t.bigHit){ wk.hits++; wk.notable.push(tr('"'+t.name+'" became a hit','"'+t.name+'" 가 대박남')); } });
      if(wk.notable.length > 4) wk.notable = wk.notable.slice(0,4);
      if(d.day % 7 === 0) showWeeklyCard(d.day);
    }
  };
})();
