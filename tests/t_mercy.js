// Sudoku 3.0: Fill notes fills every empty square; a third mistake offers Keep playing / Restart.  Run:  node tests/t_mercy.js
const { chromium } = require('playwright');
const path = require('path');
const ok=(n,c,x)=>console.log((c?"PASS":"FAIL")+"  "+n+(x?"  "+x:""));
const F='file://'+path.resolve(__dirname,'../index.html');
(async () => {
  const b = await chromium.launch(); const ext=[], errs=[];
  const phone = async () => {
    const ctx = await b.newContext({viewport:{width:412,height:860}, offline:true});
    await ctx.route('**', r=>{ const u=r.request().url(); if(!u.startsWith('file:')&&!u.startsWith('data:')){ext.push(u);return r.abort();} r.continue(); });
    await ctx.addInitScript(()=>{ if(sessionStorage.getItem("s")) return; sessionStorage.setItem("s","1");
      localStorage.setItem("sdk_profile",JSON.stringify({name:"Blue Tokai",created:1})); localStorage.setItem("sdk_tut_done","true");
      localStorage.setItem("sdk_seen_version",JSON.stringify("3.1")); localStorage.setItem("sdk_pro","true"); });
    const p = await ctx.newPage(); p.on('pageerror',e=>errs.push(e.message)); p.on('dialog',d=>d.accept());
    await p.goto(F); await p.waitForTimeout(500);
    await p.evaluate(()=>document.querySelectorAll('.veil.show').forEach(v=>v.classList.remove('show')));
    return {ctx, p};
  };

  // ---- Fill notes ----
  { const {ctx,p} = await phone();
    const r = await p.evaluate(()=>{
      newGame(3);
      const b=cleanBoardNow(), empty=[]; for(let i=0;i<81;i++) if(!b[i]) empty.push(i);
      // the player's own, incomplete notes in two squares (like the bug report): only one option written
      const a=empty[0], c=empty[1]; S.notes[a]=new Set([candidates(b,a)[0]]); S.notes[c]=new Set([9].filter(d=>!candidates(b,c).includes(d)).concat([candidates(b,c)[0]]));
      const before = S.notes.map(n=>[...n].sort().join(""));
      autoPencilFill();
      const full = empty.every(i=>{ const want=candidates(b,i).slice().sort().join(""); return [...S.notes[i]].sort().join("")===want; });
      const solvedIn = empty.every(i=>S.notes[i].has(S.solution[i]));
      doUndo();
      const back = S.notes.map(n=>[...n].sort().join("")).every((x,k)=>x===before[k]);
      return {full, solvedIn, back, n:empty.length};
    });
    ok("Fill notes fills every empty square with exactly the right options, replacing the player's own partial notes", r.full, r.n+" squares");
    ok("every filled square's notes include its real answer", r.solvedIn);
    ok("one Undo brings back all the old notes", r.back);
    await ctx.close(); }

  // ---- third mistake ----
  { const {ctx,p} = await phone();
    const r = await p.evaluate(()=>{
      newGame(3);
      const recs0 = (JSON.parse(localStorage.getItem("sdk_records")||"[]")).length;
      const empty=[]; for(let i=0;i<81;i++) if(!S.puzzle[i]) empty.push(i);
      for(let k=0;k<3;k++){ const i=empty[k]; S.sel=i; const wrong=[1,2,3,4,5,6,7,8,9].find(d=>d!==S.solution[i]); input(wrong); }
      const veil=document.getElementById('endVeil').classList.contains('show');
      const keep=getComputedStyle(document.getElementById('endKeep')).display!=="none", restart=getComputedStyle(document.getElementById('endRestart')).display!=="none";
      const recs1 = JSON.parse(localStorage.getItem("sdk_records")||"[]");
      return {veil, keep, restart, over:S.over, lossSaved: recs1.length===recs0+1 && recs1[recs1.length-1].w===0, text:document.getElementById('endDetail').textContent};
    });
    ok("a third mistake shows the end card with Keep playing and Restart this puzzle", r.veil && r.keep && r.restart && r.over, r.text.slice(0,90));
    ok("the loss is still recorded honestly in Trends", r.lossSaved);
    const grid0 = await p.evaluate(()=>S.grid.join(","));
    await p.click('#endKeep');
    const k = await p.evaluate(g=>{
      const same = S.grid.join(",")===g;
      const empty=[]; for(let i=0;i<81;i++) if(!S.puzzle[i] && !(S.grid[i] && !S.wrong[i])) empty.push(i);
      const i=empty.find(j=>!S.grid[j]); S.sel=i; const w=[1,2,3,4,5,6,7,8,9].find(d=>d!==S.solution[i] && !S.tried[i].has(d)); input(w);
      const stillOn = !S.over;
      S.sel=i; input(w); S.sel=i; input(S.solution[i]);
      return {same, zen:S.zen, stillOn, placed:S.grid[i]===S.solution[i], veil:document.getElementById('endVeil').classList.contains('show'), label:document.getElementById('lvlLabel').textContent,
        saved: !!localStorage.getItem("sdk_save") && JSON.parse(localStorage.getItem("sdk_save")).zen===true};
    }, grid0);
    ok("Keep playing returns to the same board", k.same && !k.veil);
    ok("after Keep playing there is no mistake limit (a 4th mistake does not end it)", k.zen && k.stillOn && /Zen/.test(k.label));
    ok("the right number can still be placed, and the game is saved to resume", k.placed && k.saved);
    // finishing in Zen does not add a second record
    const fin = await p.evaluate(()=>{ const n=JSON.parse(localStorage.getItem("sdk_records")||"[]").length;
      for(let i=0;i<81;i++){ if(S.puzzle[i] || (S.grid[i]===S.solution[i] && !S.wrong[i])) continue; if(S.wrong[i]){ S.sel=i; input(S.grid[i]); } S.sel=i; input(S.solution[i]); }
      return {over:S.over, same: JSON.parse(localStorage.getItem("sdk_records")||"[]").length===n, keepHidden:getComputedStyle(document.getElementById('endKeep')).display==="none"}; });
    ok("finishing after Keep playing completes the puzzle without adding a score record", fin.over && fin.same && fin.keepHidden, JSON.stringify(fin));
    await ctx.close(); }

  // ---- restart after the third mistake ----
  { const {ctx,p} = await phone();
    const r0 = await p.evaluate(()=>{ newGame(2); const pz=S.puzzle.join(","); const empty=[]; for(let i=0;i<81;i++) if(!S.puzzle[i]) empty.push(i);
      for(let k=0;k<3;k++){ const i=empty[k]; S.sel=i; input([1,2,3,4,5,6,7,8,9].find(d=>d!==S.solution[i])); } return pz; });
    await p.click('#endRestart');
    const r = await p.evaluate(pz=>({same:S.puzzle.join(",")===pz, fresh:S.mistakes===0 && !S.over && S.grid.every((v,i)=>!v || S.puzzle[i]), veil:document.getElementById('endVeil').classList.contains('show')}), r0);
    ok("Restart this puzzle starts the same grid fresh", r.same && r.fresh && !r.veil);
    await ctx.close(); }

  ok("no page errors", errs.length===0, errs.join(" | "));
  ok("nothing fetched from the network", ext.length===0, ext.join(" "));
  await b.close();
})();
