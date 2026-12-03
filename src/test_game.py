import json, sys, re, time
from playwright.sync_api import sync_playwright
OUT='/workspace/jeeves/games/bunyip/'
URL='file://'+OUT+'index.html'
errors=[]; external=[]; results=[]
def check(name, cond, extra=''):
    results.append((name, bool(cond), extra)); print(('PASS ' if cond else 'FAIL ')+name+(' -- '+str(extra) if extra else ''))

def attach(page, label):
    page.on('console', lambda m: errors.append((label,'console.'+m.type,m.text)) if m.type in ('error','warning') else None)
    page.on('pageerror', lambda e: errors.append((label,'pageerror',str(e))))
    page.on('requestfailed', lambda r: errors.append((label,'requestfailed',r.url)))
    page.on('request', lambda r: external.append(r.url) if not r.url.startswith(('file:','data:')) else None)

def pick(page, catid, tier):
    return page.evaluate("""([c,t])=>{const cat=BUNYIP.CATS.find(x=>x.id===c);const s=cat.t[t].split(',').map(x=>x.trim()).filter(Boolean);return s[Math.floor(s.length/2)].split('|')[0]}""",[catid,tier])

def play_round(page, tiers, prefix=None, shots=None, label=''):
    """tiers: list of 7 tier numbers (or None=timeout). Returns state."""
    got=[]
    for i in range(7):
        st=page.evaluate("BUNYIP.state().ids[%d]"%i)
        prompt=page.inner_text('#promptText')
        t=tiers[i]
        if t is None:
            page.wait_for_selector('#revealArea .reveal', timeout=30000)
        else:
            ans=pick(page, st, t)
            if i==0:
                # empty submit, nonsense, typo -> fuzzy confirm
                page.fill('#ansInput',''); page.press('#ansInput','Enter')
                check(label+' empty submit hint', 'Type something' in page.inner_text('#msg'))
                page.fill('#ansInput','zzqxjw'); page.press('#ansInput','Enter')
                check(label+' nonsense -> no echo, still on prompt', 'No echo' in page.inner_text('#msg') and page.is_visible('#ansInput'))
                # typo: drop one letter in the middle
                typo=ans[:3]+ans[4:] if len(ans)>6 else ans
                if typo!=ans:
                    page.fill('#ansInput',typo); page.press('#ansInput','Enter')
                    m=page.inner_text('#msg')
                    check(label+' typo -> did you mean', 'Did you mean' in m, m)
                    check(label+' typo corrected in input', page.input_value('#ansInput')==ans, page.input_value('#ansInput'))
                    page.press('#ansInput','Enter')
            if not page.is_visible('#revealArea .reveal'):
                page.fill('#ansInput',ans); page.press('#ansInput','Enter')
            page.wait_for_selector('#revealArea .reveal', timeout=3000)
        badge=page.inner_text('#revealArea .badge')
        got.append((prompt,badge))
        # Best answers stay hidden until the results screen, unless the player typed that answer.
        spoiler=page.evaluate("""()=>{
          const S=BUNYIP.state(), last=S.res[S.res.length-1];
          const play=document.querySelector('#play');
          const text=play.innerText, html=play.innerHTML;
          return {top:last.top, answer:last.answer||'', text, resultOn:document.querySelector('#result').classList.contains('on'),
                  spoilerLabel:/One in a Bunyip:\s/i.test(text)||/rarest pick/i.test(text)};
        }""")
        check(label+' no best-answer label mid-prompt %d'%(i+1), not spoiler['spoilerLabel'], spoiler['text'])
        check(label+' results hidden mid-prompt %d'%(i+1), not spoiler['resultOn'])
        top, ans = spoiler['top'], spoiler['answer']
        if top and top.lower() != ans.lower():
            check(label+' best answer not in DOM mid-prompt %d'%(i+1), top.lower() not in spoiler['text'].lower(), top)
        if shots and i==shots[0]:
            page.wait_for_timeout(500); page.screenshot(path=OUT+shots[1]+'-midgame-reveal.png')
        page.wait_for_timeout(400)
        if i<6:
            page.click('#nextBtn')
            page.wait_for_function("BUNYIP.state().i==%d && BUNYIP.state().phase!=='reveal'"%(i+1))
            if shots and i+1==shots[2]:
                page.wait_for_timeout(1000)
                cid=page.evaluate("BUNYIP.state().ids[BUNYIP.state().i]")
                page.fill('#ansInput', pick(page,cid,2)[:4]); page.wait_for_timeout(300)
                page.screenshot(path=OUT+shots[1]+'-midgame-typing.png'); page.fill('#ansInput','')
        else:
            page.click('#nextBtn')
    page.wait_for_selector('#result.on')
    return got

