/* Supabase data layer: replaces localStorage. Loaded AFTER the main script so these functions take over. */
const sb=supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true}});
const toEmail=u=>String(u).trim().toLowerCase().replace(/[^a-z0-9._-]/g,'')+'@ranaflexhouse.app';
let szId={},szName={},ftId={},ftName={};
async function fetchAll(t,sel,ord='created_at'){let o=[],f=0;for(;;){const{data,error}=await sb.from(t).select(sel).order(ord,{ascending:true}).order('id').range(f,f+999);if(error)throw error;o=o.concat(data);if(data.length<1000)return o;f+=1000}}
const logText=l=>{const e={clients:'client',ctp_stock:'CTP stock',flex_stock:'Flex stock',bill_entries:'bill',bill_items:'bill row',payments:'payment',weekly_bills:'weekly bill',staff:'staff',salaries:'salary',business_bills:'business bill',business_settings:'settings',profiles:'user',ctp_sizes:'CTP size',flex_types:'Flex type'}[l.entity]||l.entity||'',d=l.details||{},n=d.name||d.invoice_no||d.entry_no||(d.amount!=null?'Rs. '+d.amount:'')||'';
 if(l.action=='login')return'Logged in';if(l.action=='logout')return'Logged out';return({insert:'Added',update:'Updated',delete:'Deleted'}[l.action]||l.action)+' '+e+(n?': '+n:'')};
async function loadAll(){
 const[cs,sz,ft,st,fx,bi,pa,wb,bs,us,lg,sf,sl,bb]=await Promise.all([fetchAll('clients','*'),fetchAll('ctp_sizes','*','sort_order'),fetchAll('flex_types','*','sort_order'),fetchAll('ctp_stock','*'),fetchAll('flex_stock','*'),fetchAll('bill_items','*'),fetchAll('payments','*'),fetchAll('weekly_bills','*'),sb.from('business_settings').select('id,business_name,owner_name,mobile,ptcl,address,note,logo,logo_ar').eq('id',1).maybeSingle(),fetchAll('profiles','*'),sb.from('activity_logs').select('*').order('created_at',{ascending:false}).limit(300),fetchAll('staff','*'),fetchAll('salaries','*'),fetchAll('business_bills','*')]);
 szId={};szName={};ftId={};ftName={};sz.forEach(s=>{szId[s.size]=s.id;szName[s.id]=s.size});ft.forEach(t=>{ftId[t.name]=t.id;ftName[t.id]=t.name});
 if(bs.error)throw bs.error;const b=bs.data||{};
 db={sz2:1,clients:cs.map(c=>({id:c.id,name:c.name,biz:c.business_name||'',phone:c.phone||'',addr:c.address||'',open:+c.opening_balance,cat:c.category})),
  sizes:sz.map(s=>s.size),
  stock:st.map(x=>({id:x.id,date:x.stock_date,size:szName[x.size_id],sup:x.supplier,qty:x.qty,note:x.notes||''})),
  flex:fx.map(x=>({id:x.id,date:x.stock_date,sup:x.supplier,roll:x.roll_id||'',w:+x.width,l:+x.length,n:x.rolls,sqft:+x.total_sqft,ftype:ftName[x.flex_type_id]})),
  tx:bi.map(x=>({id:x.id,eid:x.entry_id,date:x.item_date,cid:x.client_id,cat:x.category,size:szName[x.ctp_size_id],ftype:ftName[x.flex_type_id],w:+x.width,l:+x.length,qty:x.qty,rate:+x.rate,note:x.notes||''})),
  pay:pa.map(x=>({id:x.id,cid:x.client_id,date:x.pay_date,amt:+x.amount,fw:x.week_key||'',method:x.method,note:x.notes||''})),
  wb:wb.map(x=>({id:x.id,cid:x.client_id,y:x.year,m:x.month-1,w:x.week,n:x.invoice_no,prev:+x.previous_balance,sub:+x.subtotal,pay:+x.payments_received,out:+x.outstanding,ts:x.last_sent_at})),
  staff:sf.map(x=>({id:x.id,name:x.name,role:x.role_title||'Staff',salary:+x.salary})),sal:sl.map(x=>({id:x.id,sid:x.staff_id,month:x.month,amt:+x.amount,status:x.status,date:x.paid_date||''})),bills:bb.map(x=>({id:x.id,type:x.bill_type,month:x.month,amt:+x.amount,status:x.status,date:x.bill_date||'',note:x.notes||''})),
  users:us.error?[]:(us.data||us).map(u=>({id:u.id,name:u.name,username:u.username,role:u.role,on:u.active?1:0})),
  log:((lg.data)||[]).slice().reverse().map(l=>({t:l.created_at,u:(l.user_email||'').split('@')[0]||'-',m:logText(l)})),
  biz:b.business_name||'Flex & CTP House',bizOwner:b.owner_name||'',bizPhone:b.mobile||'',bizPtcl:b.ptcl||'',bizAddr:b.address||'',bizNote:b.note||'',logo:b.logo||'',logoAR:b.logo_ar||0};
 $('#lt').textContent=db.biz}
