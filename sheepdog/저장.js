// 저장.js — localStorage 한 키. 값 바뀔 때마다 저장하기().
const 저장 = {
  키: "양몰이_v5",
  자료: null,
  기본() {
    return {
      판, 코인:0, 뼈다귀:0, 별:[], 최고탄:0, 돌아온양:0,
      개:[ 저장.새개("보더콜리", 0) ], 선택개:"보더콜리_0",
      출석:{ 연속:0, 마지막:"", 최고:0 }, 훈장:{ 받음:{} }, 기록:{ 쓰담:0, 공:0, 간식:0, 늑대:0, 산책:0, AR:0, 응가:0, 색양:0, 대회:0 }, 대회:{ 최고:{} }, 광고:{ 날:"", 횟수:0 }, 교배:{ 완료시각:0 }, 응가:[], 집:false, 가진집:[], 집안:{ 가짐:[] }, 놀이시간:{ 분:0, 날:"", 초:0, 더:0, 끝낸날:"" }, 날씨:null, 비마지막본:0,
      인트로봄:false, 분양봄:false, 꾹해봄:false, 언어:(navigator.language||"ko").startsWith("ko")?"ko":"en",
      산책:{ 날:"", 걸음:0, 코인:0, 보상:0 }, 설정:{ 효과음:true, 배경음:true, 진동:true, 조작:저장.터치기기()?"조이스틱":"탭" }, 뽑기횟수:0, 마지막접속:0, 미션:{ 날:"", 진행:[0,0,0], 받음:[false,false,false] },
    };
  },
  // 마지막으로 먹은 뒤 흐른 시간만큼 배를 줄인다. 화면 들어올 때마다 부른다.
  배갱신() {
    const 지금 = Date.now();
    for (const 개 of 저장.자료.개) {
      const 시간 = (지금 - (개.먹은시각 || 지금)) / 3600000;
      if (시간 <= 0) continue;
      const 준다 = 시간 * 배_시간당;
      if (준다 < 1) continue;
      개.배 = Math.max(0, (개.배 ?? 70) - 준다);
      개.먹은시각 = 지금;
      if (개.배 < 배고픔선) 개.기분 = Math.max(0, 개.기분 - 준다 * 0.5);   // 배고프면 시무룩
    }
    // 마당에 응가가 남아 있으면 다 같이 기분이 깎인다
    const 응가수 = (저장.자료.응가 || []).length;
    if (응가수) {
      const 시간 = (지금 - (저장.자료.응가마지막본 || 지금)) / 3600000;
      if (시간 > 0) for (const 개 of 저장.자료.개)
        개.기분 = Math.max(0, 개.기분 - 시간 * 응가_기분 * Math.min(응가수, 응가_최대));
    }
    저장.자료.응가마지막본 = 지금;
    저장.비갱신();
  },
  // 비 맞은 만큼 젖고, 다 젖으면 아프다. 집이 있거나 비가 그치면 마른다.
  비갱신() {
    const d = 저장.자료, 지금 = Date.now();
    const 시간 = Math.min(6, (지금 - (d.비마지막본 || 지금)) / 3600000);
    d.비마지막본 = 지금;
    if (시간 <= 0) return;
    const 맞는중 = 저장.비오나() && !d.집;
    for (const 개 of d.개) {
      if (!개.마당) continue;
      if (맞는중) { 개.젖음 = Math.min(100, (개.젖음||0) + 시간*젖음_시간당);
        // 처음 며칠은 젖기만 하고 아프지는 않는다 — 집 살 코인이 모이기 전에 첫날부터 아프면 가혹하다
        const 봐줌 = d.최고탄 < 아픔_봐주는탄;
        if (개.젖음 >= 100 && !개.아픔 && !봐줌) 개.아픔 = 지금; }
      else 개.젖음 = Math.max(0, (개.젖음||0) - 시간*마름_시간당);
      if (개.아픔 && 지금 - 개.아픔 > 아픔_저절로*3600000) { 개.아픔 = 0; 개.젖음 = 0; }
    }
  },
  // 주인장 열쇠 — 주소에 ?주인장=달빛 을 붙이면 전부 열린다 (형 2026-09-18). 스토어 판에는 영향 없음
  주인장열기() {
    try { if (!decodeURIComponent(location.search).includes("주인장=달빛")) return false; } catch(e) { return false; }
    const d = 저장.자료;
    d.코인 = 9999; d.뼈다귀 = 999; d.인트로봄 = true; d.최고탄 = 30; d.집 = "별의집"; d.돌아온양 = 100;
    for (let i = 0; i < 30; i++) d.별[i] = 3;
    견종순서.forEach(견종 => [0,1,2].forEach(색 => {
      if (!d.개.find(g => g.견종 === 견종 && g.털색 === 색)) d.개.push(저장.새개(견종, 색));
    }));
    d.개.forEach((g, i) => { g.레벨 = 20; g.기분 = 100; g.배 = 100; g.마당 = i < 마당최대; g.함께 = g.함께 || {밥:0,놀이:0,날:0,마지막날:""}; g.함께.날 = Math.max(g.함께.날||0, 10); });   // ★ v5.70 형 12/30 「얘들 다 어리데」 — 크기는 레벨이 아니라 함께한 날(5일+)로 자람
    d.선택개 = d.개[0].아이디;
    저장.하기();
    return true;
  },
  // 밤 — 기기 시계로 21시~6시. 시험용 주소 ?밤=1
  밤인가() { try { if (decodeURIComponent(location.search).includes("밤=1")) return true; } catch(e) {} const h = new Date().getHours(); return h>=21 || h<6; },
  비오나() { try { if (decodeURIComponent(location.search).includes("비=1")) return true; } catch(e) {} const w = 저장.자료.날씨; return !!(w && w.비); },
  // 서울 날씨를 30분마다 한 번 본다. 인터넷이 없으면 마지막으로 본 것을 쓴다.
  async 날씨보기() {
    const d = 저장.자료;
    if (d.날씨 && Date.now() - d.날씨.본시각 < 날씨_다시보기) return;
    try {
      const r = await fetch(날씨_주소); const j = await r.json(); const c = j.current || {};
      const 코드 = c.weather_code|0;                    // 51~67 이슬비·비, 80~82 소나기, 95~99 천둥
      const 비 = (c.precipitation||0) > 0 || (코드>=51&&코드<=67) || (코드>=80&&코드<=82) || 코드>=95;
      저장.비갱신();                                     // 날씨가 바뀌기 전까지의 몫을 먼저 셈한다
      d.날씨 = { 비, 본시각: Date.now() }; 저장.하기();
    } catch(e) {}
  },
  아픈개들() { return 저장.자료.개.filter(x => x.마당 && x.아픔); },
  새개(견종, 털색) {
    return { 아이디:견종+"_"+털색, 이름:"", 견종, 털색, 특별:null, 레벨:1, 경험:0, 기분:50, 성격:성격정하기(견종+"_"+털색),
             놀이:{ 날:"", 쓰다듬기:0, 공:0, 부름:0, 터그:0 }, 마당:false, 배:70, 먹은시각:Date.now(),
             함께:{ 밥:0, 놀이:0, 날:0, 마지막날:"" }, 마음:22, 태어난날:저장.오늘() };   // ★ 마음 22 — 처음부터 「익숙」 바로 아래. 부르면 늘짝놓짝 온다
  },
  // ★ 2026-11-12 v5.55 손가락 기기면 조이스틱이 기본 (형 「조이스틱 넣고」). PC 는 탭(클릭)+화살표/WASD
  터치기기() { try { return (window.matchMedia && matchMedia("(pointer:coarse)").matches) || (navigator.maxTouchPoints||0) > 0; } catch(e) { return false; } },
  불러오기() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(저장.키)); } catch(e) {}
    if (!d) d = 저장.마이그레이션_v4() || 저장.기본();
    const 기본 = 저장.기본();
    for (const k in 기본) if (d[k] === undefined) d[k] = 기본[k];
    if (!d.개.length) d.개 = 기본.개;
    // 예전에 저장된 개에는 배가 없다 — 넣어준다 (없으면 NaN 이 되어 화면이 깨진다)
    for (const 개 of d.개) { if (개.배 === undefined) 개.배 = 70; if (!개.먹은시각) 개.먹은시각 = Date.now();
      if (개.함께 === undefined) 개.함께 = { 밥:0, 놀이:0, 날:0, 마지막날:"" };
      if (개.마음 === undefined) 개.마음 = 0;
      if (!개.태어난날) 개.태어난날 = 저장.오늘();
      // ★ 이미 키우던 개는 갑자기 아기로 돌아가면 안 된다. 레벨과 지난 기록으로 함께한 날을 보정한다
      //   단, 방금 만들어진 개(기록이 하나도 없는 새 강아지)는 건드리지 않는다 — 아기부터 시작해야 한다
      if ((개.함께.날||0) === 0 && ((개.레벨||1) > 1 || (개.함께.밥||0) + (개.함께.놀이||0) > 0)) {
        const 추정 = Math.max(개.레벨||1, Math.floor(((개.함께.밥||0)+(개.함께.놀이||0))/6));
        개.함께.날 = Math.min(5, 추정);
      }
      if (개.레벨 >= 3 && (개.마음||0) < 30) 개.마음 = 30;
      if (개.젖음 === undefined) 개.젖음 = 0; if (개.아픔 === undefined) 개.아픔 = 0;
      if (!개.성격) 개.성격 = 성격정하기(개.아이디); }
    // ★ 2026-11-12 v5.55 예전 저장은 조작이 「탭」으로 박혀 있다 — 손가락 기기면 한 번만 조이스틱으로 바꿔 준다. 스스로 고른 사람(조작고름)은 그대로
    if (!d.설정 || typeof d.설정 !== "object") d.설정 = 기본.설정;
    if (!d.설정.조작) d.설정.조작 = 기본.설정.조작;
    { const 처 = d.처음 || (d.처음 = {}); if (!처.조작v555) { 처.조작v555 = true; if (!d.설정.조작고름 && 저장.터치기기()) d.설정.조작 = "조이스틱"; } }
    if (!Array.isArray(d.응가)) d.응가 = [];
    // ★ 2026-09-25 훈장 31개 — 세는 값. 예전 저장엔 없다 → 0 으로. 출석 최고 연속도 따로 둔다(연속이 끊겨도 훈장은 남게)
    if (!d.기록 || typeof d.기록 !== "object") d.기록 = {};
    for (const k of ["쓰담","공","간식","늑대","산책","AR","응가","색양","대회"]) if (typeof d.기록[k] !== "number") d.기록[k] = 0;
    if (!d.출석 || typeof d.출석 !== "object") d.출석 = { 연속:0, 마지막:"", 최고:0 };
    d.출석.최고 = Math.max(d.출석.최고||0, d.출석.연속||0);
    if (!d.훈장 || typeof d.훈장 !== "object" || !d.훈장.받음) d.훈장 = { 받음:{} };
    // ★ 2026-09-24 산 집을 기억한다 — 예전엔 지금 집 하나만 있었다. 산 집끼리는 공짜로 바꿔 쓴다
    if (!Array.isArray(d.가진집)) d.가진집 = [];
    if (d.집 && !d.가진집.includes(d.집)) d.가진집.push(d.집);
    // ★ 2026-09-25 집 안 꾸미기 — 산 가구 목록. 예전 저장엔 없다
    if (!d.집안 || typeof d.집안 !== "object") d.집안 = { 가짐:[] };
    if (!Array.isArray(d.집안.가짐)) d.집안.가짐 = [];
    if (!d.집쉼 || typeof d.집쉼 !== "object") d.집쉼 = {};   // ★ 2026-09-26 낮에 스스로 들어간 강아지 {아이디: 나올 시각}
    // ★ 2026-09-25 놀이 시간(부모 설정) — 분 0 = 끄기
    if (!d.놀이시간 || typeof d.놀이시간 !== "object") d.놀이시간 = { 분:0, 날:"", 초:0, 더:0, 끝낸날:"" };
    if (!d.개.find(x=>x.아이디===d.선택개)) d.선택개 = d.개[0].아이디;
    d.개.forEach(x => { if (x.마당 === undefined) x.마당 = false; });
    if (!d.개.some(x=>x.마당)) d.개[0].마당 = true;
    if (d.분양봄 === undefined) d.분양봄 = (d.최고탄 > 0 || d.인트로봄);   // 하던 사람은 건너뛴다
    저장.자료 = d; 저장.하루갱신(); 저장.미션갱신(); 저장.오프라인코인 = 저장.오프라인계산();
    저장.떠나있던시간 = d.마지막접속 ? (Date.now()-d.마지막접속)/3600000 : 0;   // 반겨주기용 (형 2026-09-21)
    d.마지막접속 = Date.now(); 저장.하기();
  },
  // v4: localStorage['양몰이'] = {탄, 별(객체), 소리, 개('보더콜리')}  — 맺음 사실확인서 2026-09-10
  마이그레이션_v4() {
    let v=null; try { v = JSON.parse(localStorage.getItem("양몰이")); } catch(e) {}
    if (!v || typeof v !== "object") return null;
    const d = 저장.기본();
    const 최고 = Math.max(0, (v.탄|0) - 1);
    d.별 = [];
    const 별v = v.별 || {};
    const 키들 = Array.isArray(별v) ? 별v.map((x,i)=>[i+1,x]) : Object.entries(별v);
    for (const [k,val] of 키들) { const n=parseInt(k)||0; if (n>0) { while (d.별.length<n) d.별.push(0); d.별[n-1]=Math.min(3, val|0); } }
    d.최고탄 = Math.max(최고, d.별.filter(x=>x>0).length);
    d.설정.효과음 = v.소리 !== false; d.설정.배경음 = v.소리 !== false;
    견종순서.forEach(k => { if (d.최고탄 >= v4여는탄[k] && !d.개.find(x=>x.견종===k)) d.개.push(저장.새개(k,0)); });
    if (typeof v.개 === "string" && 견종표[v.개]) { if (!d.개.find(x=>x.견종===v.개)) d.개.push(저장.새개(v.개,0)); d.선택개 = v.개+"_0"; }
    d.인트로봄 = true;
    return d;
  },
  오프라인코인:0,
  떠나있던시간:0,
  오프라인계산() {
    const d=저장.자료; if (!d.마지막접속) return 0;
    const 시간 = Math.min(오프라인코인_최대시간, (Date.now()-d.마지막접속)/3600000); if (시간 < 0.25) return 0;
    const 마리 = Math.min(3, d.개.filter(x=>x.마당).length); return Math.floor(시간 * 오프라인코인_시간당 * Math.max(1,마리) / 2);   // ★ 2026-09-25 마리는 3까지만
  },
  미션갱신() {
    const d=저장.자료, 오늘=저장.오늘();
    if (!d.미션 || d.미션.날 !== 오늘) d.미션 = { 날:오늘, 진행:[0,0,0], 받음:[false,false,false] };
  },
  미션진행(i, n) { 저장.미션갱신(); 저장.자료.미션.진행[i] += (n||1); 저장.하기(); },
  // ★ 2026-09-25 훈장용 셈. 저장까지 한다
  기록더(이름, n) { const d=저장.자료; if (!d) return; if (!d.기록) d.기록={}; d.기록[이름]=(d.기록[이름]||0)+(n||1); 저장.하기(); },
  하기() { try { localStorage.setItem(저장.키, JSON.stringify(저장.자료)); } catch(e) {} },
  초기화() { localStorage.removeItem(저장.키); 저장.불러오기(); },
  오늘() { const t=new Date(); return t.getFullYear()+"-"+String(t.getMonth()+1).padStart(2,"0")+"-"+String(t.getDate()).padStart(2,"0"); },
  하루갱신() {
    const d = 저장.자료, 오늘 = 저장.오늘();
    d.개.forEach(개 => { if (개.놀이.날 !== 오늘) { 개.놀이 = { 날:오늘, 쓰다듬기:0, 공:0, 부름:0, 터그:0 }; 개.기분 = Math.max(0, 개.기분 - 20); } });   // ★ 터그 추가
    // ★ 마당에 있는 개는 하루를 같이 산 것으로 친다. 이 날수가 자라는 기준이 된다 (코인 아니라)
    d.개.forEach(개 => { if (!개.함께) 개.함께 = { 밥:0, 놀이:0, 날:0, 마지막날:"" };
      if (개.마당 && 개.함께.마지막날 !== 오늘) { 개.함께.마지막날 = 오늘; 개.함께.날 = (개.함께.날||0)+1; 개.마음 = (개.마음||0)+5; } });
    if (d.광고.날 !== 오늘) d.광고 = { 날:오늘, 횟수:0 };
    if (!d.산책 || d.산책.날 !== 오늘) d.산책 = { 날:오늘, 걸음:0, 코인:0, 보상:0 };
  },
  출석확인() { // 오늘 안 받았으면 일차 반환, 받았으면 0
    const d = 저장.자료, 오늘 = 저장.오늘();
    if (d.출석.마지막 === 오늘) return 0;
    const 어제 = new Date(); 어제.setDate(어제.getDate()-1);
    const 어제문 = 어제.getFullYear()+"-"+String(어제.getMonth()+1).padStart(2,"0")+"-"+String(어제.getDate()).padStart(2,"0");
    const 연속 = d.출석.마지막 === 어제문 ? d.출석.연속 + 1 : 1;
    return ((연속 - 1) % 7) + 1;
  },
  출석받기() {
    const d = 저장.자료, 일차 = 저장.출석확인(); if (!일차) return null;
    const 어제 = new Date(); 어제.setDate(어제.getDate()-1);
    const 어제문 = 어제.getFullYear()+"-"+String(어제.getMonth()+1).padStart(2,"0")+"-"+String(어제.getDate()).padStart(2,"0");
    d.출석.연속 = d.출석.마지막 === 어제문 ? d.출석.연속 + 1 : 1; d.출석.마지막 = 저장.오늘(); d.출석.최고 = Math.max(d.출석.최고||0, d.출석.연속);
    const 보상 = 일차 === 7 ? { 코인:15, 뼈다귀:3 } : { 코인:5, 뼈다귀:0 };   // ★ 2026-09-25 20/50 → 5/15 (돈은 조금 적게)
    d.코인 += 보상.코인; d.뼈다귀 += 보상.뼈다귀; 저장.하기(); return { 일차, ...보상 };
  },
  개찾기(id) { return 저장.자료.개.find(x=>x.아이디===id); },
  선택개() { return 저장.개찾기(저장.자료.선택개) || 저장.자료.개[0]; },
  별설정(탄, n) { const d=저장.자료; while (d.별.length < 탄) d.별.push(0); d.별[탄-1] = Math.max(d.별[탄-1], n); d.최고탄 = Math.max(d.최고탄, 탄); 저장.하기(); },
  별합() { return 저장.자료.별.reduce((a,b)=>a+b,0); },
};
