(function(){
'use strict';
var $=function(s){return document.querySelector(s)};
var TIERS=[
 {n:'Tourist Trap',p:10,e:'\u2B1C'},
 {n:'Bit Cute',p:15,e:'\uD83D\uDFE8'},
 {n:'Local',p:30,e:'\uD83D\uDFE9'},
 {n:'Little Rippa',p:55,e:'\uD83D\uDFE6'},
 {n:'Fair Dinkum',p:80,e:'\uD83D\uDFEA'},
 {n:'One in a Bunyip',p:100,e:'\uD83D\uDFE7'}
];
var TIMEOUT_E='\u2B1B', SECS=20, N_PROMPTS=7, MAX=700, KM_PER_PT=10, EPOCH=Date.UTC(2026,11,1);
var RANKS=[[0,'Backyard Tourist'],[151,'Weekend Warrior'],[251,'Road Tripper'],[351,'Outback Local'],[451,'Station Hand'],[551,'Bush Legend'],[651,'Bunyip Whisperer']];
var STAGES=[
 {a:'#ffd9a0',b:'#ff9f6b',l1:'#b5502a',l2:'#8a3a1c',x:'12%',y:'66%',o:1},
 {a:'#ffeec2',b:'#9fd8ff',l1:'#c05a30',l2:'#92401f',x:'24%',y:'42%',o:1},
 {a:'#cdeaff',b:'#6fb8f0',l1:'#c8643a',l2:'#9a4624',x:'38%',y:'26%',o:1},
 {a:'#bfe3ff',b:'#5aa9e6',l1:'#c9683c',l2:'#9b4825',x:'52%',y:'18%',o:1},
 {a:'#cde7ff',b:'#7fb7e8',l1:'#c8643a',l2:'#9a4624',x:'66%',y:'26%',o:1},
 {a:'#ffe0a3',b:'#ffa05a',l1:'#b85430',l2:'#8a3a1c',x:'80%',y:'46%',o:1},
 {a:'#ffa56e',b:'#c8465a',l1:'#8a3a30',l2:'#5e2420',x:'90%',y:'68%',o:1},
 {a:'#5b3a8a',b:'#1c1f4a',l1:'#3a2438',l2:'#22142a',x:'96%',y:'90%',o:0}
];

/* ---------- text matching ---------- */
function tokens(s){return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/&/g,' and ').replace(/['\u2019`]/g,'').replace(/[^a-z0-9]+/g,' ').trim().split(' ').filter(Boolean)}
function norm(s){var t=tokens(s);if(t.length>1&&(t[0]==='the'||t[0]==='a'||t[0]==='an'))t.shift();return t.join('')}
function lev(a,b,max){
  if(Math.abs(a.length-b.length)>max)return max+1;
  var prev=[],cur=[],i,j;
  for(j=0;j<=b.length;j++)prev[j]=j;
  for(i=1;i<=a.length;i++){
    cur[0]=i;var rowMin=cur[0];
    for(j=1;j<=b.length;j++){
      cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a.charCodeAt(i-1)===b.charCodeAt(j-1)?0:1));
      if(cur[j]<rowMin)rowMin=cur[j];
    }
    if(rowMin>max)return max+1;
    var t=prev;prev=cur;cur=t;
  }
  return prev[b.length];
}
var INDEX={};
function build(){
  CATS.forEach(function(c){
    var map={},extra=[],list=[];
    c.byId=true;
    c.t.forEach(function(s,ti){
      s.split(',').forEach(function(e){
        e=e.trim();if(!e)return;
        var parts=e.split('|'),name=parts[0].trim();
        if(ti===5||ti===4)(c.rare=c.rare||[]).push(name);
        if(ti===5)(c.top=c.top||[]).push(name);
        parts.forEach(function(p){
          var k=norm(p);if(k&&!(k in map)){map[k]={t:ti,n:name};}
        });
        var low=name.toLowerCase();
        (c.strip||[]).forEach(function(st){
          var v=null;
          if(st.charAt(0)===' '&&low.slice(-st.length)===st)v=name.slice(0,name.length-st.length);
          else if(st.charAt(st.length-1)===' '&&low.indexOf(st)===0)v=name.slice(st.length);
          if(v)extra.push([norm(v),{t:ti,n:name}]);
        });
      });
    });
    extra.forEach(function(x){if(x[0]&&!(x[0] in map))map[x[0]]=x[1]});
    for(var k in map)list.push([k,map[k]]);
    INDEX[c.id]={map:map,list:list,cat:c};
  });
}
function lookup(catId,text){
  var ix=INDEX[catId],k=norm(text);
  if(!k)return {kind:'empty'};
  var tries=[k];
  if(k.slice(-2)==='es')tries.push(k.slice(0,-2));
  if(k.slice(-1)==='s')tries.push(k.slice(0,-1));
  for(var i=0;i<tries.length;i++){if(ix.map[tries[i]])return {kind:'hit',e:ix.map[tries[i]]}}
  var max=k.length>=10?2:(k.length>=5?1:0);
  if(max){
    var best=null,bd=99;
    ix.list.forEach(function(it){var d=lev(k,it[0],max);if(d<bd){bd=d;best=it[1]}});
    if(best&&bd<=max)return {kind:'fuzzy',e:best};
  }
  return {kind:'none'};
}

/* ---------- seeded rounds ---------- */
function hash(s){var h=1779033703^s.length;for(var i=0;i<s.length;i++){h=Math.imul(h^s.charCodeAt(i),3432918353);h=h<<13|h>>>19}h=Math.imul(h^h>>>16,2246822507);h=Math.imul(h^h>>>13,3266489909);return (h^=h>>>16)>>>0}
function rng(seed){var a=hash(seed);return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function shuffleRound(seed){
  var r=rng(seed),ids=CATS.map(function(c){return c.id});
  for(var i=ids.length-1;i>0;i--){var j=Math.floor(r()*(i+1));var t=ids[i];ids[i]=ids[j];ids[j]=t}
  return ids.slice(0,N_PROMPTS);
}
function dailyKeyFromSeed(seed){
  var m=/^daily-(\d{4}-\d{2}-\d{2})$/.exec(seed);
  return m?m[1]:null;
}
function keyFromDayIndex(i){
  var t=new Date(EPOCH+i*864e5),m=t.getUTCMonth()+1,d=t.getUTCDate();
  return t.getUTCFullYear()+'-'+(m<10?'0':'')+m+'-'+(d<10?'0':'')+d;
}
function dayIndexFromKey(key){
  var p=key.split('-');
  return Math.round((Date.UTC(+p[0],+p[1]-1,+p[2])-EPOCH)/864e5);
}
/* Daily prompts: same seed => same trek for everyone. With 18 categories and
   7 prompts a day a true 7-day exclusive window is impossible (needs 49).
   From 4 Dec 2026 we walk forward from EPOCH, always taking the least-used
   recent categories so a prompt never repeats the next day and appears at
   most 3 times in any 7-day window. 1–3 Dec 2026 stay on the original
   shuffle so today's published trek does not change. Practice / mate
   challenges still use shuffleRound. */
function makeRound(seed){
  var daily=dailyKeyFromSeed(seed);
  if(daily) return dailyRound(daily);
  return shuffleRound(seed);
}
function dailyRound(key){
  var end=dayIndexFromKey(key);
  if(!(end>=0)) return shuffleRound('daily-'+key);
  var hist=[],d,ids;
  for(d=0;d<=end;d++){
    var k=keyFromDayIndex(d);
    ids=d<=2?shuffleRound('daily-'+k):pickSpacedDay(d,hist,'daily-'+k);
    hist.push(ids);
  }
  return hist[end];
}
function pickSpacedDay(d,hist,seed){
  var all=CATS.map(function(c){return c.id}),r=rng(seed);
  function lastUsed(id){
    for(var k=d-1;k>=0;k--) if(hist[k].indexOf(id)>=0) return k;
    return -9999;
  }
  function recentUses(id){
    var n=0,from=Math.max(0,d-6),k;
    for(k=from;k<d;k++) if(hist[k].indexOf(id)>=0) n++;
    return n;
  }
  var scored=all.map(function(id){return {id:id,lu:lastUsed(id),recent:recentUses(id),tie:r()}});
  scored.sort(function(a,b){
    if(a.recent!==b.recent) return a.recent-b.recent;
    if(a.lu!==b.lu) return a.lu-b.lu;
    return a.tie-b.tie;
  });
  var picked=[],used={},i;
  function take(ok){
    for(i=0;i<scored.length&&picked.length<N_PROMPTS;i++){
      if(used[scored[i].id]||!ok(scored[i])) continue;
      picked.push(scored[i].id); used[scored[i].id]=1;
    }
  }
  take(function(s){return d-s.lu>1&&s.recent<3});
  take(function(s){return d-s.lu>1});
  take(function(){return true});
  return picked;
}
function topPick(seed,catId){var c=INDEX[catId].cat,r=rng(seed+'|'+catId);return c.top[Math.floor(r()*c.top.length)]}

/* ---------- storage ---------- */
var KEY='bunyip.v1',mem=null;
function load(){
  if(mem)return mem;
  try{mem=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){mem=null}
  if(!mem||typeof mem!=='object')mem={daily:{},stats:{played:0,best:0,streak:0,lastDaily:null}};
  return mem;
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(mem))}catch(e){}}
function pad(n){return (n<10?'0':'')+n}
function todayKey(d){d=d||new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())}
function dailyNo(d){d=d||new Date();return Math.round((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-EPOCH)/864e5)+1}
function fmt(n){return n.toLocaleString('en-AU')}
function rankFor(p){var r=RANKS[0][1];RANKS.forEach(function(x){if(p>=x[0])r=x[1]});return r}

