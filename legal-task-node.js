(function(root){
"use strict";
const publicTask=(()=>{
const isInternal=(t)=>Boolean(t&&typeof t==='object'&&[t.kind,t.type].every(v=>v==null||v===''||v==='internal'));
const publicTaskId=t=>(t?.id?globalThis.crypto.randomUUID():null);
const cleanTitle=(s)=>typeof s==='string'?s
 .replace(/(?:https?:\/\/|www\.)\S+/gi,'[link omitido]')
 .replace(/\b\d{7}-?\d{2}\.?\d{4}\.?\d\.?\d{2}\.?\d{4}\b/g,'[número omitido]')
 .replace(/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g,'[número omitido]')
 .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g,'[número omitido]')
 .replace(/\b[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}\b/gi,'[e-mail omitido]')
 .replace(/[\u0000-\u001f\u007f]/g,' ').slice(0,250):'';

const exportableTask=t=>isInternal(t)&&typeof t.description==='string'&&t.description.length<=250&&Boolean(t.description.trim())&&cleanTitle(t.description)===t.description;

return {isInternal,cleanTitle,publicTaskId,exportableTask};
})();
const taskData=(()=>{
const {isInternal,cleanTitle,publicTaskId,exportableTask}=publicTask;
const keyOk=(id)=>typeof id==='string'&&/^[a-z0-9-]{28,64}$/.test(id);
const statuses=new Set(['pending','in_progress','waiting_external','done']);
const who=new Set(['client','inss','expert','leticia','documents','other']);
const ymd=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)?v:'';
const iso=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)?v:'';
const bad=()=>new Error('Formato do nó de tarefas não reconhecido.');
function cleanRecord(t){
 if(!exportableTask(t)||!keyOk(t.id))throw bad();
 return {
  description:cleanTitle(t.description),deadline:ymd(t.deadline),done:t.done===true,
  status:t.done===true?'done':(statuses.has(t.status)&&t.status!=='done'?t.status:'pending'),
  waitingOn:who.has(t.waitingOn)?t.waitingOn:'',
  followUpDate:ymd(t.followUpDate),
  statusBeforeDone:statuses.has(t.statusBeforeDone)&&t.statusBeforeDone!=='done'?t.statusBeforeDone:'',
  createdAt:iso(t.createdAt),doneAt:iso(t.doneAt)
 };
}
function readTaskNode(value){
 if(!value||typeof value!=='object'||value.version!==1||Object.keys(value).some(k=>!['version','tasks'].includes(k))) throw bad();
 const source=value.tasks??{};
 if(typeof source!=='object'||Array.isArray(source)||Object.keys(source).length>5000) throw bad();
 const clean=Object.entries(source).map(([id,t])=>{
  if(!t||typeof t!=='object'||Array.isArray(t)||Object.keys(t).some(k=>!['description','deadline','done','status','waitingOn','followUpDate','statusBeforeDone','createdAt','doneAt'].includes(k)))throw bad();
  return {id,...cleanRecord({id,...t}),kind:'internal',type:'internal'};
 });
 return {schemaVersion:1,clients:[],globalTasks:clean};
}
function encodeTaskNode(doc){
 if(!doc||!Array.isArray(doc.clients)||doc.clients.length||!Array.isArray(doc.globalTasks)||doc.globalTasks.length>5000)throw bad();
 const byId={};
 for(const t of doc.globalTasks){
  const v=cleanRecord(t);
  if(Object.hasOwn(byId,t.id))throw bad();
  byId[t.id]=v;
 }
 return {version:1,tasks:byId};
}
// This migration is intended only inside the administrator's browser or locally on its machine.
// Only upload the returned node; source aggregate and attachments never go to the broker.
function isolateForMigration(doc){
 if(!doc||!Array.isArray(doc.clients)||!Array.isArray(doc.globalTasks))throw bad();
 const candidates=[...doc.globalTasks,...doc.clients.flatMap(c=>Array.isArray(c?.tasks)?c.tasks:[])].filter(exportableTask);
 return encodeTaskNode({clients:[],globalTasks:candidates.map(t=>({...t,id:publicTaskId(t)}))});
}

return {encodeTaskNode,readTaskNode};
})();
const dashboard=(()=>{
const {isInternal,publicTaskId,exportableTask}=publicTask;
const {encodeTaskNode,readTaskNode}=taskData;
// Local/admin only: pairs a private dashboard document with the standalone node.
// Identifying data, assignments, notes, and original IDs stay in the private document.
const localError=()=>new Error('Tarefa interna sem chave única ou estado de migração inconsistente.');
function splitList(tasks,extracted,seen){
 if(!Array.isArray(tasks))return tasks;
 return tasks.map(t=>{
  if(!isInternal(t))return t;
  let id=t.taskNodeKey??publicTaskId(t);
  if(typeof id!=='string'||!/^[a-z0-9-]{28,64}$/.test(id)||seen.has(id))throw localError();
  seen.add(id);
  if(!exportableTask(t)){if(t.taskNodeKey)throw localError();return t;}
  extracted.push({...t,id});
  const anchor={...t,taskNodeKey:id};
  return anchor;
 });
}
function splitDashboard(doc){
 if(!doc||!Array.isArray(doc.clients)||!Array.isArray(doc.globalTasks))throw localError();
 const projected=[],seen=new Set();
 const aggregate={
   ...doc,
   clients:doc.clients.map(c=>Array.isArray(c?.tasks)?{...c,tasks:splitList(c.tasks,projected,seen)}:c),
   globalTasks:splitList(doc.globalTasks,projected,seen)
 };
 return {aggregate,node:encodeTaskNode({clients:[],globalTasks:projected})};
}
function joinDashboard(aggregate,node){
 if(!aggregate||!Array.isArray(aggregate.clients)||!Array.isArray(aggregate.globalTasks))throw localError();
 const tasks=readTaskNode(node).globalTasks,map=new Map(tasks.map(record=>[record.id,record])), seen=new Set();
 const restore=a=>{
  if(!isInternal(a))return a;
  const key=a.taskNodeKey;
  if(!key&&!exportableTask(a))return a;
  if(!key||seen.has(key)||!map.has(key))throw localError();
  seen.add(key);
  const {id,...projected}=map.get(key);
  return {...a,...projected,taskNodeKey:key};
 };
 const clients=aggregate.clients.map(c=>Array.isArray(c?.tasks)?{...c,tasks:c.tasks.map(restore)}:c);
 const globalTasks=aggregate.globalTasks.map(restore);
 for(const [id,t] of map){
   if(!seen.has(id))globalTasks.push({...t,taskNodeKey:id});
 }
 return {...aggregate,clients,globalTasks};
}

return {splitDashboard,joinDashboard};
})();
const refs=(()=>{
const {joinDashboard,splitDashboard}=dashboard;
const bad=()=>new Error('Ambiente estruturado indisponível ou incompatível.');
const serial=value=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a<b?-1:a>b?1:0)):v);
const parse=v=>{try{return JSON.parse(v);}catch{throw bad();}};
function source(workspace){
 if(!workspace||typeof workspace.kanban!=='string'||workspace.taskSchemaActive!==1||!Number.isSafeInteger(workspace.workspaceRevision)||workspace.workspaceRevision<1||workspace.workspaceRevision===Number.MAX_SAFE_INTEGER||workspace.internalTasks?.version!==1)throw bad();
 return joinDashboard(parse(workspace.kanban),workspace.internalTasks);
}
const snapshot=value=>({val:()=>value,exists:()=>value!==null});
/**
 * Feature flag: off hands back the unmodified ref, for workspaces not migrated.
 * Turn on only for upgraded workspace/node transactions and HTML from same deploy.
 * Before saving, use preparePayload() so listened and committed values share the canonical encoding.
 */
