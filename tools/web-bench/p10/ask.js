(cfg)=>{
  const seeded=(seed)=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let q=a;q=Math.imul(q^(q>>>15),q|1);q^=q+Math.imul(q^(q>>>7),q|61);return((q^(q>>>14))>>>0)/4294967296}};
  const DT=1/60;
  const ev=(type,id,x,y)=>cv.dispatchEvent(new PointerEvent(type,{pointerId:id,clientX:x,clientY:y,bubbles:true,pointerType:'touch',isPrimary:id===1}));
  const S=(wx,wy)=>{const v=viewV(),q=cv.getBoundingClientRect();return[(wx-CAM.x)*CAM.z+v.x+q.left,(wy-CAM.y)*CAM.z+v.y+q.top]};
  for(const id of [...fingers.keys()])ev('pointerup',id,0,0);Math.random=seeded(5000+cfg.rep*97);
  const k=SLIMES.findIndex(s=>s.id==='taro');chooseSlime(k,false,false);for(const [kk,v] of Object.entries(cfg.over||{}))mat[kk]=v;for(let i=0;i<120;i++)update(DT);
  for(let i=0;i<120;i++)update(DT);
  const jar=PROPS.find(p=>p.im==='d_jar');{let c0=0;for(const i of bnd)c0+=X[i];c0/=bnd.length;moveHome((cfg.cx||150)-c0,0,1/60);for(let i=0;i<60;i++)update(DT)}
  const bxr=()=>{let m=-1e9;for(const i of bnd)m=Math.max(m,X[i]);return m};
  const out=[];const caps=[];HAP.log=[];
  const cap=(tag)=>{try{draw();caps.push([tag,cv.toDataURL('image/jpeg',.85)])}catch(e){}};
  const place=(dist)=>{ // 拿起罐子往上 60 再放回離外框 dist 點的位置
    const tx=bxr()+jar.hw+dist,ty=jar.hy;const hx0=jar.x;const p0=S(jar.x,jar.y);ev('pointerdown',4,p0[0],p0[1]);
    for(let i=1;i<=15;i++){const q=S(jar.x,jar.y);const a=S(hx0+(tx-hx0)*i/15,jar.hy-60*Math.sin(Math.PI*i/15));ev('pointermove',4,a[0],a[1]);update(DT)}
    for(let i=0;i<8;i++){const a=S(tx,ty);ev('pointermove',4,a[0],a[1]);update(DT)}
    const a=S(tx,ty);ev('pointerup',4,a[0],a[1]);return tx};
  const eyeTL=[];
  for(let n=0;n<cfg.n;n++){
    for(let i=0;i<(n?cfg.gap*60:30);i++){if(cfg.still&&!SILL.route)LIFE.until=Math.max(LIFE.until,t+5);update(DT)}
    const t0=t;const tx=place(cfg.dist);const rel=t;const gap0=catGap(jar);
    let look=null,touch=null,fall=null,back=null,eyes=[EYE.mode],hugMax=0,sn=0,pk=0,o={};const hp0=(HAP.log||[]).length;let dir=0;
    let maxA=0,tipT=null;let pushX0=jar.x;let sniffMax=0;
    for(let i=0;i<Math.round(cfg.dur*60);i++){if(cfg.still&&!SILL.route)LIFE.until=Math.max(LIFE.until,t+5);update(DT);const u=t-rel;if(DR.push&&cfg.v)DR.push.v=cfg.v;
      if(look==null&&t<DR.lookT&&DR.lx===jar.x&&CATQ.on)look=+u.toFixed(2);
      if(touch==null&&drRecent(jar.catT,.2))touch=+u.toFixed(2);
      if(fall==null&&(jar.gone||jar.fell))fall=+u.toFixed(2);
      if(fall!=null&&back==null&&!jar.gone)back=+(u-fall).toFixed(2);
      if(maxA<Math.abs(jar.a)){maxA=Math.abs(jar.a);if(maxA>.6&&tipT==null)tipT=+u.toFixed(2)}if(eyes[eyes.length-1]!==EYE.mode&&eyes.length<20){eyes.push(EYE.mode);o['e'+eyes.length]=+u.toFixed(2)}
      if(cfg.dbg&&i%20===0&&n===0)(o.dbg=o.dbg||[]).push([+u.toFixed(1),DRon(),SLP.on,NAP.on,fingers.size,ESC.on,INTRO.on,E4.on,GAIT.on,WANDER.moving,brainSillFree(),SILL.plane,SILL.inBowl,!!DR.push,CATQ.on,+IMP.w.toFixed(2),+(t-CATQ.last).toFixed(0),jar.placeT!=null,jar.tc,Math.round(jar.vx),Math.round(jar.vy),+jar.a.toFixed(2),jar.held?1:0,jar.alpha].join(' '));
      if(CATQ.hug)hugMax=Math.max(hugMax,Math.abs(CATQ.hug.o));
      if(cfg.shots&&n===cfg.shotN){for(const q of cfg.shotAt)if(Math.abs(u-q)<.5/60)cap('n'+n+'_'+q.toFixed(2))}
    }
    out.push({n,kind:CATQ.k,gap0mm:+(gap0*.165).toFixed(1),look,touch,fall,back,eyes:eyes.join('>'),eyeT:Object.entries(o).filter(q=>q[0]!=='dbg').map(q=>q[1]).join(','),dbg:o.dbg,hugMaxR:+(hugMax/R).toFixed(2),hap:(HAP.log||[]).slice(hp0).map(q=>q[0]).join(','),jx:Math.round(jar.x),gone:jar.gone,tipT,maxA:+maxA.toFixed(2),alpha:+jar.alpha.toFixed(2)});
  }
  return {out,caps}}
