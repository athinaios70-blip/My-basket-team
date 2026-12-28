/* Android package only: gives the page the share functions that a WebView lacks. */
(function(){
  if(!window.MBCAndroid)return;
  /* The app needs WebView 123 or newer. Older phones get a clear message instead of a broken page. */
  if(!CSS.supports('color','light-dark(red,blue)')){
    const l=(navigator.language||'').slice(0,2),m={
      el:['Χρειάζεται μία ενημέρωση','Για να ανοίξει το My Basket Court, ενημέρωσε το «Android System WebView» και το Chrome από το Google Play. Μετά κλείσε και άνοιξε ξανά την εφαρμογή.','Ενημέρωση'],
      fr:['Une mise à jour est nécessaire','Pour ouvrir My Basket Court, mettez à jour « Android System WebView » et Chrome depuis Google Play. Fermez ensuite l’application et rouvrez-la.','Mettre à jour'],
      en:['One update is needed','To open My Basket Court, update “Android System WebView” and Chrome from Google Play. Then close the app and open it again.','Update']}[l==='el'||l==='fr'?l:'en'];
    document.addEventListener('DOMContentLoaded',()=>{document.body.innerHTML='<div id="oldwebview" style="position:fixed;inset:0;top:0;left:0;right:0;bottom:0;background:#15100c;color:#f5ece4;padding:32px 24px;font:18px/1.5 sans-serif;overflow:auto"><h1 style="font-size:26px">'+m[0]+'</h1><p>'+m[1]+'</p><p><a style="display:inline-block;background:#d9531a;color:#fff;padding:14px 22px;border-radius:12px;text-decoration:none" href="https://play.google.com/store/apps/details?id=com.google.android.webview">'+m[2]+'</a></p></div>'});
    return}
  const T={el:{img:'Αποθήκευση εικόνας',file:'Αποθήκευση στο κινητό',share:'Κοινοποίηση (Viber, email…)',ok:'Η εικόνα μπήκε στις Φωτογραφίες.'},
    en:{img:'Save image',file:'Save to phone',share:'Share (Viber, email…)',ok:'The image is in your Photos.'},
    fr:{img:'Enregistrer l’image',file:'Enregistrer sur le téléphone',share:'Partager (Viber, e-mail…)',ok:'L’image est dans vos Photos.'}};
  const jobs={};let n=0;
  window.__mbcShare=(id,err)=>{const j=jobs[id];if(!j)return;delete jobs[id];
    if(err&&err!=='saved'){j.no(new DOMException(err,err));return}
    if(err==='saved'){const nt=document.getElementById('shnote');if(nt)nt.textContent=j.t.ok}
    j.yes()};
  const canShare=d=>!!(d&&d.files&&d.files.length===1);
  const share=d=>new Promise((yes,no)=>{
    if(!canShare(d)){no(new TypeError('one file only'));return}
    const f=d.files[0],r=new FileReader(),t=T[window.LANG]||T.el;
    r.onerror=()=>no(new DOMException('read','DataError'));
    r.onload=()=>{const id=++n;jobs[id]={yes,no,t};
      const mime=(f.type||'application/octet-stream').split(';')[0];
      window.MBCAndroid.share(id,f.name,mime,String(r.result).split(',')[1]||'',mime.startsWith('image/')?t.img:t.file,t.share)};
    r.readAsDataURL(f)});
  Object.defineProperty(navigator,'canShare',{value:canShare,configurable:true});
  Object.defineProperty(navigator,'share',{value:share,configurable:true});
})();
