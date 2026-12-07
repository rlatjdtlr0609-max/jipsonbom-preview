// Local-only bridge for the EXISTING public homepage and the EXISTING WORK01 API.
// Nothing here deploys backend credentials or activates live intake on GitHub Pages.
import {createServer} from 'node:http';
import {readFile,realpath,stat} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
 '.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg',
 '.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2',
 '.ico':'image/x-icon','.json':'application/json; charset=utf-8'};
const methods=[
 ['GET',/^\/api\/auth\/user$/],['POST',/^\/api\/auth\/login$/],
 ['POST',/^\/api\/auth\/logout$/],['POST',/^\/api\/guest\/requests$/],
 ['POST',/^\/api\/guest\/status$/],['POST',/^\/api\/member\/requests$/],
 ['GET',/^\/api\/member\/requests\/[0-9a-f-]{36}$/i],
 ['GET',/^\/api\/member\/profile$/]
];
function respond(res,status,body){
 res.writeHead(status,{'content-type':'application/json; charset=utf-8',
  'cache-control':'no-store','x-content-type-options':'nosniff'});
 res.end(JSON.stringify(body));
}
const allowedOrigin=url=>{
 const u=new URL(url);
 if(u.protocol!=='http:'||u.hostname!=='127.0.0.1'||u.username||u.password||
    u.pathname!=='/'||u.search||u.hash)return false;
 return /^\d{1,5}$/.test(u.port);
};
export function createDevMainServer({backendOrigin='http://127.0.0.1:3001'}={}){
 if(!allowedOrigin(backendOrigin))throw Error('Development backend must be 127.0.0.1 HTTP only');
 return createServer(async(req,res)=>{
  const here='http://127.0.0.1:'+req.socket.localPort;
  if(req.headers.host!=='127.0.0.1:'+req.socket.localPort||
     (req.headers.origin&&req.headers.origin!==here)||
     req.headers['sec-fetch-site']==='cross-site'){
   respond(res,403,{error:'LOCALHOST_ONLY'});return;
  }
  try{
   const url=new URL(req.url,here);
   if(url.pathname.startsWith('/api/')){
    if(!methods.some(([method,pattern])=>method===req.method&&pattern.test(url.pathname))||
       url.search){
     respond(res,404,{error:'ROUTE_NOT_EXPOSED'});return;
    }
    const chunks=[];let count=0;
    if(req.method==='POST'){
     for await(const part of req){
      count+=part.length;if(count>16*1024){respond(res,413,{error:'BODY_LIMIT'});return;}
      chunks.push(part);
     }
    }
    const headers={origin:backendOrigin,accept:'application/json'};
    if(req.headers.authorization)headers.authorization=req.headers.authorization;
    if(req.headers['idempotency-key'])headers['idempotency-key']=req.headers['idempotency-key'];
    if(req.method==='POST')headers['content-type']=req.headers['content-type']||'';
    const upstream=await fetch(backendOrigin+url.pathname,{
     method:req.method,headers,redirect:'error',credentials:'omit',
     ...(req.method==='POST'?{body:Buffer.concat(chunks)}:{}),
     signal:AbortSignal.timeout(12000)
    });
    const bytes=Buffer.from(await upstream.arrayBuffer());
    if(bytes.length>64*1024){respond(res,502,{error:'LARGE_BACKEND_RESPONSE'});return;}
    res.writeHead(upstream.status,{
     'content-type':'application/json; charset=utf-8',
     'cache-control':'no-store','referrer-policy':'no-referrer',
     'x-content-type-options':'nosniff'
    });
    res.end(bytes);return;
   }
   // Existing homepage assets already carry ?v= cache-busting identifiers.
   // Accept them without treating a query parameter as authority for API writes.
   const isHtml=url.pathname==='/'||url.pathname==='/index.html';
   const versioned=/^\?v=[A-Za-z0-9._-]{1,80}$/.test(url.search);
   const optIn=isHtml&&url.search==='?jsb_dev=1';
   if(req.method!=='GET'||url.search&&!versioned&&!optIn){
    respond(res,404,{error:'NOT_FOUND'});return;
   }
   const pathname=decodeURIComponent(url.pathname);
   if(pathname.includes('\0')||pathname.includes('\\')||pathname.split('/').includes('..')){
    respond(res,404,{error:'NOT_FOUND'});return;
   }
   const target=resolve(root,'.'+(pathname==='/'?'/index.html':pathname));
   if(target!==root&&!target.startsWith(root+sep)){
    respond(res,404,{error:'NOT_FOUND'});return;
   }
   const resolved=await realpath(target);
   if(resolved!==root&&!resolved.startsWith(root+sep)){
    respond(res,404,{error:'NOT_FOUND'});return;
   }
   const size=(await stat(resolved)).size;
   if(size>8*1024*1024){respond(res,413,{error:'STATIC_LIMIT'});return;}
   const type=types[extname(resolved)];
   if(!type){respond(res,404,{error:'NOT_FOUND'});return;}
   let bytes=await readFile(resolved);
   if(pathname==='/'||pathname==='/index.html'){
    const html=bytes.toString('utf8');
    // Inject a same-origin test harness only for loopback + explicit opt-in.
    if(url.search==='?jsb_dev=1'){
     if(!html.includes("connect-src 'none'")||!html.includes('</head>'))throw Error('PREVIEW_CSP_DRIFT');
     bytes=Buffer.from(html.replace("connect-src 'none'","connect-src 'self'")
       .replace('</head>','<script src="./dev-main-intake.js" defer></script></head>'));
    }
    res.setHeader('content-security-policy',url.search==='?jsb_dev=1'
      ?"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'"
      :"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; font-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'");
   }
   res.writeHead(200,{'content-type':type,'cache-control':'no-store',
    'x-content-type-options':'nosniff','referrer-policy':'no-referrer',
    'x-robots-tag':'noindex,nofollow'});
   res.end(bytes);
  }catch(error){
   respond(res,error?.code==='ENOENT'||error?.code==='EISDIR'?404:502,{error:'DEVELOPMENT_BRIDGE_ERROR'});
  }
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const server=createDevMainServer();
 server.listen(4173,'127.0.0.1',()=>{
  console.log('Private localhost DEV preview: http://127.0.0.1:4173/?jsb_dev=1');
  console.log('Existing WORK01 backend expected at http://127.0.0.1:3001');
 });
}
