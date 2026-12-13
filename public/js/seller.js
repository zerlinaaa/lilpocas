"use strict";
var $=function(id){return document.getElementById(id)};
var WA="https://wa.me/6285101404626";


var MEM={};
function _st(k){return (k==="pc_session"||k==="pc_admin_demo"||k==="pc_wh_demo")?sessionStorage:localStorage}
function lsGet(k){try{return _st(k).getItem(k)}catch(e){return (k in MEM)?MEM[k]:null}}
function lsSet(k,v){try{_st(k).setItem(k,v)}catch(e){MEM[k]=v}}
function lsDel(k){try{_st(k).removeItem(k)}catch(e){delete MEM[k]}}

/* ===== DATA MASTER ===== */
var MD={members:[],eras:[],categories:[]},mdLoading=false;
function loadMaster(cb){
 if(mdLoading)return;
 mdLoading=true;
 fetch("/api/seller/master-data",{headers:{"Accept":"application/json"},credentials:"same-origin"})
 .then(function(r){if(!r.ok)throw new Error("HTTP "+r.status);return r.json()})
 .then(function(j){
  mdLoading=false;
  var src=(j&&j.data&&!j.members)?j.data:j;
  if(src){
   MD.members=Array.isArray(src.members)?src.members:[];
   MD.eras=Array.isArray(src.eras)?src.eras:[];
   MD.categories=Array.isArray(src.categories)?src.categories:[];
  }
  if(cb)cb();
  else if(cur==="ajukan")populateMasterSelects();
 })
 .catch(function(err){
  mdLoading=false;
  console.warn("master-data error:",err);
  if(cb)cb();
 });
}
function populateMasterSelects(){
 var mEl=$("apM"),eEl=$("apEra");
 if(mEl){
  var curM=mEl.value;
  var opts=MD.members.filter(function(m){return m.status!=="left"}).map(function(m){return '<option value="'+m.member_id+'">'+esc(m.stage_name)+'</option>'}).join("");
  mEl.innerHTML=opts||'<option value="">Memuat member...</option>';
  if(curM)mEl.value=curM;
 }
 if(eEl){
  var curE=eEl.value;
  var eOpts=MD.eras.map(function(e2){return '<option value="'+e2.era_id+'">'+esc(e2.era_name)+'</option>'}).join("");
  eEl.innerHTML=eOpts||'<option value="">Memuat era...</option>';
  if(curE)eEl.value=curE;
 }
 restoreDraft();
}
var ORGS=["KR","JP","CN","WEST","ID"];
var CL={sealed:"Sealed",mint:"Mint",near_mint:"Near Mint",very_good:"Very Good",good:"Good"};
var BANKS=["BCA","Mandiri","BNI","BRI","SeaBank","Jago","DANA","OVO","GoPay"];
var FEE=5000;

var UNOFFICIAL_OPEN=false;

var ST={
 pending:{t:"Menunggu ACC admin",cls:"",w:10},
 approved:{t:"Disetujui - menunggu tayang",cls:"pink",w:25},
 listed:{t:"Tayang di katalog",cls:"pink",w:40},
 awaiting_ship:{t:"Ada yang beli - siap kirim",cls:"pink",w:55},
 in_transit:{t:"Dalam perjalanan / dicek gudang",cls:"pink",w:70},
 stored:{t:"Aman di gudang",cls:"pink",w:70},
 sold:{t:"Laku - dana diproses",cls:"ink",w:88},
 settled:{t:"Dana cair",cls:"ok",w:100},
 rejected:{t:"Ditolak",cls:"",w:0}
};
var ORDER=["pending","approved","listed","awaiting_ship","in_transit","sold","settled","rejected"];

