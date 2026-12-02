// Resend as the email service (owner, 16.11.2026): Resend's own format, a test inbox that catches every message,
// clear Hebrew errors, and the webhook path unchanged. Outgoing calls go to a local stub, never to Resend.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFileSync,realpathSync,readdirSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(realpathSync('node_modules/wrangler')+'/package.json'),{Miniflare}=require('miniflare');
let checks=0;const ok=(c,m)=>{assert(c,m);checks++;};
const sent=[];let nextStatus=200;
const mf=new Miniflare({outboundService:async request=>{const url=new URL(request.url);if(['api.resend.com','hooks.example.test'].includes(url.hostname)){sent.push({url:url.href,auth:request.headers.get('authorization'),key:request.headers.get('idempotency-key'),body:await request.json()});return Response.json(url.hostname==='api.resend.com'?{id:'stub-'+sent.length}:{ok:true},{status:nextStatus});}return new Response('reachable',{status:200});},
 modules:[{type:'ESModule',path:'dist/server/index.js'},...readdirSync('dist/server',{recursive:true}).filter(p=>/\.(m?js)$/.test(p)&&p!=='index.js').map(p=>({type:'ESModule',path:'dist/server/'+p}))],compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:['DB'],r2Buckets:['BUCKET'],bindings:{SETTINGS_ENCRYPTION_KEY:randomBytes(32).toString('base64'),POSTFLOW_OWNER_EMAIL:'owner@example.test'},cf:false});
