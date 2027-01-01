'use strict';
// Only explicitly workspace-scoped selectors are postponed. Shared, public,
// negative and complex selector lists remain in the initial CSS. Keep layer
// declarations and conditional wrappers in their original cascade order.
const {topLevelParts}=require('./optimize-css.cjs');
const workspaceIds=['libraryArea','workspaceNavigation','loggedIn','dashboard','collectionOverview','inventory','review','scanned','shelfScan','lend','return','history','notifications','featuredAdmin','contactSettings','adminDirectory','dailyLog','attendance','accountSettings','mobileNavSheet','mobileMenuBackdrop'];
const workspaceId=new RegExp('#(?:'+workspaceIds.join('|')+')(?![\\w-])');
const workspaceClass=/\.(?:review-workspace|review-edit-form|scan-title-review-card|workspace-nav|inventory-table|dashboard-panel|v816-menu-group)(?![\w-])/;
function splitSelectors(source){
 const out=[];let start=0,quote='',paren=0,bracket=0;
 for(let i=0;i<source.length;i++){const c=source[i];if(quote){if(c==='\\')i++;else if(c===quote)quote='';continue;}if(c==='"'||c==="'"){quote=c;continue;}if(c==='\\'){i++;continue;}if(c==='(')paren++;else if(c===')')paren--;else if(c==='[')bracket++;else if(c===']')bracket--;else if(c===','&&!paren&&!bracket){out.push(source.slice(start,i));start=i+1;}}
 out.push(source.slice(start));return out;
}
function workspaceOnly(selector){
 if(/\\|\/\*|:(?:not|has|is|where)\(|[+~]/i.test(selector))return false;
 // IDs in attribute values or quoted strings do not establish a workspace scope.
 const plain=selector.replace(/\[[^\]]*\]/g,'');
 return /body\s*\[\s*data-account\s*=\s*(?:"in"|'in'|in)\s*\]/i.test(selector)||workspaceId.test(plain)||workspaceClass.test(plain);
}
function criticalCSS(source){
 let removed=0;
 function process(css){return topLevelParts(css,'rule').map(raw=>{
  const leading=raw.match(/^(?:\s|\/\*[\s\S]*?\*\/)*/)[0],rule=raw.slice(leading.length),open=rule.indexOf('{');
  if(open<0||!rule.endsWith('}'))return raw;
  const selector=rule.slice(0,open).trim(),body=rule.slice(open+1,-1);
  if(/^@(media|supports|layer|container)\b/i.test(selector))return leading+rule.slice(0,open+1)+process(body)+'}';
  if(selector.startsWith('@')||/[{}]/.test(body))return raw;
  const list=splitSelectors(selector);
  if(list.length&&list.every(workspaceOnly)&&!/(?:^|;)\s*--[\w-]+\s*:/.test(body)){removed++;return leading;}
  return raw;
 }).join('');}
 return {css:process(source),removed};
}
module.exports={criticalCSS,workspaceOnly};
