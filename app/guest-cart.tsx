'use client';
// Owner 03.12.2026: the cart of a visitor who is not signed in. Same look as the account's cart (purchase-flow.tsx,
// cart-checkout-refresh.css): the sites, quantity, price and a summary. "המשך לפרטי הזמנה ותשלום" asks to sign in; after
// it the sites are moved into the account's cart and the visitor lands on the cart again (workspace.tsx).
import React from 'react';
import {Button} from '@/components/ui/button';
import {Card,CardHeader,CardTitle,CardContent} from '@/components/ui/card';
import {Trash2,Plus,Minus,ChevronLeft,ReceiptText,Check,LogIn} from 'lucide-react';
import {money,type Row} from '@/lib/shared';
import {useData} from '@/lib/client';
import {bundlePricing} from '@/lib/bundle-pricing';
import {useGuestCart,setGuestQuantity,removeGuestItem,guestCartCount} from '@/lib/guest-cart';
import {Empty,type Ctx} from './workspace';
import './guest-cart.css';

const cartCardStyle='cart-item-card min-w-0 gap-0 overflow-hidden rounded-2xl border-cyan-100 bg-white py-0 shadow-sm';
export const GUEST_CHECKOUT_SIGNIN='/signin-with-chatgpt?return_to='+encodeURIComponent('/cart');