/* ---------- UI helpers ---------- */
var screens=['home','play','result'];
function show(id){screens.forEach(function(s){$('#'+s).classList.toggle('on',s===id)});window.scrollTo(0,0)}
function stage(i){
  var s=STAGES[Math.max(0,Math.min(STAGES.length-1,i))],st=document.documentElement.style;
  st.setProperty('--sky1',s.a);st.setProperty('--sky2',s.b);st.setProperty('--land1',s.l1);st.setProperty('--land2',s.l2);
  st.setProperty('--sun-x',s.x);st.setProperty('--sun-y',s.y);$('#sun').style.opacity=s.o;
}
var toastT;
function toast(t){var el=$('#toast');el.textContent=t;el.classList.add('on');clearTimeout(toastT);toastT=setTimeout(function(){el.classList.remove('on')},2200)}
function buzz(ms){try{if(navigator.vibrate)navigator.vibrate(ms)}catch(e){}}
function el(tag,cls,text){var e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e}

/* ---------- game state ---------- */
var S=null,timerId=null;
function startRound(mode,seed){
  var ids=makeRound(seed);
  S={mode:mode,seed:seed,ids:ids,i:0,res:[],score:0,phase:'idle',lock:0};
  show('play');showPrompt();
}
function modeLabel(){return S.mode==='daily'?'Daily trek #'+dailyNo():(S.mode==='mate'?'Mate\u2019s challenge':'Trek on')}
function showPrompt(){
  var id=S.ids[S.i],cat=INDEX[id].cat;
  stage(S.i);
  $('#hudN').textContent=(S.i+1)+' / '+N_PROMPTS;
  $('#hudMode').textContent=modeLabel();
  $('#promptText').textContent=cat.prompt;
  $('#answerArea').style.display='';$('#revealArea').style.display='none';$('#revealArea').textContent='';
  var inp=$('#ansInput');inp.value='';inp.disabled=false;$('#goBtn').disabled=false;
  setMsg('','');updateHud(S.score);
  var bar=$('#timer');bar.style.visibility='';$('#sec').style.visibility='';bar.classList.remove('low');bar.firstElementChild.style.transform='scaleX(1)';$('#sec').textContent=SECS+'s';
  S.phase='wait';S.attempts=0;
  clearInterval(timerId);
  var t0=performance.now()+700;
  S.deadline=t0+SECS*1000;
  timerId=setInterval(tick,100);
  setTimeout(function(){try{inp.focus({preventScroll:true})}catch(e){}},50);
}
function tick(){
  var now=performance.now();
  if(S.phase==='wait'){if(now>=S.deadline-SECS*1000)S.phase='run';else return}
  if(S.phase!=='run')return;
  var left=Math.max(0,S.deadline-now),f=left/(SECS*1000);
  $('#timer').firstElementChild.style.transform='scaleX('+f+')';
  $('#timer').classList.toggle('low',left<5000);
  $('#sec').textContent=Math.ceil(left/1000)+'s';
  if(left<=0)finishPrompt(null,null);
}
function setMsg(t,c){var m=$('#msg');m.textContent=t;m.className='msg '+(c||'')}
function updateHud(score,km){$('#hudScore').textContent=score+' pts \u00B7 '+fmt(score*KM_PER_PT)+' km';$('#roadKm').textContent=fmt(score*KM_PER_PT)+' km';
  $('#ute').style.left='calc((100% - 54px) * '+Math.min(1,score/MAX)+')'}
