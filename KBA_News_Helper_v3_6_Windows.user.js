// ==UserScript==
// @name         KBA News Helper v3.6 — Windows (Images + MP4)
// @namespace    https://kba.org.kw/
// @version      3.6.0
// @description  KBA posts helper for Windows Edge/Chrome. Fetch images and MP4, preview, upload to media library; never publish automatically.
// @author       KBA News Helper
// @match        https://kba.org.kw/admin/posts/new*
// @match        https://www.kba.org.kw/admin/posts/new*
// @run-at       document-idle
// @noframes
// @grant        GM_xmlhttpRequest
// @connect      pbs.twimg.com
// @connect      video.twimg.com
// ==/UserScript==

/* KBA News Helper v3.6 — Windows Microsoft Edge / Google Chrome (Tampermonkey).
   Does not save or publish posts. External media: pbs.twimg.com / video.twimg.com. */
(function(){
'use strict';
const HOST='kba-win-helper-host', FEED='https://raw.githubusercontent.com/justK91/kba-public-news/main/feed.json';
const MAX=8*1024*1024, MAX_VIDEO=80*1024*1024, TYPES={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};
const finish=s=>{try{console.info('[KBA News Helper v3.6]',s)}catch(_){}};
try{
 const u=new URL(location.href);
 if(u.protocol!=='https:'||!['kba.org.kw','www.kba.org.kw'].includes(u.hostname)||u.pathname.replace(/\/$/,'')!=='/admin/posts/new'){
  finish('افتح صفحة إضافة الخبر في لوحة الجمعية أولًا.');return;
 }
 const existing=document.getElementById(HOST);
 if(existing){
   const api=existing.__kba;
   if(api){api.restore();finish('المساعد مفتوح بالفعل؛ تم إظهاره بنفس الخبر.');return;}
   existing.remove();
 }
 let posts=[], imageFile=null, imageController=null, requestId=0, videoFile=null, videoController=null, videoRequestId=0, minimized=false, moved=false;
 const host=document.createElement('div');host.id=HOST;document.documentElement.appendChild(host);
 const root=host.attachShadow({mode:'open'});
 root.innerHTML=`<style>
 :host{all:initial!important;color-scheme:light}*{box-sizing:border-box}
 #panel{position:fixed;top:max(12px,env(safe-area-inset-top));right:12px;width:min(420px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:hidden;z-index:2147483647;direction:rtl;text-align:right;background:#f6f8fc;color:#18324c;border:1px solid #cbd6e3;border-radius:14px;box-shadow:0 12px 42px #0004;font:14px/1.55 -apple-system,Tahoma,Arial,sans-serif;display:flex;flex-direction:column;touch-action:auto}
 #head{background:#12365d;color:#fff;padding:10px 12px;display:flex;align-items:center;gap:8px;justify-content:space-between;touch-action:none;user-select:none;-webkit-user-select:none;cursor:grab;flex-shrink:0}
 #head b{font-size:15px}#head small{font-size:10px;opacity:.85;display:block}
 #head .actions{display:flex;gap:5px}#head button{min-height:34px;padding:4px 9px;background:#ffffff24;border:1px solid #ffffff66;color:#fff}
 #body{padding:11px 13px;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
 label{display:block;font-weight:700;margin:9px 0 4px}
 input[type=text],input[type=url],textarea,select{font:inherit;width:100%;color:#1e293b;background:#fff;border:1px solid #c8d3df;border-radius:8px;padding:9px;min-height:40px;direction:rtl}
 input[type=url]{direction:ltr;text-align:left;font-size:11px}textarea{resize:vertical;min-height:75px}#content{min-height:115px}
 button,.btn{font:inherit;font-weight:650;border:0;border-radius:8px;background:#12365d;color:#fff;padding:9px 7px;min-height:40px;cursor:pointer;text-align:center}
 button.alt,.btn.alt{background:#e3eaf2;color:#193957}button:disabled{opacity:.5}
 .two{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:8px}
 .hint{font-size:11px;color:#5b7185}.box{background:#fff;border:1px solid #cfdae9;border-radius:9px;padding:9px;margin:9px 0}
 #status,#imageStatus,#videoStatus{white-space:pre-wrap;font-size:12px;color:#36526d;margin-top:6px}
 #picture{display:block;max-width:100%;max-height:145px;object-fit:contain;margin:6px auto;border-radius:5px}#picture:not([src]){display:none}#videoPreview{display:none;width:100%;max-height:180px;border-radius:7px;background:#111;margin-top:7px}
 #report{white-space:pre-wrap;font-size:12px;display:none;background:#fff;padding:9px;border-radius:8px;margin:9px 0}
 a{color:#17598b;font-size:12px;font-weight:650}input[type=file]{width:100%;font-size:12px}
 #bubble{display:none;position:fixed;right:12px;top:35%;z-index:2147483647;background:#12365d;color:white;border:2px solid white;border-radius:40px;box-shadow:0 5px 22px #0005;min-height:54px;padding:8px 14px;font:700 13px Tahoma,Arial,sans-serif;touch-action:none;user-select:none;-webkit-user-select:none}
 </style>
 <div id="panel" role="dialog" aria-label="مساعد أخبار الجمعية">
  <div id="head"><div><b>☰ مساعد أخبار الجمعية</b><small>v3.6 — ويندوز: صور + فيديو MP4</small></div>
   <div class="actions"><button id="min" type="button" aria-label="تصغير">−</button><button id="close" type="button" aria-label="إغلاق">✕</button></div></div>
  <div id="body">
   <div class="box"><label for="feed">رابط الأخبار العام</label><input type="url" id="feed" dir="ltr">
    <div class="two"><button id="refresh" type="button">تحديث الأخبار الآن</button><button id="min2" class="alt" type="button">تصغير للرفع</button></div>
    <div id="status" role="status">لا توجد أخبار محمّلة بعد. اضغط تحديث الأخبار.</div></div>
   <label for="post">اختر الخبر</label><select id="post"></select>
   <a id="openX" target="_blank" rel="noopener noreferrer" style="display:none">فتح المنشور الأصلي على X</a>
   <label for="title">العنوان</label><input type="text" id="title">
   <label for="summary">المقتطف</label><textarea id="summary"></textarea>
   <label for="content">المحتوى</label><textarea id="content"></textarea>
   <div class="box"><b>وسائط الخبر (صورة أو فيديو)</b><img id="picture" alt="معاينة الصورة">
    <video id="videoPreview" controls preload="metadata" playsinline></video>
    <div id="imageOptions" style="display:none"><label for="imageChoice">اختر الصورة (إذا كان الخبر يحتوي على عدة صور)</label><select id="imageChoice"></select></div>
    <div id="imageStatus">اختر خبرًا لعرض الصورة.</div>
    <div class="two"><a class="btn alt" id="openImage" target="_blank" rel="noopener noreferrer" style="display:none;text-decoration:none">فتح / حفظ الصورة</a><button id="retry" class="alt" type="button">إعادة تجهيز الصورة</button></div>
    <div id="videoStatus">لا يوجد فيديو محدد.</div>
    <div class="two"><a class="btn alt" id="openVideo" target="_blank" rel="noopener noreferrer" style="display:none;text-decoration:none">فتح رابط MP4</a><button id="prepareVideo" type="button" style="display:none">تجهيز الفيديو MP4</button></div>
    <div class="two"><button id="saveVideo" class="alt" type="button" style="display:none">تنزيل الفيديو على ويندوز</button><button id="tryUpload" type="button">تجربة تمرير الوسائط</button></div>
    <label for="photo">أو اختر صورة / فيديو MP4 محفوظًا على الكمبيوتر</label><input type="file" id="photo" accept="image/jpeg,image/png,image/webp,video/mp4,.mp4">
    <div class="two"><button id="min4" class="alt" type="button">تصغير لفتح مكتبة الوسائط</button><button id="mediaCheck" class="alt" type="button">فحص دعم الفيديو بالمكتبة</button></div>
    <div class="hint">افتح من موقع الجمعية «مكتبة الوسائط» ثم «رفع ملفات»، وجرّب تمرير الوسائط. اختيار الملف من المكتبة والنشر يظلان بيدك. رفع MP4 يتوقف على سماح الموقع بالفيديو وحجمه.</div>
   </div>
   <div class="two"><button id="fill" type="button">ملء حقول الخبر</button><button id="copy" class="alt" type="button">نسخ النص</button><button id="check" class="alt" type="button">فحص النموذج</button><button id="min3" class="alt" type="button">تصغير النافذة</button></div>
   <div id="report" role="status"></div><p class="hint">المساعد لا يضغط حفظ أو نشر. راجع النص والصورة قبل النشر.</p>
  </div>
 </div><button id="bubble" type="button" aria-label="إظهار مساعد الأخبار">📰 الأخبار</button>`;
 const $=id=>root.getElementById(id), panel=$('panel'), bubble=$('bubble');
 $('feed').value=FEED;
 function report(s){$('report').style.display='block';$('report').textContent=s;}
 function show(){minimized=false;panel.style.display='flex';bubble.style.display='none';}
 function hide(){minimized=true;panel.style.display='none';bubble.style.display='block';}
 host.__kba={restore:show};
 $('min').onclick=hide;$('min2').onclick=hide;$('min3').onclick=hide;$('min4').onclick=hide;
 $('close').onclick=()=>{if(imageController)imageController.abort();if(videoController)videoController.abort();host.remove();};
 bubble.onclick=show;
 // Touch and mouse dragging; clamp to viewport. Dragging only from the header.
 function drag(target,handle,restorePanel){
  let active=false,startX=0,startY=0,left=0,top=0,dragged=false;
  handle.addEventListener('pointerdown',e=>{
   if(e.target.closest('button')&&handle!==bubble)return;
   if(e.pointerType==='mouse'&&e.button!==0)return;
   const rect=target.getBoundingClientRect();left=rect.left;top=rect.top;startX=e.clientX;startY=e.clientY;
   active=true;dragged=false;try{handle.setPointerCapture(e.pointerId)}catch(_){}
  });
  handle.addEventListener('pointermove',e=>{
   if(!active)return;
   const dx=e.clientX-startX,dy=e.clientY-startY;
   if(Math.abs(dx)+Math.abs(dy)>6)dragged=true;
   if(!dragged)return;
   const x=Math.max(4,Math.min(innerWidth-target.offsetWidth-4,left+dx));
   const y=Math.max(4,Math.min(innerHeight-target.offsetHeight-4,top+dy));
   target.style.left=x+'px';target.style.top=y+'px';target.style.right='auto';
  });
  const stop=e=>{if(!active)return;active=false;try{handle.releasePointerCapture(e.pointerId)}catch(_){};
    if(restorePanel&&dragged){bubble.dataset.dragged='1';setTimeout(()=>delete bubble.dataset.dragged,300);}
  };
  handle.addEventListener('pointerup',stop);handle.addEventListener('pointercancel',stop);
 }
 drag(panel,$('head'),false);drag(bubble,bubble,true);
 bubble.onclick=()=>{if(bubble.dataset.dragged)return;show();};
 function mediaUrl(s){try{const u=new URL(s);return u.protocol==='https:'&&u.hostname==='pbs.twimg.com'&&/^\/media\/[\w-]+(?:\.(?:jpg|jpeg|png|webp))?$/.test(u.pathname)}catch(_){return false}}
 function videoUrl(s){try{const u=new URL(s);return u.protocol==='https:'&&u.hostname==='video.twimg.com'&&u.pathname.startsWith('/amplify_video/')&&u.pathname.endsWith('.mp4')}catch(_){return false}}
 function sourceUrl(s){return /^https:\/\/(?:x\.com|twitter\.com)\/KUWAITILAWYER63\/status\/\d+(?:[/?#].*)?$/i.test(s||'')}
 function clean(p){if(!p||!sourceUrl(p.x||p.source_url))return null;
  const title=String(p.title||'').trim().slice(0,180),article=String(p.article||p.content||'').trim().slice(0,8000);
  if(!title||!article)return null;
  const images=Array.isArray(p.images)?p.images.filter(mediaUrl).slice(0,30):[];if(mediaUrl(p.image)&&!images.includes(p.image))images.unshift(p.image);
  return {id:String(p.id||''),title,article,poster:String(p.poster||p.summary||'').trim().slice(0,2800),x:p.x||p.source_url,images,image:images[0]||'',video:videoUrl(p.video)?p.video:''};
 }
 function list(items){posts=items;$('post').replaceChildren();for(let i=0;i<posts.length;i++){
  const o=document.createElement('option');o.value=String(i);o.textContent=(i+1)+'. '+posts[i].title;$('post').append(o);
 }if(posts.length)load(0);else{for(const id of ['title','summary','content'])$(id).value='';$('picture').removeAttribute('src');$('openImage').style.display='none';$('openX').style.display='none';$('imageStatus').textContent='لا توجد أخبار جديدة.';$('imageOptions').style.display='none';$('videoStatus').textContent='لا يوجد فيديو.';$('videoPreview').style.display='none';$('openVideo').style.display='none';$('prepareVideo').style.display='none';$('saveVideo').style.display='none';}
 }
 async function refresh(){let url;
  try{url=new URL($('feed').value);if(url.protocol!=='https:'||url.username||url.password)throw Error('الرابط يجب أن يكون HTTPS عامًا');}
  catch(e){$('status').textContent='⚠ '+e.message;return}
  $('refresh').disabled=true;$('status').textContent='جارٍ تحديث القائمة…';
  const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),12000);
  try{url.searchParams.set('_kba_refresh',String(Date.now()));
   const res=await fetch(url.href,{mode:'cors',credentials:'omit',cache:'no-store',signal:ctrl.signal});
   if(!res.ok)throw Error('HTTP '+res.status);
   const text=await res.text();if(text.length>450000)throw Error('ملف كبير جدًا');
   const feed=JSON.parse(text);if(feed.version!==1||!Array.isArray(feed.posts)||feed.posts.length>250)throw Error('تنسيق JSON غير صالح');
   const seen=new Set(),cleaned=[];for(const raw of feed.posts){const p=clean(raw);if(p&&!seen.has(p.x)){seen.add(p.x);cleaned.push(p)}}
   list(cleaned.slice(0,80));$('status').textContent=cleaned.length?'✓ تم تحميل '+cleaned.length+' خبرًا.':'✓ القائمة خالية؛ لا توجد أخبار جديدة للنشر.';
  }catch(e){$('status').textContent='⚠ تعذر التحديث؛ بقيت القائمة الحالية دون تغيير: '+(e.name==='AbortError'?'انتهت المهلة':e.message)}
  finally{clearTimeout(timeout);$('refresh').disabled=false;}
 }
 $('refresh').onclick=()=>void refresh();$('post').onchange=()=>load(Number($('post').value));
 function load(index){const p=posts[index];if(!p)return;
  if(videoController)videoController.abort();videoController=null;videoRequestId++;videoFile=null;
  $('title').value=p.title;$('summary').value=p.poster;$('content').value=p.article;$('photo').value='';imageFile=null;
  $('openX').href=p.x;$('openX').style.display='inline-block';$('report').style.display='none';
  $('imageChoice').replaceChildren();for(let i=0;i<p.images.length;i++){const o=document.createElement('option');o.value=String(i);o.textContent='الصورة '+(i+1)+' من '+p.images.length;$('imageChoice').append(o);}
  $('imageOptions').style.display=p.images.length>1?'block':'none';
  if(p.image){$('picture').src=p.image;$('openImage').href=p.image;$('openImage').style.display='inline-block';}
  else{$('picture').removeAttribute('src');$('openImage').style.display='none';}
  if(p.video){$('videoPreview').src=p.video;$('videoPreview').style.display='block';$('openVideo').href=p.video;$('openVideo').style.display='inline-block';$('prepareVideo').style.display='inline-block';$('saveVideo').style.display='inline-block';$('videoStatus').textContent='يوجد فيديو MP4. اضغط «تجهيز الفيديو» ثم «تجربة تمرير الوسائط». يمكن تجهيز الفيديو مباشرة على ويندوز؛ الرفع يتوقف على دعم الموقع للفيديو.';}
  else{$('videoPreview').pause();$('videoPreview').removeAttribute('src');$('videoPreview').load();$('videoPreview').style.display='none';$('openVideo').style.display='none';$('prepareVideo').style.display='none';$('saveVideo').style.display='none';$('videoStatus').textContent='لا يوجد فيديو لهذا الخبر.';}
  void fetchImage(p);
 }
 // Cross-origin file download on Windows via Tampermonkey: does not depend on X CORS headers.
 function getMediaBlob(url,limit,timeoutMs,signal){
  return new Promise((resolve,reject)=>{
   let u;try{u=new URL(url)}catch(_){reject(new Error('رابط غير صالح'));return;}
   if(u.protocol!=='https:'||!['pbs.twimg.com','video.twimg.com'].includes(u.hostname)){
    reject(new Error('مصدر وسائط غير مسموح'));return;
   }
   if(typeof GM_xmlhttpRequest!=='function'){
    reject(new Error('ثبّت Tampermonkey وفعّل صلاحية السكربت'));return;
   }
   let done=false,handle=null;
   const stop=(error,blob)=>{if(done)return;done=true;
    if(signal)signal.removeEventListener('abort',onAbort);
    if(error)reject(error);else resolve(blob);
   };
   const onAbort=()=>{try{handle?.abort()}catch(_){}stop(new DOMException('Aborted','AbortError'));};
   if(signal){if(signal.aborted){onAbort();return;}signal.addEventListener('abort',onAbort,{once:true});}
   try{handle=GM_xmlhttpRequest({method:'GET',url:u.href,responseType:'blob',timeout:timeoutMs,
    anonymous:true,
    onprogress:e=>{if(e.loaded>limit){try{handle?.abort()}catch(_){}stop(new Error('الملف تجاوز الحد المسموح'))}},
    onload:r=>{if(r.status<200||r.status>=300){stop(new Error('HTTP '+r.status));return;}
      const blob=r.response;if(!blob||typeof blob.size!=='number'||typeof blob.slice!=='function'){stop(new Error('لم يصل ملف وسائط صحيح'));return;}
      if(blob.size>limit){stop(new Error('الملف أكبر من الحجم المسموح'));return;}
      stop(null,blob);
    },
    onerror:()=>stop(new Error('تعذر الاتصال بمصدر الفيديو/الصورة')),
    ontimeout:()=>stop(new Error('انتهت مهلة تنزيل الملف')),
    onabort:()=>stop(new DOMException('Aborted','AbortError'))
   });}catch(e){stop(e)}
  });
 }
 async function fetchImage(p){const seq=++requestId;if(imageController)imageController.abort();imageFile=null;
  if(!p.image){$('imageStatus').textContent='لا توجد صورة لهذا الخبر؛ ارفعها يدويًا.';return;}
  $('imageStatus').textContent='جارٍ محاولة تجهيز الصورة…';const ctrl=new AbortController();imageController=ctrl;
  const timeout=setTimeout(()=>ctrl.abort(),25000);
  try{const blob=await getMediaBlob(p.image,MAX,24000,ctrl.signal);if(seq!==requestId)return;
   const type=blob.type.split(';')[0].toLowerCase()||({'jpg':'image/jpeg','jpeg':'image/jpeg','png':'image/png','webp':'image/webp'}[p.image.split('.').pop().toLowerCase()]||'');
   if(!TYPES[type]||!blob.size||blob.size>MAX)throw Error('نوع أو حجم الصورة غير مدعوم');
   imageFile=new File([blob],'kba-'+(p.id||seq)+'.'+TYPES[type],{type});
   $('imageStatus').textContent='✓ الصورة جاهزة لمحاولة الرفع الآلي، أو يمكنك رفعها يدويًا.';
  }catch(e){if(seq!==requestId)return;$('imageStatus').textContent='تعذر تحميل الصورة آليًا؛ افتح الصورة واحفظها ثم ارفعها من الموقع.';}
  finally{clearTimeout(timeout);if(seq===requestId)imageController=null;}
 }
 $('imageChoice').onchange=()=>{const p=posts[Number($('post').value)];if(!p)return;p.image=p.images[Number($('imageChoice').value)]||p.images[0]||'';$('picture').src=p.image;$('openImage').href=p.image;$('photo').value='';void fetchImage(p)};
 $('retry').onclick=()=>{const p=posts[Number($('post').value)];if(p)void fetchImage(p)};
 async function fetchVideo(p){const seq=++videoRequestId;if(videoController)videoController.abort();videoFile=null;
  if(!p?.video){$('videoStatus').textContent='لا يوجد رابط فيديو لهذا الخبر.';return;}
  $('prepareVideo').disabled=true;$('videoStatus').textContent='جارٍ تجهيز MP4 (يمكن أن يكون كبير الحجم)…';
  const ctrl=new AbortController();videoController=ctrl;
  const timeout=setTimeout(()=>ctrl.abort(),90000);
  try{const blob=await getMediaBlob(p.video,MAX_VIDEO,88000,ctrl.signal);if(seq!==videoRequestId)return;
   const type=(blob.type||'').split(';')[0].trim().toLowerCase();
   if(type&&type!=='video/mp4'&&type!=='application/octet-stream')throw Error('الخادم لم يرجع فيديو MP4');
   if(!blob.size||blob.size>MAX_VIDEO)throw Error('الفيديو فارغ أو أكبر من 80MB');
   videoFile=new File([blob],'kba-'+p.id+'.mp4',{type:'video/mp4'});
   $('videoStatus').textContent='✓ الفيديو جاهز ('+(blob.size/1024/1024).toFixed(1)+' MB). افتح مكتبة الوسائط > رفع ملفات، ثم اضغط «تجربة تمرير الوسائط».';
  }catch(e){if(seq!==videoRequestId)return;
   $('videoStatus').textContent='⚠ تعذر جلب MP4 برمجيًا ('+(e.name==='AbortError'?'انتهت المهلة':e.message)+'). افتح رابط MP4 واحفظه في الملفات على الكمبيوتر، ثم اختره من خانة الملف أعلاه.';
  }finally{clearTimeout(timeout);if(seq===videoRequestId){videoController=null;$('prepareVideo').disabled=false;}}
 }
 $('prepareVideo').onclick=()=>{const p=posts[Number($('post').value)];if(p)void fetchVideo(p)};
 $('saveVideo').onclick=()=>{const p=posts[Number($('post').value)];if(!p?.video){report('الخبر الحالي لا يتضمن فيديو.');return;}
  if(!videoFile){report('اضغط «تجهيز الفيديو MP4» أولاً، ثم أعد المحاولة.');return;}
  const url=URL.createObjectURL(videoFile),a=document.createElement('a');a.href=url;a.download=videoFile.name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),15000);
  report('✓ طُلب تنزيل '+videoFile.name+' إلى مجلد التنزيلات؛ تأكد من موافقة المتصفح على الحفظ.');
 };

 $('photo').onchange=()=>{++requestId;if(imageController)imageController.abort();imageFile=null;
  ++videoRequestId;if(videoController)videoController.abort();videoFile=null;
  const f=$('photo').files?.[0];$('imageStatus').textContent=f?'✓ تم اختيار ملف من الكمبيوتر: '+f.name:'لم يتم اختيار ملف';};
 function visible(el){try{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'}catch(_){return false}}
 function elements(sel){const result=[],seen=new Set();function visit(doc){if(!doc||seen.has(doc))return;seen.add(doc);
  try{for(const el of doc.querySelectorAll(sel))if(!host.contains(el))result.push(el);
   for(const el of doc.querySelectorAll('*')){if(el===host||host.contains(el))continue;if(el.shadowRoot)visit(el.shadowRoot);if(el.tagName==='IFRAME')try{visit(el.contentDocument)}catch(_){}}
  }catch(_){}}
  visit(document);return [...new Set(result)];}
 const norm=s=>String(s||'').replace(/[\u200e\u200f\u061c*:\s]+/g,' ').trim().toLowerCase();
 function byLabel(label,selector,hidden=false){const key=norm(label);
  const nodes=elements('label,span,div,p,strong').filter(e=>e.children.length<=1&&norm(e.textContent).length<90&&norm(e.textContent).includes(key)).sort((a,b)=>a.textContent.length-b.textContent.length);
  for(const n of nodes){if(n.tagName==='LABEL'&&n.htmlFor){const e=document.getElementById(n.htmlFor);if(e&&e.matches(selector))return e;}
   let p=n;for(let i=0;i<6&&p;i++,p=p.parentElement){const matches=[...p.querySelectorAll(selector)].filter(e=>hidden||visible(e));if(matches.length===1)return matches[0];}}
  return null;
 }
 function write(el,value){if(!el||el.disabled||el.readOnly||!visible(el))return false;
  try{const proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
   Object.getOwnPropertyDescriptor(proto,'value').set.call(el,value);
   el.dispatchEvent(new Event('input',{bubbles:true,composed:true}));el.dispatchEvent(new Event('change',{bubbles:true,composed:true}));return true;
  }catch(_){return false;}}
 function writeEditor(el,text){if(!el)return false;try{el.focus();const sel=window.getSelection(),range=document.createRange();range.selectNodeContents(el);sel.removeAllRanges();sel.addRange(range);
  if(!document.execCommand('insertText',false,text))return false;
  el.dispatchEvent(new Event('input',{bubbles:true,composed:true}));el.dispatchEvent(new Event('change',{bubbles:true,composed:true}));return true;
 }catch(_){return false;}}
 function fileTypeAllowed(field,file){
  const accept=(field.getAttribute('accept')||'').trim().toLowerCase();if(!accept)return true;
  const t=file.type.toLowerCase(),ext=file.name.toLowerCase().split('.').pop();
  return accept.split(',').some(v=>{v=v.trim();return v==='*/*'||v===t||(v.endsWith('/*')&&t.startsWith(v.slice(0,-1)))||(v.startsWith('.')&&v.slice(1)===ext)});
 }
 async function upload(file){
  if(!file)return '◯ لم تجهّز صورة أو فيديو. اضغط تجهيز الفيديو أو اختر ملفًا من الكمبيوتر.';
  const isVideo=file.type==='video/mp4';
  if(!isVideo&&!TYPES[file.type])return '⚠ نوع الملف غير مدعوم (الصور JPG/PNG/WebP أو الفيديو MP4).';
  if(!file.size||file.size>(isVideo?MAX_VIDEO:MAX))return '⚠ حجم الملف غير مدعوم (8MB للصورة / 80MB للفيديو في المساعد).';
  const fields=elements('input[type="file"]');
  let field=null;
  if(fields.length===1)field=fields[0];
  else if(!isVideo){field=byLabel('الصورة البارزة','input[type="file"]',true);}
  if(!field&&isVideo){const vids=fields.filter(e=>fileTypeAllowed(e,file));if(vids.length===1)field=vids[0];}
  if(!field)return '◯ لم أجد حقل رفع واضحًا. افتح مكتبة الوسائط > رفع ملفات، ثم جرّب مجددًا. الحقول الموجودة: '+fields.length;
  if(!fileTypeAllowed(field,file))return '⚠ حقل الرفع يسمح بـ'+(field.accept||'صور فقط')+'؛ لا يدعم MP4 من الواجهة. يلزم دعم الفيديو في نظام الجمعية.';
  try{const dt=new DataTransfer();dt.items.add(file);field.files=dt.files;
   field.dispatchEvent(new Event('input',{bubbles:true,composed:true}));field.dispatchEvent(new Event('change',{bubbles:true,composed:true}));
   return '◯ تم تمرير '+(isVideo?'الفيديو':'الصورة')+' إلى حقل الرفع. راقب مكتبة الوسائط حتى يكتمل الرفع، ثم اختر الملف بنفسك؛ لم يتم النشر.';
  }catch(e){return '⚠ تعذر تمرير الملف: '+(e.message||String(e));}
 }
 $('tryUpload').onclick=async()=>{
  const p=posts[Number($('post').value)]||{};
  const f=$('photo').files?.[0]||(p.video?videoFile:imageFile);
  $('tryUpload').disabled=true;
  try{report(await upload(f));}finally{$('tryUpload').disabled=false;}
 };
 $('fill').onclick=async()=>{const title=$('title').value.trim(),summary=$('summary').value.trim(),content=$('content').value.trim();
  if(!title){report('أدخل عنوان الخبر أولًا.');return;}
  const lines=[];
  lines.push(write(byLabel('العنوان (عربي)','input[type="text"],input:not([type])'),title)?'✓ العنوان':'⚠ تعذر ملء العنوان');
  lines.push(write(byLabel('مقتطف (عربي)','textarea'),summary)?'✓ المقتطف':'⚠ تعذر ملء المقتطف');
  let editor=byLabel('المحتوى (عربي)','[contenteditable="true"],.ProseMirror,.ql-editor');
  if(!editor){const es=elements('[contenteditable="true"],.ProseMirror,.ql-editor').filter(visible);if(es.length===1)editor=es[0];}
  lines.push(writeEditor(editor,content)?'✓ المحتوى':'⚠ انسخ المحتوى والصقه يدويًا');
  lines.push(await upload($('photo').files?.[0]||(posts[Number($('post').value)]?.video?videoFile:imageFile)));
  lines.push('لم يتم حفظ الخبر أو نشره.');report(lines.join('\n'));
 };
 $('copy').onclick=async()=>{const p=posts[Number($('post').value)]||{};
  const text=[$('title').value,$('summary').value,$('content').value,p.x||''].join('\n\n');
  try{await navigator.clipboard.writeText(text);report('✓ تم نسخ النص.')}catch(_){report('المتصفح منع النسخ التلقائي؛ انسخ من الحقول يدويًا.')}};
 $('mediaCheck').onclick=()=>{const f=elements('input[type="file"]');if(!f.length){report('افتح مكتبة الوسائط ثم «رفع ملفات» واضغط الفحص مرة أخرى؛ لا يوجد حقل رفع ظاهر الآن.');return;}
  const text=f.map((x,i)=>'الحقل '+(i+1)+': '+(x.accept||'نوع غير محدد')).join('\n');
  const p=posts[Number($('post').value)];const tmp=new File(['test'],'test.mp4',{type:'video/mp4'});
  report(text+'\n'+(f.some(x=>fileTypeAllowed(x,tmp))?'✓ صيغة MP4 مسموحة حسب accept، ويظل نجاح الرفع معتمدًا على الخادم.':'⚠ حقل الرفع الحالي لا يسمح بصيغة MP4 صراحة.'));
 };
 $('check').onclick=()=>{const fields=elements('input[type="file"]');report('حقول رفع الملفات: '+fields.length+'\nنوع الملفات المقبول: '+(fields.map(x=>x.accept||'غير محدد').join(' | ')||'غير ظاهر')+'\nالصورة المجهزة: '+(imageFile?'نعم':'لا')+'\nالفيديو المجهز: '+(videoFile?'نعم':'لا')+'\nمحررات النص الظاهرة: '+elements('[contenteditable="true"],.ProseMirror,.ql-editor').filter(visible).length+'\nلا يتم نشر أي شيء تلقائيًا.');};
 list([]);finish('تم تشغيل مساعد أخبار الجمعية v3.6 (الصور والفيديو MP4). اضغط تحديث الأخبار الآن.');
}catch(e){finish('تعذر تشغيل المساعد: '+(e?.message||String(e)))}
})();