export default function GuestCartFlow({ctx,loading}:{ctx:Ctx;loading:boolean}){
 const stored=useGuestCart(),hasBundles=stored.some(i=>i.bundle_id);
 const bundleData=useData('records/bundle',ctx.revision,hasBundles);
 const bundles:Row[]=bundleData.data?.records||[];
 const waiting=loading||(hasBundles&&bundleData.loading&&!bundleData.data);
 // A package is shown with its sites and package price (the same calculation as the offers page).
 const items=stored.map(item=>{
  if(!item.bundle_id){const site=ctx.catalog.find((s:Row)=>s.id===item.website_id);return {...item,site,ok:!!site&&site.active!==0,unit:Number(site?.price_cents)||0,list:Math.max(Number(site?.regular_price_cents)||0,Number(site?.price_cents)||0)};}
  const bundle=bundles.find(b=>b.id===item.bundle_id);const sites=(bundle?.website_ids||[]).map((id:string)=>ctx.catalog.find((s:Row)=>s.id===id)).filter(Boolean) as Row[];
  const ok=!!bundle&&bundle.active!==false&&sites.length>0&&sites.length===bundle.website_ids?.length&&sites.every(s=>s.active!==0);const p=ok?bundlePricing(sites,bundle!):{original:0,final:0};
  return {...item,bundle,sites,ok,unit:p.final,list:p.original};
 }).filter(item=>item.ok||waiting||('site' in item?!!item.site:!!item.bundle)) as Row[];
 const priced=items.filter(item=>item.ok);
 const regular=priced.reduce((sum,i)=>sum+i.list*i.quantity,0);
 const total=priced.reduce((sum,i)=>sum+i.unit*i.quantity,0);
 const count=guestCartCount(items as any);
 const signIn=()=>window.location.assign(GUEST_CHECKOUT_SIGNIN);
 return <div dir="rtl" className="cart-checkout-refresh guest-cart">
  <svg className="purchase-waves" viewBox="0 0 1440 240" preserveAspectRatio="none" aria-hidden="true"><path d="M0 38 C220 -55 340 180 650 110 S1100 -10 1440 65 L1440 240 L0 240Z" fill="#75d5f2" opacity=".2"/><path d="M0 144 C270 15 380 190 690 128 S1120 190 1440 40 L1440 240 L0 240Z" fill="#49d7e5" opacity=".14"/><path d="M0 184 C300 80 480 220 800 165 S1160 80 1440 115 L1440 240 L0 240Z" fill="#b3e9fa" opacity=".22"/></svg>
  <section className="cart-hero" aria-label="סל הפרסום">
   <div className="cart-step-wrap"><ol className="cart-checkout-steps" aria-label="שלבי הרכישה">{['סל הפרסום','פרטי הזמנה ותשלום','אישור'].map((label,index)=><li key={label} aria-current={index===0?'step':undefined}><b>{index+1}</b><span>{label}</span></li>)}</ol></div>
   <div className="purchase-intro"><img className="cart-title-art" src="/brand/cart-publication.webp" width="160" height="120" alt="" aria-hidden="true"/><div><h1><span className="purchase-title-accent">סל</span> הפרסום שלך</h1><p className="cart-hero-copy">האתרים שבחרתם, בדרך לפרסום הבא</p></div><div className="purchase-hero-actions"><Button variant="outline" className="purchase-back" onClick={()=>ctx.go('catalog')}><Plus size={16}/><span>הוספת אתר נוסף</span></Button></div></div>
  </section>
  <div className="cart-body">
   {waiting&&(!ctx.catalog.length||hasBundles&&!bundleData.data)&&stored.length?<p role="status">טוען סל…</p>:!items.length?<Empty title="הסל ריק" action={<Button onClick={()=>ctx.go('catalog')}>בחירת אתר</Button>}/>:<>
    <section className="cart-items-column" aria-label="הפרסומים שבחרת" data-expanded="true">
     <div className="cart-items-toolbar"><h2 className="cart-items-title">הפרסומים שבחרת ({count})</h2></div>
     {items.map(({site,website_id,quantity,bundle,sites,ok,unit,list})=>{if(bundle)return <Card key={website_id} className={cartCardStyle}>
      {!ok&&<p role="alert" className="mx-4 mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">החבילה הזאת כבר לא זמינה. הסירו אותה מהסל כדי להמשיך.</p>}
      <CardContent className="reference-product-content"><div className="reference-product-heading">
       <div className="reference-product-brand"><div className="reference-product-identity"><h2>{bundle.name}</h2><p className="text-teal-700">חבילה של {sites.length} אתרים: {sites.map((s:Row)=>s.name).join(', ')}</p></div></div>
       <div className={'reference-price-current'+(list>unit?' is-on-sale':'')}>{list>unit&&<span className="reference-sale-row"><s><bdi dir="ltr">{money(list)}</bdi></s></span>}<strong><bdi dir="ltr">{money(unit)}</bdi></strong><small>לכל החבילה · לפני מע״מ</small></div>
       <Button variant="ghost" size="icon" className="reference-remove" aria-label={'הסרת '+bundle.name+' מהסל'} onClick={()=>removeGuestItem(website_id)}><Trash2 size={17}/></Button>
      </div></CardContent>
     </Card>;if(!site)return null;const sale=Number(site.regular_price_cents)>Number(site.price_cents);return <Card key={website_id} className={cartCardStyle}>
      {site.active===0&&<p role="alert" className="mx-4 mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-800">האתר הזה כבר לא זמין לפרסום. הסירו אותו מהסל כדי להמשיך.</p>}
      <CardContent className="reference-product-content"><div className="reference-product-heading">
       <div className="reference-product-brand">{site.logo_url&&<div className="reference-product-logo"><img src={site.logo_url} alt={'לוגו '+site.name} width={64} height={48}/></div>}<div className="reference-product-identity"><h2>{site.name}</h2><a dir="ltr" href={site.url} target="_blank" rel="noreferrer">{String(site.url||'').replace(/^https?:\/\//,'').replace(/\/$/,'')}</a></div></div>
       <div className="reference-quantity"><label htmlFor={'guest-quantity-'+website_id}>כמות פרסומים</label><div className="cart-quantity-stepper"><Button type="button" variant="ghost" disabled={quantity<=1} aria-label={'הפחתת כמות עבור '+site.name} onClick={()=>setGuestQuantity(website_id,quantity-1)}><Minus size={14} aria-hidden="true"/></Button><select id={'guest-quantity-'+website_id} aria-label={'מספר כתבות לפרסום ב־'+site.name} value={quantity} onChange={e=>setGuestQuantity(website_id,Number(e.target.value))}>{Array.from({length:20},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>)}</select><Button type="button" variant="ghost" disabled={quantity>=20} aria-label={'הגדלת כמות עבור '+site.name} onClick={()=>setGuestQuantity(website_id,quantity+1)}><Plus size={14} aria-hidden="true"/></Button></div></div>
       <div className={'reference-price-current'+(sale?' is-on-sale':'')}>{sale&&<span className="reference-sale-row"><s><bdi dir="ltr">{money(site.regular_price_cents)}</bdi></s><span className="reference-discount" aria-label={Math.round((1-site.price_cents/site.regular_price_cents)*100)+'% הנחה'}><bdi dir="ltr">−{Math.round((1-site.price_cents/site.regular_price_cents)*100)}%</bdi></span></span>}<strong><bdi dir="ltr">{money(site.price_cents)}</bdi></strong><small>לפרסום אחד · לפני מע״מ</small>{quantity>1&&<small className="cart-line-total">סה״כ פרסום: <bdi dir="ltr">{money(site.price_cents*quantity)}</bdi></small>}</div>
       <Button variant="ghost" size="icon" className="reference-remove" aria-label={'הסרת '+site.name+' מהסל'} onClick={()=>removeGuestItem(website_id)}><Trash2 size={17}/></Button>
      </div></CardContent>
     </Card>;})}
    </section>
    <aside className="cart-sidebar" aria-label="סיכום ההזמנה">
     <Card className="cart-summary"><CardHeader><CardTitle>סיכום ההזמנה<ReceiptText size={26} aria-hidden="true"/></CardTitle></CardHeader><CardContent>
      <dl className="purchase-breakdown">
       <div><dt>פרסום באתרי מדיה</dt><dd><bdi dir="ltr">{money(regular)}</bdi></dd></div>
       {regular>total&&<div className="purchase-discount-row"><dt>הנחות</dt><dd><bdi dir="ltr">{'−'+money(regular-total)}</bdi></dd></div>}
       <div className="purchase-subtotal"><dt>סכום ביניים</dt><dd><bdi dir="ltr">{money(total)}</bdi></dd></div>
      </dl>
      <p className="guest-cart-note"><Check size={16} aria-hidden="true"/><span>הבחירות שלך נשמרות. בהמשך לתשלום נבקש להתחבר או להירשם בחינם, והסל יחכה לך בחשבון. מע״מ, שירותי כתיבה וקופונים יחושבו שם.</span></p>
      <div className="cart-next-actions"><div className="cart-action-bar"><span className="mobile-purchase-total"><bdi dir="ltr">{money(total)}</bdi><small>לפני מע״מ</small></span><Button className="purchase-primary" disabled={!priced.length||priced.length!==items.length} onClick={signIn}><span className="desktop-action-label">המשך לפרטי הזמנה ותשלום</span><span className="mobile-action-label">להמשך לתשלום</span><ChevronLeft size={18}/></Button></div><Button variant="outline" onClick={()=>ctx.go('catalog')}>המשך לקנות</Button></div>
      <p className="guest-cart-signin"><LogIn size={15} aria-hidden="true"/>כבר יש לך חשבון? <a href={GUEST_CHECKOUT_SIGNIN}>כניסה</a></p>
     </CardContent></Card>
    </aside>
   </>}
  </div>
 </div>;
}
