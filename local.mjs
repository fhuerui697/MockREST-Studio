import {createServer} from 'node:http';
import {DatabaseSync,backup} from 'node:sqlite';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,dirname,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import {tmpdir} from 'node:os';
import {mkdtempSync,rmSync} from 'node:fs';
import worker,{bootstrapAdmin} from './src/worker.mjs';
const root=dirname(fileURLToPath(import.meta.url));
export function database(path=':memory:'){
 const db=new DatabaseSync(path);db.exec('PRAGMA foreign_keys=ON;');db.exec(readFileSync(resolve(root,'schema.sql'),'utf8'));
 if(!db.prepare('PRAGMA table_info(projects)').all().some(c=>c.name==='owner')) db.exec('ALTER TABLE projects ADD COLUMN owner TEXT REFERENCES accounts(username)');
 db.exec('CREATE INDEX IF NOT EXISTS projects_owner ON projects(owner)');
 const cols=db.prepare('PRAGMA table_info(accounts)').all().map(c=>c.name);
 for(const [name,type] of Object.entries({role:"TEXT NOT NULL DEFAULT 'student'",status:"TEXT NOT NULL DEFAULT 'active'",group_id:'INTEGER REFERENCES school_groups(id) ON DELETE SET NULL',last_login:'TEXT',project_limit:'INTEGER',must_change:'INTEGER NOT NULL DEFAULT 0'}))if(!cols.includes(name))db.exec('ALTER TABLE accounts ADD COLUMN '+name+' '+type);

 return {db,prepare(query){return {bind(...args){const stmt=db.prepare(query);return {first:async()=>stmt.get(...args)??null,all:async()=>({results:stmt.all(...args)}),run:async()=>({meta:{changes:Number(stmt.run(...args).changes)}}),sync:()=>({meta:{changes:Number(stmt.run(...args).changes)}})}}}},async batch(stmts){db.exec('BEGIN');try{let result=stmts.map(s=>s.sync());db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}}};
}
export function normalizeBasePath(value=''){
 if(value==='/'||value==='')return '';
 if(!/^\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\/?$/.test(value))throw Error('BASE_PATH inválido; usa /mockapi o /');
 return value.replace(/\/$/,'');
}
export function localEnv(db,jwtSecret,basePath=''){return {DB:db,JWT_SECRET:jwtSecret,ALLOW_SIGNUP:process.env.ALLOW_SIGNUP!=='false',async BACKUP(){const d=mkdtempSync(resolve(tmpdir(),'mockrest-backup-'));try{const f=resolve(d,'backup.sqlite');await backup(db.db,f);return readFileSync(f)}finally{rmSync(d,{recursive:true,force:true})}},ASSETS:{async fetch(req){let path=new URL(req.url).pathname;const names={'/':'index.html','/index.html':'index.html','/app.js':'app.js','/style.css':'style.css','/admin.js':'admin.js'};let file=names[path];if(!file)return new Response('No encontrado',{status:404});let mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8'};let content=readFileSync(resolve(root,'public',file));if(file==='index.html')content=content.toString('utf8').replace('href="/style.css"',`href="${basePath}/style.css"`).replace('src="/app.js"',`src="${basePath}/app.js"`);return new Response(content,{headers:{'Content-Type':mime[extname(file)],'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",'Cache-Control':'no-store'}})}}};}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const basePath=normalizeBasePath(process.env.BASE_PATH);
 const dir=resolve(root,'.local');mkdirSync(dir,{recursive:true,mode:0o700});const secretFile=resolve(dir,'secrets.json');if(!existsSync(secretFile))writeFileSync(secretFile,JSON.stringify({JWT_SECRET:randomBytes(32).toString('hex')}),{mode:0o600});const saved=JSON.parse(readFileSync(secretFile,'utf8'));const env=localEnv(database(resolve(dir,'mockrest.sqlite')),process.env.JWT_SECRET||saved.JWT_SECRET,basePath);if(process.argv[2]==='admin'){
 const username=process.argv[3]||process.env.ADMIN_USERNAME,password=process.env.ADMIN_PASSWORD;
 await bootstrapAdmin(env,username,password,true);console.log('Administrador configurado: '+username);env.DB.db.close();process.exit(0);
 }
 if(process.argv[2]==='claim'){
 const username=(process.argv[3]||'').toLowerCase(),slug=process.argv[4];
 const db=env.DB.db;
 if(!db.prepare('SELECT username FROM accounts WHERE username=?').get(username)) {console.error('Primero registra esa cuenta');process.exit(1)}
 const result=slug?db.prepare('UPDATE projects SET owner=? WHERE owner IS NULL AND slug=?').run(username,slug):db.prepare('UPDATE projects SET owner=? WHERE owner IS NULL').run(username);
 console.log('Proyectos antiguos asignados: '+result.changes);db.close();process.exit(0);
 }
 if(process.env.ADMIN_USERNAME||process.env.ADMIN_PASSWORD)await bootstrapAdmin(env,process.env.ADMIN_USERNAME,process.env.ADMIN_PASSWORD,false);
 const port=Number(process.env.PORT||8787),host=process.env.HOST||process.env.IP||'127.0.0.1';
 createServer(async(req,res)=>{try{let chunks=[],size=0;for await(const chunk of req){size+=chunk.length;if(size>1_300_000){res.writeHead(413);res.end('JSON demasiado grande');return}chunks.push(chunk)}let url=new URL(req.url,'http://localhost');if(basePath&&(url.pathname===basePath||url.pathname.startsWith(basePath+'/')))url.pathname=url.pathname.slice(basePath.length)||'/';
 // A reverse proxy may already have removed BASE_PATH. Accept the internal routes in either case.
 let r=new Request('http://localhost'+url.pathname+url.search,{method:req.method,headers:req.headers,...(!['GET','HEAD'].includes(req.method)?{body:Buffer.concat(chunks)}:{})});let out=await worker.fetch(r,{...env,CLIENT_IP:req.socket.remoteAddress});res.writeHead(out.status,Object.fromEntries(out.headers));res.end(Buffer.from(await out.arrayBuffer()))}catch(e){console.error(e);res.writeHead(500);res.end('Error interno')}}).listen(port,host,()=>console.log(`\nMockREST Studio: http://${host.includes(':')?'['+host+']':host}:${port}${basePath}/\nRegistro de cuentas: ${env.ALLOW_SIGNUP?'habilitado':'deshabilitado'}\nDatos persistentes en .local/\n`));
}
