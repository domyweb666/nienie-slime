// 按住再放手，量整隻彈多高（毫米）。v2.68 P1 補修用：按身體下半部 3 秒放手曾經飛到 8 公分，bounce.py 只按正中間量不到。
// 用法：python tools/web-bench/pj.py prototype/web tools/web-bench/lowhold.js --cfg '{"hz":[60],"holds":[3],"where":["low"],"seeds":16,"over":{}}' --out 結果.json
// where：low＝重心下方 0.45R、mid＝正中間；over 可以關開關，例如 {"relGuard":0}。每列的 up 是重心最多升幾毫米，rub 是放手後的反應（hop＝開心小跳）。seeds 至少 16，單獨跑一次不會飛。
// 12-22 修好後：60、120、180 Hz 各 16 次最高 18；relGuard 0 在 120 Hz 16 次有 9 次超過 40。
(cfg) => {
  const seeded=(seed)=>{let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let q=a;q=Math.imul(q^(q>>>15),q|1);q^=q+Math.imul(q^(q>>>7),q|61);return((q^(q>>>14))>>>0)/4294967296}};
  const ev=(type,id,x,y)=>cv.dispatchEvent(new PointerEvent(type,{pointerId:id,clientX:x,clientY:y,bubbles:true,pointerType:'touch',isPrimary:true}));
  const S=(wx,wy)=>{const v=viewV(),q=cv.getBoundingClientRect();return[(wx-CAM.x)*CAM.z+v.x+q.left,(wy-CAM.y)*CAM.z+v.y+q.top]};
  const cm=()=>{let x=0,y=0;for(let i=0;i<N;i++){x+=X[i];y+=Y[i]}return S(x/N,y/N)};
  const bot=()=>{let y=-1e9;for(const i of bnd)y=Math.max(y,S(X[i],Y[i])[1]);return y};
  const out=[];window.__d=0;
  for(const hz of cfg.hz)for(const hold of cfg.holds)for(const where of cfg.where)for(let sd=0;sd<cfg.seeds;sd++){
    for(const id of [...fingers.keys()])ev('pointerup',id,0,0);
    Math.random=seeded(7000+sd*131);chooseSlime(SLIMES.findIndex(s=>s.id==='taro'),false,false);
    for(const[k,v]of Object.entries(cfg.over||{}))mat[k]=v;
    const D=1/hz;for(let i=0;i<2*hz;i++)update(D);
    const c=cm();const x=c[0],y=c[1]+(where==='low'?.45*R*CAM.z:0);const h0=c[1];
    ev('pointerdown',1,x,y);for(let i=0;i<hold*hz;i++)update(D);
    const wy0=(()=>{let y=0;for(let i=0;i<N;i++)y+=Y[i];return y/N})();let wup=0;const c0=cm(),b0=bot(),purr=PURR;ev('pointerup',1,x,y);RG.n=0;
    let up=0,air=0,tu=0,intro=0,sh=0,rt=0,tr=[];const rel=t;
    for(let i=1;i<=1.5*hz;i++){update(D);const q=cm(),u=(c0[1]-q[1])*.165;if(u>up){up=u;tu=i/hz}air=Math.max(air,(b0-bot())*.165);{let y=0;for(let i=0;i<N;i++)y+=Y[i];wup=Math.max(wup,(wy0-y/N)/R)}if(INTRO.on)intro++;if(cfg.shot&&u>cfg.shot&&!window.__d&&(window.__d=1)){draw();out.push('IMG'+cv.toDataURL('image/jpeg',.8))}if(SILL.hop)sh++;if(SILL.route)rt++;if(i%Math.round(hz/20)===0&&i<hz*.8)tr.push(+u.toFixed(1))}
    out.push([hz,hold,where,sd,'up',+up.toFixed(1),'wR',+wup.toFixed(2),'air',+air.toFixed(1),'t',+tu.toFixed(2),'purr',+purr.toFixed(2),'introFrames',intro,'sillhop',sh,'route',rt,'rub',RUBV.last,'RGn',RG.n,'peek',+(PK.popT>0&&PK.popT>=rel-.05),tr.join(' ')].join(' '));
  }
  return out;
}
