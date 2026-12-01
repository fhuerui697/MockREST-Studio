import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,cpSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createServer} from 'node:net';
import {normalizeBasePath} from '../local.mjs';
const root=dirname(dirname(fileURLToPath(import.meta.url)));
async function withServer(basePath,fn){
 const d=mkdtempSync(join(tmpdir(),'mockrest-prefix-'));
 let child;
 try{
 for(const name of ['local.mjs','schema.sql','src','public'])cpSync(join(root,name),join(d,name),{recursive:true});
 const probe=createServer();probe.listen(0,'127.0.0.1');await once(probe,'listening');const port=probe.address().port;await new Promise(r=>probe.close(r));
 child=spawn(process.execPath,[join(d,'local.mjs')],{env:{...process.env,BASE_PATH:basePath,HOST:'127.0.0.1',PORT:String(port),ALLOW_SIGNUP:'true',ADMIN_USERNAME:'profesor',ADMIN_PASSWORD:'Abc12345'},stdio:['ignore','pipe','pipe']});
 let logs='';child.stderr.on('data',v=>logs+=v);child.stdout.on('data',v=>logs+=v);
 const origin=`http://127.0.0.1:${port}`;
 for(let i=0;;i++){try{await fetch(origin+basePath+'/');break}catch(e){if(i>100||child.exitCode!==null)throw Error(logs||e.message);await new Promise(r=>setTimeout(r,50))}}
 const call=async(path,method='GET',body,token)=>fetch(origin+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 await fn(call);
 }finally{if(child&&child.exitCode===null){child.kill();await once(child,'exit')}rmSync(d,{recursive:true,force:true})}
}
test('18 ruta /mockapi: HTML, módulos, administración, CRUD y consultas',async()=>{await withServer('/mockapi',async call=>{
 for(const p of ['/mockapi','/mockapi/','/']){let html=await (await call(p)).text();assert.match(html,/href="\/mockapi\/style.css"/);assert.match(html,/src="\/mockapi\/app.js"/)}
 for(const name of ['style.css','app.js','admin.js'])assert.equal((await call('/mockapi/'+name)).status,200);
 const login=await call('/mockapi/account/login','POST',{username:'profesor',password:'Abc12345'});assert.equal(login.status,200);const token=(await login.json()).token;
 assert.equal((await call('/mockapi/admin/overview','GET',undefined,token)).status,200);
 const project=await call('/mockapi/manage/projects','POST',{slug:'meteo',name:'Meteo',data:{observaciones:[{id:1,ciudad:'Malaga'}]}},token);assert.equal(project.status,201);
 const p='/mockapi/api/profesor--meteo/observaciones';assert.equal((await call(p,'POST',{ciudad:'Madrid'})).status,201);assert.equal((await (await call(p+'?ciudad=Madrid')).json()).length,1);
 assert.equal((await call('/api/profesor--meteo/observaciones')).status,200); // proxy que elimina prefijo
 assert.equal((await call('/mockapi-otra/api/profesor--meteo/observaciones')).status,404);
 })});
test('19 raíz tradicional y validación de BASE_PATH',async()=>{assert.equal(normalizeBasePath('/mockapi/'),'/mockapi');assert.equal(normalizeBasePath('/'),'');assert.throws(()=>normalizeBasePath('/../x'));await withServer('',async call=>{let html=await (await call('/')).text();assert.match(html,/src="\/app.js"/);assert.equal((await call('/app.js')).status,200);assert.equal((await call('/mockapi/')).status,404)})});
