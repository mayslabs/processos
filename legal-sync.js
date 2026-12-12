(function(root,factory){
  const result=factory();
  if(typeof module==='object' && module.exports) module.exports=result;
  else root.createKanbanSync=result;
})(typeof globalThis==='object'?globalThis:this,function(){
  'use strict';
  const invalid=()=>new Error('BASE_INVALIDA');
  const equal=(a,b)=>a===b;
  const rawOkay=raw=>{
    if(raw===null) return true;
    try{
      const value=typeof raw==='string'?JSON.parse(raw):raw;
      return Array.isArray(value)||Boolean(value&&typeof value==='object'&&Array.isArray(value.clients));
    }catch{return false;}
  };
  return function createKanbanSync(ref,onState){
    let baseline, loaded=false, active=true, state='connecting', queued, inflight, pending=false;
    function report(next){
      state=next;
      if(active) onState(next);
    }
    function isTerminal(){return state==='conflict'||state==='error';}
    function observe(raw,writable){
      if(!active||isTerminal()) return false;
      if(!rawOkay(raw)){report('error');return false;}
      if(!loaded||!writable){
        loaded=true;baseline=raw;report('synced');return true;
      }
      if(equal(raw,baseline)||equal(raw,inflight)) return false;
      // Writable views keep the baseline pinned until explicit reload. In particular, an
      // open form must never silently switch to a newer baseline under a local draft.
      queued=undefined;
      report('conflict');
      return false;
    }
    async function flush(){
      while(active&&!isTerminal()&&queued!==undefined){
        const next=queued;
        queued=undefined;
        if(equal(baseline,next)) continue;
        const expected=baseline;
        inflight=next;
        try{
          if(typeof ref.transaction!=='function') throw invalid();
          // Firebase reruns this callback after a race with the actual remote value.
          // Returning undefined aborts; applyLocally=false prevents optimistic events.
          const result=await ref.transaction(actual=>equal(actual,expected)?next:undefined,undefined,false);
          if(!active||isTerminal()) return;
          if(!result?.committed){queued=undefined;report('conflict');return;}
          baseline=next;
        }catch{
          queued=undefined;
          if(!isTerminal())report('error');return;
        }finally{inflight=undefined;}
      }
      if(active&&!isTerminal())report('synced');
    }
    function save(next){
      if(!active||!loaded||isTerminal()||typeof next!=='string'||!rawOkay(next)) return false;
      queued=next;
      if(!pending){
        pending=true;report('saving');
        flush().finally(()=>{
          pending=false;
          if(active&&!isTerminal()&&queued!==undefined) save(queued);
        });
      }
      return true;
    }
    return {observe,save,accepts:rawOkay,close(){active=false;queued=undefined;},state:()=>state,fail(){if(!isTerminal()){queued=undefined;report('error');}}};
  };
});