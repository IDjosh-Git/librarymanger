'use strict';
// Remove only exact duplicates from ordinary style rules in the same cascade scope.
// Conditional/nested rules, comments, custom properties and fallback values are preserved.
function topLevelParts(source,delimiter){
 const parts=[];let start=0,quote='',comment=false,paren=0,bracket=0,brace=0;
 for(let i=0;i<source.length;i++){
  const c=source[i],n=source[i+1];
  if(comment){if(c==='*'&&n==='/'){comment=false;i++}continue}
  if(quote){if(c==='\\')i++;else if(c===quote)quote='';continue}
  if(c==='/'&&n==='*'){comment=true;i++;continue}
  if(c==='"'||c==="'"){quote=c;continue}
  if(c==='\\'){i++;continue}
  if(c==='('){paren++;continue}if(c===')'){paren--;continue}
  if(c==='['){bracket++;continue}if(c===']'){bracket--;continue}
  if(paren||bracket)continue;
  if(c==='{'){brace++;continue}if(c==='}'){brace--;if(delimiter==='rule'&&brace===0){parts.push(source.slice(start,i+1));start=i+1}continue}
  if(c===';'&&brace===0){parts.push(source.slice(start,i+1));start=i+1}
 }
 if(quote||comment||paren||bracket||brace)throw Error('Unbalanced CSS; refusing to optimize.');
 if(start<source.length)parts.push(source.slice(start));
 return parts;
}
function optimizeCSS(source){
 const rules=topLevelParts(source,'rule'),seen=new Map();let removed=0,importantRemoved=0;
 for(let i=rules.length-1;i>=0;i--){
  const raw=rules[i],leading=raw.match(/^(?:\s|\/\*[\s\S]*?\*\/)*/)[0],rule=raw.slice(leading.length);
  if(!rule||rule[0]==='@'||!rule.endsWith('}'))continue;
  const open=rule.indexOf('{'),close=rule.lastIndexOf('}');
  if(open<1)continue;
  const selector=rule.slice(0,open).trim(),body=rule.slice(open+1,close);
  if(/\/\*|[{}]/.test(selector)||/\/\*|[{}]/.test(body))continue;
  const decls=topLevelParts(body,'declaration'),keys=seen.get(selector)||new Set();seen.set(selector,keys);
  const kept=[];
  for(let j=decls.length-1;j>=0;j--){
   const rawDecl=decls[j],key=rawDecl.trim().replace(/;$/,'').trim();
   if(!/^[a-zA-Z][\w-]*\s*:\s*\S/.test(key)||/\brevert(?:-layer)?\b/i.test(key)){kept.push(rawDecl);continue;}
   if(keys.has(key)){removed++;if(/!\s*important\b/i.test(key))importantRemoved++;continue;}
   keys.add(key);kept.push(rawDecl);
  }
  rules[i]=leading+rule.slice(0,open+1)+kept.reverse().join('')+'}';
 }
 return {css:rules.join(''),removed,importantRemoved};
}
module.exports={optimizeCSS,topLevelParts};