var rp=function(n){return "Rp"+n.toLocaleString("id-ID")};
var rnd5=function(){var s="ABCDEFGHJKMNPQRSTUVWXYZ23456789",r="",i;for(i=0;i<5;i++)r+=s[Math.floor(Math.random()*s.length)];return r};
var esc=function(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;")};
var MO=["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];
function fmtD(d){return d.getDate()+" "+MO[d.getMonth()]}
function dAgo(n){var d=new Date();d.setDate(d.getDate()-n);return fmtD(d)}
function today(){return fmtD(new Date())}

/* ===== IKON ===== */
var I={
 store:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 9.5 6 5h12l1.5 4.5"/><path d="M4.5 9.5v10h15v-10"/><path d="M4.5 9.5h15"/><path d="M10 19.5v-5h4v5"/></svg>',
 box:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3.5 7.5 12 3.5l8.5 4v9L12 20.5l-8.5-4z"/><path d="M3.5 7.5 12 11.5l8.5-4M12 11.5v9"/></svg>',
 wallet:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="6.5" width="17" height="13" rx="2.5"/><path d="M3.5 10.5h17"/><path d="M15.5 14.5h2.5"/></svg>',
 plus:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
 user:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8.5" r="3.6"/><path d="M4.8 20a7.4 7.4 0 0 1 14.4 0"/></svg>',
 back:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
 wa:'<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5.1-1.3A10 10 0 1 0 12 2zm5.5 14.1c-.2.7-1.3 1.3-1.9 1.4-.5.1-1.1.2-3.5-.7-2.9-1.2-4.8-4.1-4.9-4.3-.2-.2-1.2-1.6-1.2-3s.7-2.1 1-2.4c.3-.3.6-.4.8-.4h.6c.2 0 .4 0 .7.5s.9 2.1.9 2.3c.1.2.1.4 0 .6-.3.7-.7 1-.5 1.4.7 1.2 1.6 2 2.8 2.6.3.2.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2.2 1c.3.2.5.3.6.4 0 .2 0 .7-.2 1.4z"/></svg>',
 cam:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" style="margin:0 auto 6px"><path d="M4.5 7.5h3l1.7-2.5h5.6l1.7 2.5h3A1.5 1.5 0 0 1 21 9v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18V9a1.5 1.5 0 0 1 1.5-1.5z"/><circle cx="12" cy="13" r="3.5"/></svg>'
};

function loadUsers(){
 var u=null;try{u=JSON.parse(lsGet("pc_users")||"null")}catch(e){u=null}
 if(!u||!u.length){
  u=[{username:"rin_enha",email:"rin@demo.id",pass:"demo123",full_name:"Rin Demo",city:"Medan"}];
  lsSet("pc_users",JSON.stringify(u));
 }
 return u;
}
function findUser(un){
 var f=null,ul=loadUsers();
 ul.forEach(function(x){if(x.username.toLowerCase()===String(un||"").toLowerCase())f=x});
 return f;
}
function sesLoad(){try{SES=JSON.parse(lsGet("pc_session")||"null")}catch(e){SES=null}}
function sesSet(v){v?lsSet("pc_session",JSON.stringify(v)):lsDel("pc_session")}

function sellerApproved(){
 if(!SES)return false;
 if(Number(SES.role_id)===2)return true;
 if(String(SES.username).toLowerCase()==="rin_enha"){lsSet("pc_sellerapp_"+SES.username,JSON.stringify({status:"approved",shopee:"https://shopee.co.id/rin_demo_shop",ig:"@rin_enha",tt:"",note:"Akun demo",at:Date.now(),decidedAt:Date.now()}));return true}
 try{var x=JSON.parse(lsGet("pc_sellerapp_"+SES.username)||"null");return !!x&&x.status==="approved"}catch(e){return false}
}
function kickToBuyer(msg){lsSet("pc_flash",msg);window.location.replace("/")}
function gate(){
 if(!SES){kickToBuyer("Silakan log in terlebih dahulu untuk membuka Seller");return false}
 if(!sellerApproved()){kickToBuyer("Akun kamu belum disetujui sebagai seller — ajukan terlebih dahulu dari menu Akun");return false}
 return true;
}

var SES=null,SL=null;
function dataKey(u){return "pc_seller_"+u}
var DBST={pending:"pending",approved:"approved",in_transit:"in_transit",settled:"settled",rejected:"rejected"};
function fmtDB(s){if(!s)return "";var d=new Date(String(s).replace(" ","T"));return isNaN(d.getTime())?"":fmtD(d)}
function loadItems(cb){
 fetch("/api/seller/consignments",{headers:{"Accept":"application/json"}}).then(function(r){return r.json()}).then(function(j){
  SL.items=(j.data||[]).map(function(r){
   return {id:r.consignment_id,code:r.product_code,name:r.product_name,member:r.member_name||"",era:r.era_name||"",ver:r.description||"",
    cond:r.condition_grade,org:r.origin_country,type:r.type,price:Math.round(Number(r.agreed_price)),status:DBST[r.status]||r.status,photo:true,img:r.image_url||null,
    created:fmtDB(r.submitted_at),approvedAt:"",resi:(SL.resi||{})[r.consignment_id]||"",shippedAt:"",storedAt:"",soldAt:fmtDB(r.settled_at),settledAt:fmtDB(r.settled_at)};
  });
  if(j.bank&&j.bank.bank_name){SL.bank=j.bank.bank_name;SL.bank_no=j.bank.bank_account_no||"";}
  slSave();if(cb)cb();
 }).catch(function(){toast("Gagal memuat data titipan")});
}
function slLoad(cb){
 if(!SES){SL=null;return}
 var d=null;try{d=JSON.parse(lsGet(dataKey(SES.username))||"null")}catch(e){}
 if(!d){d={username:SES.username,bank:"",bank_no:"",seq:0,items:[],resi:{}}}
 d.items=[];d.resi=d.resi||{};
 SL=d;
 loadItems(cb);
}
function slSave(){if(SES&&SL)lsSet(dataKey(SES.username),JSON.stringify(SL))}

function cFind(id){var r=null;SL.items.forEach(function(i){if(i.id===id)r=i});return r}
function byStatus(s){return SL.items.filter(function(i){return i.status===s})}
function sumOf(a){return a.reduce(function(x,i){return x+i.price},0)}
function earned(){return sumOf(byStatus("sold"))+sumOf(byStatus("settled"))}
function toast(m){var t=$("toast");t.textContent=m;t.classList.add("show");clearTimeout(window._t);window._t=setTimeout(function(){t.classList.remove("show")},2200)}
function openSheet(html){$("sheetBox").innerHTML='<div class="grab"></div>'+html;$("sheet").classList.add("on")}
function closeSheet(){$("sheet").classList.remove("on")}
function animateBars(){var b=document.querySelectorAll(".bar i[data-w]");b.forEach(function(el){el.style.width="0%";requestAnimationFrame(function(){requestAnimationFrame(function(){el.style.width=el.getAttribute("data-w")+"%"})})})}

/* ===== AUTO-SAVE DRAF FORM TITIPAN (ANTI HILANG SAAT MOBILE RELOAD) ===== */
var DRAFT_KEY="pc_seller_draft_v1";
function saveDraft(){
 if(cur!=="ajukan")return;
 try{
  var d={
   name:$("apName")?$("apName").value:"",
   m:$("apM")?$("apM").value:"",
   era:$("apEra")?$("apEra").value:"",
   ver:$("apVer")?$("apVer").value:"",
   cond:$("apCond")?$("apCond").value:"sealed",
   org:$("apOrg")?$("apOrg").value:"KR",
   price:$("apPrice")?$("apPrice").value:""
  };
  sessionStorage.setItem(DRAFT_KEY,JSON.stringify(d));
 }catch(e){}
}
function restoreDraft(){
 if(cur!=="ajukan")return;
 try{
  var raw=sessionStorage.getItem(DRAFT_KEY);
  if(!raw)return;
  var d=JSON.parse(raw);
  if(d.name&&$("apName")&&!$("apName").value)$("apName").value=d.name;
  if(d.m&&$("apM"))$("apM").value=d.m;
  if(d.era&&$("apEra"))$("apEra").value=d.era;
  if(d.ver&&$("apVer")&&!$("apVer").value)$("apVer").value=d.ver;
  if(d.cond&&$("apCond"))$("apCond").value=d.cond;
  if(d.org&&$("apOrg"))$("apOrg").value=d.org;
  if(d.price&&$("apPrice")&&!$("apPrice").value){
   $("apPrice").value=d.price;
   var el=$("apCat");if(el)el.innerHTML=catText(parseInt(d.price,10)||0);
  }
 }catch(e){}
}
function clearDraft(){try{sessionStorage.removeItem(DRAFT_KEY)}catch(e){}}

/* ===== ROUTER + SCROLL PRESERVATION ===== */
var app,hdr,tabbar,cur="login",TF="all",apType="official",apPhoto=false,apFile=null,_sy=0;
var TABS=[["dash","Beranda",I.store],["titipan","Titipan",I.box],["ajukan","Titipkan",I.plus],["uang","Uang",I.wallet],["profil","Profil",I.user]];

function render(){
 if(!gate())return;
 if(cur==="login")cur="dash";
 header();
 app.innerHTML='<main class="page-in" style="max-width:1104px;margin:0 auto;padding:22px clamp(18px,4.5vw,48px) 50px">'+V[cur]()+"</main>";
 if(cur==="ajukan"){
  if(!MD.members.length||!MD.eras.length)loadMaster();
  restoreDraft();
 }
 animateBars();
}
function go(v){
 if(v==="ajukan"&&cur!=="ajukan"){openJenis(true);return}
 cur=v;render();window.scrollTo(0,0)}
function softRender(){_sy=window.scrollY||document.documentElement.scrollTop;render();window.scrollTo(0,_sy)}

function header(){
 if(!SES){
  hdr.innerHTML='<header><div class="hd"><div class="logo"><span>LIL</span><b>POCAS</b></div><div class="icons"><span class="tag">SELLER</span></div></div></header>';
  tabbar.innerHTML="";return;
 }
 var pills="";TABS.forEach(function(t){pills+='<button type="button" class="'+(cur===t[0]?"on":"")+'" data-go="'+t[0]+'">'+t[1]+'</button>'});
 var tabs="";TABS.forEach(function(t){tabs+='<button type="button" class="tab '+(cur===t[0]?"on":"")+'" data-go="'+t[0]+'"><i>'+t[2]+'</i>'+t[1]+'</button>'});
 hdr.innerHTML='<header><div class="hd"><div class="logo" data-go="dash"><span>LIL</span><b>POCAS</b></div><span class="tag">@'+esc(SES.username)+' · SELLER</span><div class="navpills">'+pills+'</div><div class="icons"><a class="btn ghost sm" href="/" title="Kembali ke Buyer">Buyer</a><a class="ibtn" href="'+WA+'" target="_blank" title="WhatsApp Admin">'+I.wa+'</a><button type="button" class="ibtn '+(cur==="profil"?"on":"")+'" data-go="profil" title="Profil & rekening">'+I.user+'</button></div></div></header>';
 tabbar.innerHTML=tabs;
}

/* ===== VIEWS ===== */
var V={};

V.login=function(){
 return '<div class="auth"><div class="art"><div style="text-align:center"><div style="font-size:44px;font-weight:800;color:var(--pink2);line-height:1.02">LIL<br>POCAS</div><div class="hand" style="margin-top:10px">seller center</div></div></div><div class="form">'+
 '<h1 style="text-align:center;margin-bottom:6px">Masuk dulu</h1>'+
 '<p class="center" style="margin-top:0">Akun yang sama dengan halaman buyer — hanya menambah peran seller.</p>'+
 '<div style="max-width:320px;width:100%;margin:0 auto">'+
 '<div class="field"><label class="l">Username</label><input class="f" id="lgUser" placeholder="username kamu" autocomplete="off"></div>'+
 '<div class="field"><label class="l">Password</label><input class="f" id="lgPass" type="password" placeholder="password" autocomplete="off"></div>'+
 '<button type="button" class="btn full" id="doLogin">Masuk</button>'+
 '<p class="fine" style="text-align:center">Belum punya akun? Daftar di halaman buyer dulu — di sini hanya menambah peran, bukan membuat akun baru.</p>'+
 '<div class="hand" style="text-align:center">titipan sementara khusus kartu official</div>'+
 '</div></div></div>';
};

function stat(k,v){return '<div class="stat"><div class="sk">'+k+'</div><div class="sv">'+v+'</div></div>'}

V.dash=function(){
 if(!SES||!SL)return V.login();
 var sold=byStatus("sold"),sett=byStatus("settled");
 var pipe="";ORDER.forEach(function(s){
  pipe+='<div class="kv"><span><span class="chip '+ST[s].cls+'">'+ST[s].t+'</span></span><b>'+byStatus(s).length+' barang</b></div>';
 });
 return '<div class="pagehead"><h1>Halo, '+esc(SES.username)+'</h1><span class="c"></span></div>'+
 '<div class="statgrid stag" style="margin-bottom:12px;display:grid;grid-template-columns:repeat(2,1fr);gap:10px">'+
  stat("Menunggu admin",byStatus("pending").length+byStatus("approved").length)+
  stat("Tayang di katalog",byStatus("listed").length)+
  stat("Siap kirim & dalam perjalanan",byStatus("awaiting_ship").length+byStatus("in_transit").length)+
  stat("Sudah laku",sold.length+sett.length)+
 '</div>'+
 '<div class="panel pad" style="margin-bottom:12px"><h2>Pendapatan kamu</h2><div class="bignum">'+rp(earned())+'</div>'+
  '<div class="kv"><span>Menunggu proses pencairan</span><b>'+rp(sumOf(sold))+'</b></div>'+
  '<div class="kv"><span>Sudah cair ke rekening</span><b>'+rp(sumOf(sett))+'</b></div>'+
  '<p class="fine" style="margin-bottom:0">Total harga kesepakatan semua barang yang laku — tanpa potongan. Fee Rp5.000 per barang ditanggung pembeli.'+
  (SL.bank?"":' <button type="button" class="btn link" data-go="profil">Atur rekening dulu</button>')+'</p></div>'+
 '<div class="panel pad" style="margin-bottom:14px"><h2>Titipan per status</h2>'+pipe+
  '<div class="kv total"><span>Total titipan</span><span>'+SL.items.length+' barang</span></div></div>'+
 '<div class="rowbtns" style="margin-bottom:14px"><button type="button" class="btn" data-go="ajukan">Titipkan kartu</button><button type="button" class="btn ghost" data-go="titipan">Lihat titipanku</button></div>'+
 '<div class="pink-panel" style="margin-bottom:12px"><h2 style="margin:0 0 6px">Good to know</h2>'+
  '<div class="ss" style="margin-bottom:6px"><b>Saat ini hanya kartu official.</b> Titipan sementara khusus photocard official — unofficial (merch) segera dibuka.</div>'+
  '<div class="ss" style="margin-bottom:6px"><b>Fee ditanggung pembeli.</b> Barang tampil di katalog sebagai harga kamu + Rp5.000 — kamu tetap terima penuh.</div>'+
  '<div class="ss" style="margin-bottom:6px"><b>Kamu tetap anonim.</b> Username & rekeningmu tidak pernah tampil ke pembeli; paket dikirim dari gudang LIL POCAS.</div>'+
  '<div class="ss"><b>Satu akun, dua peran.</b> Gunakan akun yang sama untuk berbelanja di halaman buyer.</div></div>'+
 '<a class="btn wabtn full" href="'+WA+'" target="_blank">'+I.wa+'Tanya Admin soal proses titip</a>'+
 '<div class="hand" style="text-align:center;margin:16px 0 4px"></div>';
};

function catText(p){
 if(!p)return "Ketik harga kesepakatanmu — di katalog nanti tampil harga itu + fee Rp5.000 yang ditanggung pembeli. Kamu terima penuh.";
 return "Di katalog tampil: <b>"+rp(p+FEE)+"</b> (harga kamu "+rp(p)+" + fee Rp5.000 pembeli). Kamu tetap terima <b>"+rp(p)+"</b> penuh.";
}

function jenisLabel(){
 return apType==="official"
  ?'<span class="chip ink">Official</span>'
  :'<span class="chip ink">Unofficial (merch)</span>';
}

V.ajukan=function(){
 if(!SES||!SL)return V.login();
 var mList=MD.members.filter(function(m){return m.status!=="left"});
 var mSel=mList.length
  ?mList.map(function(m){return '<option value="'+m.member_id+'">'+esc(m.stage_name)+'</option>'}).join("")
  :'<option value="">Memuat member...</option>';
 var eSel=MD.eras.length
  ?MD.eras.map(function(e2){return '<option value="'+e2.era_id+'">'+esc(e2.era_name)+'</option>'}).join("")
  :'<option value="">Memuat era...</option>';
 var oSel=ORGS.map(function(o){return "<option>"+o+"</option>"}).join("");
 var cSel=Object.keys(CL).map(function(k){return '<option value="'+k+'">'+CL[k]+"</option>"}).join("");
 return '<button type="button" class="back" data-go="dash" aria-label="Kembali">'+I.back+'</button>'+
 '<div class="pagehead"><h1>Ajukan titipan</h1><span class="c">sekali di-ACC, tinggal kirim ke gudang</span></div>'+
 '<div class="panel pad" style="max-width:560px;margin:0 auto">'+
 '<label class="drop'+(apPhoto?" has":"")+'" id="apDrop" for="apFileInput">'+I.cam+'<div class="st" style="margin-top:2px">Foto kartu *</div><div class="ss" id="apDropTxt">'+(apFile?esc(apFile.name):'Ketuk untuk memilih foto (jpg/png/webp, otomatis dikompres)')+'</div></label>'+
 '<input type="file" id="apFileInput" accept="image/jpeg,image/png,image/webp" style="position:fixed;left:-9999px;width:1px;height:1px;opacity:0">'+
 '<div class="field"><label class="l">Nama produk *</label><input class="f" id="apName" placeholder="mis. PC Heeseung Weverse POB" autocomplete="off"></div>'+
 '<div class="field"><label class="l">Jenis barang *</label><div class="f" id="apJenis" data-jenis="1" style="display:flex;align-items:center;gap:8px;cursor:pointer"><span id="apJenisVal" style="display:inline-flex;align-items:center">'+jenisLabel()+'</span><span class="ss" style="margin-left:auto">ubah</span></div></div>'+
 '<div class="g2"><div class="field"><label class="l">Member</label><select class="f" id="apM">'+mSel+'</select></div>'+
 '<div class="field"><label class="l">Era</label><select class="f" id="apEra">'+eSel+'</select></div></div>'+
 '<div class="field"><label class="l">Deskripsi*</label><input class="f" id="apVer" placeholder="mis. Weverse POB, Fansign, Lucky Draw" autocomplete="off"></div>'+
 '<div class="g2"><div class="field"><label class="l">Kondisi</label><select class="f" id="apCond">'+cSel+'</select></div>'+
 '<div class="field"><label class="l">Negara rilis</label><select class="f" id="apOrg">'+oSel+'</select></div></div>'+
 '<div class="field" style="margin-bottom:8px"><label class="l">Harga yang ingin kamu terima (Rp) *</label><input class="f" id="apPrice" type="number" inputmode="numeric" placeholder="mis. 85000" autocomplete="off"></div>'+
 '<div class="pink-panel" style="padding:12px 16px;margin:0 0 14px"><div class="ss" id="apCat">'+catText(0)+'</div></div>'+
 '<button type="button" class="btn full" id="doAjuk">Kirim pengajuan</button>'+
 '<p class="fine" style="text-align:center;margin:10px 0 0">Persetujuan Admin biasanya memakan waktu 1–2 hari. Setelah itu, kirim kartu ke gudang dengan kode paket yang muncul di halaman Titipan.</p></div>';
};

function openJenis(start){
 var open=UNOFFICIAL_OPEN;
 var pk=start?"data-startadd":"data-picktype";
 openSheet('<h2 style="margin:2px 0 4px">Pilih jenis barang</h2>'+
 '<div class="ss" style="margin-bottom:6px">'+(open?"Kartu official atau merchandise unofficial.":"Titipan sementara khusus kartu official.")+'</div>'+
 '<div class="opt'+(apType==="official"?" on":"")+'"'+pk+'="official"><span class="box"></span><div style="flex:1"><div class="st">Official</div><div class="ss">Photocard official — album, POB, lucky draw, fansign</div></div></div>'+
 '<div class="opt'+(open&&apType==="unofficial"?" on":"")+(open?"":" dis")+'"'+(open?' '+pk+'="unofficial"':' data-soon="1"')+'><span class="box"></span><div style="flex:1"><div class="st">Unofficial (merch)</div><div class="ss">Fanmade & merchandise</div></div>'+(open?"":'<span class="tag ghosty">Coming soon</span>')+'</div>'+
 '<p class="fine" style="text-align:center;margin:12px 0 0">'+(open?"Pilihan tersimpan di pengajuan ini.":"Unofficial (merch) coming soon — nanti bisa dipilih di sini.")+'</p>');
}
function pickJenis(v){
 apType=v;closeSheet();
 var el=$("apJenisVal");
 if(el)el.innerHTML=jenisLabel();
 toast(v==="official"?"Jenis: Official":"Jenis: Unofficial (merch)");
}

function tfFn(i){
 if(TF==="aktif")return ["pending","approved","in_transit","stored"].indexOf(i.status)>=0;
 if(TF==="laku")return i.status==="sold"||i.status==="settled";
 return true;
}

function card(it){
 var s=ST[it.status],btns="",extra="";
 if(it.status==="pending"){
  extra="diajukan "+it.created;
 }else if(it.status==="approved"){
  extra="disetujui admin - menunggu tayang";
 }else if(it.status==="listed"){
  extra="tayang di katalog";
 }else if(it.status==="awaiting_ship"){
  btns='<button type="button" class="btn sm" data-resi="'+it.id+'">Input resi ke gudang</button>';
  extra="ada yang beli - kirim ke gudang";
 }else if(it.status==="in_transit"){
  btns='';
  extra="resi "+esc(it.resi||"—");
 }else if(it.status==="stored"){
  extra="aman di gudang · tayang di katalog";
 }else if(it.status==="rejected"){
  extra="ditolak admin · diajukan "+it.created;
 }else if(it.status==="sold"){
  btns='';
  extra="laku "+it.soldAt+" · dana sedang diproses";
 }else{
  extra="laku "+it.soldAt+" · cair "+it.settledAt+" via transfer";
 }
 if(["pending","rejected","approved","listed"].indexOf(it.status)>=0)btns+= '<button type="button" class="btn ghost sm" data-edit="'+it.id+'">Edit</button>';
 if(it.status==="pending"||it.status==="rejected"||it.status==="approved"||it.status==="listed")btns+='<button type="button" class="btn ghost sm" data-del="'+it.id+'">Hapus</button>';
 var amt=(it.status==="sold"||it.status==="settled")?'<div class="amt">+'+rp(it.price)+'</div>':"";
 return '<div class="srow"><div class="ith" style="overflow:hidden;padding:0">'+(it.img?'<a href="/storage/'+encodeURI(it.img)+'" target="_blank" rel="noopener"><img src="/storage/'+encodeURI(it.img)+'" alt="foto" style="width:100%;height:100%;object-fit:cover;display:block"></a>':'foto')+'</div><div class="grow">'+
  '<div class="gname">'+esc(it.member)+" · "+esc(it.era)+'</div>'+
  '<div class="mname">'+esc(it.name)+'</div>'+
  '<div class="badges"><span class="tag ghosty">'+CL[it.cond]+'</span><span class="tag ghosty">'+it.org+'</span><span class="tag ghosty">'+(it.type==="official"?"Official":"Unofficial (merch)")+'</span><span class="chip '+s.cls+'">'+s.t+'</span></div>'+
  '<div class="mono">'+it.code+" · "+extra+'</div>'+
  '<div class="bar" style="max-width:240px"><i data-w="'+s.w+'"></i></div></div>'+
  '<div class="rcol"><div class="price">'+rp(it.price)+'</div><div class="mono">katalog '+rp(it.price+FEE)+'</div>'+amt+'<div style="height:2px"></div>'+btns+'</div></div>';
}

V.titipan=function(){
 if(!SES||!SL)return V.login();
 var list=SL.items.filter(tfFn);
 var emptyTxt=SL.items.length?"Tidak ada yang cocok di filter ini.":"Belum ada yang dititip. Numpung koleksi numpuk?";
 var cards=list.map(card).join("")||'<div class="panel"><div class="empty">'+emptyTxt+'<div style="height:12px"></div><button type="button" class="btn" data-go="ajukan">Titipkan kartu</button></div></div>';
 return '<div class="pagehead"><h1>Titipanku</h1><span class="c">'+list.length+' dari '+SL.items.length+' barang</span></div>'+
 '<div class="seg" style="max-width:340px;margin-bottom:10px">'+
  '<button type="button" class="'+(TF==="all"?"on":"")+'" data-tf="all">Semua</button>'+
  '<button type="button" class="'+(TF==="aktif"?"on":"")+'" data-tf="aktif">Aktif</button>'+
  '<button type="button" class="'+(TF==="laku"?"on":"")+'" data-tf="laku">Laku</button></div>'+
 cards;
};

V.uang=function(){
 if(!SES||!SL)return V.login();
 var sold=byStatus("sold"),sett=byStatus("settled");
 var rows=sold.concat(sett).map(function(it){
  return '<div class="srow"><div class="ith" style="overflow:hidden;padding:0">'+(it.img?'<a href="/storage/'+encodeURI(it.img)+'" target="_blank" rel="noopener"><img src="/storage/'+encodeURI(it.img)+'" alt="foto" style="width:100%;height:100%;object-fit:cover;display:block"></a>':'foto')+'</div><div class="grow">'+
  '<div class="gname">'+esc(it.member)+" · "+esc(it.era)+'</div><div class="mname">'+esc(it.name)+'</div>'+
  '<div class="badges"><span class="chip '+(it.status==="settled"?"ok":"ink")+'">'+(it.status==="settled"?"Dana cair":"Menunggu pencairan")+'</span></div>'+
  '<div class="mono">'+it.code+" · laku "+it.soldAt+(it.status==="settled"?" · cair "+it.settledAt:"")+'</div></div>'+
  '<div class="rcol"><div class="amt">+'+rp(it.price)+'</div><div class="mono">kesepakatan penuh</div></div></div>';
 }).join("")||'<div class="panel"><div class="empty">Belum ada yang terjual. Kartu yang ada di gudang sedang tayang di katalog.</div></div>';
 var rek=SL.bank?
  ('<div class="kv"><span>Bank / e-wallet</span><b>'+esc(SL.bank)+'</b></div>'+
   '<div class="kv"><span>No. rekening</span><b class="mono" style="font-size:12px">'+esc(SL.bank_no)+'</b></div>'+
   '<div class="kv"><span>Akun</span><b>@'+esc(SES.username)+'</b></div>'):
  '<p class="fine" style="margin:0">Rekening belum diatur. <button type="button" class="btn link" data-go="profil">Atur sekarang</button> agar dana dapat dicairkan.</p>';
 return '<div class="pagehead"><h1>Uang saya</h1><span class="c">hasil titipan yang sudah terjual</span></div>'+
 '<div class="panel pad" style="margin-bottom:12px"><h2>Total pendapatan</h2><div class="bignum">'+rp(earned())+'</div>'+
  '<div class="kv"><span>Menunggu proses pencairan</span><b>'+rp(sumOf(sold))+'</b></div>'+
  '<div class="kv"><span>Sudah cair</span><b>'+rp(sumOf(sett))+'</b></div>'+
  '<p class="fine" style="margin-bottom:0">Nominal = harga kesepakatanmu penuh, tanpa potongan. Fee Rp5.000 per barang ditanggung pembeli.</p></div>'+
 '<div class="panel pad" style="margin-bottom:12px"><h2>Rekening pencairan</h2>'+rek+'</div>'+
 '<div class="pink-panel" style="margin-bottom:14px"><h2 style="margin:0 0 8px">Kapan dananya cair?</h2><div class="steps">'+
  '<div class="step"><span class="sdot on"></span><div><div class="st">Barang laku</div><div class="ss">Pembeli bayar, barang dikirim dari gudang.</div></div></div>'+
  '<div class="step"><span class="sdot on"></span><div><div class="st">Dana diproses</div><div class="ss">Maks 2 hari kerja setelah laku.</div></div></div>'+
  '<div class="step"><span class="sdot"></span><div><div class="st">Transfer ke rekening</div><div class="ss">Dicairkan via transfer ke rekening terdaftar, penuh sesuai kesepakatan.</div></div></div></div></div>'+
 '<h2>Rincian per barang</h2>'+rows+
 '<p class="fine" style="margin:12px 2px">Semua pencairan dikirim via transfer ke rekening terdaftar, maks 2 hari kerja setelah barang laku.</p>'+
 (sold.length?'<a class="btn wabtn full" href="'+WA+'?text='+encodeURIComponent('Halo Admin, saya @'+SES.username+' mau ajukan pencairan dana untuk '+sold.length+' barang ('+sold.map(function(it){return it.code}).join(", ")+'), total '+rp(sumOf(sold))+'. Rekening: '+(SL.bank?SL.bank+' '+SL.bank_no:'belum diatur')+'. Terima kasih.')+'" target="_blank" rel="noopener">'+I.wa+'Ajukan pencairan ('+rp(sumOf(sold))+')</a><div style="height:8px"></div>':'')+
 '<a class="btn ghost full" href="'+WA+'" target="_blank" rel="noopener">Tanya Admin soal pencairan</a>';
};

V.profil=function(){
 if(!SES||!SL)return V.login();
 var bSel='<option value="">Pilih dulu</option>'+BANKS.map(function(b){return '<option'+(SL.bank===b?' selected="selected"':"")+'>'+b+'</option>'}).join("");
 return '<div class="pagehead"><h1>Profil</h1><span class="c"></span></div>'+
 '<div class="panel pad" style="margin-bottom:12px;display:flex;align-items:center;gap:13px">'+avWrap(SES.username,avInitial(),"")+
 '<div class="grow"><div class="st">@'+esc(SES.username)+'</div><div class="ss">'+(SES.full_name?esc(SES.full_name)+" · ":"")+SL.items.length+' titipan</div></div><span class="verbadge">peran: buyer + seller</span></div>'+
 '<div class="panel pad" style="margin-bottom:12px"><h2>Rekening pencairan</h2>'+
 '<div class="g2"><div class="field"><label class="l">Bank / e-wallet</label><select class="f" id="prBank">'+bSel+'</select></div>'+
 '<div class="field"><label class="l">No. rekening</label><input class="f" id="prNo" inputmode="numeric" value="'+esc(SL.bank_no)+'" placeholder="mis. 1234567890" autocomplete="off"></div></div>'+
 '<button type="button" class="btn full" id="doSaveRek">Simpan rekening</button>'+
 '<p class="fine" style="margin:10px 0 0;text-align:center">Hanya digunakan untuk transfer hasil titipan dan tidak pernah ditampilkan ke siapa pun.</p></div>'+
 '<div class="pink-panel" style="margin-bottom:14px"><h2 style="margin:0 0 6px">Good to know</h2>'+
 '<div class="ss" style="margin-bottom:6px"><b>Satu akun, dua peran.</b> Ini akun yang sama dengan yang kamu pakai belanja di halaman buyer — seller hanya peran tambahan.</div>'+
 '<div class="ss" style="margin-bottom:6px"><b>Anonim ke pembeli.</b> Username, bank, dan rekeningmu hanya dipakai internal — di katalog barangmu tayang sebagai konsinyasi LIL POCAS.</div>'+
 '<div class="ss"><b>Pencairan otomatis ke sini.</b> Dana titipan yang laku ditransfer ke rekening terdaftar, penuh sesuai harga kesepakatan.</div></div>'+
 '<div class="rowbtns"><button type="button" class="btn ghost" data-logout="1">Keluar dari akun</button><a class="btn wabtn" href="'+WA+'" target="_blank">'+I.wa+'Tanya Admin</a></div>'+
 '<div class="hand" style="text-align:center;margin-top:6px">data identitas & rekening tersimpan di browser ini</div>';
};

/* ===== FOTO PROFIL ===== */
function avKey(u){return "pc_avatar_"+u}
function avGet(u){var v=lsGet(avKey(u));return (v&&/^data:image\/(jpeg|png|webp);base64,/.test(v))?v:""}
function avInitial(){return esc(SES.username.charAt(0).toUpperCase())}
function avCoin(u,fallback,style){
 var a=avGet(u);
 return '<div class="coin" style="'+(style||"")+(a?";padding:0;overflow:hidden":"")+'">'+
  (a?'<img src="'+a+'" alt="" style="width:100%;height:100%;border-radius:50%;object-fit:cover;display:block">':fallback)+'</div>';
}
function avWrap(u,fallback,style){
 return '<button type="button" data-avatar title="Ganti foto profil" aria-label="Ganti foto profil" style="position:relative;flex:none;border:0;background:none;padding:0;margin:0;cursor:pointer;color:inherit;font:inherit">'+avCoin(u,fallback,style)+
  '<span style="position:absolute;right:-2px;bottom:-2px;width:20px;height:20px;border-radius:50%;background:var(--ink);color:#fff;border:2px solid #fff;display:grid;place-items:center"><svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg></span></button>';
}
function openAvatarSheet(){
 if(!SES)return;
 var has=!!avGet(SES.username);
 openSheet(
  '<div style="font-weight:800;font-size:19px;margin-bottom:4px">Foto profil</div>'+
  '<div class="ss" style="margin-bottom:14px">Satu foto untuk akun buyer dan seller kamu.</div>'+
  '<div style="display:flex;justify-content:center;margin-bottom:16px">'+avCoin(SES.username,avInitial(),"width:96px;height:96px;font-size:34px")+'</div>'+
  '<input type="file" id="avFile" accept="image/*" style="display:none">'+
  '<button type="button" class="btn full" data-avpick style="margin-bottom:8px">'+(has?"Ganti foto":"Pilih foto")+'</button>'+
  (has?'<button type="button" class="btn ghost full" data-avdel style="margin-bottom:8px">Hapus foto</button>':'')+
  '<p class="fine" style="text-align:center;margin:4px 0 12px">JPG, PNG, atau WebP. Otomatis dipotong persegi.</p>'+
  '<button type="button" class="btn ghost full" data-sheet-close>Tutup</button>');
}
function avProcess(file,done){
 if(!file)return;
 if(!/^image\//.test(file.type)){toast("Pilih file gambar");return}
 if(file.size>10*1024*1024){toast("Ukuran foto terlalu besar, maksimal 10 MB");return}
 var fr=new FileReader();
 fr.onerror=function(){toast("Foto gagal dibaca, silakan coba lagi")};
 fr.onload=function(){
  var img=new Image();
  img.onerror=function(){toast("Foto tidak dapat dibuka, silakan coba file lain")};
  img.onload=function(){
   var S=256,c=document.createElement("canvas"),w=img.naturalWidth,h=img.naturalHeight,m=Math.min(w,h),x;
   c.width=c.height=S;x=c.getContext("2d");
   x.fillStyle="#fff";x.fillRect(0,0,S,S);
   x.drawImage(img,(w-m)/2,(h-m)/2,m,m,0,0,S,S);
   done(c.toDataURL("image/jpeg",.85));
  };
  img.src=fr.result;
 };
 fr.readAsDataURL(file);
}
function avSave(dataUrl){lsSet(avKey(SES.username),dataUrl);closeSheet();softRender();toast("Foto profil diperbarui")}
function avDelete(){lsDel(avKey(SES.username));closeSheet();softRender();toast("Foto profil dihapus")}

/* ===== SHEET: INPUT RESI INBOUND ===== */
function openResi(id){
 var it=cFind(id);if(!it)return;
 openSheet('<h2 style="margin:2px 0 4px">Kirim ke gudang</h2>'+
 '<div class="ss" style="margin-bottom:10px">'+esc(it.name)+' — '+esc(it.member)+' · '+esc(it.era)+'</div>'+
 '<div class="panel pad" style="box-shadow:none;background:var(--bg2);margin-bottom:12px">'+
 '<div class="kv"><span>Kode paket</span><b class="mono" style="font-size:12px">'+it.code+'</b></div>'+
 '<div style="margin:8px auto;max-width:220px"><svg id="rsBar"></svg></div>'+
 '<div class="kv"><span>Tujuan</span><b>Gudang LIL POCAS</b></div>'+
 '<div class="kv"><span>Alamat</span><b>Jl. Kenanga No. 21, Medan 20155</b></div>'+
 '<div class="kv"><span>Cantumkan juga</span><b>@'+esc(SES.username)+'</b></div></div>'+
 '<div class="field"><label class="l">No. resi pengiriman *</label><input class="f" id="rsInput" placeholder="mis. JX0031192445" value="'+esc(it.resi||"")+'" autocomplete="off"></div>'+
 '<p class="fine">Sleeve + toploader dulu sebelum dibungkus. Tulis kode paket di kertas, masukin ke paket bareng kartunya.</p>'+
 '<button type="button" class="btn full" id="doResi" data-id="'+it.id+'">'+(it.resi?"Perbarui resi":"Catat resi")+'</button>');
 try{if(window.JsBarcode)JsBarcode("#rsBar",it.code,{height:40,width:1.6,fontSize:0,margin:0,lineColor:"#4A4A4A",background:"#FFFFFF"})}catch(e){}
 setTimeout(function(){var el=$("rsInput");if(el)el.focus()},80);
}

/* ===== AKSI & KOMPRESI FOTO MOBILE ===== */
function compressCardPhoto(file,cb){
 var url=URL.createObjectURL(file);
 var img=new Image();
 img.onload=function(){
  URL.revokeObjectURL(url);
  var maxDim=1280,w=img.naturalWidth,h=img.naturalHeight;
  if(w<=maxDim&&h<=maxDim&&file.size<=1.5*1024*1024){cb(file);return}
  var ratio=Math.min(maxDim/w,maxDim/h,1);
  var cw=Math.round(w*ratio),ch=Math.round(h*ratio);
  var c=document.createElement("canvas");
  c.width=cw;c.height=ch;
  var ctx=c.getContext("2d");
  ctx.fillStyle="#ffffff";ctx.fillRect(0,0,cw,ch);
  ctx.drawImage(img,0,0,cw,ch);
  c.toBlob(function(blob){
   if(!blob){cb(file);return}
   var outName=(file.name||"card").replace(/\.[^.]+$/,"")+".jpg";
   try{cb(new File([blob],outName,{type:"image/jpeg"}))}
   catch(e){blob.name=outName;cb(blob)}
  },"image/jpeg",0.82);
 };
 img.onerror=function(){URL.revokeObjectURL(url);cb(file)};
 img.src=url;
}
function handleApFile(f){
 if(!f)return;
 if(!/^image\//.test(f.type)){toast("Pilih file gambar (JPG/PNG/WebP)");return}
 toast("Memproses foto...");
 compressCardPhoto(f,function(finalFile){
  if(finalFile.size>5*1024*1024){toast("Ukuran foto terlalu besar, maksimal 5 MB");return}
  apFile=finalFile;apPhoto=true;
  var d=$("apDrop");
  if(d){d.classList.add("has");d.classList.remove("err")}
  var q=$("apDropTxt");
  if(q)q.textContent=finalFile.name+" ("+Math.max(1,Math.round(finalFile.size/1024))+" KB)";
  toast("Foto siap diupload");
 });
}
function loginAs(f){
 SES={username:f.username,full_name:f.full_name||"",city:f.city||""};
 sesSet(SES);
 slLoad();
 toast("Masuk sebagai "+f.username+" — peran seller aktif");
 go("dash");
}
function doLogin(){
 var u=($("lgUser").value||"").trim(),p=$("lgPass").value;
 if(!u){$("lgUser").classList.add("err");toast("Isi username terlebih dahulu");return}
 $("lgUser").classList.remove("err");
 var f=findUser(u);
 if(!f){toast("Username belum terdaftar — daftar terlebih dahulu di halaman buyer");return}
 if(f.pass!==p){$("lgPass").classList.add("err");toast("Password salah");return}
 $("lgPass").classList.remove("err");
 loginAs(f);
}
function doDemoLogin(){
 var f=findUser("rin_enha");
 if(!f){
  var ul=loadUsers();
  f={username:"rin_enha",email:"rin@demo.id",pass:"demo123",full_name:"Rin Demo",city:"Medan"};
  ul.push(f);lsSet("pc_users",JSON.stringify(ul));
 }
 loginAs(f);
}
function doLogout(){
 sesSet(null);SES=null;SL=null;TF="all";apPhoto=false;apType="official";
 fetch("/api/logout",{method:"POST",headers:{"Accept":"application/json"}}).catch(function(){}).then(function(){kickToBuyer("Kamu sudah keluar. Sampai jumpa!")});
}
function buildFD(o){var fd=new FormData();Object.keys(o).forEach(function(k){fd.append(k,o[k]==null?"":o[k])});if(apFile)fd.append("photo",apFile,apFile.name||"photo.jpg");return fd}
function doAjuk(){
 var name=$("apName").value.trim(),ver=$("apVer").value.trim(),price=parseInt($("apPrice").value,10)||0,bad=false;
 var mId=parseInt($("apM").value,10),eraId=parseInt($("apEra").value,10);
 [["apName",name],["apVer",ver]].forEach(function(p){var el=$(p[0]);if(!p[1]){el.classList.add("err");bad=true}else el.classList.remove("err")});
 if(!mId){$("apM").classList.add("err");bad=true}else $("apM").classList.remove("err");
 if(!eraId){$("apEra").classList.add("err");bad=true}else $("apEra").classList.remove("err");
 if(!(price>0)){$("apPrice").classList.add("err");bad=true}else $("apPrice").classList.remove("err");
 if(!apPhoto||!apFile){$("apDrop").classList.add("err");bad=true}else $("apDrop").classList.remove("err");
 if(bad){toast("Masih ada kolom yang belum diisi");return}
 var cat=1;
 MD.categories.forEach(function(c){if(c.category_name==="Photocard")cat=c.category_id});
 var btn=$("doAjuk");btn.disabled=true;
 fetch("/api/seller/consignments",{method:"POST",headers:{"Accept":"application/json"},
  body:buildFD({product_name:name,member_id:mId,era_id:eraId,category_id:cat,
   type:(UNOFFICIAL_OPEN?apType:"official"),origin_country:$("apOrg").value,condition_grade:$("apCond").value,agreed_price:price,description:ver})
 }).then(function(r){return r.json().then(function(j){return {ok:r.ok,j:j}})}).then(function(x){
  btn.disabled=false;
  if(!x.ok){toast(x.j.message||"Pengajuan gagal, periksa kembali isian");return}
  apPhoto=false;apType="official";apFile=null;
  clearDraft();
  toast("Pengajuan terkirim — menunggu persetujuan admin");
  loadItems(function(){go("titipan")});
 }).catch(function(){btn.disabled=false;toast("Gagal terhubung ke server")});
}
function doResi(id){
 var it=cFind(id);if(!it)return;
 var r=($("rsInput").value||"").trim();
 if(r.length<5){$("rsInput").classList.add("err");toast("Nomor resi sepertinya belum lengkap");return}
 SL.resi=SL.resi||{};
 if(it.status!=="awaiting_ship"){
  SL.resi[id]=r;slSave();closeSheet();
  toast("Resi diperbarui");
  loadItems(function(){softRender()});
  return;
 }
 var btn=$("doResi");btn.disabled=true;
 fetch("/api/seller/consignments/"+id+"/ship",{method:"POST",headers:{"Accept":"application/json"}})
 .then(function(res){return res.json().then(function(j){return {ok:res.ok,j:j}})})
 .then(function(x){
  btn.disabled=false;
  if(!x.ok){toast(x.j.message||"Gagal menandai terkirim");return}
  SL.resi[id]=r;slSave();closeSheet();
  toast("Resi tercatat — barang dalam perjalanan ke gudang");
  loadItems(function(){softRender()});
 }).catch(function(){btn.disabled=false;toast("Gagal terhubung ke server")});
}
function doCancel(id){
 SL.items=SL.items.filter(function(i){return i.id!==id});
 slSave();toast("Pengajuan ditarik");softRender();
}
function simNext(id){
 var it=cFind(id);if(!it)return;
 if(it.status==="pending"){it.status="approved";it.approvedAt=today();toast("Disetujui admin — siap dikirim ke gudang")}
 else if(it.status==="in_transit"){it.status="stored";it.storedAt=today();toast("Gudang menerima barang dan lolos pengecekan — kartu tayang di katalog")}
 else if(it.status==="stored"){it.status="sold";it.soldAt=today();toast("Barang terjual! Dana sedang diproses untuk dicairkan")}
 else if(it.status==="sold"){it.status="settled";it.settledAt=today();toast("Transfer terkirim ke rekening terdaftar")}
 slSave();softRender();
}
function doSaveRek(){
 var b=$("prBank").value,no=($("prNo").value||"").trim();
 if((b&&!no)||(!b&&no)){toast("Bank dan no. rekening harus diisi bersamaan");return}
 SL.bank=b;SL.bank_no=no;slSave();
 toast(b?"Rekening tersimpan":"Rekening dikosongkan");softRender();
}

/* ===== EDIT & HAPUS TITIPAN ===== */
function openEdit(id){
 var it=cFind(id);if(!it)return;
 var mSel=MD.members.map(function(m){return '<option value="'+m.member_id+'"'+(m.stage_name===it.member?' selected="selected"':'')+'>'+esc(m.stage_name)+'</option>'}).join("");
 var eSel=MD.eras.map(function(e2){return '<option value="'+e2.era_id+'"'+(e2.era_name===it.era?' selected="selected"':'')+'>'+esc(e2.era_name)+'</option>'}).join("");
 var oSel=ORGS.map(function(o){return '<option'+(o===it.org?' selected="selected"':'')+'>'+o+'</option>'}).join("");
 var cSel=Object.keys(CL).map(function(k){return '<option value="'+k+'"'+(k===it.cond?' selected="selected"':'')+'>'+CL[k]+'</option>'}).join("");
 openSheet('<h2 style="margin:2px 0 4px">Edit titipan</h2>'+
 '<div class="ss" style="margin-bottom:10px">'+esc(it.code)+'</div>'+
 '<div class="field"><label class="l">Nama produk *</label><input class="f" id="edName" value="'+esc(it.name)+'" autocomplete="off"></div>'+
 '<div class="g2"><div class="field"><label class="l">Member</label><select class="f" id="edM">'+mSel+'</select></div>'+
 '<div class="field"><label class="l">Era</label><select class="f" id="edEra">'+eSel+'</select></div></div>'+
 '<div class="field"><label class="l">Deskripsi*</label><input class="f" id="edVer" value="'+esc(it.ver)+'" autocomplete="off"></div>'+
 '<div class="g2"><div class="field"><label class="l">Kondisi</label><select class="f" id="edCond">'+cSel+'</select></div>'+
 '<div class="field"><label class="l">Negara rilis</label><select class="f" id="edOrg">'+oSel+'</select></div></div>'+
 '<div class="field"><label class="l">Harga yang ingin kamu terima (Rp) *</label><input class="f" id="edPrice" type="number" inputmode="numeric" value="'+it.price+'" autocomplete="off"></div>'+
 '<div class="field"><label class="l">Ganti foto (boleh dikosongkan)</label><input class="f" id="edPhoto" type="file" accept="image/jpeg,image/png,image/webp"></div>'+
 '<button type="button" class="btn full" data-doedit="'+it.id+'">Simpan perubahan</button>'+
 '<button type="button" class="btn ghost full" data-sheet-close style="margin-top:8px">Batal</button>');
}
function doEdit(id){
 var it=cFind(id);if(!it)return;
 var name=$("edName").value.trim(),ver=$("edVer").value.trim(),price=parseInt($("edPrice").value,10)||0,bad=false;
 [["edName",name],["edVer",ver]].forEach(function(p){var el=$(p[0]);if(!p[1]){el.classList.add("err");bad=true}else el.classList.remove("err")});
 if(!(price>0)){$("edPrice").classList.add("err");bad=true}else $("edPrice").classList.remove("err");
 if(bad){toast("Masih ada kolom yang belum diisi");return}
 var f=$("edPhoto").files&&$("edPhoto").files[0];
 if(f&&f.size>5*1024*1024){toast("Ukuran foto terlalu besar, maksimal 5 MB");return}
 var cat=1;
 MD.categories.forEach(function(c){if(c.category_name==="Photocard")cat=c.category_id});
 var fd=new FormData();
 fd.append("_method","PUT");
 fd.append("product_name",name);
 fd.append("member_id",$("edM").value);
 fd.append("era_id",$("edEra").value);
 fd.append("category_id",cat);
 fd.append("type",it.type);
 fd.append("origin_country",$("edOrg").value);
 fd.append("condition_grade",$("edCond").value);
 fd.append("agreed_price",price);
 fd.append("description",ver);
 if(f)fd.append("photo",f);
 fetch("/api/seller/consignments/"+id,{method:"POST",headers:{"Accept":"application/json"},body:fd})
 .then(function(r){return r.json().then(function(j){return {ok:r.ok,j:j}})})
 .then(function(x){
  if(!x.ok){toast(x.j.message||"Gagal menyimpan, periksa kembali isian");return}
  closeSheet();toast("Titipan diperbarui");
  loadItems(function(){softRender()});
 }).catch(function(){toast("Gagal terhubung ke server")});
}
function openDel(id){
 var it=cFind(id);if(!it)return;
 openSheet('<h2 style="margin:2px 0 4px">Hapus titipan?</h2>'+
 '<div class="ss" style="margin-bottom:12px">'+esc(it.name)+' akan dihapus permanen.</div>'+
 '<button type="button" class="btn full" data-dodel="'+it.id+'">Ya, hapus</button>'+
 '<button type="button" class="btn ghost full" data-sheet-close style="margin-top:8px">Batal</button>');
}
function doDel(id){
 fetch("/api/seller/consignments/"+id,{method:"DELETE",headers:{"Accept":"application/json"}})
 .then(function(r){return r.json().then(function(j){return {ok:r.ok,j:j}})})
 .then(function(x){
  if(!x.ok){closeSheet();toast(x.j.message||"Gagal menghapus");return}
  closeSheet();toast("Titipan dihapus");
  loadItems(function(){softRender()});
 }).catch(function(){toast("Gagal terhubung ke server")});
}

/* ===== EVENT WIRING ===== */
document.addEventListener("click",function(e){
 var t=e.target,a;
 while(t&&t!==document.documentElement){
  if(t.nodeType===1){
   if((a=t.getAttribute("data-go"))){go(a);return}
   if(t.hasAttribute("data-logout")){doLogout();return}
   if(t.hasAttribute("data-sheet-close")){closeSheet();return}
   if(t.hasAttribute("data-avatar")){openAvatarSheet();return}
   if(t.hasAttribute("data-avpick")){var af=$("avFile");if(af)af.click();return}
   if(t.hasAttribute("data-avdel")){avDelete();return}
   if(t.hasAttribute("data-jenis")){openJenis();return}
   if((a=t.getAttribute("data-picktype"))){pickJenis(a);return}
   if((a=t.getAttribute("data-startadd"))){apType=a;closeSheet();cur="ajukan";render();window.scrollTo(0,0);return}
   if(t.hasAttribute("data-soon")){toast("Unofficial (merch) segera hadir");return}
   if((a=t.getAttribute("data-tf"))){TF=a;softRender();return}
   if((a=t.getAttribute("data-resi"))){openResi(parseInt(a,10));return}
   if((a=t.getAttribute("data-edit"))){openEdit(parseInt(a,10));return}
   if((a=t.getAttribute("data-del"))){openDel(parseInt(a,10));return}
   if((a=t.getAttribute("data-doedit"))){doEdit(parseInt(a,10));return}
   if((a=t.getAttribute("data-dodel"))){doDel(parseInt(a,10));return}
   if((a=t.getAttribute("data-sim"))){simNext(parseInt(a,10));return}
   if((a=t.getAttribute("data-cancel"))){doCancel(parseInt(a,10));return}
   if(t.id==="doLogin"){doLogin();return}
   if(t.id==="doDemoLogin"){doDemoLogin();return}
   if(t.id==="doAjuk"){doAjuk();return}
   if(t.id==="doResi"){doResi(parseInt(t.getAttribute("data-id"),10));return}
   if(t.id==="doSaveRek"){doSaveRek();return}
  }
  t=t.parentNode;
 }
});
$("sheet").addEventListener("click",function(e){if(e.target===this)closeSheet()});
document.addEventListener("change",function(e){
 if(e.target&&e.target.id==="avFile"){var f=e.target.files&&e.target.files[0];e.target.value="";avProcess(f,avSave)}
 if(e.target&&e.target.id==="apFileInput"){var f2=e.target.files&&e.target.files[0];handleApFile(f2)}
 if(cur==="ajukan")saveDraft();
});
document.addEventListener("input",function(e){
 if(e.target&&e.target.id==="apPrice"){
  var p=parseInt(e.target.value,10)||0,el=$("apCat");
  if(el)el.innerHTML=catText(p);
 }
 if(cur==="ajukan")saveDraft();
});

/* ===== BOOT ===== */
app=$("app");hdr=$("hdr");tabbar=$("tabbar");
hdr.style.cssText="position:sticky;top:0;z-index:40";
loadUsers();
sesLoad();
if(gate()){
 loadMaster();
 slLoad(function(){softRender()});
 cur="dash";
}
render();