function submit(e){
  if(e)e.preventDefault();
  if(S.phase!=='run'&&S.phase!=='wait')return;
  var inp=$('#ansInput'),txt=inp.value.trim();
  if(!txt){setMsg('Type something, mate.','hint');return}
  var id=S.ids[S.i],r=lookup(id,txt);
  if(r.kind==='hit'){finishPrompt(r.e,txt);return}
  if(r.kind==='fuzzy'){inp.value=r.e.n;setMsg('Did you mean \u201C'+r.e.n+'\u201D? Hit Go to lock it in.','hint');return}
  S.attempts++;
  setMsg('No echo \u2013 the bush telegraph doesn\u2019t know that one. Try another!','bad');
  var f=$('#ansForm');f.classList.remove('shake');void f.offsetWidth;f.classList.add('shake');buzz(60);
  inp.select();
}
function finishPrompt(entry,typed){
  if(S.phase==='reveal')return;
  S.phase='reveal';clearInterval(timerId);
  var id=S.ids[S.i],cat=INDEX[id].cat,top=topPick(S.seed,id);
  var item=entry?{cat:id,tier:entry.t,pts:TIERS[entry.t].p,answer:entry.n,top:top}:{cat:id,tier:-1,pts:0,answer:'',top:top};
  S.res.push(item);S.score+=item.pts;
  $('#ansInput').disabled=true;$('#goBtn').disabled=true;
  $('#answerArea').style.display='none';$('#timer').style.visibility='hidden';$('#sec').style.visibility='hidden';
  var box=$('#revealArea');box.style.display='';box.textContent='';
  var wrap=el('div','reveal '+(entry?'t'+entry.t:'tx'));
  var badge=el('span','badge '+(entry?'t'+entry.t:'tx'),entry?TIERS[entry.t].n:'Time\u2019s up');
  wrap.appendChild(badge);
  wrap.appendChild(el('div','big','+'+item.pts));
  if(entry)wrap.appendChild(el('div','you',entry.n));
  else wrap.appendChild(el('div','you','No answer, no kilometres.'));
  var last=S.i===N_PROMPTS-1;
  var nb=el('button','btn',last?'See my trek':'Next prompt');nb.id='nextBtn';nb.type='button';
  nb.addEventListener('click',next);wrap.appendChild(nb);
  box.appendChild(wrap);
  updateHud(S.score);
  S.lock=performance.now()+350;
  if(entry&&entry.t>=4)buzz([40,40,80]);else buzz(30);
  setTimeout(function(){try{nb.focus({preventScroll:true})}catch(e){}},60);
}
function next(){
  if(S.phase!=='reveal'||performance.now()<S.lock)return;
  if(S.i<N_PROMPTS-1){S.i++;showPrompt()}else finishRound();
}
function finishRound(){
  var d=load(),st=d.stats;
  var rec={mode:S.mode,seed:S.seed,score:S.score,res:S.res,no:S.mode==='daily'?dailyNo():null};
  if(S.mode==='daily'){
    var key=todayKey(),y=new Date();y.setDate(y.getDate()-1);
    st.streak=(st.lastDaily===todayKey(y))?(st.streak||0)+1:1;st.lastDaily=key;
    d.daily[key]=rec;
  }
  st.played=(st.played||0)+1;if(S.score>(st.best||0))st.best=S.score;
  save();renderResult(rec);
}
function squares(res){return res.map(function(r){return r.tier<0?TIMEOUT_E:TIERS[r.tier].e}).join('')}
function renderResult(rec){
  stage(7);show('result');S=S&&S.res===rec.res?S:{mode:rec.mode,seed:rec.seed,ids:rec.res.map(function(r){return r.cat}),res:rec.res,score:rec.score,phase:'done'};
  S.rec=rec;
  $('#resTitle').textContent=rec.mode==='daily'?'Daily trek #'+rec.no:(rec.mode==='mate'?'Mate\u2019s challenge':'Trek on');
  $('#resScore').textContent=rec.score+' / '+MAX;
  $('#resKm').textContent=fmt(rec.score*KM_PER_PT)+' km on the odometer';
  $('#resRank').textContent=rankFor(rec.score);
  var sq=$('#resSquares');sq.textContent='';
  rec.res.forEach(function(r){var i=el('i');i.className=r.tier<0?'tx':'t'+r.tier;i.setAttribute('title',r.tier<0?'Timed out':TIERS[r.tier].n);sq.appendChild(i)});
  var log=$('#resLog');log.textContent='';
  rec.res.forEach(function(r){
    var c=INDEX[r.cat].cat,it=el('div','it '+(r.tier<0?'tx':'t'+r.tier)),l=el('div','l');
    l.appendChild(el('b',null,r.tier<0?'(timed out)':r.answer));
    l.appendChild(el('span','best','One in a Bunyip: '+r.top));
    l.appendChild(el('span',null,(function(t){return t.charAt(0).toUpperCase()+t.slice(1)})(c.prompt.replace(/^Name (an?|the) /,''))+' \u00B7 '+(r.tier<0?'Time\u2019s up':TIERS[r.tier].n)));
    it.appendChild(l);it.appendChild(el('div','p','+'+r.pts));log.appendChild(it);
  });
  $('#btnMate').style.display=rec.mode==='daily'?'none':'';
  paintResultBoard(rec);
}
function baseUrl(){return /^https?:/.test(location.protocol)?location.origin+location.pathname:''}
function shareText(rec){
  var head=rec.mode==='daily'?'BUNYIP Daily #'+rec.no:'BUNYIP trek '+rec.seed;
  var t=head+' \uD83D\uDEFB\n'+rec.score+'/'+MAX+' pts \u00B7 '+fmt(rec.score*KM_PER_PT)+' km \u00B7 '+rankFor(rec.score)+'\n'+squares(rec.res);
  var u=baseUrl();
  if(u)t+='\n'+(rec.mode==='daily'?u:u+'#c='+rec.seed);
  return t;
}
function copy(text,okMsg){
  function fallback(){var ta=el('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();var ok=false;try{ok=document.execCommand('copy')}catch(e){}document.body.removeChild(ta);toast(ok?okMsg:'Copy failed \u2013 select and copy manually')}
  if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(function(){toast(okMsg)},fallback)}else fallback();
}
function share(text,okMsg){
  if(navigator.share&&/Mobi|Android|iPhone|iPad/.test(navigator.userAgent)){navigator.share({text:text}).catch(function(err){if(err&&err.name!=='AbortError')copy(text,okMsg)})}
  else copy(text,okMsg);
}


/* ---------- optional Supabase leaderboard ---------- */
function cfg(){
  var c=window.BUNYIP_CONFIG||{},url=(c.SUPABASE_URL||'').trim().replace(/\/$/,''),key=(c.SUPABASE_ANON_KEY||'').trim();
  if(!url||!key)return null;
  if(url.indexOf('YOUR_')===0||key.indexOf('YOUR_')===0)return null;
  if(url.indexOf('https://')!==0)return null;
  return {url:url,key:key};
}
function boardHeaders(c){return {'apikey':c.key,'Authorization':'Bearer '+c.key,'Content-Type':'application/json','Accept':'application/json'}}
function postedFlag(day){return 'bunyip.board.'+day}
function hasPosted(day){try{return localStorage.getItem(postedFlag(day))==='1'}catch(e){return false}}
function markPosted(day){try{localStorage.setItem(postedFlag(day),'1')}catch(e){}}
function savedName(){try{return localStorage.getItem('bunyip.board.name')||''}catch(e){return ''}}
function rememberName(n){try{localStorage.setItem('bunyip.board.name',n)}catch(e){}}
function validName(n){
  n=(n||'').trim().replace(/\s+/g,' ');
  if(n.length<2||n.length>16)return null;
  if(/[\u0000-\u001f\u007f]/.test(n))return null;
  return n;
}
function fetchBoard(day){
  var c=cfg();if(!c)return Promise.resolve(null);
  var q=c.url+'/rest/v1/scores?day=eq.'+encodeURIComponent(day)+'&select=name,score,created_at&order=score.desc,created_at.asc&limit=15';
  return fetch(q,{headers:boardHeaders(c)}).then(function(r){if(!r.ok)throw new Error('board '+r.status);return r.json()});
}
function postScore(day,name,score){
  var c=cfg();if(!c)return Promise.reject(new Error('off'));
  var h=boardHeaders(c);h.Prefer='return=minimal';
  return fetch(c.url+'/rest/v1/scores',{method:'POST',headers:h,body:JSON.stringify({day:day,name:name,score:score})})
    .then(function(r){if(!r.ok)return r.text().then(function(t){throw new Error(t||('board '+r.status))});});
}
function renderBoardList(box,rows){
  box.textContent='';
  if(!rows||!rows.length){box.appendChild(el('div','empty','No scores on the board yet. Be the first.'));return}
  var list=el('ol');
  rows.forEach(function(row,i){
    var li=el('li');
    li.appendChild(el('span','who',(i+1)+'. '+row.name));
    li.appendChild(el('span','sc',row.score+' pts'));
    list.appendChild(li);
  });
  box.appendChild(list);
}
function loadBoardInto(box,day){
  box.textContent='';
  fetchBoard(day).then(function(rows){renderBoardList(box,rows)}).catch(function(){
    box.textContent='';
    box.appendChild(el('div','err',"Board's having a rest. Try again later."));
  });
}
function paintHomeBoard(){
  var card=$('#homeBoard'),list=$('#homeBoardList'),foot=$('#foot');
  if(!card)return;
  if(!cfg()){card.hidden=true;if(foot)foot.textContent='A fan-made Aussie word game. Rarity tiers are editorial estimates.';return}
  card.hidden=false;
  if(foot)foot.textContent='A fan-made Aussie word game. Rarity tiers are editorial estimates. Posting your daily score to the board is optional.';
  loadBoardInto(list,todayKey());
}
function paintResultBoard(rec){
  var card=$('#resBoard'),form=$('#boardForm'),posted=$('#boardPosted'),list=$('#resBoardList');
  if(!card)return;
  if(!cfg()||!rec||rec.mode!=='daily'){card.hidden=true;return}
  card.hidden=false;
  var day=todayKey(),already=hasPosted(day);
  form.hidden=already;
  posted.hidden=!already;
  var heading=$('#boardHeading');
  if(heading)heading.textContent=already?"Today's trek board":"Get on today's board";
  if(!already){
    var inp=$('#boardName');
    if(inp&&!inp.value)inp.value=savedName();
  }
  loadBoardInto(list,day);
}
function submitBoard(e){
  if(e)e.preventDefault();
  if(!cfg()||!S||!S.rec||S.rec.mode!=='daily')return;
  var day=todayKey(),name=validName($('#boardName').value),score=S.rec.score,btn=$('#boardGo');
  if(!name){toast('Name needs 2\u201316 characters');return}
  if(typeof score!=='number'||score<0||score>MAX||score!==Math.floor(score)){toast('That score cannot be posted');return}
  if(hasPosted(day)){paintResultBoard(S.rec);return}
  btn.disabled=true;
  postScore(day,name,score).then(function(){
    rememberName(name);markPosted(day);toast('You\u2019re on the board');paintResultBoard(S.rec);
  }).catch(function(){
    toast('Could not post just now. Try again in a minute.');
  }).then(function(){btn.disabled=false});
}

/* ---------- home ---------- */
function challengeSeed(){var m=/[#&]c=([A-Za-z0-9_-]{3,24})/.exec(location.hash);return m?m[1]:null}
function renderHome(){
  stage(0);show('home');
  var d=load(),st=d.stats,done=d.daily[todayKey()];
  var s=$('#stats');s.textContent='';
  [[st.played||0,'Played'],[st.best||0,'Best'],[st.streak||0,'Day streak']].forEach(function(x){var b=el('div');b.appendChild(el('b',null,String(x[0])));b.appendChild(el('span',null,x[1]));s.appendChild(b)});
  var bd=$('#btnDaily');bd.textContent='';
  if(done){bd.appendChild(document.createTextNode('Today\u2019s result: '+done.score+' pts'));bd.appendChild(el('small',null,'Daily trek #'+dailyNo()+' done. Tap to view and share. New one tomorrow.'))}
  else{bd.appendChild(document.createTextNode('Daily trek #'+dailyNo()));bd.appendChild(el('small',null,'7 prompts. One go a day. Same for every mate.'))}
  var cs=challengeSeed(),bc=$('#btnChallenge');
  if(cs){bc.style.display='';bc.textContent='Play a mate\u2019s challenge'}else bc.style.display='none';
  paintHomeBoard();
}
function rid(){var a='abcdefghjkmnpqrstuvwxyz23456789',s='';for(var i=0;i<6;i++)s+=a[Math.floor(Math.random()*a.length)];return s}


/* ---------- PWA install + service worker ---------- */
var deferredPrompt=null;
function isStandalone(){
  return window.navigator.standalone===true || window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches;
}
function isIOS(){
  return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
}
function isSafari(){
  var ua=navigator.userAgent;
  return /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/.test(ua);
}
function installDismissed(){try{return localStorage.getItem('bunyip.install.dismissed')==='1'}catch(e){return false}}
function dismissInstall(){
  try{localStorage.setItem('bunyip.install.dismissed','1')}catch(e){}
  hideInstall();
}
function hideInstall(){
  var box=$('#installHint');
  if(box)box.hidden=true;
  document.body.classList.remove('has-install');
}
function showInstall(kind){
  var box=$('#installHint'),copy=$('#installCopy'),btn=$('#installBtn');
  if(!box)return;
  if(kind==='android'){
    copy.innerHTML='Install Bunyip on your phone for a quicker trek next time.';
    btn.hidden=false;
  }else{
    copy.innerHTML='Want Bunyip on your Home Screen? Tap the Share button, then <b>Add to Home Screen</b>.';
    btn.hidden=true;
  }
  box.hidden=false;
  document.body.classList.add('has-install');
}
function setupInstall(){
  if(location.protocol==='file:')return;
  if(isStandalone()||installDismissed())return;
  var dismiss=$('#installDismiss'),btn=$('#installBtn');
  if(dismiss)dismiss.addEventListener('click',dismissInstall);
  if(btn)btn.addEventListener('click',function(){
    if(!deferredPrompt)return;
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(function(){deferredPrompt=null;dismissInstall()});
  });
  window.addEventListener('beforeinstallprompt',function(e){
    e.preventDefault();
    deferredPrompt=e;
    if(!installDismissed()&&!isStandalone())showInstall('android');
  });
  window.addEventListener('appinstalled',function(){deferredPrompt=null;dismissInstall()});
  if(isIOS()&&isSafari())showInstall('ios');
}
function setupWorker(){
  if(!('serviceWorker' in navigator))return;
  if(location.protocol==='file:')return;
  navigator.serviceWorker.register('./sw.js').catch(function(){});
}

function init(){
  build();
  var tt=$('#tierTable');
  TIERS.forEach(function(t,i){var b=el('span','badge t'+i,t.n);tt.appendChild(b);tt.appendChild(el('span','pts',String(t.p)))});
  $('#btnDaily').addEventListener('click',function(){var done=load().daily[todayKey()];if(done)renderResult(done);else startRound('daily','daily-'+todayKey())});
  $('#btnPractice').addEventListener('click',function(){startRound('practice',rid())});
  $('#btnChallenge').addEventListener('click',function(){var c=challengeSeed();if(c)startRound('mate',c)});
  $('#btnHow').addEventListener('click',function(){$('#how').classList.add('on')});
  $('#howClose').addEventListener('click',function(){$('#how').classList.remove('on')});
  $('#how').addEventListener('click',function(e){if(e.target===$('#how'))$('#how').classList.remove('on')});
  $('#ansForm').addEventListener('submit',submit);
  $('#btnShare').addEventListener('click',function(){share(shareText(S.rec),'Result copied. Paste it to your mates!')});
  $('#btnAgain').addEventListener('click',function(){clearInterval(timerId);startRound('practice',rid())});
  $('#btnMate').addEventListener('click',function(){var u=baseUrl();var t='Beat my BUNYIP score of '+S.rec.score+'! Same seven prompts:'+(u?'\n'+u+'#c='+S.rec.seed:' (code '+S.rec.seed+')');share(t,'Challenge link copied')});
  $('#btnHome').addEventListener('click',function(){renderHome()});
  if($('#boardForm'))$('#boardForm').addEventListener('submit',submitBoard);
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape')$('#how').classList.remove('on');
    if(e.key==='Enter'&&S&&S.phase==='reveal'&&$('#play').classList.contains('on')&&document.activeElement!==$('#nextBtn')){e.preventDefault();next()}
  });
  window.addEventListener('hashchange',function(){if($('#home').classList.contains('on'))renderHome()});
  renderHome();
  if(!load().seenHow){load().seenHow=true;save();$('#how').classList.add('on')}
  setupInstall();
  setupWorker();
}
window.BUNYIP={CATS:CATS,TIERS:TIERS,lookup:lookup,norm:norm,state:function(){return S},makeRound:makeRound,topPick:topPick,todayKey:todayKey};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