function logAct(){} /* activity is now recorded server-side by database triggers (tamper-proof) */
const loginBad=m=>{$('#lerr').textContent=m;const b=$('#lbox');b.classList.remove('shake');void b.offsetWidth;b.classList.add('shake')};
async function enterApp(user){
 const{data:pr,error}=await sb.from('profiles').select('id,name,username,role,active').eq('id',user.id).maybeSingle();
 if(error||!pr||!pr.active){await sb.auth.signOut();return loginBad(error?'Cannot load your account. Try again.':'This account is disabled or waiting for owner approval')}
 await loadAll();sess={id:pr.id,name:pr.name,username:pr.username,role:pr.role};
 $('#lerr').textContent='';$('#lp').value='';$('#login').style.display='none';$('#who').textContent=sess.name+' · '+sess.role;go('Dashboard')}
let loginBusy=false;
async function doLogin(){const u=$('#lu').value.trim(),p=$('#lp').value;if(loginBusy)return;if(!u||!p)return loginBad('Enter username and password');
 loginBusy=true;$('#lerr').textContent='Signing in…';
 try{const{data,error}=await sb.auth.signInWithPassword({email:toEmail(u),password:p});
  if(error)return loginBad(/network|fetch/i.test(error.message)?'Cannot connect. Check your internet.':'Wrong username or password');
  await enterApp(data.user);sb.rpc('log_activity',{p_action:'login'}).then(()=>{})}
 catch(e){loginBad('Cannot connect. Check your internet and try again.')}finally{loginBusy=false}}
async function logout(){try{await sb.rpc('log_activity',{p_action:'logout'})}catch(e){}await sb.auth.signOut();sess=null;unlocked=null;db=emptyDb();closeM();$('#lu').value='';$('#lp').value='';$('#lerr').textContent='';$('#login').style.display='flex'}
/* owner "secret password": verified inside the database (hashed), never in this file */
async function pwOk(){const{data}=await sb.rpc('verify_owner_secret',{p_secret:$('#pw').value});if(data!==true){toast('Wrong password',1);$('#pw').value='';return}const f=pwFn;pwFn=null;closeM();f&&f()}
async function authOk(){const p=$('#ap').value,bad=m=>{$('#aerr').textContent=m;const b=document.querySelector('#ov .md');b.classList.remove('shake');void b.offsetWidth;b.classList.add('shake');$('#ap').value=''};
 if(!sess||sess.role!='owner')return bad('Only the owner can open this page');
 const{data}=await sb.rpc('verify_owner_secret',{p_secret:p});if(data!==true)return bad('Wrong password');
 unlocked=cur;closeM();PAGES[cur]();window.scrollTo(0,0)}
/* keep the user signed in across refreshes */
(async()=>{$('#lt').textContent='Flex & CTP House';try{const{data:{session}}=await sb.auth.getSession();if(session){$('#lerr').textContent='Restoring your session…';await enterApp(session.user)}}catch(e){loginBad('Cannot connect. Check your internet.')}})();

