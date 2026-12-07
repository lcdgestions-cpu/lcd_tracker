// Génère la version web (dossier _site) à partir de renderer/ + web/.
const fs=require('fs'),path=require('path');
const out=path.join(__dirname,'..','_site');
fs.rmSync(out,{recursive:true,force:true});
fs.cpSync(path.join(__dirname,'..','renderer'),out,{recursive:true});
for(const f of fs.readdirSync(__dirname))if(/\.(js|css|png|webmanifest)$/.test(f)&&f!=='build.js')fs.copyFileSync(path.join(__dirname,f),path.join(out,f));
let h=fs.readFileSync(path.join(out,'index.html'),'utf8');
const rep=(a,b)=>{if(!h.includes(a))throw new Error('motif introuvable : '+a);h=h.replace(a,b)};
rep("connect-src 'none'","connect-src https://api.airtable.com; manifest-src 'self'");
rep('<meta charset="utf-8">','<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">\n<meta name="apple-mobile-web-app-title" content="Auronais">\n<meta name="theme-color" content="#030c1b">\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="apple-touch-icon" href="icon-180.png">');
rep('<link rel="stylesheet" href="theme.css">','<link rel="stylesheet" href="theme.css">\n<link rel="stylesheet" href="mobile.css">');
rep('<script src="dash-shim.js">','<script src="web-shim.js"></script>\n<script src="dash-shim.js">');
fs.writeFileSync(path.join(out,'index.html'),h);
console.log('Version web générée dans _site');
