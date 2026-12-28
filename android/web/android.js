/* Android package only: gives the page the share functions that a WebView lacks. */
(function(){
  if(!window.MBCAndroid)return;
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