/* ===================== WRITES (Part 2) ===================== */
const errMsg=e=>{const m=(e&&e.message)||'';if(e&&e.code=='23503')return'This record is linked to bills or payments, so it cannot be deleted. Financial history is protected.';if(/row-level security|permission denied|not allowed/i.test(m))return'You do not have permission to do this';if(/Failed to fetch|NetworkError|network/i.test(m))return'Network problem. Check your internet and try again.';if(/JWT|session/i.test(m))return'Session expired. Please sign in again.';return m||'Something went wrong'};
let busyW=false;
async function guard(fn){if(busyW)return;busyW=true;try{await fn()}catch(e){toast(errMsg(e),1)}finally{busyW=false}}
let billKey=crypto.randomUUID(),payKeyV=crypto.randomUUID();

/* Bill Entry: one atomic database call (checks stock, saves rows, all-or-nothing). Double-submit safe. */
async function saveAll(){if(!canW())return;const b=$('#sv');if(b.disabled)return;if(!selC)return toast('Select a client',1);
 const bad=rows.find(r=>!(r.qty>0)||!(r.rate>0)||(r.cat=='FLEX'&&!(r.w>0&&r.l>0)));if(bad)return toast('Every row needs quantity, rate'+(rows.some(r=>r.cat=='FLEX')?' and flex width/length':''),1);
 if(rows.some(r=>!Number.isInteger(r.qty)))return toast('Quantity must be a whole number',1);
 b.disabled=true;
 try{const items=rows.map(r=>({date:r.date,category:r.cat,ctp_size_id:r.cat=='CTP'?szId[r.size]:null,flex_type_id:r.cat=='FLEX'?ftId[r.ftype||'China']:null,qty:r.qty,width:r.w||0,length:r.l||0,rate:r.rate,note:r.note||''}));
  const{error}=await sb.rpc('create_bill_entries',{p_client:selC,p_items:items,p_key:billKey});if(error)throw error;
  billKey=crypto.randomUUID();const n=rows.length;rows=[newRow()];await loadAll();billPg();toast(n+' entries saved, stock deducted')}
 catch(e){toast(errMsg(e),1);b.disabled=false}}
function delTx(id){ownerOnly('Delete this bill? Its stock will be returned.',()=>guard(async()=>{const{error}=await sb.rpc('delete_bill_item',{p_item:id});if(error)throw error;await loadAll();go(cur);toast('Bill deleted, stock restored')}))}

/* Stock */
async function doStock(s){if(!canW())return;const q=+$('#a3').value,sup=$('#a1').value.trim();if(!sup||!(q>0)||!Number.isInteger(q))return toast('Enter supplier and a whole quantity',1);
 await guard(async()=>{const{error}=await sb.from('ctp_stock').insert({size_id:szId[s],stock_date:$('#a2').value||today,supplier:sup,qty:q,notes:$('#a4').value});if(error)throw error;await loadAll();closeM();stockPg();toast('Stock added')})}
async function doFlex(t){if(!canW())return;const w=+$('#f4').value,l=+$('#f5').value,n=+$('#f6').value,sup=$('#f1').value.trim();if(!sup||!(w>0&&l>0&&n>0))return toast('Fill supplier, width, length, rolls',1);if(!Number.isInteger(n))return toast('Number of rolls must be a whole number',1);
 await guard(async()=>{const{error}=await sb.from('flex_stock').insert({flex_type_id:ftId[t],stock_date:$('#f2').value||today,supplier:sup,roll_id:$('#f3').value.trim(),width:w,length:l,rolls:n});if(error)throw error;await loadAll();closeM();stockPg();toast('Flex stock added')})}
async function addSize(){const s=(prompt('New CTP size (e.g. 450x370):')||'').trim().toLowerCase();if(!s||!canW())return;if(!/^\d+x\d+$/.test(s))return toast('Use the format 450x370',1);if(db.sizes.includes(s))return toast('Size exists',1);
 await guard(async()=>{const{error}=await sb.from('ctp_sizes').insert({size:s,sort_order:db.sizes.length+1});if(error)throw error;await loadAll();stockPg();toast('Size added')})}

