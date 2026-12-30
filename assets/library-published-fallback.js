/* Release snapshot of PUBLIC Appearance, refreshed for the V8.3.3 palette release 2026-12-30. Never contains tokens or library records.
   Only used when a live/cached published setting is unavailable. Update after a deliberate branding release. */
(function(root){
 'use strict';
 const settings=Object.freeze({"app_name":"Library Manager","primary_color":"#123ba6","secondary_color":"#2979ff","contrast_color":"#eaf2ff","button_style":"gradient","logo_url":null,"ui_density":"comfortable","ui_corners":"rounded"});
 if(typeof module==='object'&&module.exports)module.exports=settings;
 else root.LibraryPublishedFallback=settings;
})(typeof window==='object'?window:globalThis);
