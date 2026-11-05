export async function extractPdf(file,onProgress=()=>{}) {
  if(!file||!file.name.toLowerCase().endsWith('.pdf'))throw new Error('Choose a PDF statement.');
  if(file.size>20*1024*1024)throw new Error('Choose a PDF smaller than 20 MB.');
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(!new TextDecoder().decode(bytes.slice(0,1024)).includes('%PDF-'))throw new Error('This file is not a valid PDF.');
  const pdfjs=await import('./vendor/pdfjs/pdf.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdfjs/pdf.worker.mjs',import.meta.url).href;
  const task=pdfjs.getDocument({data:bytes,isEvalSupported:false,cMapUrl:new URL('./vendor/pdfjs/cmaps/',import.meta.url).href,cMapPacked:true,standardFontDataUrl:new URL('./vendor/pdfjs/standard_fonts/',import.meta.url).href});
  let document;
  try{
    document=await task.promise;
    if(document.numPages>100)throw new Error('Please import a statement with 100 pages or fewer.');
    const lines=[];
    for(let n=1;n<=document.numPages;n++){
      onProgress(`Reading page ${n} of ${document.numPages}…`);
      const page=await document.getPage(n),content=await page.getTextContent();
      const viewport=page.getViewport({scale:1});
      const rows=[];
      for(const item of content.items){
        if(!item.str?.trim())continue;
        const transform=pdfjs.Util.transform(viewport.transform,item.transform);
        const y=transform[5];let row=rows.find(r=>Math.abs(r.y-y)<2);
        if(!row){row={y,items:[]};rows.push(row);}
        row.items.push({x:transform[4]/viewport.width*1000,width:item.width/viewport.width*1000,text:item.str});
      }
      rows.sort((a,b)=>a.y-b.y);
      lines.push(...rows.map(r=>{const items=r.items.sort((a,b)=>a.x-b.x);return {page:n,y:r.y,items,text:items.map(i=>i.text).join('  ')};}));
      page.cleanup();
    }
    if(lines.map(r=>r.text).join('').trim().length<20)throw new Error('This appears to be a scanned or image-only PDF. This version reads selectable text; download a text-based statement from your bank or enter the transactions manually.');
    return lines;
  }catch(error){
    if(error.name==='PasswordException')throw new Error('This PDF is password protected. Save an unlocked copy on your device and try again.');
    throw error;
  }finally{await task.destroy();}
}