function wrapWorkspaceRef(workspaceRef,legacyChildRef,{separate=false}={}){
 if(!separate)return legacyChildRef;
 const callbacks=new Map();
 return {
  preparePayload(payload){
   const {aggregate,node}=splitDashboard(parse(payload));
   return serial(joinDashboard(aggregate,node));
  },
  on(event,callback,onError){
   if(event!=='value')throw bad();
   const cb=s=>{
    try{callback(snapshot(serial(source(s.val()))));}catch{onError?.(bad());}
   };
   callbacks.set(callback,cb);
   workspaceRef.on(event,cb,onError);
  },
  off(event='value',callback){
   if(callback){
    const cb=callbacks.get(callback);
    if(cb)workspaceRef.off(event,cb);
    callbacks.delete(callback);
   }else{
    for(const cb of callbacks.values())workspaceRef.off(event,cb);
    callbacks.clear();
   }
  },
  async transaction(update,_ignored,_applyLocally){
   return workspaceRef.transaction(prev=>{
    let before;
    try{before=serial(source(prev));}catch{return undefined;}
    const next=update(before);
    if(next===undefined)return undefined;
    let pair;
    try{
     pair=splitDashboard(parse(next));
     for(const key of Object.keys(prev.internalTasks.tasks??{}))if(!Object.hasOwn(pair.node.tasks,key))return undefined;
    }catch{return undefined;}
    return {...prev,workspaceRevision:prev.workspaceRevision+1,kanban:serial(pair.aggregate),internalTasks:pair.node};
   },undefined,false);
  }
 };
}

return {wrapWorkspaceRef};
})();

function wrapReadonlyRefs(kanban,tasks,marker){
 let running=false,timer, attempts=0;
 const refs=[kanban,tasks,marker], cb=[];
 const values=new Array(refs.length);
 let completions=0;
 let onError, subscriber;
 const schedule=()=>{
   if(timer||!running)return;
   timer=setTimeout(()=>{
     timer=undefined;
     if(!running||completions!==refs.length)return;
     try{
       if(values[2]!==1||typeof values[0]!=='string')throw Error();
       const model=dashboard.joinDashboard(JSON.parse(values[0]),values[1]);
       const raw=JSON.stringify(model);
       attempts=0;
       subscriber({exists:()=>true,val:()=>raw});
     }catch{
       if(++attempts<4)schedule();
       else onError?.(new Error('Ambiente estruturado indisponível.'));
     }
   },80);
 };
 return {
  on(evt,callback,error){
   if(evt!=='value'||running)throw Error('Referência indisponível.');
   running=true;subscriber=callback;onError=error;
   refs.forEach((r,i)=>{
    cb[i]=s=>{
      if(!Object.hasOwn(values,i))completions++;
      values[i]=s.val();attempts=0;schedule();
    };
    r.on('value',cb[i],onError);
   });
  },
  off(){running=false;if(timer)clearTimeout(timer);timer=undefined;refs.forEach((r,i)=>{if(cb[i])r.off('value',cb[i]);});}
 };
}
root.ProcessosTarefas=Object.freeze({...refs,wrapReadonlyRefs});
})(globalThis);