with sync_playwright() as p:
    br=p.chromium.launch()
    # ---- data sanity
    ctx=br.new_context(viewport={'width':1280,'height':800}); page=ctx.new_page(); attach(page,'data')
    page.goto(URL)
    info=page.evaluate("""()=>BUNYIP.CATS.map(c=>({id:c.id,tiers:c.t.length,counts:c.t.map(s=>s.split(',').filter(x=>x.trim()).length)}))""")
    check('>=18 categories', len(info)>=18, len(info))
    check('every category has 6 non-empty tiers', all(c['tiers']==6 and min(c['counts'])>0 for c in info))
    ids=[c['id'] for c in info]
    for cid in ('sport','music','tv','beer','famous'):
        check('has category '+cid, cid in ids, ids)
    check('total answers', True, sum(sum(c['counts']) for c in info))
    # cross-tier collisions on canonical names
    dup=page.evaluate("""()=>{const bad=[];BUNYIP.CATS.forEach(c=>{const seen={};c.t.forEach((s,i)=>s.split(',').forEach(e=>{const n=BUNYIP.norm(e.split('|')[0]);if(n in seen&&seen[n]!==i)bad.push(c.id+':'+n);seen[n]=i}))});return bad}""")
    check('no canonical name appears in two tiers', not dup, dup)
    # every canonical answer resolves to its own tier via lookup
    miss=page.evaluate("""()=>{const bad=[];BUNYIP.CATS.forEach(c=>c.t.forEach((s,i)=>s.split(',').forEach(e=>{const n=e.trim().split('|')[0];if(!n)return;const r=BUNYIP.lookup(c.id,n);if(r.kind!=='hit'||r.e.t!==i)bad.push(c.id+':'+n+'->'+(r.e?r.e.t:r.kind)+' want '+i)})));return bad}""")
    check('every listed answer resolves to its tier', not miss, miss[:8])
    yep=page.evaluate("""()=>{const r=BUNYIP.lookup('place','Yeppoon');return {kind:r.kind,t:r.e&&r.e.t,name:r.e&&r.e.name}}""")
    check('Yeppoon is a Local (tier 2) place', yep.get('kind')=='hit' and yep.get('t')==2, yep)
    # seeded rounds deterministic, 7 distinct categories
    a=page.evaluate("[BUNYIP.makeRound('abc'),BUNYIP.makeRound('abc'),BUNYIP.makeRound('abd')]")
    check('seeded round deterministic', a[0]==a[1] and len(set(a[0]))==7 and a[0]!=a[2])
    today_live=page.evaluate("BUNYIP.makeRound('daily-2026-12-03')")
    check("today's 3 Dec 2026 trek unchanged", today_live==['slang','beer','sport','plant','food','pm','place'], today_live)
    sched=page.evaluate("""()=>{
      function keyFromIndex(i){
        const EPOCH=Date.UTC(2026,11,1);
        const t=new Date(EPOCH+i*864e5),m=t.getUTCMonth()+1,d=t.getUTCDate();
        return t.getUTCFullYear()+'-'+(m<10?'0':'')+m+'-'+(d<10?'0':'')+d;
      }
      const start=3, days=400; // 4 Dec 2026 onward
      const rounds=[];
      for(let d=start;d<start+days;d++){
        const ids=BUNYIP.makeRound('daily-'+keyFromIndex(d));
        rounds.push(ids);
      }
      const intra=rounds.filter(ids=>new Set(ids).size!==ids.length).length;
      let consec=0, maxIn7=0;
      for(let i=0;i<rounds.length;i++){
        if(i && rounds[i].some(id=>rounds[i-1].includes(id))) consec++;
      }
      for(let w=0;w+6<rounds.length;w++){
        const freq={};
        for(let k=0;k<7;k++) rounds[w+k].forEach(id=>{freq[id]=(freq[id]||0)+1});
        maxIn7=Math.max(maxIn7,...Object.values(freq));
      }
      const again=BUNYIP.makeRound('daily-'+keyFromIndex(start));
      return {days,intra,consec,maxIn7,nCats:BUNYIP.CATS.length,stable:String(again)===String(rounds[0]),first:rounds[0]};
    }""")
    check('daily schedule covers 400 days', sched.get('days')==400, sched)
    check('no intra-day prompt repeats over 400 days', sched.get('intra')==0, sched)
    check('no prompt repeats on consecutive days from 4 Dec 2026', sched.get('consec')==0, sched)
    check('at most 3 uses of a prompt in any rolling 7-day window (tightest possible with 18 cats x 7 daily)', sched.get('maxIn7') is not None and sched.get('maxIn7')<=3, sched)
    check('daily schedule is deterministic', sched.get('stable') is True, sched)
    ctx.close()

    for label,vp,mobile in [('desktop',{'width':1280,'height':800},False),('mobile',{'width':390,'height':844},True)]:
        ctx=br.new_context(viewport=vp, device_scale_factor=2 if mobile else 1, is_mobile=mobile, has_touch=mobile, locale='en-AU', timezone_id='Australia/Brisbane')
        ctx.grant_permissions(['clipboard-read','clipboard-write'], origin=None) if False else None
        page=ctx.new_page(); attach(page,label)
        page.goto(URL); page.wait_for_selector('#home.on')
        check(label+' first-run how-to modal shown', page.is_visible('#how.on .sheet'))
        how=page.inner_text('#how')
        check(label+' how-to lists Fair Dinkum and Little Rippa', 'Fair Dinkum' in how and 'Little Rippa' in how and 'Dinky-di' not in how and 'Bushie' not in how, how)
        page.wait_for_timeout(500); page.screenshot(path=OUT+f'{label}-01-howto.png')
        page.click('#howClose'); page.wait_for_timeout(300)
        check(label+' home buttons', page.is_visible('#btnDaily') and page.is_visible('#btnPractice'))
        page.screenshot(path=OUT+f'{label}-02-start.png')
        # no horizontal scroll
        check(label+' no horizontal overflow', page.evaluate("document.documentElement.scrollWidth<=document.documentElement.clientWidth"))
        # full daily round
        page.click('#btnDaily'); page.wait_for_selector('#play.on')
        page.wait_for_timeout(1000)
        check(label+' prompt shown', 'Name' in page.inner_text('#promptText'), page.inner_text('#promptText'))
        got=play_round(page,[0,1,2,3,4,5,2], shots=(2,f'{label}',3), label=label)
        sc=page.inner_text('#resScore'); print(label,got,sc)
        expected=10+15+30+55+80+100+30
        check(label+' score = sum of tiers (%d)'%expected, sc.startswith(str(expected)), sc)
        check(label+' km shown', '3,200 km' in page.inner_text('#resKm'), page.inner_text('#resKm'))
        check(label+' rank shown', page.inner_text('#resRank')=='Road Tripper', page.inner_text('#resRank'))
        check(label+' 7 log rows', page.locator('#resLog .it').count()==7)
        tops=page.evaluate("()=>BUNYIP.state().res.map(r=>r.top)")
        log=page.inner_text('#resLog')
        missing=[t for t in tops if t not in log]
        check(label+' all 7 best answers on results', not missing, missing)
        check(label+' results label each best answer', log.count('One in a Bunyip:')==7, log)
        if [g[1] for g in got]==['Tourist Trap','Bit Cute','Local','Little Rippa','Fair Dinkum','One in a Bunyip','Local']:
            check(label+' Little Rippa and Fair Dinkum badges', True)
        else:
            check(label+' Little Rippa and Fair Dinkum badges', False, got)
        page.wait_for_timeout(1200); page.screenshot(path=OUT+f'{label}-05-result.png')
        # share
        if not mobile:
            ctx.grant_permissions(['clipboard-read','clipboard-write'])
        page.click('#btnShare'); page.wait_for_timeout(400)
        check(label+' share toast', page.is_visible('#toast.on'), page.inner_text('#toast'))
        if not mobile:
            clip=page.evaluate("navigator.clipboard.readText()"); print(clip)
            check(label+' share text format', re.match(r'BUNYIP Daily #\d+', clip) and '2750 km' not in clip and '/700' in clip and re.search(r'[\U0001F7E5-\U0001F7EB\u2B1B\u2B1C]',clip), clip)
        # persistence
        ls=page.evaluate("JSON.parse(localStorage.getItem('bunyip.v1'))")
        check(label+' daily saved + stats', ls['daily'][page.evaluate('BUNYIP.todayKey()')]['score']==expected and ls['stats']['played']==1 and ls['stats']['streak']==1, ls['stats'])
        page.reload(); page.wait_for_selector('#home.on')
        check(label+' no how-to second time', not page.is_visible('#how.on'))
        check(label+' home shows today done', "Today" in page.inner_text('#btnDaily'), page.inner_text('#btnDaily'))
        page.click('#btnDaily'); page.wait_for_selector('#result.on')
        check(label+' daily locked: shows saved result', page.inner_text('#resScore').startswith(str(expected)))
        if label=='desktop':
            page.click('#btnHome')
            # perfect practice round + shuffle check
            page.click('#btnPractice'); page.wait_for_selector('#play.on'); page.wait_for_timeout(900)
            seed=page.evaluate("BUNYIP.state().seed")
            got=play_round(page,[5]*7,label=label+' perfect')
            check('perfect round = 700', page.inner_text('#resScore').startswith('700'), page.inner_text('#resScore'))
            check('top rank', page.inner_text('#resRank')=='Bunyip Whisperer')
            page.wait_for_timeout(1200); page.screenshot(path=OUT+'desktop-06-perfect-result.png')
            # challenge a mate link
            page.click('#btnMate'); page.wait_for_timeout(300)
            clip=page.evaluate("navigator.clipboard.readText()"); print(clip)
            # mate seed replay same prompts
            page.goto(URL+'#c='+seed); page.reload(); page.wait_for_selector('#home.on')
            check('challenge button on hash', page.is_visible('#btnChallenge'))
            page.click('#btnChallenge'); page.wait_for_selector('#play.on')
            ids=page.evaluate("BUNYIP.state().ids")
            check('mate challenge reproduces the round', ids==page.evaluate("BUNYIP.makeRound(%s)"%json.dumps(seed)))
            # timeout test: wait for first prompt to expire
            t0=time.time(); page.wait_for_selector('#revealArea .reveal', timeout=30000)
            el=time.time()-t0
            check('timeout after ~20s', 18<=el<=22.5, round(el,1))
            check('timeout scores zero', page.inner_text('#revealArea .big')=='+0' and page.inner_text('#revealArea .badge')=="Time\u2019s up", page.inner_text('#revealArea .badge'))
            trev=page.evaluate("""()=>{const last=BUNYIP.state().res[BUNYIP.state().res.length-1];const t=document.querySelector('#play').innerText;return {top:last.top,text:t,leak:last.top && t.toLowerCase().includes(last.top.toLowerCase())};}""")
            check('timeout reveal hides best answer', not trev['leak'] and 'One in a Bunyip:' not in trev['text'], trev)
            page.screenshot(path=OUT+'desktop-07-timeout.png')
        ctx.close()
    br.close()

print('\nERRORS/WARNINGS:',errors)
print('EXTERNAL REQUESTS:',external)
check('no console errors/warnings/page errors/failed requests', not errors, errors)
check('no network requests beyond the file itself', not external, external)
fails=[r for r in results if not r[1]]
print('\n%d checks, %d failed'%(len(results),len(fails)))
json.dump([{'check':a,'pass':b,'detail':str(c)} for a,b,c in results], open(OUT+'test-results.json','w'), indent=1)
sys.exit(1 if fails else 0)
