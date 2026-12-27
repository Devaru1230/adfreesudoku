// Day streak, Brain Power, the new look and the ₹199 price.  Run:  node tests/t_progress.js
const { chromium } = require('playwright');
const path = require('path');
const ok=(n,c,x)=>console.log((c?"PASS":"FAIL")+"  "+n+(x?"  "+x:""));
const F='file://'+path.resolve(__dirname,'../index.html');
(async () => {
  const b = await chromium.launch(); const ext=[], errs=[];
  const phone = async (seed, vp) => {
    const ctx = await b.newContext({viewport:vp||{width:412,height:860}, offline:true});
    await ctx.route('**', r=>{ const u=r.request().url(); if(!u.startsWith('file:')&&!u.startsWith('data:')){ext.push(u);return r.abort();} r.continue(); });
    await ctx.addInitScript(seed=>{ if(sessionStorage.getItem("s")) return; sessionStorage.setItem("s","1");
      localStorage.setItem("sdk_profile",JSON.stringify({name:"Blue Tokai",created:1})); localStorage.setItem("sdk_tut_done","true"); localStorage.setItem("sdk_seen_version",JSON.stringify("3.0"));
      const d=new Date(), T=Math.round(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000);
      if(seed.days) localStorage.setItem("ul_days", JSON.stringify(seed.days.map(x=>T+x)));
      if(seed.recs) localStorage.setItem("sdk_records", JSON.stringify(seed.recs));
      if(seed.pro) localStorage.setItem("sdk_pro","true");
      window.__shared=[]; window.open=u=>{ window.__shared.push(decodeURIComponent(String(u).split("text=")[1]||"")); return null; }; }, seed||{});
    const p = await ctx.newPage(); p.on('pageerror',e=>errs.push(e.message)); p.on('dialog',d=>d.accept());
    await p.goto(F); await p.waitForTimeout(500);
    await p.evaluate(()=>document.querySelectorAll('.veil.show').forEach(v=>v.classList.remove('show')));
    return {ctx, p};
  };
  const day = 86400000;
  const R = (d,sc,w,ago)=>({t:Date.now()-ago, d, sec:400, m:0, sc, w, p:w?1000:0, dl:0});

  // ---- price ----
  { const {ctx,p} = await phone();
    const t = await p.evaluate(()=>document.querySelector('#proVeil .price').textContent+" | "+document.getElementById('verGoPro').textContent);
    ok("Pro price is ₹199 on the paywall and the version card", (t.match(/₹199/g)||[]).length===2 && !/₹99\D/.test(t.replace(/₹199/g,"")), t);
    ok("version is 3.0, and the changelog keeps the Brain Power line", await p.evaluate(()=>APP_VERSION==="3.0" && CHANGELOG.some(c=>/Brain Power/.test(c[1]))));
    await ctx.close(); }

  // ---- winning: first game of the day ----
  { const {ctx,p} = await phone({days:[-2,-1], recs:[R(0,800,1,3*day),R(0,800,1,2*day),R(0,800,1,day)]});
    const h = await p.evaluate(()=>{ newGame(0); S.score=1400; win(); return document.getElementById('endDetail').innerHTML; });
    const txt = h.replace(/<[^>]+>/g," ");
    ok("a win today after playing the last 2 days: end card says 4-day streak (records from 3 days ago count too)", /🔥 4-day streak/.test(txt), txt);
    ok("a better-than-usual win shows Brain Power going up", /🧠 Brain Power \d+ ▲\d+/.test(txt));
    ok("the WhatsApp text carries the streak", await p.evaluate(()=>/🔥 4-day streak/.test(S.shareTxt)));
    await p.click('#endClose');
    const h2 = await p.evaluate(()=>{ newGame(0); S.score=50; lose(); return document.getElementById('endDetail').innerHTML; });
    ok("a loss later the same day: no streak badge again, no Brain Power drop shown", !/🔥|🧠/.test(h2), h2.replace(/<[^>]+>/g," "));
    ok("today is in the shared day list the hub reads", await p.evaluate(()=>JSON.parse(localStorage.getItem("ul_days")).length===4));
    await ctx.close(); }

  // ---- Zen counts for the streak but not Brain Power ----
  { const {ctx,p} = await phone({pro:true});
    const h = await p.evaluate(()=>{ newGame(1, false, 0, true); S.score=900; win(); return document.getElementById('endDetail').innerHTML; });
    ok("a Zen game starts the streak and adds no Brain Power", /🔥 Streak started/.test(h) && !/🧠/.test(h), h.replace(/<[^>]+>/g," "));
    await ctx.close(); }

  // ---- Trends ----
  { const recs=[]; for(let i=0;i<14;i++) recs.push(R(i<7?0:1, 600+i*60, i%4?1:0, (14-i)*day));
    const {ctx,p} = await phone({days:[-1,0], recs});
    await p.click('#tabTrends'); await p.waitForTimeout(250);
    const t = await p.evaluate(()=>({s:document.getElementById('ulStreak')?.textContent, b:document.getElementById('ulBrain')?.textContent, chart:!!document.getElementById('chBrain')}));
    ok("Trends shows Day streak and Brain Power with growth", /Day streak🔥 \d+/.test(t.s) && /🧠 \d+▲ \d+% since you started/.test(t.b), t.s+" | "+t.b);
    ok("records from before this update count towards the streak", await p.evaluate(()=>dayStreak().now>=2));
    ok("free: the Brain Power chart stays a Pro extra", !t.chart);
    await p.screenshot({path:process.argv[2] ? process.argv[2]+"/sdk-trends.png" : "/dev/null"}).catch(()=>{});
    await ctx.close(); }
  { const recs=[]; for(let i=0;i<14;i++) recs.push(R(i<7?0:1, 600+i*60, 1, (14-i)*day));
    const {ctx,p} = await phone({recs, pro:true}); await p.click('#tabTrends'); await p.waitForTimeout(250);
    ok("Pro: Brain Power chart with the not-a-medical-test note", await p.evaluate(()=>!!document.getElementById('chBrain') && /not a medical test/.test(document.body.textContent)));
    await ctx.close(); }
  { const {ctx,p} = await phone(); await p.click('#tabTrends'); await p.waitForTimeout(200);
    const t = await p.evaluate(()=>document.getElementById('trendsBody').textContent);
    ok("a new player: friendly empty meters, no guilt words", /finish a game to start one/.test(t) && /finish 3 games/.test(t) && !/lose your|lost your|broke|missed/i.test(t));
    await ctx.close(); }

  // ---- the new look: pause screen covers the board; layout fits a small phone ----
  { const {ctx,p} = await phone({}, {width:360,height:640});
    await p.evaluate(()=>newGame(0)); await p.waitForTimeout(200); await p.click('#pauseBtn'); await p.waitForTimeout(300);
    const r = await p.evaluate(()=>{ const v=document.getElementById('pauseVeil'), R=v.getBoundingClientRect(); let bad=0;
      for(let x=R.left;x<R.right;x+=3) for(let y=R.top;y<R.bottom;y+=3){ const e=document.elementFromPoint(x+.5,y+.5); if(e && !v.contains(e) && e.closest('#board')) bad++; }
      return {bad, w:document.documentElement.scrollWidth}; });
    ok("pause screen hides the whole board, corners included", r.bad===0, JSON.stringify(r));
    await p.click('#resumeBtn');
    const fit = await p.evaluate(()=>{ const pad=document.getElementById('pad').getBoundingClientRect(), st=document.querySelector('.statusbar').getBoundingClientRect();
      return {pad:pad.bottom, sw:document.documentElement.scrollWidth, row:st.height}; });
    ok("at 360x640 the number pad is on screen, no sideways scroll, status line on one row", fit.pad<=640 && fit.sw<=360 && fit.row<=34, JSON.stringify(fit));
    const ec = await p.evaluate(()=>{ S.score=999; win(); return 1; }); await p.waitForTimeout(1500);
    const card = await p.evaluate(()=>{ const c=document.querySelector('#endVeil .card').getBoundingClientRect(); return {top:c.top,bottom:c.bottom}; });
    ok("end card with the badges fits 360x640", card.top>=0 && card.bottom<=640, JSON.stringify(card));
    await ctx.close(); }

  ok("zero page errors", errs.length===0, errs.join(" | "));
  ok("nothing fetched from the network", ext.length===0, ext.join(","));
  await b.close();
})();
