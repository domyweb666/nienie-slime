(cfg)=>{
  const seeded=(seed)=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let q=a;q=Math.imul(q^(q>>>15),q|1);q^=q+Math.imul(q^(q>>>7),q|61);return((q^(q>>>14))>>>0)/4294967296}};
  const DT=1/60;
  const ev=(type,id,x,y)=>cv.dispatchEvent(new PointerEvent(type,{pointerId:id,clientX:x,clientY:y,bubbles:true,pointerType:'touch',isPrimary:id===1}));
  const S=(wx,wy)=>{const v=viewV(),q=cv.getBoundingClientRect();return[(wx-CAM.x)*CAM.z+v.x+q.left,(wy-CAM.y)*CAM.z+v.y+q.top]};
  const fresh=(sd,over)=>{for(const id of [...fingers.keys()])ev('pointerup',id,0,0);Math.random=seeded(5000+sd*97);
    const k=SLIMES.findIndex(s=>s.id==='taro');chooseSlime(k,false,false);for(const [kk,v] of Object.entries(over||{}))mat[kk]=v;for(let i=0;i<120;i++)update(DT)};
  const cnt={knock:0,topple:0};
  const oK=propKnock;window.propKnock=function(p,a){cnt.knock++;return oK.apply(this,arguments)};
  const up=q=>Math.abs(Math.atan2(Math.sin(q.a),Math.cos(q.a)));
  const out=[];
  for(const mode of cfg.modes){ for(let rep=0;rep<cfg.reps;rep++){
    fresh(rep,cfg.over);for(let i=0;i<60;i++)update(DT);
    // 把身體往右挪到壓著罐子
    const jar=PROPS.find(p=>p.im==='d_jar'),can=PROPS.find(p=>p.im==='d_candle');
    let bot=-1e9;for(let i=0;i<N;i++)bot=Math.max(bot,Y[i]);const dn=SILL.g.fl-2-bot;
    const sh=cfg.shift==null?85:cfg.shift;
    {let c0=0;for(const i of bnd)c0+=X[i];c0/=bnd.length;const tg=cfg.tgt!=null?cfg.tgt:(jar.hx-jar.hw-R*.85);moveHome(tg-c0,dn,1/60)}
    for(let i=0;i<30;i++)update(DT);
    cnt.knock=0;let fh=0,maxA=0,gone=false,hits=0,tipped=false,last=jar.lastHit,maxx=0;const tl=[];
    let relF=-1,fr=0,fallF=-1;const rec=()=>{fr++;if(fallF<0&&(jar.gone||up(jar)>.5||up(can)>.5))fallF=fr;maxA=Math.max(maxA,up(jar));if(jar.gone||jar.tip||jar.fade)gone=true;if(jar.lastHit!==last){hits++;last=jar.lastHit}maxx=Math.max(maxx,Math.abs(jar.x-jar.hx))};
    if(mode==='rub'){const cx=(function(){let s=0;for(const i of bnd)s+=X[i];return s/bnd.length})(),cy=(function(){let s=0;for(const i of bnd)s+=Y[i];return s/bnd.length})();
      const [x,y]=S(cx,cy),r=18;ev('pointerdown',1,x+r,y);for(let i=1;i<=360;i++){const a=2*Math.PI*1.5*i/60;ev('pointermove',1,x+r*Math.cos(a),y+r*Math.sin(a));update(DT);rec()}fh=(gone||up(can)>1||maxA>1)?1:0;ev('pointerup',1,x+r,y);for(let i=0;i<120;i++){update(DT);rec()}}
    else if(mode==='press'){const cx=(function(){let s=0;for(const i of bnd)s+=X[i];return s/bnd.length})(),cy=(function(){let s=0;for(const i of bnd)s+=Y[i];return s/bnd.length})();
      const [x,y]=S(cx+R*.3,cy);ev('pointerdown',1,x,y);for(let i=0;i<360;i++){update(DT);rec()}fh=(gone||up(can)>1||maxA>1)?1:0;relF=fr;ev('pointerup',1,x,y);for(let i=0;i<120;i++){update(DT);rec()}}
    else if(mode==='slow'){const cx=(function(){let s=0;for(const i of bnd)s+=X[i];return s/bnd.length})(),cy=(function(){let s=0;for(const i of bnd)s+=Y[i];return s/bnd.length})();
      const [x,y]=S(cx,cy);ev('pointerdown',1,x,y);const v=R*3/60;for(let i=1;i<=45;i++){ev('pointermove',1,x+v*i,y);update(DT);rec()}for(let i=0;i<60;i++)update(DT);fh=(gone||up(can)>1||maxA>1)?1:0;relF=fr;ev('pointerup',1,x,y);for(let i=0;i<120;i++){update(DT);rec()}}
    else if(mode==='fling'){const cx=(function(){let s=0;for(const i of bnd)s+=X[i];return s/bnd.length})(),cy=(function(){let s=0;for(const i of bnd)s+=Y[i];return s/bnd.length})();
      const [x,y]=S(cx,cy);ev('pointerdown',1,x,y);const v=R*15/60;for(let i=1;i<=14;i++){ev('pointermove',1,x+v*i,y);update(DT);rec()}ev('pointerup',1,x+v*14,y);for(let i=0;i<150;i++){update(DT);rec()}}
    out.push({relF,fallF,whichCan:up(can)>.5?1:0,fh,fell:(gone||up(can)>1||maxA>1)?1:0,mode,rep,knock:cnt.knock,hits,maxA:+maxA.toFixed(2),gone,maxx:+maxx.toFixed(0),candleUp:+up(can).toFixed(2),scare:DR.n.scare});
  }}
  return out}
