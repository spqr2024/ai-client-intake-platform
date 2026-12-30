import fs from 'node:fs'
const read = file => fs.readFileSync('site/demo/'+file,'utf8')
const home='https://spqr2024.github.io/ai-client-intake-platform/'
const markup=read('index.html')
.replaceAll('href="../"', 'href="'+home+'"')
.replace(/<link rel="stylesheet" href="demo.css"\s*\/>/,()=>'<style>'+read('demo.css')+'</style>')
.replace('<script defer src="demo.js"></script>',()=>'<script>'+read('demo.js').replace(/<\/script/gi,'<\\/script')+'</script>')
if (markup.includes('src="demo.js"')||markup.includes('href="demo.css"'))throw Error('Missing inline assets')
fs.mkdirSync('logs',{recursive:true})
fs.writeFileSync('logs/IntakeAI-Demo.html',markup)
