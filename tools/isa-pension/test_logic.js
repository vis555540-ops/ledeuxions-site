const fs=require('fs');
const h=fs.readFileSync('/home/ledeuxions/ledeuxions-site/tools/isa-pension/index.html','utf8');
const code=h.match(/<script id="logic">([\s\S]*?)<\/script>/)[1];
const m={exports:{}}; new Function('module',code)(m);
const L=m.exports;
let pass=0,fail=0;
function eq(name,got,exp){const g=JSON.stringify(got),e=JSON.stringify(exp);if(g===e){pass++;console.log('PASS',name,g)}else{fail++;console.log('FAIL',name,'got',g,'exp',e)}}
// 손계산 기준 (독립 계산)
// 1 일반형 딱 200만 -> 세금 0
eq('1 일반형 200만 딱',L.isaTax(2000000,'gen').totalTax,0);
// 2 일반형 200만+1원 -> 초과1원 소득세 floor(.09)=0
eq('2 일반형 한도+1원',[L.isaTax(2000001,'gen').excess,L.isaTax(2000001,'gen').totalTax],[1,0]);
// 3 일반형 수익 500만: 초과300만 *9%=270,000, 지방27,000 => 297,000, 세후 4,703,000
eq('3 일반형 500만',[L.isaTax(5000000,'gen').incomeTax,L.isaTax(5000000,'gen').localTax,L.isaTax(5000000,'gen').totalTax,L.isaTax(5000000,'gen').net],[270000,27000,297000,4703000]);
// 4 서민형 400만 딱 0 ; 400만+10000원 => 초과10000*9%=900, 지방90 => 990
eq('4a 서민형 400만 딱',L.isaTax(4000000,'low').totalTax,0);
eq('4b 서민형 400만+1만',L.isaTax(4010000,'low').totalTax,990);
// 5 서민형 1,000만: 초과600만*9%=540,000+54,000=594,000
eq('5 서민형 1000만',L.isaTax(10000000,'low').totalTax,594000);
// 6 총급여 5500만 딱(15%), 5500만+1(12%) , 연금저축 600만+IRP300만(합 900)
const b={incomeType:'wage',ps:6000000,irp:3000000,conv:0,convDest:'ps',prior:0};
let r=L.pensionCredit({...b,income:55000000});
eq('6a 5500만 딱 16.5%',[r.eligible,r.incomeTaxCredit,r.localCredit,r.total],[9000000,1350000,135000,1485000]);
r=L.pensionCredit({...b,income:55000001});
eq('6b 5500만+1원 13.2%',[r.eligible,r.incomeTaxCredit,r.localCredit,r.total],[9000000,1080000,108000,1188000]);
// 7 연금저축 700만 (600 한도), IRP 0: 공제대상 600만
r=L.pensionCredit({...b,ps:7000000,irp:0,income:40000000});
eq('7 연금저축 700만 -> 600만',[r.eligible,r.notCounted,r.total],[6000000,1000000,990000]);
// 8 합산 900 경계: ps 600 + irp 300 =900 -> 900 ; irp 300만+1 -> 900
r=L.pensionCredit({...b,irp:3000001,income:40000000});
eq('8 합산 900만 초과 1원',[r.eligible,r.notCounted],[9000000,1]);
// 9 IRP만 1000만 -> 900만
r=L.pensionCredit({...b,ps:0,irp:10000000,income:40000000});
eq('9 IRP만 1000만 -> 900만',r.eligible,9000000);
// 10 종합소득금액 4500만 딱 15%, +1 12%
eq('10a 종합 4500만 딱',L.ratePct('comp',45000000),15);
eq('10b 종합 4500만+1',L.ratePct('comp',45000001),12);
// 11 50세 전후 동일(함수에 나이 없음) -> 같은 입력 같은 결과
eq('11 나이 무관',L.pensionCredit({...b,income:50000000}).total,L.pensionCredit({...b,income:50000000}).total);
// 12 ISA 전환 2000만 → 추가 200만 ; 기존 900 가득 → 한도 1100, 공제 =1100*16.5%=1,815,000
r=L.pensionCredit({...b,conv:20000000,convDest:'ps',income:50000000});
eq('12 전환2000만 추가200만',[r.extra,r.limit,r.eligible,r.total],[2000000,11000000,11000000,1815000]);
// 13 전환 4000만 → 10% =400만 → 300만 한도 ; limit 1200만
r=L.pensionCredit({...b,conv:40000000,convDest:'irp',income:50000000});
eq('13 전환 4000만 → 300만 캡',[r.extra,r.limit,r.eligible],[3000000,12000000,12000000]);
// 14 전환 + 직전 2년 200만 공제 → 남은 100만
eq('14 전환 prior 200만',L.convExtra(40000000,2000000),1000000);
// 15 전환만 3000만, 기존 납입 0, 도착 IRP: 납입 3000만, 기본 900 + 300 = 1200
r=L.pensionCredit({incomeType:'wage',income:30000000,ps:0,irp:0,conv:30000000,convDest:'irp',prior:0});
eq('15 전환만 3000만 IRP',[r.baseCapped,r.extra,r.eligible],[9000000,3000000,12000000]);
// 16 전환만 3000만 연금저축: 기본 600 + 300 = 900
r=L.pensionCredit({incomeType:'wage',income:30000000,ps:0,irp:0,conv:30000000,convDest:'ps',prior:0});
eq('16 전환만 3000만 연금저축',[r.baseCapped,r.extra,r.eligible],[6000000,3000000,9000000]);
// 입력 오류
eq('p 빈칸',L.parseWon('').empty,true);
eq('p 음수',L.parseWon('-5').ok,false);
eq('p 글자',L.parseWon('abc').ok,false);
eq('p 소수',L.parseWon('1.5').ok,false);
eq('p 큰수',L.parseWon('99999999999999999999').ok,false);
eq('p 콤마',L.parseWon('3,500,000원').v,3500000);
eq('p 100조초과',L.parseWon('100000000000001').ok,false);
console.log('PASS',pass,'FAIL',fail);