/* Clients */
async function svC(id){if(!canW())return;const n=$('#n1').value.trim();if(!n)return toast('Name required',1);
 const o={name:n,business_name:$('#n2').value.trim(),phone:$('#n3').value.trim(),address:$('#n4').value.trim(),opening_balance:+$('#n5').value||0,category:$('#n6').value};
 await guard(async()=>{const{error}=await(id?sb.from('clients').update(o).eq('id',id):sb.from('clients').insert(o));if(error)throw error;await loadAll();closeM();wcat=o.category;wq[wcat]='';weekly();toast('Client saved')})}
function delC(id){ownerOnly('Delete this client? Clients with bills or payments cannot be deleted.',()=>guard(async()=>{const{error}=await sb.from('clients').delete().eq('id',id);if(error)throw error;await loadAll();weekly();toast('Client deleted')}))}
function rmDemo(){toast('No demo data in this database')}

/* Payments (idempotent: a retry/double click can never create two payments) */
async function doPay(id){if(!sess||sess.role!='owner')return toast('Only the owner can add payments',1);const v=+$('#pa1').value;if(!(v>0))return toast('Enter a valid amount',1);const d=$('#pa2').value||today;
 await guard(async()=>{const{error}=await sb.rpc('add_payment',{p_client:id,p_amount:v,p_date:d,p_method:'Cash',p_notes:$('#pa3').value.trim(),p_week_key:wkKey(pp.y,pp.m,pp.w),p_key:payKeyV});if(error)throw error;payKeyV=crypto.randomUUID();await loadAll();closeM();toast('Payment added — balance updated');weekly()})}

/* Weekly bill: only the bill DATA is recorded (totals + invoice no). The invoice image/PDF is never stored. */
async function markSent(){const I=lastInv;if(!I||I.kind!='wk'||!sess||sess.role=='viewer')return;
 try{const{error}=await sb.rpc('upsert_weekly_bill',{p_client:I.c.id,p_year:ip.y,p_month:ip.m+1,p_week:ip.w});if(error)throw error;await loadAll();if(cur=='Weekly Bills'&&wc)cpg(wc)}
 catch(e){toast('Invoice shown, but not recorded: '+errMsg(e),1)}}

/* Invoice owner details + logo (small business logo only, max 256px) */
async function svInv(){const n=$('#ib1').value.trim();if(!n)return toast('Business name required',1);
 await guard(async()=>{const{error}=await sb.from('business_settings').update({business_name:n,owner_name:$('#ib2').value.trim(),mobile:$('#ib3').value.trim(),ptcl:$('#ib6').value.trim(),address:$('#ib4').value.trim(),note:$('#ib5').value.trim()}).eq('id',1);if(error)throw error;await loadAll();toast('Invoice details saved');invShow()})}
function pickLogo(inp,cb){const f=inp.files&&inp.files[0];if(!f)return;if(!/^image\//.test(f.type))return toast('Choose an image file',1);const r=new FileReader();r.onload=()=>{const im=new Image();im.onload=()=>{const k=Math.min(1,256/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);
 guard(async()=>{const{error}=await sb.from('business_settings').update({logo:c.toDataURL('image/png'),logo_ar:c.width/c.height}).eq('id',1);if(error)throw error;await loadAll();toast('Logo saved');cb&&cb()})};im.onerror=()=>toast('Could not read this image',1);im.src=r.result};r.readAsDataURL(f)}
function rmLogo(cb){guard(async()=>{const{error}=await sb.from('business_settings').update({logo:null,logo_ar:null}).eq('id',1);if(error)throw error;await loadAll();toast('Logo removed');cb&&cb()})}

/* ===================== PART 3: staff, salaries, bills, users ===================== */
const ins=(t,v,after)=>guard(async()=>{const{error}=await sb.from(t).insert(v);if(error)throw error;await loadAll();after()});
function svEmp(){const n=$('#e1').value.trim(),s=+$('#e3').value;if(!n||!(s>0))return toast('Enter name and salary',1);
 ins('staff',{name:n,role_title:$('#e2').value,salary:s},()=>{closeM();payPg();toast('Employee added')})}
