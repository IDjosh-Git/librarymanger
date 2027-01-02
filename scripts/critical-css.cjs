'use strict';
// Only explicitly workspace-scoped selectors are postponed. Shared, public,
// negative and complex selector lists remain in the initial CSS. Keep layer
// declarations and conditional wrappers in their original cascade order.
const {topLevelParts}=require('./optimize-css.cjs');
const workspaceIds=['libraryArea','workspaceNavigation','loggedIn','dashboard','collectionOverview','inventory','review','scanned','shelfScan','lend','return','history','notifications','featuredAdmin','contactSettings','adminDirectory','dailyLog','attendance','accountSettings','mobileNavSheet','mobileMenuBackdrop'];
const workspaceId=new RegExp('#(?:'+workspaceIds.join('|')+')(?![\\w-])');
const workspaceClass=/\.(?:review-workspace|review-edit-form|scan-title-review-card|workspace-nav|workspace-nav-section|workspace-nav-action|workspace-nav-header|workspace-utilities|workspace-spotlight-link|inventory-table|inventory-toolbar|inventory-options|inventory-stats-grid|dashboard-panel|dashboard-hero|dashboard-metric|dashboard-insight|hero-library|circulation-hero|review-workspace-hero|shelf-page-hero|scanned-hero|notification-hero|public-settings-hero|admin-directory-hero|featured-admin-intro|v83-settings-header|batch-picker|batch-head|batch-table|scan-tool-card|scan-recognition-card|v816-menu-group|bottomnav|book-guide-root|book-guide-panel|book-guide-sidebar)(?![\w-])/;
function splitSelectors(source){
 const out=[];let start=0,quote='',paren=0,bracket=0;
 for(let i=0;i<source.length;i++){const c=source[i];if(quote){if(c==='\\')i++;else if(c===quote)quote='';continue;}if(c==='"'||c==="'"){quote=c;continue;}if(c==='\\'){i++;continue;}if(c==='(')paren++;else if(c===')')paren--;else if(c==='[')bracket++;else if(c===']')bracket--;else if(c===','&&!paren&&!bracket){out.push(source.slice(start,i));start=i+1;}}
 out.push(source.slice(start));return out;
}
// Inspect only positive top-level selector scopes. Functional :not/:has never
// imply a workspace subject. :is/:where imply one only when every arm does.
function workspaceOnly(selector){
 if(/\\|\/\*/.test(selector))return false;
 let plain='',positive=false,sibling=false;
 for(let i=0;i<selector.length;i++){
  const c=selector[i];
  if(c==='['){
   let j=i+1,q='';for(;j<selector.length;j++){const x=selector[j];if(q){if(x===q)q='';}else if(x==='"'||x==="'")q=x;else if(x===']')break;}
   if(j===selector.length)return false;
   const attr=selector.slice(i,j+1);if(/^\[\s*data-account\s*=\s*(?:"in"|'in'|in)\s*\]$/i.test(attr)&&/\bbody$/i.test(plain))positive=true;
   plain+=' ';i=j;continue;
  }
  if(c==='('){
   const name=plain.match(/:([\w-]+)$/)?.[1]?.toLowerCase();let j=i+1,depth=1,q='',brackets=0;
   for(;j<selector.length;j++){const x=selector[j];if(q){if(x===q)q='';continue;}if(x==='"'||x==="'"){q=x;continue;}if(x==='[')brackets++;else if(x===']')brackets--;else if(!brackets&&x==='(')depth++;else if(!brackets&&x===')'&&!--depth)break;}
   if(j===selector.length)return false;
   if((name==='is'||name==='where')&&splitSelectors(selector.slice(i+1,j)).every(workspaceOnly))positive=true;
   plain+=' ';i=j;continue;
  }
  if(c==='+'||c==='~')sibling=true;
  if(c==='"'||c==="'")return false;
  plain+=c;
 }
 return !sibling&&(positive||workspaceId.test(plain)||workspaceClass.test(plain));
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
  if(list.length&&!/(?:^|;)\s*--[\w-]+\s*:/.test(body)){
   const publicArms=list.filter(arm=>!workspaceOnly(arm));
   if(publicArms.length!==list.length){removed+=list.length-publicArms.length;if(!publicArms.length)return leading;return leading+publicArms.join(',')+'{'+body+'}';}
  }
  return raw;
 }).join('');}
 return {css:process(source),removed};
}
// Generated tone tokens are independent palette expressions. Keep every token
// mentioned outside its own generated declaration, including dynamic UI strings.
const toneDecl=/^[ \t]*--tone-([a-z]+-l\d+-c\d+-a\d+)\s*:\s*oklch\([^\n;]+\);[ \t]*\r?\n?/gm;
const toneName=/--tone-[a-z]+-l\d+-c\d+-a\d+\b/g;
function toneReferences(sources){const used=new Set();for(const source of sources)for(const name of source.replace(toneDecl,'').match(toneName)||[])used.add(name);return used;}
function pruneTones(css,used){let removed=0;const result=css.replace(toneDecl,(line,key)=>{if(used.has('--tone-'+key))return line;removed++;return '';});return {css:result,removed};}
module.exports={criticalCSS,workspaceOnly,toneReferences,pruneTones};
