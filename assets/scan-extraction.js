/* Shared, dependency-free extraction helpers for browser scans and unit tests.
   Do not infer an edition-specific ISBN from a work/title search result. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  if(root)root.LibraryScan=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  const stop=new Set('the a an of and by or in for to from with on at volume vol book books edition revised updated print printing publisher publishing press copyright isbn library page pages contents introduction preface acknowledgements dedication all rights reserved international standard number'.split(' '));
  function normalizedWords(value){return String(value||'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').split(/\s+/).filter(w=>w.length>1&&!stop.has(w))}
  const ids=(typeof module==='object'&&module.exports)?require('./book-identifiers.js'):globalThis.LibraryBookIdentifiers;
  function isbnValid(input){return ids.valid(input)}
  function isbnEvidence(value){
    const labeled=new Map(),plain=new Map();
    for(const line of String(value||'').toUpperCase().split(/\r?\n/)){
      const label=/\bISBN(?:[-\s]?1[03])?\s*[:#]?\s*/.exec(line);
      const source=label?line.slice(label.index+label[0].length):line;
      const pattern=label?/\b[0-9OILX](?:[0-9OILX]|[ \t\-–‐.](?=[0-9OILX])){8,}\b/g:/\b[0-9](?:[0-9X]|[ \t\-–‐.](?=[0-9X])){8,}\b/g;
      const found=label?labeled:plain;
      for(const segment of source.match(pattern)||[]){
        const digits=segment.replace(/[O]/g,'0').replace(/[IL]/g,'1').replace(/[^0-9X]/g,'');
        if(!ids.checksum(digits))continue;
        const key=ids.to13(digits);
        if(!found.has(key)||digits.length===13)found.set(key,digits);
      }
    }
    const candidates=labeled.size?labeled:plain;
    return {isbn:candidates.size===1?[...candidates.values()][0]:'',ambiguous:candidates.size>1,candidates:[...candidates.values()]};
  }
  function isbnFromText(value){const {isbn}=isbnEvidence(value);return isbn?[isbn]:[];}
  function titleLines(text){return String(text||'').split(/[\r\n]+/).map(v=>v.replace(/[|•_*]+/g,' ').replace(/\s+/g,' ').trim()).filter(Boolean)}
  function titleCandidates(text){const lines=titleLines(text),out=[];
    for(let i=0;i<lines.length&&i<40;i++){
      const line=lines[i].replace(/^(?:title\s*[:\-]\s*)/i,'');const tokens=normalizedWords(line),letters=(line.match(/\p{L}/gu)||[]).length;
      if(!tokens.length||letters<5||line.length>110||/\b(?:isbn|copyright|www\.|http|printed in|edition|published|all rights|library of congress|table of contents|\d{4}\s*[-–]\s*\d{4})\b/i.test(line))continue;
      if(/^(?:by|written by|author|authors|edited by|illustrated by|translated by)\b/i.test(line))continue;
      if(/^\d[\d .,:;\-/]*$/.test(line))continue;
      const base=Math.min(9,tokens.length)*2+(i<9?4:0)+(line===line.toUpperCase()?1:0);
      out.push({title:line,score:base});
      const connector=lines[i+1],tail=lines[i+2];
      if(i<9&&connector&&tail&&/^(?:and|or|of|the|&)[.:]?$/i.test(connector)
         && /^[\p{L}][\p{L}\p{M}‘’' -]{3,55}[.:]?$/u.test(tail)
         && !/^(?:by|author|publisher|edition|copyright)\b/i.test(tail)){
        out.push({title:[line,connector,tail].join(' ').replace(/[.:]$/,''),score:base+8});
      }
      const next=lines[i+1];if(next&&i<12&&next.length<75&&!/^(?:by |written by |author|isbn|edition|copyright|publisher)/i.test(next)&&normalizedWords(next).length>=2&&line.length+next.length<115)out.push({title:line+' '+next,score:base+1});
    }
    return out.sort((a,b)=>b.score-a.score).slice(0,8).map(v=>v.title).filter((v,i,a)=>a.indexOf(v)===i);
  }
  function authorFromText(text){const lines=titleLines(text);
    for(const line of lines){const m=line.match(/^(?:by|written by|author(?:s)?\s*[:\-]|edited by)\s+(.{3,90})$/i);if(m)return m[1].replace(/[,.;]+$/,'').trim()}
    return '';
  }
  function similarity(a,b){const aa=new Set(normalizedWords(a)),bb=new Set(normalizedWords(b));if(!aa.size||!bb.size)return 0;let common=0;for(const t of aa)if(bb.has(t))common++;return (2*common)/(aa.size+bb.size)}
  function scoreCandidates(items,text,proposedTitle='',author=''){
    const lines=titleCandidates(text);if(proposedTitle)lines.unshift(proposedTitle);
    const authorEvidence=author||authorFromText(text);
    return (items||[]).map(item=>{
      const best=Math.max(0,...lines.map(line=>similarity(line,item.title)));
      const authorMatch=authorEvidence&&item.authors?similarity(authorEvidence,item.authors):0;
      return {...item,score:Math.min(1,best*0.85+authorMatch*0.15),titleScore:best,authorScore:authorMatch};
    }).sort((a,b)=>b.score-a.score);
  }
  function detailQuality(book){
    const hasTitle=!!String(book?.title||'').trim();
    const parts=['barcode','title','authors','publisher','publication_year','shelf_location'];
    const filled=parts.filter(k=>String(book?.[k]||'').trim()).length;
    return {noTitle:!hasTitle,full:filled===parts.length,needsAttention:filled!==parts.length,missing:parts.filter(k=>!String(book?.[k]||'').trim())};
  }
  return {isbnValid,isbnFromText,isbnEvidence,titleCandidates,authorFromText,normalizedWords,similarity,scoreCandidates,detailQuality};
});
