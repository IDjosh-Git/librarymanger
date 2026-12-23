(() => {
 if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
 const register = () => navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'}).catch(error=>console.info('Offline shell unavailable:',error?.message||error));
 if (document.readyState==='complete') register();
 else window.addEventListener('load',register,{once:true});
})();