function svSal(){if(!canW())return;const sid=$('#s1').value,m=$('#s2').value,a=+$('#s3').value,s=$('#s4').value,d=$('#s5').value||today;if(!m||!(a>0))return toast('Enter month and amount',1);
 guard(async()=>{const{error}=await sb.from('salaries').upsert({staff_id:sid,month:m,amount:a,status:s,paid_date:d},{onConflict:'staff_id,month'});if(error)throw error;await loadAll();closeM();pm=m;payPg();toast('Salary saved')})}
function undoSal(id){ownerOnly('Remove this salary record?',()=>guard(async()=>{const{error}=await sb.from('salaries').delete().eq('id',id);if(error)throw error;await loadAll();payPg();toast('Record removed')}))}
function svBill(){if(!canW())return;const a=+$('#b3').value,m=$('#b2').value;if(!m||!(a>0))return toast('Enter month and amount',1);
 ins('business_bills',{bill_type:$('#b1').value,month:m,amount:a,status:$('#b4').value,bill_date:$('#b5').value||today,notes:$('#b6').value},()=>{closeM();pm=m;payPg();toast('Bill added')})}
function payBill(id){if(!canW())return;guard(async()=>{const{error}=await sb.from('business_bills').update({status:'paid',bill_date:today}).eq('id',id);if(error)throw error;await loadAll();payPg();toast('Marked as paid')})}
function delBill(id){ownerOnly('Delete this bill?',()=>guard(async()=>{const{error}=await sb.from('business_bills').delete().eq('id',id);if(error)throw error;await loadAll();payPg();toast('Bill deleted')}))}

/* Users: Supabase Auth (passwords are never stored or readable by the app). Create/reset/delete run in the owner-only "manage-users" server function. */
async function callFn(body){const{data,error}=await sb.functions.invoke('manage-users',{body});if(error){let m=error.message;try{const j=await error.context.json();m=j.error||m}catch(_){}throw new Error(m)}if(data&&data.error)throw new Error(data.error);return data}
function svU(){const n=$('#u1').value.trim(),u=$('#u2').value.trim().toLowerCase(),p=$('#u3').value;if(!n||!u||p.length<6)return toast('Enter name, username and a 6+ character password',1);if(db.users.some(x=>x.username.toLowerCase()==u))return toast('Username already exists',1);
 guard(async()=>{await callFn({action:'create_user',name:n,username:u,password:p,role:$('#u4').value});await loadAll();closeM();settings();toast('User created')})}
function togU(id){const u=db.users.find(x=>x.id==id);if(!u)return;guard(async()=>{const{error}=await sb.from('profiles').update({active:!u.on}).eq('id',id);if(error)throw error;await loadAll();settings()})}
function delU(id){ownerOnly('Delete this user account?',()=>guard(async()=>{await callFn({action:'delete_user',user_id:id});await loadAll();settings();toast('User deleted')}))}
{const chPwOrig=window.chPw;window.chPw=function(id){chPwOrig(id);if(sess&&id!=sess.id){const l=document.querySelector('#ov .md label');if(l)l.textContent='Your own (owner) password'}}}
function svPw(id){if(!sess||(id!=sess.id&&sess.role!='owner'))return toast('Only the owner can do this',1);const p=$('#np').value,cur=$('#op').value;
 if(!cur)return toast(id==sess.id?'Enter your current password':'Enter your own password to confirm',1);if(p.length<6)return toast('Minimum 6 characters',1);if(p!==$('#np2').value)return toast('New passwords do not match',1);if(p===cur&&id==sess.id)return toast('New password must be different',1);
 guard(async()=>{const{error:e1}=await sb.auth.signInWithPassword({email:toEmail(sess.username),password:cur});if(e1)throw new Error(id==sess.id?'Current password is wrong':'Your password is wrong');
  if(id==sess.id){const{error}=await sb.auth.updateUser({password:p});if(error)throw error}else await callFn({action:'reset_password',user_id:id,password:p});
  closeM();toast('Password updated')})}

/* Restore: a JSON file must never overwrite live financial records. Backups are taken by Supabase. */
function rs(i){if(i)i.value='';toast('For safety, restore is done from Supabase backups (Dashboard → Database → Backups).',1)}
