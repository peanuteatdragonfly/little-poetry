(() => {
  const $ = id => document.getElementById(id);
  const avatar=$('ai-avatar'), panel=$('ai-panel'), input=$('ai-input'), send=$('ai-send'), box=$('ai-messages');
  let history=[], busy=false, owner=null, lastPoem=null;
  const portrait=avatar.querySelector('img');
  const expressions={normal:'images/assistant.PNG?v=3',happy:'images/happy.PNG?v=3',thinking:'images/thinking.PNG?v=3',smile:'images/smile.PNG?v=3',sad:'images/sad.PNG?v=3'};
  const preloaded = new Map();
  for (const [name,path] of Object.entries(expressions)) {
    const img = new Image();
    const ready = new Promise(resolve => {
      img.onload = () => resolve(true);
      img.onerror = () => resolve(false);
    });
    preloaded.set(name,{img,ready});
    img.src = path;
  }
  let expressionTimer, expressionVersion=0;
  async function changeExpression(name,duration=0){
    clearTimeout(expressionTimer);
    const version=++expressionVersion;
    const entry=preloaded.get(name)||preloaded.get('normal');
    const ok=await entry.ready;
    if(version!==expressionVersion)return;
    if(ok)portrait.src=entry.img.src;
    else portrait.src=expressions.normal;
    if(duration)expressionTimer=setTimeout(()=>changeExpression(busy?'thinking':'normal'),duration);
  }
  const current=()=>window.poetryAppBridge?.getCurrentPoem();
  const normalize=s=>String(s||'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
  function retrieve(question, collection) {
    const q=normalize(question), grams=new Set([...q].slice(0,300).map((_,i)=>q.slice(i,i+2)).filter(x=>x.length===2));
    return collection.map(p=>{
      const title=normalize(p.title), author=normalize(p.author), cat=normalize(p.category), text=normalize(p.text);
      let score=(title.length>1&&q.includes(title)?30:0)+(author.length>1&&q.includes(author)?12:0)+(cat.length>1&&q.includes(cat)?8:0);
      for(const g of grams) score+=(title.includes(g)?3:0)+(cat.includes(g)?2:0)+(text.includes(g)?1:0);
      return {p,score};
    }).filter(x=>x.score>=2).sort((a,b)=>b.score-a.score).slice(0,4).map(x=>x.p);
  }
  const pack=p=>({id:p.id,title:p.title,author:p.author,source:p.source,category:p.category,text:String(p.text||'').slice(0,2500)});
  function context(){const p=current(); $('ai-context').textContent=p?`当前伴读：《${p.title}》`:'尚未选择作品 · 可直接提问或检索馆藏';}
  avatar.onclick=()=>{panel.hidden=!panel.hidden;context();changeExpression(busy?'thinking':'happy',busy?0:2000);}; $('ai-close').onclick=()=>panel.hidden=true;
  document.addEventListener('click',()=>{if(!panel.hidden)context();});
  function add(text,role){const el=document.createElement('div');el.className='ai-bubble '+role;el.textContent=text;box.append(el);box.scrollTop=box.scrollHeight;return el;}
  async function ask(question){
    question=String(question||'').trim(); if(!question||busy)return;
    busy=true;send.disabled=true;input.value='';changeExpression('thinking');
    const client=window.poetryAIClient; let pending;
    try {
      if(!client)throw Error('账户系统未初始化，请刷新网页');
      const {data:{session},error:authError}=await client.auth.getSession();
      if(authError||!session)throw Error('请先登录诗词拾光账户');
      if(owner!==session.user.id){history=[];box.replaceChildren();owner=session.user.id;}
      const poem=current(); if(lastPoem!==poem?.id){history=[];lastPoem=poem?.id;}
      add(question,'user');pending=add('正在翻阅诗卷……','assistant');
      const matches=retrieve(question,window.poetryAppBridge?.getPoems()||[]).filter(p=>p.id!==poem?.id);
      const messages=[...history.slice(-8),{role:'user',content:question.slice(0,1000)}];
      const {data,error}=await client.functions.invoke('POPETRY-AI',{body:{messages,poem:poem?pack(poem):null,references:matches.map(pack)}});
      if(error){let detail='';try{const r=error.context;if(r?.json){const j=await r.json();detail=`HTTP ${r.status}: ${j.error||error.message}`;}}catch{}throw Error(detail||error.message||'网络请求失败，请检查函数名称、部署与 CORS');}
      if(!data?.reply)throw Error(data?.error||'AI 返回空内容');
      changeExpression('smile',3000);pending.textContent=data.reply;history=[...messages,{role:'assistant',content:data.reply.slice(0,4000)}].slice(-10);
      if(matches.length){const refs=document.createElement('div');refs.className='ai-sources';refs.textContent='本次检索馆藏：'+matches.map(p=>`《${p.title}》`).join('、');box.append(refs);}
    }catch(e){changeExpression('sad',3000);(pending||add('','assistant')).textContent='暂时无法回答：'+e.message;console.error('诗文助手：',e.message);}
    finally{busy=false;send.disabled=false;box.scrollTop=box.scrollHeight;}
  }
  send.onclick=()=>ask(input.value);input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();ask(input.value);}});
  document.querySelectorAll('.ai-shortcuts button').forEach(b=>b.onclick=()=>ask(b.dataset.question));
})();