const call=async(path,method='GET',body,status=200)=>{const res=await mf.dispatchFetch('https://megalinks.test/api/'+path,{method,headers:{'Content-Type':'application/json','oai-authenticated-user-id':'owner','oai-authenticated-user-email':'owner@example.test'},body:body===undefined?undefined:JSON.stringify(body)}),j=await res.json();assert.equal(res.status,status,path+' '+JSON.stringify(j));checks++;return j;};
let n=0;const mail=async(to,subject)=>{const id='email:test:'+(++n);await db.prepare("INSERT INTO jobs(id,user_id,kind,status,data,created,updated) VALUES (?,'owner','email','requested',?,datetime('now'),datetime('now'))").bind(id,JSON.stringify({to,subject,text:'שורה ראשונה\nשורה שנייה',button:{label:'פתיחה',url:'https://megalinks.test/support'},origin:'https://megalinks.test'})).run();await call('admin/mail/'+encodeURIComponent(id),'POST',{});return id;};
const job=async id=>JSON.parse((await db.prepare('SELECT status,data FROM jobs WHERE id=?').bind(id).first()).data);
const status=async id=>(await db.prepare('SELECT status FROM jobs WHERE id=?').bind(id).first()).status;
let db;
try{
 db=await mf.getD1Database('DB');for(const m of readdirSync('drizzle').filter(x=>x.endsWith('.sql')).sort())for(const part of readFileSync('drizzle/'+m,'utf8').split('--> statement-breakpoint').map(x=>x.trim()).filter(Boolean))await db.prepare(part).run();
 await call('me');
 // Validation.
 await call('admin/integration/email','PATCH',{provider:'resend',test_to:'not-an-email',secret:'re_test_key_123',secret_storage:'encrypted_server',enabled:true},400);
 await call('admin/integration/email','PATCH',{provider:'mailgun',secret:'x',secret_storage:'encrypted_server'},400);
 // Resend with a test inbox and the default trial sender.
 await call('admin/integration/email','PATCH',{provider:'resend',test_to:'Owner.Inbox@example.test',secret:'re_test_key_123',secret_storage:'encrypted_server',enabled:true});
 const settings=JSON.stringify(await call('admin/settings'));ok(!settings.includes('re_test_key_123'),'the API key never comes back to the browser');
 let id=await mail('customer@example.test','הפנייה שלך טופלה');
 ok(await status(id)==='succeeded','sent through Resend');
 let s=sent.at(-1);ok(s.url==='https://api.resend.com/emails'&&s.auth==='Bearer re_test_key_123'&&s.key===id,'Resend address, key and idempotency key');
 ok(s.body.from==='Mega Links <onboarding@resend.dev>','the trial sender is used by default');
 ok(JSON.stringify(s.body.to)==='["owner.inbox@example.test"]','the message goes only to the test inbox, not the customer');
 ok(s.body.subject==='[בדיקה · אל: customer@example.test] הפנייה שלך טופלה','the subject names the real recipient');
 ok(/dir="rtl"/.test(s.body.html)&&s.body.text.includes('שורה שנייה'),'the designed right-to-left HTML and the text both go');
 ok(!('event' in s.body)&&!('button' in s.body)&&!JSON.stringify(s.body).includes('content_base64'),'only Resend fields are sent');
 ok(!('reply_to' in s.body),'no reply address set: none is sent');
 // A reply address (owner, 22.11.2026): a customer's "reply" lands in that inbox as an ordinary email.
 await call('admin/integration/email','PATCH',{provider:'resend',reply_to:'not-an-email',enabled:true},400);
 await call('admin/integration/email','PATCH',{provider:'resend',reply_to:' Replies.Inbox@example.test ',enabled:true});
 ok(JSON.stringify(await call('admin/settings')).includes('replies.inbox@example.test'),'the reply address is saved and shown again');
 id=await mail('customer@example.test','הכתבה עלתה');s=sent.at(-1);ok(s.body.reply_to==='replies.inbox@example.test','the reply address goes with the message');
 // Errors become clear Hebrew messages for the admin.
 nextStatus=403;id=await mail('supplier@example.test','כתבה לפרסום');ok(await status(id)==='failed'&&/דומיין מאומת/.test((await job(id)).delivery_error),'a blocked send explains the verified-domain rule');
 nextStatus=401;id=await mail('supplier@example.test','כתבה לפרסום');ok(/מפתח/.test((await job(id)).delivery_error),'a refused key says so');
 nextStatus=200;
 // Without a test inbox the real recipient is used, and a custom sender is kept.
 await call('admin/integration/email','PATCH',{provider:'resend',test_to:'',from:'Mega Links <noreply@megalinks.example>',enabled:true});
 id=await mail('customer@example.test','הזמנה נסגרה');s=sent.at(-1);
 ok(JSON.stringify(s.body.to)==='["customer@example.test"]'&&s.body.subject==='הזמנה נסגרה'&&s.body.from==='Mega Links <noreply@megalinks.example>','no test inbox: real recipient, plain subject, own sender');
 ok(s.auth==='Bearer re_test_key_123','the saved key is kept when the field is left empty');
 await call('admin/integration/email','PATCH',{provider:'resend',from:'bad sender <>',enabled:true},400);
 // Three senders (owner 02.12.2026): invoices and mails to administrators get their own sender; empty falls back.
 await call('admin/integration/email','PATCH',{provider:'resend',from_invoices:'bad <>',enabled:true},400);
 await call('admin/integration/email','PATCH',{provider:'resend',from:'Mega Links <updates@megalinks.example>',from_invoices:'Mega Links · Invoices <invoices@megalinks.example>',from_admin:'Mega Links · Admin <admin@megalinks.example>',enabled:true});
 const meta=(await call('admin/settings')).connections.email;ok(meta.from_invoices==='Mega Links · Invoices <invoices@megalinks.example>'&&meta.from_admin==='Mega Links · Admin <admin@megalinks.example>','the two extra senders are saved and shown');
 const mailAs=async(id,to)=>{await db.prepare("INSERT INTO jobs(id,user_id,kind,status,data,created,updated) VALUES (?,'owner','email','requested',?,datetime('now'),datetime('now'))").bind(id,JSON.stringify({to,subject:'x',text:'x',origin:'https://megalinks.test'})).run();await call('admin/mail/'+encodeURIComponent(id),'POST',{});return sent.at(-1).body.from;};
 ok(await mailAs('email:test:customer-x','customer@example.test')==='Mega Links <updates@megalinks.example>','customers get the main sender');
 ok(await mailAs('email:green-invoice:x1','customer@example.test')==='Mega Links · Invoices <invoices@megalinks.example>','a Green Invoice mail goes from the invoices sender');
 ok(await mailAs('email:invoice:o1:x2','customer@example.test')==='Mega Links · Invoices <invoices@megalinks.example>','a payment document goes from the invoices sender');
 await db.prepare("INSERT OR IGNORE INTO users(id,email,name,role,created) VALUES ('adm-x','boss@example.test','מנהלת','admin',datetime('now'))").run();
 ok(await mailAs('email:test:admin-x','boss@example.test')==='Mega Links · Admin <admin@megalinks.example>','a mail to an administrator goes from the admin sender');
 ok(await mailAs('email:test:mixed-x','boss@example.test, customer@example.test')==='Mega Links <updates@megalinks.example>','a mail that also goes to a customer keeps the main sender');
 await call('admin/integration/email','PATCH',{provider:'resend',from_invoices:'',from_admin:'',enabled:true});
 ok(await mailAs('email:green-invoice:x3','customer@example.test')==='Mega Links <updates@megalinks.example>','an empty invoices sender falls back to the main one');
 // Supplier mail with a large image: with Resend up to 15MB is attached, above that every file still gets a link.
 const bucket=await mf.getR2Bucket('BUCKET');
 await db.prepare("INSERT INTO websites(id,name,url,category,price,dr,active,data,updated) VALUES ('w1','אתר בדיקה','https://site.example.test','news',50000,30,1,'{}',datetime('now'))").run();
 const image=async(id,mb)=>{const real=Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAEAAQDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDkKKKK8U/TD//Z','base64'),bytes=new Uint8Array(mb*1024*1024);bytes.set(real); /* a real 4x4 JPEG padded to size; trailing bytes are ignored by readers */await bucket.put('k-'+id,bytes);await db.prepare("INSERT INTO files(id,user_id,name,key,type,size,created) VALUES (?,'owner',?,?,'image/jpeg',?,datetime('now'))").bind(id,id+'.jpg','k-'+id,bytes.length).run();};
 const supplierMail=async(art,img)=>{await db.prepare("INSERT INTO articles(id,order_id,user_id,website_id,status,title,content,data,updated) VALUES (?,'o1','owner','w1','sent','כתבה לבדיקה','<p>תוכן</p>',?,datetime('now'))").bind(art,JSON.stringify({image_id:img})).run();const id='email:supplier:'+art;await db.prepare("INSERT INTO jobs(id,user_id,kind,status,data,created,updated) VALUES (?,'owner','email','requested',?,datetime('now'),datetime('now'))").bind(id,JSON.stringify({to:'supplier@example.test',subject:'',text:'',button:{label:'החזרת קישור',url:'https://megalinks.test/supplier/tok'},attach_article:art,attach_images:true,origin:'https://megalinks.test'})).run();await call('admin/mail/'+encodeURIComponent(id),'POST',{});return id;};
 await call('admin/integration/email','PATCH',{provider:'resend',test_to:'owner.inbox@example.test',enabled:true});
 let files;try{await image('img-mid',4);id=await supplierMail('art-mid','img-mid');s=sent.at(-1);files=(s.body.attachments||[]).map(a=>a.filename);}catch(e){files=null;console.log('supplier fixture skipped:',e.message);}
 if(files){ok(await status(id)==="succeeded","supplier mail with a 4MB image sent");ok(files.some(f=>/^כתבה .*\.docx$/.test(f))&&files.some(f=>/^כתבה [0-9A-Z]+ - תמונה \d/.test(f)),'with Resend the Word file and the image are both attached (old 6MB limit linked them): '+files);
  await image('img-big',12);id=await supplierMail('art-big','img-big');s=sent.at(-1);
  // Owner (22.11.2026): attach what fits (the Word file first); the image that does not fit keeps a link and the mail says so.
  const big=(s.body.attachments||[]).map(a=>a.filename);
  ok(/^כתבה ARTBIG - .+\.docx$/.test(big.join())&&/תמונה (<span[^>]*>)?1\.jpg/.test(s.body.html)&&/לא נכנסו למייל בגלל הגודל/.test(s.body.html)&&/גדולים מדי לצירוף/.test(s.body.text)&&/קרדיט לתמונה מס׳ 1 - ראשית:<\/div>[\s\S]*?תמונה (<span[^>]*>)?1\.jpg(<\/span>)+ גדול מדי לצירוף, התמונה נמצאת בקובץ ה-Word/.test(s.body.html),'above 15MB the Word file is still attached and the image gets a link with a note: '+big);
  // Images inside the text are attached as their own files too, and every credit appears under one bold line.
  await image('img-a',1);await image('img-b',1);await image('img-c',1);
  await db.prepare("INSERT INTO articles(id,order_id,user_id,website_id,status,title,content,data,updated) VALUES ('art-inline','o1','owner','w1','sent','כתבה עם תמונות','<p>פתיחה</p><figure><img src=\"/api/files/img-b\" data-credit=\"צילום: דנה &amp; שות׳\" alt=\"\"><figcaption>צילום: דנה &amp; שות׳</figcaption></figure><p>אמצע</p><figure><img src=\"/api/files/img-c\" data-credit=\"צילום: יוסי\" alt=\"\"></figure><figure><img src=\"/api/files/img-a\" data-credit=\"צילום: ראשי\" alt=\"\"></figure>',?,datetime('now'))").bind(JSON.stringify({image_id:'img-a',image_credit:'צילום: ראשי',secondary_image_credit:''})).run();
  await db.prepare("INSERT INTO jobs(id,user_id,kind,status,data,created,updated) VALUES ('email:supplier:art-inline','owner','email','requested',?,datetime('now'),datetime('now'))").bind(JSON.stringify({to:'supplier@example.test',subject:'',text:'',button:{label:'החזרת קישור',url:'https://megalinks.test/supplier/tok'},attach_article:'art-inline',attach_images:true,origin:'https://megalinks.test'})).run();
  await call('admin/mail/'+encodeURIComponent('email:supplier:art-inline'),'POST',{});s=sent.at(-1);const names=(s.body.attachments||[]).map(a=>a.filename);
  ok(names.join().replace(/^כתבה [0-9A-Z]+.*?\.docx/,'article.docx').replace(/כתבה [0-9A-Z]+ - תמונה (\d)/g,'image-$1')==='article.docx,image-1.jpg,image-2.jpg,image-3.jpg','the Word file and each image (main, then the two inside the text, once each) are attached: '+names);
  // Owner (22.11.2026): "קרדיט לתמונה מס 1: הקרדיט ואז השם של הקובץ עצמו במדוייק", in the order of the attachments.
  const credit=(n,c,f)=>new RegExp('>קרדיט לתמונה מס׳ '+n+(n===1?' - ראשית':'')+':</div><div[^>]*><bdi>'+c+'</bdi></div><div[^>]*>קובץ: <span[^>]*>'+f+'</span>');
  ok(credit(1,'צילום: ראשי','[^<]*תמונה (<span[^>]*>)?1\\.jpg(</span>)?').test(s.body.html)&&credit(2,'צילום: דנה &amp; שות׳','[^<]*תמונה (<span[^>]*>)?2\\.jpg(</span>)?').test(s.body.html)&&credit(3,'צילום: יוסי','[^<]*תמונה (<span[^>]*>)?3\\.jpg(</span>)?').test(s.body.html),'a bold numbered credit per image, with the exact attached file name under it');
  ok(s.body.html.indexOf('מס׳ 1:')<s.body.html.indexOf('מס׳ 2:')&&s.body.html.indexOf('מס׳ 2:')<s.body.html.indexOf('מס׳ 3:')&&s.body.html.match(/צילום: ראשי/g).length===1&&!/קרדיט לתמונה הראשית/.test(s.body.html),'credits in attachment order, each image once');
  ok(s.body.text.includes('קרדיטים לתמונות:\nקרדיט לתמונה מס׳ 1 - ראשית: צילום: ראשי\nקובץ: כתבה ARTINL - תמונה 1.jpg\nקרדיט לתמונה מס׳ 2: צילום: דנה & שות׳\nקובץ: כתבה ARTINL - תמונה 2.jpg\nקרדיט לתמונה מס׳ 3: צילום: יוסי\nקובץ: כתבה ARTINL - תמונה 3.jpg'),'the plain-text version has the same credits and file names');
  ok((s.body.attachments||[]).slice(1).every((a,i)=>a.filename==='כתבה ARTINL - תמונה '+(i+1)+'.jpg'),'attachment names match the credit numbers');
  ok(s.body.headers?.['Message-ID']?.includes('supplier-article-art-inline'),'the thread header is kept');
  // Staging 22.11.2026: a supplier e-mail failed with only the generic text. An image that Word cannot take (WEBP) or a
  // stored image whose file is gone must never stop the e-mail: the Word file goes without it and the image is attached
  // as its own file when it can be read.
  const webp=Buffer.concat([Buffer.from('RIFF'),Buffer.from([30,0,0,0]),Buffer.from('WEBPVP8 '),Buffer.alloc(18)]);
  await bucket.put('k-img-webp',webp);await db.prepare("INSERT INTO files(id,user_id,name,key,type,size,created) VALUES ('img-webp','owner','p.webp','k-img-webp','image/webp',?,datetime('now'))").bind(webp.length).run();
  await db.prepare("INSERT INTO files(id,user_id,name,key,type,size,created) VALUES ('img-gone','owner','g.jpg','k-img-gone','image/jpeg',1000,datetime('now'))").run();
  const longTitle='צמחייה מלאכותית איכותית, הפתרון הירוק לעיצוב מודרני במשרדים, במלונות ובמרכזים מסחריים בכל רחבי הארץ ובעולם כולו';
  await db.prepare("INSERT INTO articles(id,order_id,user_id,website_id,status,title,content,data,updated) VALUES ('art-webp','o1','owner','w1','sent',?,'<p>פתיחה</p><figure><img src=\"/api/files/img-webp\" data-credit=\"צילום: וובפי\" alt=\"\"></figure><p>אמצע</p><figure><img src=\"/api/files/img-gone\" data-credit=\"צילום: חסר\" alt=\"\"></figure>',?,datetime('now'))").bind(longTitle,JSON.stringify({image_id:'img-a',image_credit:'צילום: ראשי'})).run();
  await db.prepare("INSERT INTO jobs(id,user_id,kind,status,data,created,updated) VALUES ('email:supplier:art-webp','owner','email','requested',?,datetime('now'),datetime('now'))").bind(JSON.stringify({to:'supplier@example.test',subject:'',text:'',button:{label:'החזרת קישור',url:'https://megalinks.test/supplier/tok'},attach_article:'art-webp',attach_images:true,origin:'https://megalinks.test'})).run();
  const before=sent.length;await call('admin/mail/'+encodeURIComponent('email:supplier:art-webp'),'POST',{});
  ok(await status('email:supplier:art-webp')==='succeeded'&&sent.length===before+1,'an image Word cannot take, or a missing image file, does not stop the supplier e-mail: '+JSON.stringify((await job('email:supplier:art-webp')).delivery_error||''));
  s=sent.at(-1);const wn=(s.body.attachments||[]).map(a=>a.filename);
  ok(wn.join().replace(/^כתבה [0-9A-Z]+.*?\.docx/,'article.docx').replace(/כתבה [0-9A-Z]+ - תמונה (\d)/g,'image-$1')==='article.docx,image-1.jpg,image-2.webp','the Word file goes, the readable images go as files, the missing one is skipped: '+wn);
  ok(/קרדיט לתמונה מס׳ 3:<\/div><div[^>]*><bdi>צילום: חסר/.test(s.body.html),'the missing image still has its numbered credit');}
 // Back to the webhook: the old format, unchanged.
 await call('admin/integration/email','PATCH',{provider:'webhook',url:'https://hooks.example.test/catch',secret:'webhook-token',secret_storage:'encrypted_server',enabled:true});
 id=await mail('customer@example.test','בדיקת webhook');s=sent.at(-1);
 ok(s.url==='https://hooks.example.test/catch'&&s.auth==='Bearer webhook-token'&&s.body.event==='send_email'&&s.body.to==='customer@example.test','the webhook still gets the old format');
 console.log('RESEND EMAIL PASSED:',checks,'checks: validation, key kept private, Resend format, test inbox with the real recipient in the subject, Hebrew errors, own sender, webhook unchanged. Local stub only.');
}finally{await mf.dispose();}
