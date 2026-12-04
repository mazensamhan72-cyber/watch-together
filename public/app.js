(() => {
const socket = io(window.WT_SERVER_URL || undefined, { transports: ["websocket", "polling"] });
const $ = id => document.getElementById(id);
const video = $("video");
let lang = "en", room = null, username = "Guest", voiceOn = false, localStream = null;
let ytPlayer = null, ytReady = false, ytApiPromise = null, currentProvider = "html5", applyingRemote = false;
const peers = new Map();
let rtcConfigPromise = null;
function getRtcConfig(){if(!rtcConfigPromise)rtcConfigPromise=fetch("/rtc-config").then(r=>r.ok?r.json():null).catch(()=>null);return rtcConfigPromise;}
const translations = {
 en:{createRoom:"Create room",joinRoom:"Join room",addMovie:"Add movie link",invite:"Invite friends",voice:"Voice chat",voiceOnLabel:"Voice chat: ON · Click to turn off",voiceOffLabel:"Voice chat: OFF · Click to turn on",chat:"Chat",settings:"Settings",eyebrow:"YOUR PRIVATE CINEMA",nowPlaying:"NOW PLAYING",heroTitle:"One screen.<br><em>All together.</em>",heroText:"Create a room, share a movie link, and enjoy the same moment from anywhere.",createRoom:"Create room",joinRoom:"Join room",readyTitle:"Your room is ready.",readyText:"Paste a direct video link below to start the screening.",pasteLink:"Paste a movie video link…",movieNameOptional:"Movie title (optional)",loadMovie:"Load movie",everyoneControls:"Everyone in this room can control playback.",readyTitle:"Your room is ready.",readyText:"Paste a direct video link below to start the screening.",connected:"Room connected",watching:"watching",roomChat:"Room chat",typeMessage:"Type a message…",send:"Send",name:"Your name",roomCode:"Room code",movieUrl:"Video URL (YouTube, MP4 / WebM / supported HLS)",movieTitle:"Movie title",start:"Continue",cancel:"Cancel",createTitle:"Create a room",joinTitle:"Join a room",movieTitleModal:"Add a movie",inviteTitle:"Invite friends",copy:"Copy invite link",copied:"Invite link copied",needRoom:"Create or join a room first.",badUrl:"Please enter a valid video URL.",notSupported:"This link may not be playable in the browser. Try a direct MP4/WebM URL or a supported YouTube link.",voiceDenied:"Microphone permission was not granted.",voiceOn:"Voice chat connected",voiceOff:"Voice chat ended",roomMissing:"Room not found.",roomFull:"This room is full.",shareHint:"Send this link to your friends. They can join with the room code.",emptyName:"Please enter your name.",syncing:"Synchronizing…"},
 ar:{createRoom:"إنشاء غرفة",joinRoom:"الانضمام لغرفة",addMovie:"إضافة رابط فيلم",invite:"دعوة الأصدقاء",voice:"المحادثة الصوتية",voiceOnLabel:"المحادثة الصوتية: مفتوحة · اضغط للإغلاق",voiceOffLabel:"المحادثة الصوتية: مغلقة · اضغط للتشغيل",chat:"الدردشة",settings:"الإعدادات",eyebrow:"سينماكم الخاصة",nowPlaying:"يعرض الآن",heroTitle:"شاشة واحدة.<br><em>ونستمتع سوا.</em>",heroText:"أنشئ غرفة، ضع رابط الفيلم، واستمتعوا بنفس اللحظة من أي مكان.",createRoom:"إنشاء غرفة",joinRoom:"الانضمام لغرفة",readyTitle:"غرفتكم جاهزة.",readyText:"ضع رابط فيديو مباشر بالأسفل لبدء العرض.",pasteLink:"ضع رابط الفيديو هنا…",movieNameOptional:"اسم الفيلم (اختياري)",loadMovie:"تشغيل الفيلم",everyoneControls:"كل الموجودين في الغرفة يستطيعون التحكم بالفيلم.",readyTitle:"غرفتكم جاهزة.",readyText:"ضع رابط فيديو مباشر بالأسفل لبدء العرض.",connected:"الغرفة متصلة",watching:"يشاهدون",roomChat:"دردشة الغرفة",typeMessage:"اكتب رسالة…",send:"إرسال",name:"اسمك",roomCode:"رمز الغرفة",movieUrl:"رابط فيديو (YouTube أو MP4 / WebM / HLS مدعوم)",movieTitle:"اسم الفيلم",start:"متابعة",cancel:"إلغاء",createTitle:"إنشاء غرفة",joinTitle:"الانضمام إلى غرفة",movieTitleModal:"إضافة فيلم",inviteTitle:"دعوة الأصدقاء",copy:"نسخ رابط الدعوة",copied:"تم نسخ رابط الدعوة",needRoom:"أنشئ غرفة أو انضم إلى غرفة أولًا.",badUrl:"يرجى إدخال رابط فيديو صحيح.",notSupported:"قد لا يعمل هذا الرابط في المتصفح. جرّب رابط YouTube أو MP4 أو WebM مباشرًا.",voiceDenied:"لم يتم منح إذن استخدام الميكروفون.",voiceOn:"المحادثة الصوتية متصلة",voiceOff:"تم إنهاء المحادثة الصوتية",roomMissing:"الغرفة غير موجودة.",roomFull:"الغرفة ممتلئة.",shareHint:"أرسل هذا الرابط لأصدقائك. يمكنهم الانضمام باستخدام رمز الغرفة.",emptyName:"يرجى إدخال اسمك.",syncing:"جارٍ المزامنة…"}
};
function t(key){return translations[lang][key] || key}
function applyLanguage(){
 document.documentElement.lang=lang; document.documentElement.dir=lang==="ar"?"rtl":"ltr"; document.body.classList.toggle("rtl",lang==="ar");
 document.querySelectorAll("[data-i18n]").forEach(el=>{const v=t(el.dataset.i18n); if(v.includes("<"))el.innerHTML=v;else el.textContent=v});
 document.querySelectorAll("[data-i18n-placeholder]").forEach(el=>el.placeholder=t(el.dataset.i18nPlaceholder));
 $("langBtn").textContent=lang==="en"?"عربي":"EN";
 if(typeof updateVoiceUI==="function")updateVoiceUI();
}
function toast(msg){$("toast").textContent=msg;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2400)}
function showModal(title, html, onSubmit){
 $("modalTitle").textContent=title;$("modalBody").innerHTML=html;$("modal").classList.remove("hidden");
 const form=$("modalBody").querySelector("form"); if(form)form.addEventListener("submit",e=>{e.preventDefault();onSubmit(new FormData(form))});
}
function closeModal(){$("modal").classList.add("hidden")}
function enterRoom(data){
 room=data.room; $("roomBadge").textContent=`ROOM ${room}`;$("roomBadge").classList.remove("hidden");
 $("welcome").classList.add("hidden");$("cinema").classList.remove("hidden");
 updatePeople(data.users||[]);
 if(data.state?.url){loadMovie(data.state.url,data.state.title,false)}
}
function updatePeople(users){$("peopleCount").textContent=users.length;$("peopleNames").textContent=users.map(u=>u.name).join(", ")}
function nameForm(){return `<label class="field">${t("name")}<input name="name" maxlength="24" required value="${username}"></label>`}
function createRoom(){
 showModal(t("createTitle"),`<form>${nameForm()}<div class="modal-actions"><button class="secondary-btn" type="button" id="cancelModal">${t("cancel")}</button><button class="primary-btn">${t("start")}</button></div></form>`,fd=>{
 username=fd.get("name").trim();if(!username)return toast(t("emptyName"));
 socket.emit("room:create",{name:username},res=>{if(res?.ok){closeModal();enterRoom(res)}else toast(lang==="ar"?"تعذر إنشاء الغرفة. حاول مرة أخرى.":"Could not create room. Please try again.")});
 });
 $("cancelModal").onclick=closeModal;
}
function joinRoom(prefill=""){
 showModal(t("joinTitle"),`<form>${nameForm()}<label class="field">${t("roomCode")}<input name="room" maxlength="6" required value="${prefill.toUpperCase()}"></label><div class="modal-actions"><button class="secondary-btn" type="button" id="cancelModal">${t("cancel")}</button><button class="primary-btn">${t("start")}</button></div></form>`,fd=>{
 username=fd.get("name").trim();const code=fd.get("room").trim().toUpperCase();if(!username)return toast(t("emptyName"));
 socket.emit("room:join",{name:username,room:code},res=>{if(res?.ok){closeModal();enterRoom(res)}else toast(res?.error==="ROOM_FULL"?t("roomFull"):t("roomMissing"))});
 });$("cancelModal").onclick=closeModal;
}
function addMovie(){
 if(!room)return toast(t("needRoom"));
 showModal(t("movieTitleModal"),`<form><label class="field">${t("movieTitle")}<input name="title" placeholder="e.g. Interstellar"></label><label class="field">${t("movieUrl")}<input name="url" type="url" placeholder="https://example.com/movie.mp4" required></label><p class="hint">${lang==="ar"?"ملاحظة: يدعم YouTube وروابط الفيديو المباشرة إذا كان التضمين مسموحًا من المصدر.":"Note: the YouTube links and direct video links are supported when embedding is allowed."}</p><div class="modal-actions"><button class="secondary-btn" type="button" id="cancelModal">${t("cancel")}</button><button class="primary-btn">${t("start")}</button></div></form>`,fd=>{
 const url=fd.get("url").trim(),title=fd.get("title").trim()||"Now playing";try{new URL(url)}catch{return toast(t("badUrl"))}
 socket.emit("movie:set",{url,title});closeModal();
 });$("cancelModal").onclick=closeModal;
}
function youtubeInfo(raw){
 try{
  const u=new URL(raw); const host=u.hostname.toLowerCase().replace(/^www\./,"");
  const isYouTube=host==="youtu.be"||host.endsWith("youtube.com")||host.endsWith("youtube-nocookie.com");
  if(!isYouTube)return null;
  let id="";
  if(host==="youtu.be") id=u.pathname.split("/").filter(Boolean)[0]||"";
  else id=u.searchParams.get("v")||((u.pathname.match(/\/(?:embed|shorts|live|v)\/([^/?]+)/)||[])[1]||"");
  const list=u.searchParams.get("list")||"";
  if(/^[\w-]{11}$/.test(id))return {type:"video",id,list};
  // YouTube Music/Radio mixes use RD-prefixed generated list IDs. These are not
  // ordinary playlist IDs supported by the official IFrame Player playlist API.
  if(list.startsWith("RD"))return {type:"mix",list};
  if(list)return {type:"playlist",list};
  return {type:"page",url:raw};
 }catch{return null}
}
function youtubeId(raw){const info=youtubeInfo(raw);return info?.type==="video"?info.id:null;}
function youtubeErrorMessage(code){
 const ar={2:"رابط YouTube غير صحيح أو يحتوي على معرّف فيديو غير صالح.",5:"هذا الفيديو لا يعمل في مشغل HTML5 المضمّن حالياً.",100:"الفيديو محذوف أو خاص أو غير متاح.",101:"صاحب الفيديو منع تشغيله داخل مواقع خارج YouTube.",150:"صاحب الفيديو منع التضمين؛ افتحه على YouTube أو جرّب فيديو آخر.",153:"YouTube لم يتعرّف على مصدر التشغيل. افتح الموقع عبر localhost أو HTTPS ثم أعد المحاولة."};
 const en={2:"Invalid YouTube video URL or video ID.",5:"This video cannot be played in the embedded HTML5 player.",100:"The video is unavailable, private, or deleted.",101:"The owner disabled playback on external websites.",150:"Embedding is disabled by the video owner. Open it on YouTube or try another video.",153:"YouTube could not verify the playback origin. Use localhost or HTTPS and retry."};
 return (lang==="ar"?ar:en)[code]|| (lang==="ar"?`تعذّر تشغيل فيديو YouTube (رمز الخطأ ${code}). قد تكون هناك قيود من صاحب الفيديو.`:`YouTube playback failed (error ${code}). The video may have playback restrictions.`)
}
function loadYouTubeApi(){
 if(ytApiPromise)return ytApiPromise;
 ytApiPromise=new Promise((resolve,reject)=>{if(window.YT?.Player){resolve();return}const old=window.onYouTubeIframeAPIReady;window.onYouTubeIframeAPIReady=()=>{old?.();resolve()};const script=document.createElement("script");script.src="https://www.youtube.com/iframe_api";script.onerror=reject;document.head.append(script)});return ytApiPromise;
}
async function setupYouTube(id, list=""){
 try{
  await loadYouTubeApi();
  video.classList.remove("active");video.pause();video.removeAttribute("src");video.load();
  $("youtubePlayer").classList.remove("hidden");
  const vars={playsinline:1,controls:1,rel:0,enablejsapi:1,origin:location.origin};
  if(list) { vars.listType="playlist"; vars.list=list; }
  const onReady=()=>{ytReady=true;$("syncStatus").textContent=t("connected");$("appRoot")?.classList.add("focus-mode");};
  const onStateChange=e=>{if(applyingRemote)return;if(e.data===YT.PlayerState.PLAYING){setVoiceVolume(.5);if(room)socket.emit("playback:control",{action:"play",time:ytPlayer.getCurrentTime()})}else if(e.data===YT.PlayerState.PAUSED){setVoiceVolume(1);if(room)socket.emit("playback:control",{action:"pause",time:ytPlayer.getCurrentTime()})}};
  const onError=e=>{ytReady=false;setVoiceVolume(1);toast(youtubeErrorMessage(e.data));$("syncStatus").textContent=lang==="ar"?"تعذّر التشغيل":"PLAYBACK ERROR";};
  if(ytPlayer){if(list)ytPlayer.loadPlaylist({listType:"playlist",list});else ytPlayer.loadVideoById(id);return;}
  const config={playerVars:vars,events:{onReady,onStateChange,onError}};
  if(id)config.videoId=id;
  ytPlayer=new YT.Player("youtubePlayer",config);
 }catch(e){toast(lang==="ar"?"تعذر تحميل مشغل YouTube. تحقق من اتصال الإنترنت.":"Could not load the YouTube player. Check your internet connection.")}
}
function setVoiceVolume(v){
 const volume=Math.max(0,Math.min(1,v));
 document.querySelectorAll("#remoteAudios audio").forEach(a=>{
  a.volume=volume;
  a.muted=false;
 });
}
function refreshVoiceVolume(){setVoiceVolume(isMoviePlaying()?.5:1)}
function loadMovie(url,title,emit=true){
 const yt=youtubeInfo(url); const id=yt?.type==="video"?yt.id:null;$("videoPlaceholder").classList.add("hidden");$("movieTitle").textContent=title||"";$("movieUrlInput").value=url;$("movieNameInput").value=title||"";$("syncStatus").textContent=t("syncing");
 const frame=$("websiteFrame"); frame.classList.add("hidden"); frame.removeAttribute("src");
 if(yt?.type==="mix"){
  currentProvider="website";video.pause();video.classList.remove("active");$("youtubePlayer").classList.add("hidden");
  if(ytPlayer){try{ytPlayer.stopVideo()}catch{}}
  const msg=lang==="ar"
   ?"هذا رابط YouTube Mix تلقائي (RD)، وليس رابط فيديو أو قائمة تشغيل عادية. مشغل YouTube الرسمي لا يدعم تشغيل قوائم Mix من هذا النوع داخل المواقع. افتح القائمة على YouTube واختر الأغنية نفسها ثم مشاركة > نسخ الرابط، أو أرسل رابطًا يحتوي على watch?v=... ."
   :"This is an auto-generated YouTube Mix (RD), not a regular video or playlist URL. The official YouTube player does not support embedding this Mix type. Open it on YouTube, select the individual song, then Share > Copy link (a URL containing watch?v=...).";
  $("syncStatus").textContent=lang==="ar"?"رابط Mix غير مدعوم":"UNSUPPORTED MIX LINK";
  $("websiteFrame").classList.add("hidden");$("websiteFrame").removeAttribute("src");
  toast(msg);return;
 }
 if(id || yt?.type==="playlist"){
  currentProvider="youtube";video.classList.remove("active");$("youtubePlayer").classList.remove("hidden");setupYouTube(id||"",yt?.list||"");return;
 }
 if(yt?.type==="page"){
  currentProvider="website";showWebsiteFallback(url);toast(lang==="ar"?"هذا رابط قناة أو صفحة YouTube وليس فيديو محدداً. ضع رابط فيديو أو قائمة تشغيل.":"This is a YouTube channel/page, not a specific video. Paste a video or playlist URL.");return;
 }
 if(/\.(mp4|webm|ogg|m3u8|mpd)(?:$|[?#])/i.test(new URL(url).pathname + new URL(url).search)){
  currentProvider="html5";$("youtubePlayer").classList.add("hidden");if(ytPlayer){try{ytPlayer.stopVideo()}catch{}}video.classList.add("active");video.src=url;video.load();
  video.onloadedmetadata=()=>{$("syncStatus").textContent=t("connected");$("appRoot")?.classList.add("focus-mode")};
  video.onerror=()=>{video.classList.remove("active");showWebsiteFallback(url)};
  return;
 }
 // Generic website mode: show the supplied page inside the cinema if its owner permits framing.
 currentProvider="website";video.pause();video.classList.remove("active");$("youtubePlayer").classList.add("hidden");if(ytPlayer){try{ytPlayer.stopVideo()}catch{}}
 showWebsiteFallback(url);
}
function showWebsiteFallback(url){
 const frame=$("websiteFrame");frame.src=url;frame.classList.remove("hidden");
 $("syncStatus").textContent=lang==="ar"?"وضع الموقع":"WEBSITE MODE";
 $("appRoot")?.classList.add("focus-mode");
}
function currentTime(){return currentProvider==="youtube"&&ytReady?ytPlayer.getCurrentTime():(currentProvider==="html5"?(video.currentTime||0):0)}
function control(action){if(!room||applyingRemote)return;socket.emit("playback:control",{action,time:currentTime()})}
video.addEventListener("play",()=>{if(currentProvider==="html5")control("play")});
video.addEventListener("pause",()=>{if(currentProvider==="html5"&&!video.ended)control("pause")});
video.addEventListener("seeked",()=>{if(currentProvider==="html5")control("seek")});
socket.on("movie:set",p=>loadMovie(p.url,p.title,false));
socket.on("playback:control",p=>{
 applyingRemote=true;
 if(currentProvider==="youtube"&&ytReady){const diff=Math.abs(ytPlayer.getCurrentTime()-p.time);if(diff>1.5)ytPlayer.seekTo(p.time,true);if(p.action==="play")ytPlayer.playVideo();if(p.action==="pause")ytPlayer.pauseVideo();setTimeout(()=>applyingRemote=false,500);return}
 if(currentProvider==="html5"&&video.src){if(Math.abs(video.currentTime-p.time)>1.2)video.currentTime=p.time;if(p.action==="play"&&video.paused)video.play().catch(()=>{});if(p.action==="pause"&&!video.paused)video.pause();}setTimeout(()=>applyingRemote=false,250);
});
socket.on("room:users",updatePeople);
socket.on("chat:message",m=>{
 const item=document.createElement("div");item.className="chat-item";
 const strong=document.createElement("strong");strong.textContent=m.name;
 const p=document.createElement("p");p.textContent=m.message;item.append(strong,p);$("chatMessages").append(item);$("chatMessages").scrollTop=$("chatMessages").scrollHeight;
});
$("chatForm").addEventListener("submit",e=>{e.preventDefault();const input=$("chatInput");if(input.value.trim()){socket.emit("chat:message",{message:input.value});input.value=""}});
function invite(){if(!room)return toast(t("needRoom"));showModal(t("inviteTitle"),`<p>${t("shareHint")}</p><label class="field">${t("roomCode")}<input readonly value="${room}"></label><div class="modal-actions"><button id="copyInvite" class="primary-btn" type="button">${t("copy")}</button></div>`,()=>{});$("copyInvite").onclick=()=>{const link=`${location.origin}/?room=${room}`;if(navigator.clipboard?.writeText)navigator.clipboard.writeText(link).then(()=>toast(t("copied"))).catch(()=>toast(link));else toast(link)}}
function updateVoiceUI(){
 const menuVoice=$("menuVoice");
 const label=voiceOn?t("voiceOnLabel"):t("voiceOffLabel");
 if(menuVoice){menuVoice.textContent=(voiceOn?"● ":"○ ")+label;menuVoice.classList.toggle("voice-active",voiceOn);menuVoice.setAttribute("aria-pressed",String(voiceOn));}
 const toolbarVoice=$("toolbarVoice");
 if(toolbarVoice){toolbarVoice.textContent=voiceOn?(lang==="ar"?"إيقاف الصوت":"Leave voice"):t("voice");toolbarVoice.classList.toggle("voice-active",voiceOn);toolbarVoice.setAttribute("aria-pressed",String(voiceOn));}
}
async function startVoice(){
 if(voiceOn)return;
 if(!room)return toast(t("needRoom"));
 try{
  // Enable browser-native voice isolation / noise reduction.
  // Actual strength depends on the browser, operating system, and microphone.
  const audioConstraints={
   echoCancellation:true,
   noiseSuppression:true,
   autoGainControl:true,
   channelCount:1
  };
  localStream=await navigator.mediaDevices.getUserMedia({audio:audioConstraints});
  const micTrack=localStream.getAudioTracks()[0];
  if(micTrack){
   try{await micTrack.applyConstraints(audioConstraints)}catch{}
  }
  voiceOn=true;updateVoiceUI();socket.emit("voice:ready");
 }catch(e){localStream=null;voiceOn=false;updateVoiceUI();toast(t("voiceDenied"));}
}
function stopVoice(){
 voiceOn=false;
 if(localStream)localStream.getTracks().forEach(x=>x.stop());
 localStream=null;
 for(const pc of peers.values())pc.close();peers.clear();rtcConfigPromise=null;
 document.querySelectorAll("#remoteAudios audio").forEach(a=>a.remove());
 updateVoiceUI();
}
async function makePeer(id,initiator){
 if(!localStream||peers.has(id))return;
 const rtc=await getRtcConfig();
 const pc=new RTCPeerConnection({iceServers:rtc?.iceServers||[{urls:"stun:stun.l.google.com:19302"}]});
 pc.pendingIce=[];pc.remoteDescriptionReady=false;peers.set(id,pc);
 pc.onconnectionstatechange=()=>{
  if(pc.connectionState==="failed")toast(lang==="ar"?"تعذر الاتصال الصوتي بأحد المشاركين. قد يحتاج الاتصال إلى TURN.":"Voice connection failed. This network may require TURN.");
 };
 localStream.getTracks().forEach(track=>pc.addTrack(track,localStream));
 pc.onicecandidate=e=>{if(e.candidate)socket.emit("voice:signal",{to:id,signal:{candidate:e.candidate}})};
 pc.ontrack=e=>{
  let audio=document.getElementById("audio-"+id);if(!audio){audio=document.createElement("audio");audio.id="audio-"+id;audio.autoplay=true;$("remoteAudios").append(audio)}
  audio.srcObject=e.streams[0];audio.autoplay=true;audio.playsInline=true;audio.muted=false;audio.volume=isMoviePlaying()?.5:1;audio.play?.().catch(()=>{});
 };
 if(initiator){const offer=await pc.createOffer();await pc.setLocalDescription(offer);socket.emit("voice:signal",{to:id,signal:{description:pc.localDescription}})}
 return pc;
}
function isMoviePlaying(){if(currentProvider==="youtube"&&ytReady){try{return ytPlayer.getPlayerState()===1}catch{}}return currentProvider==="html5"&&!video.paused}
async function setRemoteDescriptionAndFlush(pc,description){await pc.setRemoteDescription(description);pc.remoteDescriptionReady=true;for(const candidate of pc.pendingIce.splice(0)){await pc.addIceCandidate(candidate).catch(()=>{})}}
socket.on("voice:signal",async({from,signal})=>{
 try{
  if(signal.description?.type==="offer"){
   const pc=await makePeer(from,false);if(!pc)return;await setRemoteDescriptionAndFlush(pc,signal.description);const answer=await pc.createAnswer();await pc.setLocalDescription(answer);socket.emit("voice:signal",{to:from,signal:{description:pc.localDescription}});
  }else if(signal.description?.type==="answer"){const pc=peers.get(from);if(pc)await setRemoteDescriptionAndFlush(pc,signal.description)}
  else if(signal.candidate){const pc=peers.get(from);if(pc){if(pc.remoteDescriptionReady)await pc.addIceCandidate(signal.candidate).catch(()=>{});else pc.pendingIce.push(signal.candidate)}}
 }catch(err){console.warn("Voice signaling error",err);toast(lang==="ar"?"حدث خطأ أثناء إنشاء الاتصال الصوتي.":"Could not establish the voice connection.")}
});
socket.on("room:peer-joined",({id})=>{if(voiceOn)socket.emit("voice:ready")});
socket.on("room:peer-left",({id})=>{peers.get(id)?.close();peers.delete(id);document.getElementById("audio-"+id)?.remove()});
socket.on("voice:ready",async({id})=>{if(voiceOn)await makePeer(id,true)});
function updateRemoteVoiceVolume(){refreshVoiceVolume()}
video.addEventListener("play",updateRemoteVoiceVolume);
video.addEventListener("pause",updateRemoteVoiceVolume);
video.addEventListener("ended",updateRemoteVoiceVolume);
// YouTube uses its own player, so update voice level on its state changes too.
// A short refresh also handles provider switches and newly attached remote audio tracks.
setInterval(refreshVoiceVolume,1000);

$("movieUrlForm").addEventListener("submit",e=>{
 e.preventDefault();
 const url=$("movieUrlInput").value.trim();
 const title=$("movieNameInput").value.trim()||"Now playing";
 if(!url){toast(t("badUrl"));return;}
 try{new URL(url)}catch{toast(t("badUrl"));return;}
 if(!room){toast(t("needRoom"));return;}
 socket.emit("movie:set",{url,title});
});
$("toolbarInvite").onclick=invite;
$("toolbarChat").onclick=()=>$("chatPanel").classList.toggle("hidden");
$("toolbarVoice").onclick=()=>voiceOn?stopVoice():startVoice();
$("menuBtn").addEventListener("click",e=>{
 e.stopPropagation();
 const panel=$("menuPanel");
 panel.classList.toggle("hidden");
 $("menuBtn").setAttribute("aria-expanded",String(!panel.classList.contains("hidden")));
});
$("langBtn").onclick=()=>{lang=lang==="en"?"ar":"en";applyLanguage()};
$("createBtn").onclick=createRoom;
$("joinBtn").onclick=()=>joinRoom();
$("modalClose").onclick=closeModal;
document.addEventListener("click",e=>{
 if(!$("menuPanel").classList.contains("hidden") && !e.target.closest("#menuPanel") && !e.target.closest("#menuBtn")){
  $("menuPanel").classList.add("hidden");$("menuBtn").setAttribute("aria-expanded","false");
 }
});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){$("menuPanel").classList.add("hidden");closeModal();}});
document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>$("chatPanel").classList.add("hidden"));
$("menuPanel").addEventListener("click",e=>{
 const b=e.target.closest("button[data-action]");if(!b)return;
 $("menuPanel").classList.add("hidden");$("menuBtn").setAttribute("aria-expanded","false");
 const actions={
  create:createRoom,
  join:()=>joinRoom(),
  movie:addMovie,
  invite,
  voice:()=>voiceOn?stopVoice():startVoice(),
  chat:()=>$("chatPanel").classList.toggle("hidden"),
  settings:()=>showModal(t("settings"),`<p>${lang==="ar"?"اختيار اللغة من الزر أعلى الشاشة. صوت الأصدقاء يكون 50% أثناء تشغيل الفيلم و100% عند الإيقاف أو عدم تشغيل فيلم، مع عزل ضوضاء الميكروفون.":"Use the language button in the header. Friends' voices are at 50% during playback and 100% when paused or no movie is playing, with microphone noise suppression enabled."}</p>`,()=>{})
 };
 actions[b.dataset.action]?.();
});
$("modalClose").onclick=closeModal;
document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>$("chatPanel").classList.add("hidden"));
applyLanguage();
updateVoiceUI();
const params=new URLSearchParams(location.search);if(params.get("room"))joinRoom(params.get("room"));
})();
