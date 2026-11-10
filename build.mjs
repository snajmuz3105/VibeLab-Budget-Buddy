import { mkdir, copyFile, cp } from 'node:fs/promises';
// Publish only app assets. Development tools, PDFs used in tests and SQL stay out.
await mkdir('dist',{recursive:true});
for(const file of ['index.html','style.css','app.mjs','core.mjs','storage.mjs','pdf.mjs','scene.mjs','statement.mjs','worlds.css','config.js']) await copyFile(file,`dist/${file}`);
for(const folder of ['assets','vendor','samples']) await cp(folder,`dist/${folder}`,{recursive:true});
console.log("Mario's Budget built in dist/");
