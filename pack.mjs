// Run with node pack.mjs to regenerate the standalone edition.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
const read = path => readFileSync(path,'utf8');
const mimetypes={png:'image/png',webp:'image/webp',svg:'image/svg+xml',ttf:'font/ttf'};
const asset = path=>'data:'+mimetypes[path.split('.').pop()]+';base64,'+readFileSync(path).toString('base64');
let scripts=[];
let html = read('index.html')
  .replace(/\s+<link rel="preload"[^>]*>/,'')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
  .replace(/assets\/[\w.-]+\.(png|ttf|webp|svg)/g,asset)
  .replace(/\s*<script defer src="([^"]+)"><\/script>/g,(_,src)=>{
    scripts.push('<script>\n'+read(src).replace(/<\/script/gi,'<\\/script')+'\n</script>');return '';
  });
const licenses=['LICENSE','assets/THREE-LICENSE.txt','assets/OCTICONS-LICENSE.txt','assets/OFL-Cormorant.txt','assets/OFL-NotoSerifSC.txt','SAMPLES.md'];
html=html.replace('</body>',()=>scripts.join('\n')+'\n</body>');
html+='\n<!--\n'+licenses.map(read).join('\n').replaceAll('--','- -')+'\n-->\n';
writeFileSync('Maestro.html',html);

