/* Release snapshot of PUBLIC Appearance, verified 2026-12-29. Never contains tokens or library records.
   Only used when a live/cached published setting is unavailable. Update after a deliberate branding release. */
(function(root){
 'use strict';
 const settings=Object.freeze({"app_name":"Library Manager","primary_color":"#03267c","secondary_color":"#1669f8","contrast_color":"#f6f7f9","button_style":"gradient","logo_url":null,"ui_density":"comfortable","ui_corners":"rounded"});
 if(typeof module==='object'&&module.exports)module.exports=settings;
 else root.LibraryPublishedFallback=settings;
})(typeof window==='object'?window:globalThis);
