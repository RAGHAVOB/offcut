// Count visits with Vercel Web Analytics on the hosted site only.
if(location.hostname.endsWith('.vercel.app')){
 window.va=window.va||function(){(window.vaq=window.vaq||[]).push(arguments)}
 const s=document.createElement('script');s.src='/_vercel/insights/script.js';s.defer=true;document.head.append(s)
}
