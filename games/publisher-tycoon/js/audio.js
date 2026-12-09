/* ============================================================================
 * audio.js — Publisher Tycoon tasteful WebAudio SFX + quiet ambience (NO files)
 * ----------------------------------------------------------------------------
 * Everything is SYNTHESISED at runtime (simple oscillator + gain envelopes), so
 * there are zero audio assets to download — it stays low-spec. Browser policy
 * forbids autoplay, so the AudioContext is created/resumed on the FIRST user
 * interaction. A clearly-visible MUTE button toggles all sound and persists.
 * prefers-reduced-motion defaults the background music OFF (SFX still available).
 *
 * This file is browser-only. The headless balance sim (tests/sim.js) loads only
 * data.js + game.js, and game.js calls here through typeof-guards, so the sim
 * never touches WebAudio. Exposes: window.Sfx.play(name), window.toggleMute,
 * window.refreshMuteBtn.
 * ==========================================================================*/
(function(){
  "use strict";
  var MUTE_KEY = "publisher_tycoon_muted";
  var AC = window.AudioContext || window.webkitAudioContext;
  var ctx = null, master = null, musicGain = null, started = false, musicTimer = null;
  var reduced = false;
  try{ reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){}

  var muted = false;
  try{ muted = localStorage.getItem(MUTE_KEY) === "1"; }catch(e){}

  function now(){ return ctx ? ctx.currentTime : 0; }

  /* lazily build the audio graph (first interaction only) */
  function ensureCtx(){
    if(ctx || !AC) return ctx;
    try{
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
      musicGain = ctx.createGain(); musicGain.gain.value = 0.0; musicGain.connect(master);
    }catch(e){ ctx = null; }
    return ctx;
  }

  /* one short synthesised blip: freq ramp + quick attack/decay envelope */
  function blip(freq, t0, dur, type, peak, target){
    if(!ctx) return;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || "triangle";
    o.frequency.setValueAtTime(freq, t0);
    if(target && target !== freq) o.frequency.linearRampToValueAtTime(target, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.001, peak||0.14), t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  /* note name → frequency for a tidy little palette (no deps) */
  var F = { C5:523.25, D5:587.33, E5:659.25, F5:698.46, G5:783.99, A5:880.0, C6:1046.5, E6:1318.5, G6:1568.0,
            C4:261.63, E4:329.63, G4:392.0, A4:440.0, G3:196.0, C3:130.8 };

  /* the SFX set — each is a tiny tasteful phrase, kept short and non-annoying */
  var SFX = {
    click:    function(t){ blip(660, t, 0.05, "square", 0.05); },
    buy:      function(t){ blip(F.C5, t, 0.09, "triangle", 0.12); blip(F.G5, t+0.07, 0.11, "triangle", 0.12); },
    release:  function(t){ blip(F.C5, t, 0.09, "triangle", 0.13); blip(F.E5, t+0.08, 0.09, "triangle", 0.13); blip(F.G5, t+0.16, 0.16, "triangle", 0.14); },
    settle:   function(t){ blip(F.G5, t, 0.06, "sine", 0.10, F.C6); blip(F.C6, t+0.06, 0.09, "sine", 0.09); },
    hit:      function(t){ ["C5","E5","G5","C6","E6"].forEach(function(n,i){ blip(F[n], t+i*0.07, 0.16, "square", 0.12); }); blip(F.G6, t+0.42, 0.3, "triangle", 0.11); },
    award:    function(t){ ["G4","C5","E5","G5"].forEach(function(n,i){ blip(F[n], t+i*0.1, 0.22, "triangle", 0.13); }); },
    win:      function(t){ ["C5","E5","G5","C6"].forEach(function(n,i){ blip(F[n], t+i*0.12, 0.3, "triangle", 0.14); }); blip(F.G6, t+0.5, 0.5, "triangle", 0.12); }
  };

  /* --- quiet background music: a soft, slow pentatonic pluck loop (chiptune) --- */
  var MEL = ["C4","E4","G4","A4","G4","E4","C4","G3"];
  var mi = 0;
  function musicStep(){
    if(!ctx || muted){ return; }
    var t = now() + 0.02;
    var n = MEL[mi % MEL.length]; mi++;
    // gentle pluck into musicGain (very low), skip some steps for breathing room
    if(mi % 4 !== 0){
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "triangle"; o.frequency.setValueAtTime(F[n]||F.C4, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      o.connect(g); g.connect(musicGain);
      o.start(t); o.stop(t + 0.6);
    }
    musicTimer = setTimeout(musicStep, 520);
  }
  function startMusic(){
    if(musicTimer || !ctx || muted || reduced) return;
    try{ musicGain.gain.setTargetAtTime(0.05, now(), 0.8); }catch(e){}
    musicStep();
  }
  function stopMusic(){
    if(musicTimer){ clearTimeout(musicTimer); musicTimer = null; }
    try{ if(musicGain) musicGain.gain.setTargetAtTime(0.0, now(), 0.3); }catch(e){}
  }

  /* first interaction: unlock audio, then start the (optional) ambience */
  function unlock(){
    if(started) return;
    started = true;
    if(!ensureCtx()) return;
    try{ if(ctx.state === "suspended") ctx.resume(); }catch(e){}
    if(!muted) startMusic();
  }

  /* public SFX entry — no-op while muted or before first interaction */
  window.Sfx = {
    get muted(){ return muted; },
    play: function(name){
      if(muted) return;
      if(!ctx){ /* not yet unlocked; a click will unlock shortly */ return; }
      try{ if(ctx.state === "suspended") ctx.resume(); }catch(e){}
      var fn = SFX[name]; if(!fn) return;
      try{ fn(now() + 0.01); }catch(e){}
    }
  };

  /* mute button label, localized via game.js's T() when available */
  window.refreshMuteBtn = function(){
    var b = document.getElementById("mute-btn"); if(!b) return;
    var onTxt = "🔊", offTxt = "🔇";
    try{ if(typeof T === "function"){ onTxt = T("muteOff"); offTxt = T("muteOn"); } }catch(e){}
    b.textContent = muted ? offTxt : onTxt;
    b.classList.toggle("muted", muted);
    b.setAttribute("aria-pressed", muted ? "true" : "false");
  };

  window.toggleMute = function(){
    muted = !muted;
    try{ localStorage.setItem(MUTE_KEY, muted ? "1" : "0"); }catch(e){}
    if(muted){ stopMusic(); }
    else { unlock(); startMusic(); window.Sfx.play("click"); }
    window.refreshMuteBtn();
  };

  /* gate audio start on the first real user interaction (browser autoplay policy);
   * also play a soft click on button presses for tactile feedback */
  window.addEventListener("pointerdown", function(e){
    unlock();
    var el = e.target && e.target.closest ? e.target.closest("button, .pc-tab, .bd-row, .card.market-card .buy") : null;
    if(el && el.id !== "mute-btn") window.Sfx.play("click");
  }, true);
  window.addEventListener("keydown", function(e){
    if(e.key === "Enter" || e.key === " ") unlock();
  }, true);

  // set the initial button label once the DOM is ready
  if(document.readyState !== "loading") window.refreshMuteBtn();
  else window.addEventListener("DOMContentLoaded", window.refreshMuteBtn);
})();
