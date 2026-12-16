(cfg)=>{
  const DT=1/60;const seeded=(seed)=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let q=a;q=Math.imul(q^(q>>>15),q|1);q^=q+Math.imul(q^(q>>>7),q|61);return((q^(q>>>14))>>>0)/4294967296}};
  Math.random=seeded(77);const k=SLIMES.findIndex(s=>s.id==='taro');chooseSlime(k,false,false);for(const [kk,v] of Object.entries(cfg.over||{}))mat[kk]=v;for(let i=0;i<180;i++){LIFE.until=t+5;update(DT)}
  const jar=PROPS.find(p=>p.im==='d_jar');let c0=0;for(const i of bnd)c0+=X[i];c0/=bnd.length;let bot=-1e9;for(let i=0;i<N;i++)bot=Math.max(bot,Y[i]);moveHome(cfg.tx-c0,SILL.g.fl-2-bot,DT);for(let i=0;i<30;i++)update(DT);
  const calls=[];const oj=jigKick;window.jigKick=function(A,h,src,m){calls.push([+t.toFixed(2),+A.toFixed(3),src]);return oj.apply(this,arguments)};
  const vv=R*cfg.v/60;const dbg=[];for(let i=0;i<40;i++){moveHome(vv,0,DT);LIFE.until=t+5;update(DT);if(i%5===0)dbg.push([i,Math.round(jar.x),JIG.src,+JIG.A.toFixed(2),DB.ok,DB.stat.v|0,+(DB.stat.last?DB.stat.last[2]:0).toFixed(0)])}
  return {calls,dbg,R,hw:jar.hw,jx:jar.hx}}
