// v1.3에서 재현된 결함의 회귀 시험. 외부 CDN 파일은 실제 주소에서 받아 무결성 검사까지 거친다.
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');
const ROOT=path.join(__dirname,'..'),URL_='https://beconic-diagnosis-ai-dx.netlify.app/';
const html=fs.readFileSync(ROOT+'/public/index.html');
const csp=fs.readFileSync(ROOT+'/netlify.toml','utf8').match(/Content-Security-Policy = "(.*)"/)[1];
const SHOT=process.env.SHOTS;let fail=0;
const ok=(n,c,x)=>{if(!c)fail++;console.log((c?'통과':'실패')+' '+n+(c&&!SHOT?'':' '+JSON.stringify(x??'')))};
const cdn={};
async function mk(b,o={}){const c=await b.newContext({viewport:{width:1440,height:900},locale:'ko-KR',...o});
 await c.route('**/*',async r=>{const u=r.request().url();
  if(u.startsWith(URL_))return u===URL_?r.fulfill({body:html,contentType:'text/html; charset=utf-8',headers:{'Content-Security-Policy':csp}}):r.fulfill({status:404});
  if(u.startsWith('https://cdn.jsdelivr.net/')){if(!cdn[u]){const x=await fetch(u);cdn[u]={body:Buffer.from(await x.arrayBuffer()),contentType:x.headers.get('content-type'),headers:{'access-control-allow-origin':'*'}}}return r.fulfill(cdn[u])}
  return r.abort()});
 const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('console',m=>m.type()==='error'&&p.errs.push(m.text()));
 p.dlg=[];p.answer=true;p.on('dialog',d=>{p.dlg.push(d.message());p.answer?d.accept():d.dismiss()});
 if(o.seed)await p.addInitScript(s=>{if(!sessionStorage.s){sessionStorage.s=1;for(const k in s)localStorage.setItem(k,s[k])}},o.seed);
 await p.goto(URL_);await p.waitForTimeout(300);return p}
