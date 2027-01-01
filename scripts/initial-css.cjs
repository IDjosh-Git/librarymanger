'use strict';
// Conservative first-paint partition: remove only rules whose subject is in a
// positively scoped, hidden workspace subtree. Keep ambiguous selectors,
// custom-property declarations, keyframes and cascade-layer ordering.
const {topLevelParts}=require('./optimize-css.cjs');
const hiddenScope=/#(?:libraryArea|workspaceNavigation|dashboard|collectionOverview|inventory|shelfScan|review|scanned|featuredAdmin|lend|return|notifications|history|contactSettings|adminDirectory|dailyLog|attendance|accountSettings)(?![\w-])|\.workspace-nav(?![\w-])/;
function selectorParts(s){
 const parts=[];let start=0,paren=0,bracket=0,quote='';
 for(let i=0;i<s.length;i++){const c=s[i];if(quote){if(c==='\\')i++;else if(c===quote)quote='';continue;}if(c==='"'||c==="'"){quote=c;continue;}if(c==='\\'){i++;continue;}if(c==='(')paren++;else if(c===')')paren--;else if(c==='[')bracket++;else if(c===']')bracket--;else if(c===','&&!paren&&!bracket){parts.push(s.slice(start,i));start=i+1;}}
 parts.push(s.slice(start));return parts;
}
function workspaceOnly(selector){
 // Strip nested pseudo/attribute contents; never infer positivity from :not/:has/:is.
 // A sibling combinator after the scope could select a visible auth element.
 if(/\\|\/\*/.test(selector))return false;
 let plain='',depth=0,bracket=0,quote='';
 for(const c of selector){if(quote){if(c===quote)quote='';continue;}if(c==='"'||c==="'"){quote=c;continue;}if(c==='('){depth++;continue;}if(c===')'){depth--;continue;}if(c==='['){bracket++;continue;}if(c===']'){bracket--;continue;}if(!depth&&!bracket)plain+=c;}
 const match=hiddenScope.exec(plain);return !!match&&!/[+~]/.test(plain.slice(match.index));
}
function initialCSS(source){
 let omitted=0;
 function visit(css){
  return topLevelParts(css,'rule').map(raw=>{
   const leading=raw.match(/^(?:\s|\/\*[\s\S]*?\*\/)*/)[0],rule=raw.slice(leading.length);
   const open=rule.indexOf('{');if(open<0||!rule.endsWith('}'))return raw;
   const selector=rule.slice(0,open).trim(),body=rule.slice(open+1,-1);
   if(/^@(media|supports|layer|container|scope)\b/i.test(selector))return leading+rule.slice(0,open+1)+visit(body)+'}';
   if(selector.startsWith('@')||/[{}]/.test(body)||!selector)return raw;
   if(selectorParts(selector).every(workspaceOnly)&&!/(?:^|;)\s*--[\w-]+\s*:/.test(body)){omitted++;return '';}
   return raw;
  }).join('');
 }
 return {css:visit(source),omitted};
}
module.exports={initialCSS,workspaceOnly};