const imp=(p,o)=>p.setInputFiles('#importFile',{name:'a.json',mimeType:'application/json',buffer:Buffer.from(typeof o==='string'?o:JSON.stringify(o))}).then(()=>p.waitForTimeout(400));
const T={
async 산식(b){const p=await mk(b);
 let r=await p.evaluate(()=>{loadSample();const r=analyze();STEP=3;RTAB=0;render();return{o:r.priorityOrder.map(t=>[t.t,seqTagTxt(t),t.area]),m:r.matrix,s:r.scores,j:r.judges,e:r.evidenceSupport.score}});
 await p.waitForTimeout(400);r.chart=await p.evaluate(()=>!!Chart.getChart('radarChart'));
 ok('차트 무결성 검사 통과 후 표시',r.chart);ok('샘플: 데이터 정비가 첫 순서',r.o[0][1]==='0단계 선행',r);
 r=await p.evaluate(()=>{let seed=7;const R=()=>(seed=(seed*16807)%2147483647)/2147483647,pk=a=>a[Math.floor(R()*a.length)],sub=(a,q)=>a.filter(()=>R()<q);const c={gate:0,bad:0,tag:0,q2:0,lost:0,lv:0};const lv=s=>s>=75?'high':s>=50?'mid':'low';
  for(let i=0;i<5000;i++){S.basic.problems=sub(PROBLEM_OPTS.slice(0,11),.3);S.diag.sectors=sub(SECTORS,.25);S.diag.repeatChk=sub(chkOpts('repeat').slice(0,-1),.3);S.diag.manualChk=sub(chkOpts('manual').slice(0,-1),.3);S.diag.crmSel=pk(CRM_OPT);for(const k of ['data','tools','aiexp','dxexp','will','capacity','budget'])S.diag[k]=pk(OPT.diag[k].concat(''));const r=analyze();
   if(r.gate){c.gate++;if(!r.priorityOrder[0].gate||Object.values(r.matrix).flat().some(t=>t.t===r.gate.t))c.bad++}
   if([...r.matrix.Q1,...r.matrix.Q3].some(t=>seqTagTxt(t)!=='즉시 착수')||[...r.matrix.Q2,...r.matrix.Q4].some(t=>seqTagTxt(t)!=='정비 필요'))c.tag++;
   if(r.matrix.Q2.some(t=>!/데이터/.test(t.area)))c.q2++;
   const kept=new Set(r.priorityOrder.map(t=>t.area));if(r.applyAreas.some(a=>!kept.has(a)))c.lost++;
   for(const[j,k]of[['AI/DX 준비도','AI/DX 적용성'],['실행 가능성','실행 준비도']]){const J=r.judges[j],s=r.scores[k];if((!J)!==(s===null)||(J&&J.cls!==lv(s)))c.lv++}}return c});
 ok('5,000건: 0단계 항상 첫 순서',r.gate>0&&r.bad===0,r);ok('5,000건: 칸과 표시 일치',r.tag===0);ok('핵심 과제 칸 작동',r.q2>0);ok('누락 과제 없음',r.lost===0);ok('등급과 점수 일치',r.lv===0);
 r=await p.evaluate(()=>{loadSample();Object.assign(S.diag,{will:'낮음',capacity:'높음',budget:'여유'});return analyze().judges['실행 가능성'].txt});ok('의지 낮음이면 즉시 가능 아님',r==='조건부 가능',r);
 r=await p.evaluate(()=>{setState(newState());S.basic.name='X';S.diag.tools='활발';S.diag.will='높음';return analyze().evidenceSupport.coverage});ok('두 항목만으로 커버리지 100% 안 됨',r===0,r);
 r=await p.evaluate(()=>{loadSample();const K=['repeat','manual','crm','marketing','note'];K.forEach(k=>S.diag[k]='');const a=analyze().confidencePct;K.forEach(k=>S.diag[k]='ㅋ'.repeat(40));const b=analyze().confidencePct;const e=['E0','E1','E2','E3','E4'].map(x=>{S.report.evidenceLevel=x;return analyze().confidencePct});return{a,b,e}});ok('글자 수는 점수에 영향 없음',r.a===r.b,r);ok('근거 수준이 충실도에 반영',r.e.every((x,i)=>!i||x>r.e[i-1]),r.e);
 r=await p.evaluate(()=>{loadSample();S.basic.problemRank=['','',''];S.basic.problems=["비용 부담","인력 부족","수기작업 과다","매출 정체"];const a=analyze().problems.map(x=>x.t).join();S.basic.problems.reverse();const b=analyze().problems.map(x=>x.t).join();S.basic.problemRank=['비용 부담','매출 정체',''];return{a,b,c:analyze().problems.map(x=>x.t)}});ok('핵심 문제가 클릭 순서와 무관, 순위 반영',r.a===r.b&&r.c[0]==='비용 부담'&&r.c[1]==='매출 정체',r);
 r=await p.evaluate(()=>{loadSample();S.basic.problems=['신규고객 부족'];S.diag.repeatChk=['고객·거래처 응대'];const a=analyze().applyAreas;S.diag.repeatChk=['리뷰·SNS 관리'];return{a,b:analyze().applyAreas}});ok('응대 업무 선택 시 상담응대 과제',r.a.includes('상담응대')&&!r.b.includes('상담응대'),r);
 r=await p.evaluate(()=>{loadSample();S.basic.problems=PROBLEM_OPTS.slice(0,11);Object.assign(S.diag,{tools:'없음',capacity:'낮음',budget:'없음'});const h=analyze().judges['컨설팅 필요도'].txt;S.basic.problems=['비용 부담'];Object.assign(S.diag,{tools:'활발',aiexp:'있음',dxexp:'있음',will:'높음',capacity:'높음',budget:'여유'});return[h,analyze().judges['컨설팅 필요도'].txt]});ok('컨설팅 필요도가 기업 상태 반영',r[0]==='높음'&&r[1]==='낮음',r);
 ok('스크립트 오류 없음',!p.errs.length,p.errs)},
async 보고서(b){const p=await mk(b);
 let r=await p.evaluate(()=>{loadSample();S.diag.will='낮음';S.diag.risk='내부비밀메모';S.report.reviewNote='검토의견비밀';window.__printing=true;const c=reportPages();window.__internal=true;const i=reportPages();window.__printing=window.__internal=false;return{c:/내부비밀메모|검토의견비밀|의지가 낮|제안 여지|제안하세요/.test(c),i:/내부비밀메모/.test(i)&&/검토의견비밀/.test(i)&&/의지가 낮게/.test(i),pub:c.includes('개인정보 동의 방식 미정립')}});ok('내부 메모가 고객 보고서에 없음',!r.c&&r.i&&r.pub,r);
 r=await p.evaluate(()=>{S.basic.name='A&B상사';S.basic.problems=['기타'];S.basic.problemEtc='매출<비용';STEP=3;RTAB=1;render();return document.querySelector('#reportScroll').innerText});ok('특수문자·조사·영역 수 표기',r.includes('A&B상사는')&&r.includes('매출<비용')&&!/&amp;|&lt;|5대 영역/.test(r)&&r.includes('브런치를'),r.slice(0,200));
 r=await p.evaluate(()=>{loadSample();STEP=3;RTAB=1;render();const s=document.querySelector('#reportScroll svg[viewBox^="-50"]');const v=s.getBoundingClientRect();return[...s.querySelectorAll('text')].every(t=>{const q=t.getBoundingClientRect();return q.left>=v.left-1&&q.right<=v.right+1})});ok('레이더 이름 잘림 없음',r);
 // 편집 문구: 실제 클릭·입력
 await p.evaluate(()=>{loadSample();STEP=3;RTAB=0;render();toggleEdit()});await p.locator('[data-k=keyMsg]').fill('직접 고친 문구');await p.evaluate(()=>toggleEdit());
 ok('편집 문구 저장',await p.evaluate(()=>S.report.overrides.keyMsg?.text==='직접 고친 문구'));
 r=await p.evaluate(()=>{S.diag.data='활용 가능';S.diag.crmSel='CRM·멤버십 운영';render();return[isStale('keyMsg'),printWarnings()]});ok('입력이 바뀌면 편집 문구 경고',r[0]&&r[1].length===3,r);
 p.answer=false;p.dlg.length=0;r=await p.evaluate(()=>{let n=0;window.print=()=>n++;doPrint();return new Promise(s=>setTimeout(()=>s(n),400))});ok('발송 전 확인에서 취소하면 인쇄 안 함',r===0&&p.dlg.length===1,p.dlg);p.answer=true;
 r=await p.evaluate(()=>{let n=0;window.print=()=>n++;doPrint();return new Promise(s=>setTimeout(()=>s(n),400))});ok('확인하면 인쇄',r===1);
 r=await p.evaluate(()=>{const D=Date;return kstDate(new D('2026-12-23T08:30:00+09:00'))});ok('오전 8시 30분도 당일',r==='2026-12-23',r);
 ok('스크립트 오류 없음(보고서)',!p.errs.length,p.errs);
 if(SHOT)for(const i of[0,1]){await p.evaluate(i=>{loadSample();S.report.consultant='홍길동';STEP=3;render();window.__printing=true;window.__internal=!!i;$("#reportScroll").innerHTML=reportPages()},i);await p.waitForTimeout(300);await p.pdf({path:SHOT+`/v14_${i}.pdf`,preferCSSPageSize:true,printBackground:true});await p.evaluate(()=>{window.__printing=window.__internal=false})}},
async 저장(b){const p=await mk(b);const nm=()=>p.evaluate(()=>[S.basic.name,S.report.diagnosisId,Object.keys(S.report.overrides).length]);
 const name=p.locator('#main input').first();await name.fill('가나상사');await p.locator('.chip').first().click();
 await p.evaluate(()=>{S.report.overrides.keyMsg={text:'가나 대외비',base:'x'};S.report.reviewStatus='confirmed'});const a=await nm();
 await name.fill('다라상사');await name.press('Tab');await p.waitForTimeout(200);const c=await nm();
 ok('기업명 변경 시 새 진단 분리',c[0]==='다라상사'&&c[1]!==a[1]&&c[2]===0&&await p.evaluate(()=>S.report.reviewStatus==='not_reviewed'),[a,c]);
 let r=await p.evaluate(()=>Object.values(readStore().items).map(x=>x.basic.name).sort());ok('두 기업 모두 보존',r.join()==='가나상사,다라상사',r);
 p.answer=false;await name.fill('다라상회');await name.press('Tab');ok('같은 기업 이름 수정은 유지',(await nm())[1]===c[1]);p.answer=true;
 await p.evaluate(()=>loadSample());r=await nm();ok('샘플이 앞 기업 정보를 물려받지 않음',r[2]===0&&r[1]!==c[1],r);
 await p.evaluate(id=>openRecord(id),a[1]);r=await nm();ok('목록에서 다시 열기',r[0]==='가나상사'&&r[2]===1,r);
 await p.evaluate(()=>{STEP=1;render()});await p.locator('#main textarea').first().fill('방금 쓴 메모');await p.reload();await p.waitForTimeout(300);ok('쓰고 바로 새로고침해도 보존',await p.evaluate(()=>S.diag.repeat)==='방금 쓴 메모');
 await p.evaluate(id=>deleteRecord(id),a[1]);await p.reload();await p.waitForTimeout(300);r=await p.evaluate(()=>JSON.stringify(localStorage));ok('삭제하면 저장소에서도 사라짐',!r.includes('가나상사')&&r.includes('다라상회'),r.slice(0,80));
 await p.evaluate(()=>{loadSample();STEP=3;RTAB=5;render()});const n0=await p.evaluate(()=>[S.diag.note,analyze().confidencePct]);await p.locator('#reportScroll textarea').fill('검토 의견');r=await p.evaluate(()=>[S.diag.note,analyze().confidencePct,S.report.reviewNote]);ok('검토 의견이 메모·점수를 바꾸지 않음',r[0]===n0[0]&&r[1]===n0[1]&&r[2]==='검토 의견',r);
 ok('스크립트 오류 없음(저장)',!p.errs.length,p.errs);
 const old=JSON.stringify({basic:{name:'옛기업',problems:['매출 정체']},diag:{risk:'옛 리스크',repeatChk:['데이터 기록']},report:{overrides:{keyMsg:'옛 문구'}},savedAt:'2026-10-01T00:00:00.000Z'});
 const q=await mk(b,{seed:{beconic_aidx_v1:old,gven_wb:old}});r=await q.evaluate(()=>[Object.keys(localStorage),Object.keys(readStore().items).length,S.basic.name,S.diag.risk,S.diag.repeatChk,(STEP=3,render(),isStale('keyMsg'))]);ok('구버전 기록 이관',r[0].join()==='beconic_aidx_v2'&&r[1]===1&&r[2]==='옛기업'&&r[3]==='옛 리스크'&&r[4].length===1&&r[5],r)},
async 불러오기(b){const p=await mk(b);const x='<img src=x onerror="window.__x=1">',x2="');window.__x=1;//";
 await imp(p,{basic:{name:x,problems:[x,'매출 정체'],problemRank:[x2],type:x,problemEtc:x},diag:{sectors:[x],data:x,note:x,riskPub:x,risk:x},report:{diagnosisId:x,date:x,evidenceLevel:'E9',reviewStatus:x,reviewDate:x,consultant:x,reviewNote:x,overrides:{keyMsg:x,bad:x}},meta:{diagnosedAt:x}});
 for(const st of[0,1,2,3])for(const t of st===3?[0,1,2,3,4,5]:[0])await p.evaluate(([s,t])=>{STEP=s;RTAB=t;render()},[st,t]);
 await p.evaluate(()=>openRecords());await p.waitForTimeout(300);let r=await p.evaluate(()=>[window.__x||0,S.report.evidenceLevel,S.basic.problems,document.querySelectorAll('img[src=x]').length]);ok('파일 안의 코드가 실행되지 않음',!r[0]&&r[3]===0&&r[1]==='E1'&&r[2].length===1,r);
 await p.reload();await p.evaluate(()=>{STEP=3;render()});await p.waitForTimeout(200);ok('새로고침 뒤에도 실행되지 않음',!(await p.evaluate(()=>window.__x)));
 const before=await p.evaluate(()=>S.report.diagnosisId);for(const bad of['{깨짐','[]','null','{"basic":5}'])await imp(p,bad);ok('잘못된 파일은 기존 진단을 건드리지 않음',before===await p.evaluate(()=>S.report.diagnosisId));
 await p.evaluate(()=>loadSample());const [d]=await Promise.all([p.waitForEvent('download'),p.evaluate(()=>exportData())]);const j=fs.readFileSync(await d.path(),'utf8');await p.evaluate(()=>newDiagnosis());await imp(p,j);ok('내보내기→불러오기 왕복',await p.evaluate(j=>{const o=JSON.parse(j);return['basic','diag','report'].every(k=>JSON.stringify(o[k])===JSON.stringify(S[k]))},j));
 ok('스크립트 오류 없음(불러오기)',!p.errs.length,p.errs)},
async 화면(b){for(const w of[320,375,768,1080,1440]){const p=await mk(b,{viewport:{width:w,height:800}});const bad=[];await p.evaluate(()=>loadSample());for(const st of[0,1,2,3]){await p.evaluate(s=>{STEP=s;render()},st);await p.waitForTimeout(250);const sw=await p.evaluate(()=>document.documentElement.scrollWidth);if(sw>w)bad.push([st,sw]);if(SHOT&&w===375)await p.screenshot({path:SHOT+`/n${st}.png`,fullPage:true})}ok(w+'px 가로 넘침 없음',!bad.length,bad);if(SHOT&&w===1440){await p.evaluate(()=>{STEP=2;render()});await p.waitForTimeout(900);await p.screenshot({path:SHOT+'/nd.png',fullPage:false});await p.evaluate(()=>openRecords());await p.screenshot({path:SHOT+'/nr.png'})}}
 const p=await mk(b);let r=await p.evaluate(()=>{loadSample();STEP=0;render();const l=()=>[...document.querySelectorAll('#main input,#main select,#main textarea')].filter(x=>!(x.labels&&x.labels.length||x.ariaLabel)).length;const a=l();STEP=1;render();const b=l();const c=document.querySelectorAll('.chip')[1];c.focus();c.click();return{a,b,f:document.activeElement.textContent,p:document.activeElement.getAttribute('aria-pressed'),no:[...document.querySelectorAll('.chip,.seg button')].filter(x=>!x.hasAttribute('aria-pressed')).length}});ok('이름표·선택 상태·초점 유지',!r.a&&!r.b&&!r.no&&r.f==='제조'&&r.p==='true',r)}};
(async()=>{const b=await chromium.launch();await Promise.all(Object.entries(T).map(([k,f])=>f(b).catch(e=>{fail++;console.log('실패 '+k+' '+e.stack.slice(0,500))})));await b.close();console.log(fail?`\n실패 ${fail}건`:'\n모두 통과');process.exit(fail?1:0)})();
