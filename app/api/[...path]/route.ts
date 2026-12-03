import {supplierDirectory,supplierDetail,supplierSettlements,supplierRequestContext, supplierOverview } from '@/lib/admin-suppliers';
import {supplierArticles} from '@/lib/admin-content';
import {adminContent} from '@/lib/admin-content';
import {prepareOrderStatement,refreshOrderStatement} from '@/lib/order-statement';
import {completeWalletCard} from '@/lib/wallet-card';
import {issueInvoiceSafely,invoiceJobs,retryInvoice} from '@/lib/auto-invoice';
import {officialDraft,issueOfficial} from '@/lib/official-documents';
import {moveDraft,moveItems} from '@/lib/order-move';
import {greenInvoiceToken,resetGreenInvoiceToken} from '@/lib/green-invoice';
import {exchangeCostColumns,syncExchanges,supplierExchanges,exchangeSites,takeExchange,adminSupplierExchanges,adjustExchangeBalance,exchangeSupplierOf,exchangeDefaultCents} from '@/lib/exchanges';
import {articleCustomerColumns,articleCustomerJoins,articleCustomerList,assignArticleCustomer} from '@/lib/article-customer';
import {publicationPeriod} from '@/lib/publication-period';
import {sendDailySummary,dailySummaryText,israelDay} from '@/lib/daily-summary';
import {customerSellerRoutes,closeSellerMonths,sellerLogo,mailOf,ownMail} from '@/lib/customer-sellers';
import {releaseScheduledApprovals,dispatchAtFor,dispatchDue} from '@/lib/scheduled-approval';
import {ticketFollowUps,ticketClosed} from '@/lib/ticket-thread-view';
import {ticketMail} from '@/lib/ticket-mail';
import {dispatchScheduledArticles} from '@/lib/scheduled-dispatch';
import {normalizeRequestedPublication} from '@/lib/publication-date';
import {articleGenerationStatus,articleGenerationStream} from '@/lib/article-generation';
import {knowledgePublicRoutes,knowledgeAdminRoutes} from '@/lib/knowledge-server';
import {integrationMetadata,integrationEnvironmentName,integrationEnvironmentSecret,updatedIntegration} from '@/lib/integration-security';
import {payplusEnvironment} from '@/lib/integration-security';
import {cardReady,gatewayPaymentUrl,payplusCallbackEvent,payplusConfigured,testPayplus} from '@/lib/payment-gateway';
import {trackView,trafficRoutes} from '@/lib/traffic';
import {autoSupplierReminders} from '@/lib/supplier-auto-reminder';
import {priceQuoteRoutes,applyQuotePrices,quoteLineRemoved,quotesOrdered,quoteReminders} from '@/lib/price-quotes';
import {recommendSites,runSiteProfiles,siteProfileStatus,setSiteProfilesPaused,retryFailedProfiles,type AiRun} from '@/lib/site-match';
import {englishQuery,pixabaySearchBroad,pixabayPhoto,pixabayImageHost,pixabayKeyWorks,cacheDrop} from '@/lib/image-search';
import {unsplashSearch,unsplashPhoto,unsplashImageHost,unsplashKeyWorks,unsplashTrackDownload} from '@/lib/unsplash';
import {claimAiBudget,safeFailure} from '@/lib/security';
import {customerArticleData,customerActivity,customerSharedRecord,supplierDelivery,protectCustomerResponse} from '@/lib/customer-privacy';
import {geminiEnvironmentConfigured} from '@/lib/server';
import {geminiRequest,GeminiRequestError} from '@/lib/gemini-request';
import {availableGeminiModels} from '@/lib/gemini-model-list';
import {ANTHROPIC_DEFAULT_MODEL,ANTHROPIC_MODEL_FORMAT_ERROR,aiProvider,normalizeAnthropicModel,validAnthropicModel} from '@/lib/anthropic-model';
import {anthropicJson,anthropicModelCheck} from '@/lib/anthropic-request';
import {GEMINI_DEFAULT_MODEL,GEMINI_MODEL_FORMAT_ERROR,normalizeGeminiModel,validGeminiModel,geminiModelFailure} from '@/lib/gemini-model';
import {writingBriefLink} from '@/lib/writing-brief-validation';
import {contentStages} from '@/lib/content-presentation';
import {writingAction} from '@/lib/writing-actions';
import {writingBriefFile} from '@/lib/writing-brief-file';
import {writingBriefDocx} from '@/lib/writing-brief-docx';
import {writingSubmitted,writingCustomerEditor} from '@/lib/writing-workflow';
import {storedOrderPdf} from '@/lib/order-statement';
import {paymentReports} from '@/lib/payment-reports';
import {orderTrash} from '@/lib/order-trash';
import {liveOrderSql} from '@/lib/order-trash-sql';
import {assertAgency,agencyCustomers,agencyCustomer,saveAgencyCustomer,agencyCustomerArticles,agencyPublications,agencyUsedSites,importUsedSites,removeUsedSite,setUsedMode,usedSitesOf,usedSiteHitIn,agencyOverview,agencyTasks,adminAgencyView,agencyLinks,agencyNotes,addAgencyNote,changeAgencyNote,agencySettings,saveAgencySettings,agencyCalendar} from '@/lib/agency';
import {marketingStatus,setMarketing,marketingList,marketingCsv,marketingRemove} from '@/lib/marketing-consent';
import {MAIL_KINDS,mailPrefs,setMailPrefs,userByMailToken,unsubscribePage} from '@/lib/mail-prefs';
import {billingDefaults,setBillingProfile,invoiceCopyMail} from '@/lib/billing-profile';
import {requireUnusedReference} from '@/lib/payment-reference';
import {adminControlCenter,reviewPriceChange} from '@/lib/admin-control-center';
import {adminToday,addReminder,finishReminder,deleteReminder,approveLossHold} from '@/lib/admin-today';
import {maybeRunAnomalyCheck,dismissAnomaly} from '@/lib/admin-anomalies';
import {adminPulse} from '@/lib/admin-pulse';
import {adminUpdates,handleAdminUpdate,reopenAdminUpdate} from '@/lib/admin-updates';
import {israelDate} from '@/lib/admin-order-buckets';
import {adminOrders,adminOrderCte} from '@/lib/admin-order-data';
import {adminMonthReport} from '@/lib/admin-month-server';
import {framedWorkbook} from '@/lib/admin-report-workbook';
import {monthProfitWorkbook} from '@/lib/month-profit-workbook';
import {adminOrderFilterLabels} from '@/lib/admin-order-buckets';
import {adminLobbySearch} from '@/lib/admin-lobby-search';
import {sheetsAdmin,receiveSheets} from '@/lib/sheets-sync';
import {sheetsGoogleAdmin,scheduledSheetsPull} from '@/lib/sheets-google';
import {paymentEvidenceRows,orderPaymentEvidence} from '@/lib/payment-evidence';
import {canWorkOrder,isBankPayment,isCardPayment} from '@/lib/payment-state';
import {walletAvailable,cardAmount,completeOrderPayment} from '@/lib/split-payment';
import {recordUnappliedPayment,unappliedId,unappliedPaymentCount,adminUnappliedPayments,handleUnappliedPayment} from '@/lib/unapplied-payments';
import {walletUsageHistory} from '@/lib/wallet-usage';
import {ledgerView} from '@/lib/ledger-view';
import {orderSummarySql,fullyCancelledOrderSql} from '@/lib/order-summary';
import {requestOrderCancel,rejectOrderCancel,approveOrderCancel,assertNoCancelRequest} from '@/lib/cancel-request';
import {reopenApprovedArticle} from '@/lib/article-reopen';
import {issueForSupplier,issueForAdmin,requestSupplierIssue,dismissSupplierIssue,closeIssueOnReopen,ISSUE_KIND,issueRecordId} from '@/lib/supplier-article-request';
import {saveLinkReview,linkReviewForSupplier,linkReviewForAdmin,approveLinkReview,rejectLinkReview,LINK_REVIEW_KIND,linkReviewId} from '@/lib/supplier-link-review';
import {articleGuard,financialGuard,orderGuard} from '@/lib/monthly-order';
import {createOrder} from '@/lib/order-create';
import {accountManagementRoutes} from '@/lib/account-management';
import {pricingRoutes,pricingContext,pricedSite,catalogPricingMeta,warnPricing,personalLosses,pricingVersion,pricingGuard} from '@/lib/pricing';
import {minimumWarning,customerPrice} from '@/lib/pricing-rules';
import {saveCatalogBatch} from '@/lib/catalog-bulk';
import {financeRoutes,isTopUp} from '@/lib/finance';
import { workflowRoutes } from '@/lib/workflow-routes';
import { articleChecks, checkLink, verifyPublishedArticle } from '@/lib/checks';
import { writingRequestMail, articleMail, queueMail, mailFileByToken, paymentApprovedMail } from '@/lib/mail';
import { articleDocx } from '@/lib/delivery-docx';
import { articleDocxDisposition } from '@/lib/article-file-name';
import { closeMonth } from '@/lib/monthly';
import { sanitizeRichHtml, inlineImages, supplierContent } from '@/lib/rich-content';
import { dispatchArticle,adminArticleExtras,lossHeld } from '@/lib/publication';
import { siteStock, addStockPackage, linkOrphanSites, releaseSlotStatements } from '@/lib/supplier-stock';
import { addPoolStock } from '@/lib/supplier-pool';
import { supplierBilling, supplierOrder, supplierPackage, sendOrderSummary, updatePackagePayment } from '@/lib/supplier-orders';
import { supplierInvoiceRoute, supplierInvoiceFile, sendSupplierMonth, closeManualSupplierMonths } from '@/lib/supplier-month';
import { DEFAULT_SUPPLIER_EMAIL } from '@/lib/supplier-presentation';
import { contentHtml, signature, matchingSignature } from '@/lib/integrations';
import {resolveGoogle,acceptGoogle} from '@/lib/google-account';
import {sendAuthCode} from '@/lib/auth-code-mail';
import {stagingExport,importFromStaging} from '@/lib/staging-import';
import { aiArticleHtml } from '@/lib/ai-article-content';
import { env, waitUntil } from 'cloudflare:workers';
import { Row, websitePricing, calculateQuote, articleTransitions, httpUrl, plainText, textToHtml } from '@/lib/shared';
import { ApiError, db, stmt, one, all, parse, actor, admin, owns, assert, setting, saveSetting, audit, ensureCatalog, publicWebsite, website, websitesById, mapIn, settingsByKey, uid, now, hash, encrypt, connection, geminiServerKey, externalFetch, externalUrl, notify, syncOrder, basicAuth } from '@/lib/server';
import {hasAgencyCentre} from '@/lib/agency-shared';
import {PR_CONTENT_TYPE,PR_INTERVIEW_CENTS,PR_MAX_SITES,prSites,validInterview,validPhone,PHONE_ERROR} from '@/lib/pr';
export const dynamic = 'force-dynamic';
const response = (data: any, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const json = async (r: Request): Promise<Row> => { assert(Number(r.headers.get('content-length') || 0) <= 500000, 'הבקשה גדולה מדי', 413); const raw = await r.text(); assert(raw.length <= 500000, 'הבקשה גדולה מדי', 413); try {
    const result = JSON.parse(raw);
    assert(result && typeof result === 'object' && !Array.isArray(result), 'בקשה לא תקינה');
    return result;
}
catch {
    throw new ApiError(400, 'בקשה לא תקינה');
} };
const customerArticle=(a:Row,u:Row)=>{if(a.assigned_customer_id!==undefined)a={...a,data:JSON.stringify({...JSON.parse(a.data),customer_id:a.assigned_customer_id})};const row=u.role==='admin'?parse(a)!:customerArticleData(a);if(u.role!=='admin'&&writingSubmitted(row)&&['writing','revisions'].includes(row.status)&&!writingCustomerEditor(row)){row.content='';if(row.data)delete row.data.writing_brief_snapshot;}return row;};
const activityFor=(rows:Row[],u:Row)=>u.role==='admin'?rows:rows.map(row=>customerActivity(row,u));
const maxText = (s: any, max = 10000) => String(s || '').slice(0, max);
const adminKinds = ['supplier', 'bundle', 'instruction', 'package', 'announcement', 'newsletter', 'template'];
const ownKinds = ['customer', 'strategy', 'ticket', 'affiliate', 'payout'];
const aiDefaultModel = (provider = 'anthropic') => provider === 'anthropic' ? ANTHROPIC_DEFAULT_MODEL : provider === 'gemini' ? GEMINI_DEFAULT_MODEL : provider === 'openai' ? 'gpt-4.1-mini' : '';
// "מצאו לי אתרים מתאימים" (owner 27.11.2026): the AI connection the admin set; site reading asks for the small model.
// Security audit 01.12.2026: only these types may be an article's main/secondary image or open in the browser as a
// picture. Any other uploaded file (text/html, csv, txt...) is served as a download, so it can never render as a page.
const ARTICLE_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const isArticleImage = (f: Row | null | undefined) => !!f && ARTICLE_IMAGE_TYPES.includes(String(f.type));
function storedFileHeaders(f: Row, inline: boolean) {
    const picture = inline && isArticleImage(f);
    return { 'Content-Type': picture ? String(f.type) : 'application/octet-stream', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox", 'Content-Disposition': picture ? 'inline' : 'attachment' };
}
async function siteAi(): Promise<AiRun> {
    const c = await connection('ai');
    assert(c.enabled && c.secret, 'חיבור ה-AI אינו פעיל. מגדירים אותו ב״חיבורים והגדרות״.', 503);
    return async (prompt, cheap) => (await aiJson(cheap && aiProvider(c) === 'anthropic' ? { ...c, model: 'claude-haiku-5-5' } : c, prompt)).raw;
}
async function aiJson(c: Row, prompt: string) {
    const provider = aiProvider(c);
    const model = provider==='gemini'?normalizeGeminiModel(c.model||GEMINI_DEFAULT_MODEL):provider==='anthropic'?normalizeAnthropicModel(c.model)||ANTHROPIC_DEFAULT_MODEL:c.model||aiDefaultModel(provider);
    if (provider === 'anthropic') {
        assert(validAnthropicModel(model), ANTHROPIC_MODEL_FORMAT_ERROR);
        return { raw: await anthropicJson(c.secret, model, prompt, externalFetch), provider, model };
    }
    if (provider === 'gemini') {
        assert(validGeminiModel(model), GEMINI_MODEL_FORMAT_ERROR);
        const res = await geminiRequest('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': c.secret },
            body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json' } })
        }, externalFetch);
        const output: any = await res.json();
        const raw = output.candidates?.[0]?.content?.parts?.map((part: Row) => part.text || '').join('').trim();
        assert(raw, 'לא התקבל תוכן משירות ה-AI', 502);
        return { raw, provider, model };
    }
    const endpoint = provider === 'groq' ? 'https://api.groq.com/openai/v1/chat/completions' : provider === 'grok' ? 'https://api.x.ai/v1/chat/completions' : 'https://api.openai.com/v1/chat/completions';
    const res = await externalFetch(endpoint, { method: 'POST', headers: { 'Authorization': 'Bearer ' + c.secret, 'Content-Type': 'application/json' }, body: JSON.stringify({ model: model || 'gpt-4.1-mini', messages: [{ role: 'user', content: prompt }], response_format: { type: 'json_object' } }) });
    assert(res.ok, 'שירות ה-AI דחה את הבקשה. בדקו מפתח, מודל ויתרה', 502);
    const output: any = await res.json();
    const raw = output.choices?.[0]?.message?.content;
    assert(raw, 'לא התקבל תוכן משירות ה-AI', 502);
    return { raw, provider, model: model || 'gpt-4.1-mini' };
}
// A verified card payment event (webhook or PayPlus), in one shape: {status:'paid',currency:'ILS',event_id,amount_cents,order_id|topup_id}.
async function applyPaymentEvent(b: Row, r: Request) {
        if(b.topup_id||String(b.order_id||'').startsWith('topup:'))return response(await completeWalletCard(b));
        assert(b.status === 'paid' && b.currency === 'ILS' && b.event_id, 'אירוע התשלום אינו תקין');
        const order = await one('SELECT * FROM orders WHERE id=?', b.order_id);
        // The callback is signed by the provider, so the card was really charged. Money that cannot be applied to the
        // order is never dropped: it is recorded once for the admin (no credit and no refund happen here).
        const eventId = maxText(b.event_id, 100), event = 'payment:' + eventId;
        const payable = !!order && (isCardPayment(order)||((['invoice','bank_transfer','monthly'].includes(order.payment))&&!!await one("SELECT id FROM jobs WHERE id=? AND kind='payment_link' AND status='succeeded'",'payment-link:'+order.id))) && order.status!=='cancelled' && (order.paid||order.status==='pending'||order.payment==='monthly');
        if (order && !payable) await recordUnappliedPayment(order, eventId, b.amount_cents, 'order_not_payable');
        assert(order && payable, 'הזמנה אינה זמינה לתשלום', 409);
        if (order.paid) {
            if (await one('SELECT id FROM records WHERE id IN (?,?)', event, unappliedId(eventId))) return response({ ok: true, duplicate: true });
            await recordUnappliedPayment(order, eventId, b.amount_cents, 'order_already_paid');
            return response({ ok: true, unapplied: true });
        }
        // The customer may pay through a link made before an item was removed. That money was really charged, so the
        // order is settled and the difference goes to the wallet. Any other amount is refused.
        const dueNow=cardAmount(order),got=Number(b.amount_cents),linkJob=await one("SELECT data FROM jobs WHERE id=?",'payment-link:'+order.id),sent:number[]=linkJob?(JSON.parse(linkJob.data||'{}').amounts||[]):[];
        const surplus=got>dueNow&&Number.isSafeInteger(got)&&sent.includes(got)?got-dueNow:0;
        if (!(got===dueNow||surplus>0)) await recordUnappliedPayment(order, eventId, got, 'amount_mismatch');
        assert(got===dueNow||surplus>0, 'סכום התשלום אינו תואם', 409);
        if (await one('SELECT id FROM records WHERE id=?', event))
            return response({ ok: true, duplicate: true });
        const done = await completeOrderPayment(order,event,{amount_cents:b.amount_cents,payment_method:'card',reference:maxText(b.event_id,100),...(surplus?{surplus_credit:surplus}:{})},surplus?[stmt('INSERT INTO ledger(id,user_id,amount,reason,reference,created) VALUES (?,?,?,?,?,?)',uid(),order.user_id,surplus,'זיכוי הפרש תשלום '+order.number,'payment-surplus:'+order.id,now()),stmt('UPDATE users SET credits=credits+? WHERE id=?',surplus,order.user_id)]:[]);
        // Nothing was applied (the order was settled in the meantime): record it instead of reporting a verified payment.
        if ((done as Row).duplicate) { await recordUnappliedPayment(order, eventId, got, 'order_already_paid'); return response({ ok: true, unapplied: true }); }
        await audit({ id: order.user_id }, order.id, 'תשלום אומת באמצעות הספק', { event_id: b.event_id, amount: order.total });
        // Owner 23.11.2026: a card payment gets its חשבונית מס/קבלה from Green Invoice at once (only the card part of a split).
        await issueInvoiceSafely('greeninvoice:'+event,{kind:'order',target:order.id,user_id:order.user_id,method:'card',amount_cents:got,reference:eventId,split:order.payment==='credits_card'},new URL(r.url).origin);
        return response({ ok: true });
}
async function coupon(code: string, u: Row, subtotal: number) { if (!code)
    return null; const c = await one('SELECT * FROM coupons WHERE code=?', code.trim().toUpperCase()); assert(c && c.active, 'הקופון אינו זמין'); assert(!c.expires || new Date(c.expires).getTime() > Date.now(), 'תוקף הקופון הסתיים'); assert(!c.max_uses || c.uses < c.max_uses, 'הקופון נוצל במלואו'); assert(!c.user_email || c.user_email.toLowerCase() === u.email, 'הקופון אישי ללקוח אחר'); assert(subtotal >= c.min_total, 'סכום ההזמנה נמוך מהמינימום לקופון'); return c; }
async function cartItems(u: Row) { const pricing=await pricingContext(u.id); const items = (await all('SELECT c.*,w.name,w.url,w.price,w.active,w.data AS website_data FROM cart c JOIN websites w ON c.website_id=w.id WHERE c.user_id=? ORDER BY c.created', u.id)).map(r => { const site = JSON.parse(r.website_data); const item = parse(r)!; const priced = pricedSite({...r,id:r.website_id,data:r.website_data},pricing,true), publicationPrice = priced.price_cents; const editorialPrice = item.content_type === PR_CONTENT_TYPE ? PR_INTERVIEW_CENTS : item.editorial ? Number(item.editorial_words || 400) * 15 : 0; delete item.website_data; return { ...item, dr: site.dr ?? null, ur: site.ur ?? null, website: { id: r.website_id, name: r.name, url: r.url, procurement_verified: !!site.procurement_verified }, logo_url: site.logo_url || '', regular_price: Number(r.price), sale_price: publicationPrice, publication_price: publicationPrice, editorial_price: editorialPrice, price: publicationPrice + editorialPrice, price_cents: publicationPrice + editorialPrice, price_source: priced.price_source }; });
    const groups = new Map<string, Row[]>();
    for (const item of items) if (item.bundle_group) groups.set(item.bundle_group, [...(groups.get(item.bundle_group) || []), item]);
    // All the cart's bundles in one query, not one query per bundle group.
    const bundles = await mapIn('records', 'id', [...groups.values()].map(group => group[0].bundle_id), 'kind=?', 'bundle');
    for (const group of groups.values()) {
        const bundle = parse(bundles.get(String(group[0].bundle_id)) || null);
        const ids = bundle?.website_ids;
        const complete = bundle && bundle.active !== false && Number.isSafeInteger(bundle.price_cents) && Array.isArray(ids) && ids.length === group.length && ids.every((id: string) => group.filter(item => item.website_id === id).length === 1) && group.every(item => item.quantity === group[0].quantity && item.active);
        for (const item of group) { item.bundle_name = bundle?.name || 'חבילת פרסום'; item.bundle_applied = !!complete; }
        if (!complete) continue;
        const normal = group.reduce((sum, item) => sum + item.publication_price, 0);
        const target = bundle.price_cents;
        let allocated = 0;
        group.forEach((item, index) => {
            const price = index === group.length - 1 ? target - allocated : Math.floor(normal ? target * item.publication_price / normal : 0);
            allocated += price; item.publication_price = price; item.sale_price = price; item.price = price + item.editorial_price; item.price_cents = item.price;
        });
    }
    // A quote the customer approved: its prices, while all its sites are in the cart.
    return applyQuotePrices(u, items);
}
async function quote(u: Row, code = '') { const pricing_version=await pricingVersion();const items = await cartItems(u);assert(pricing_version===await pricingVersion(),'המחירים עודכנו תוך כדי החישוב. נסו שוב',409); assert(items.length, 'הסל ריק'); {const off=items.filter(x=>!x.active).map(x=>x.name);assert(!off.length,(off.length===1?'האתר '+off[0]+' כבר לא זמין לפרסום':'האתרים '+off.join(', ')+' כבר לא זמינים לפרסום')+'. הסירו '+(off.length===1?'אותו':'אותם')+' מהסל כדי להמשיך.');} const vatPercent = Number(await setting('vat', 18)); const subtotal = calculateQuote(items, 0, vatPercent).subtotal; const c = await coupon(code, u, subtotal); const eligible=items.filter(i=>!i.bundle_applied).reduce((sum,i)=>sum+i.price*i.quantity,0);const discount=Math.round(eligible*Number(c?.percent||0)/100),vat=Math.round((subtotal-discount)*vatPercent/100);const pricing_token=await hash(JSON.stringify(items.map(i=>[i.id,i.website_id,i.quantity,i.price,i.bundle_applied]).sort())+':'+discount+':'+vat);return {subtotal,discount,vat,total:subtotal-discount+vat,items,coupon:c,vatPercent,pricing_token,pricing_version}; }
async function normalizeBundle(input: Row, prior: Row = {}) {
    const b = { ...prior, ...input };
    if (input.websites) {
        const names = String(input.websites).split(',').map(x => x.trim()).filter(Boolean);
        const sites = await all('SELECT id,name,url FROM websites WHERE active=1');
        b.website_ids = names.map(name => { const w = sites.find(w => w.id === name || w.name.trim().toLowerCase() === name.toLowerCase() || w.url.replace(/\/$/, '') === name.replace(/\/$/, '')); assert(w, 'לא נמצא אתר בחבילה: ' + name); return w.id; });
    }
    assert(Array.isArray(b.website_ids) && b.website_ids.length > 0 && b.website_ids.length <= 30, 'בחרו בין אתר אחד ל־30 אתרים');
    assert(new Set(b.website_ids).size === b.website_ids.length, 'אין לבחור אותו אתר פעמיים בחבילה');
    const sites = [];
    for (const id of b.website_ids) assert(typeof id === 'string', 'מזהה אתר אינו תקין'); { const found = await mapIn('websites', 'id', b.website_ids); assert(b.website_ids.every((id: string) => found.has(id)), 'חלק מהאתרים שנבחרו כבר לא קיימים בקטלוג. רעננו את העמוד ובחרו אותם שוב.', 409); } for (const w of await websitesById(b.website_ids, true)) { assert(w.active, 'האתר ' + w.name + ' מושהה, ולכן אי אפשר לצרף אותו לחבילה'); sites.push(w); }
    if (input.price_ils !== undefined) b.price_cents = Math.round(Number(input.price_ils) * 100);
    if (b.price_cents != null) {
        assert(b.website_ids.length >= 2, 'חבילת מחיר משותף דורשת לפחות שני אתרים');
        assert(Number.isSafeInteger(b.price_cents) && b.price_cents > 0 && b.price_cents <= sites.reduce((sum, w) => sum + w.price_cents, 0), 'מחיר המבצע חייב להיות חיובי ולא גבוה מסכום מחירי האתרים');
        warnPricing([minimumWarning(b.name||'חבילה',b.price_cents,sites.every(w=>w.cost_cents!=null)?sites.reduce((sum,w)=>sum+w.cost_cents,0)+3000*(sites.length-1):null)],input.acknowledge); b.coupon = ''; b.discount = 0;
    } else if (b.coupon) { const c = await one('SELECT percent FROM coupons WHERE code=?', String(b.coupon).toUpperCase()); assert(c, 'יש ליצור קופון לפני שיוך לחבילה'); b.coupon = String(b.coupon).toUpperCase(); b.discount = c.percent; } else b.discount = 0;
    delete b.price_ils; delete b.websites;
    b.active = b.active !== false;
    return b;
}
// One request can check many briefs (a bundle or a PR order, one per site). The customer, its used sites and the
// attached files are the same for all of them, so they are read once per request through this cache, not per site.
type BriefCache = Map<string, Promise<any>>;
const briefCached = <T>(cache: BriefCache | undefined, key: string, load: () => Promise<T>): Promise<T> => { if (!cache) return load(); if (!cache.has(key)) cache.set(key, load()); return cache.get(key)!; };
// Bulk orders (owner 26.11.2026): an article marked "כתיבה עם AI" gets its draft only after the order is paid (card at once,
// bank transfer when the admin approves; monthly accounts like any other workable order). A few per minute from the
// maintenance tick. The draft waits for the customer to review and send; one email per order when the order's drafts are done.
// A failed draft keeps the article's own retry ("יצירה מחדש"). Nothing runs while AI writing is not configured.
async function autoAiDrafts(origin: string, perTick = 2) {
 const c = await connection('ai'); if (!(c.enabled && c.secret)) return { ai_drafts: 0 };
 const waiting = await all("SELECT * FROM articles WHERE status='draft' AND json_extract(data,'$.auto_ai')=1 AND json_extract(data,'$.auto_ai_started') IS NULL ORDER BY updated LIMIT 40");
 if (!waiting.length) return { ai_drafts: 0 };
 const orders = await mapIn('orders', 'id', waiting.map(a => a.order_id)), users = await mapIn('users', 'id', waiting.map(a => a.user_id));
 const ready = waiting.filter(a => { const o = parse(orders.get(String(a.order_id)) || null); return o && canWorkOrder(o) && !o.demo && users.has(String(a.user_id)) && !String(a.content || '').trim(); }).slice(0, perTick);
 let done = 0; const touched = new Set<string>();
 for (const row of ready) {
  const mark = await stmt("UPDATE articles SET data=json_set(data,'$.auto_ai_started',?) WHERE id=? AND json_extract(data,'$.auto_ai_started') IS NULL", now(), row.id).run();
  if (!mark.meta.changes) continue; touched.add(String(row.order_id));
  const a = (await one('SELECT * FROM articles WHERE id=?', row.id))!, u = users.get(String(row.user_id))!;
  try { await claimAiBudget(u, 'article'); const { execute } = await prepareAiDraft(a, u, c); await execute(); done++; }
  catch (e) { await audit(u, a.id, 'טיוטת AI אוטומטית לא נוצרה', { error: e instanceof Error ? e.message : String(e) }).catch(() => {}); }
 }
 for (const orderId of touched) {
  const left = await one("SELECT COUNT(*) AS n FROM articles WHERE order_id=? AND json_extract(data,'$.auto_ai')=1 AND json_extract(data,'$.auto_ai_started') IS NULL", orderId);
  if (Number(left?.n || 0)) continue;
  const results = await all("SELECT (SELECT j.status FROM jobs j WHERE j.kind='ai_generation' AND json_extract(j.data,'$.article_id')=a.id ORDER BY j.updated DESC LIMIT 1) AS status FROM articles a WHERE a.order_id=? AND json_extract(a.data,'$.auto_ai')=1", orderId);
  const ok = results.filter(x => x.status === 'succeeded').length, failed = results.length - ok;
  const o = parse(orders.get(orderId) || null)!, to = users.get(String(o.user_id))?.email;
  if (!to || !ok && !failed) continue;
  await queueMail('email:ai-drafts:' + orderId, String(o.user_id), { to, subject: 'הטיוטות להזמנה ' + o.number + ' מוכנות', text: (ok ? 'ה־AI כתב טיוטות ל־' + ok + ' כתבות בהזמנה ' + o.number + '. הן מחכות לכם באזור האישי: בודקים, משנים מה שצריך ושולחים לפרסום.' : '') + (failed ? (ok ? ' ' : '') + (failed === 1 ? 'טיוטה אחת לא נוצרה. ' : failed + ' טיוטות לא נוצרו. ') + 'אפשר ללחוץ „יצירה מחדש” בכתבה.' : ''), button: { label: 'לכתבות שלי', url: origin + '/articles' }, order_id: orderId }).catch(() => {});
 }
 return { ai_drafts: done };
}
// The AI draft of one article: shared by the article's "יצירת טיוטה" and the automatic drafts of bulk orders after
// payment (owner 26.11.2026). Claims the job (one at a time per version) and returns the work to run.
async function prepareAiDraft(a: Row, u: Row, c: Row) {
            const w = await website(a.website_id);
            const d = JSON.parse(a.data);
            const instructions = (await all("SELECT data FROM records WHERE kind='instruction'")).map(x => JSON.parse(x.data).text || '').join('\n');
            const cap=Number(w.max_words||0),words=cap?Math.min(Number(d.words)||cap,cap):d.words; // the site's word limit caps the AI draft (owner 23.11.2026)
            // Owner 27.11.2026 (Google's link guidance): the link phrases are written into the text itself, each once, in a natural
            // sentence of a body paragraph that explains them; never in a heading, a list or a separate line at the end.
            const linkPhrases = ['', '_2'].filter(x => d['target_url' + x] && String(d['anchor' + x] || '').trim()).map(x => String(d['anchor' + x]).trim());
            const linkRule = linkPhrases.length ? ` ביטויי קישור: ${linkPhrases.map(x => '«' + x + '»').join(' ו-')}. שלב כל ביטוי פעם אחת בלבד, בדיוק באותן מילים, בתוך משפט טבעי בגוף פסקה (<p>), כשהמשפט שסביבו מסביר לקורא במה מדובר ולמה זה רלוונטי. ${linkPhrases.length > 1 ? 'את הביטוי הראשון שלב בפסקה הראשונה או השנייה, ואת השני בפסקה אחרת בהמשך הכתבה, לא צמוד לראשון.' : 'שלב אותו בפסקה הראשונה או השנייה.'} אל תשים ביטוי קישור בכותרת, ברשימה, בפסקה נפרדת או בסוף הכתבה, ואל תכתוב תגיות קישור: הקישור יתווסף אוטומטית.` : '';
            const prompt = `כתוב כתבה מקורית בעברית בנושא ${d.topic}. כ-${words} מילים${cap?' (לא יותר מ-'+cap+' מילים)':''}. סגנון: ${d.style}. קהל: ${d.audience}. מותג: ${d.brand}. מילות מפתח: ${d.keywords} (שלב אותן בטבעיות, בלי דחיסה).${linkRule} הערות: ${d.notes}. הנחיות אתר: ${w.publishing_restrictions || ''}. הנחיות מערכת: ${instructions}. החזר JSON בלבד עם title, content (מחרוזת HTML עם פסקאות בתגיות <p> וכותרות משנה בתגיות <h2> אמיתיות בלבד), meta_description. אין לכתוב H2 כסימון טקסטואלי ואין להשתמש ב-Markdown. הכותרת הראשית נפרדת בשדה title. אל תוסיף קישורים שלא נמסרו. אל תמציא עובדות או טענות שלא נמסרו. אין לפרסם אוטומטית.`;
            const previousGeneration=await articleGenerationStatus(a.id);
            assert(previousGeneration?.status!=='writing','המאמר כבר בהכנה. אפשר לחזור אליו בעוד כמה שניות.',409);
            if(previousGeneration?.stale)await stmt("UPDATE jobs SET status='failed',data=json_set(data,'$.error',?),updated=? WHERE id=? AND status='writing'",previousGeneration.error,now(),previousGeneration.id).run();
            const job = 'ai:' + a.id + ':' + a.version;
            await stmt("DELETE FROM jobs WHERE id=? AND status='failed'",job).run();
            let generated: Row = {};
            const claimed=await stmt('INSERT OR IGNORE INTO jobs(id,user_id,kind,status,data,created,updated) VALUES (?,?,?,?,?,?,?)', job, u.id, 'ai_generation', 'writing', JSON.stringify({ article_id: a.id }), now(), now()).run();
            assert(claimed.meta.changes,'המאמר כבר בהכנה. אפשר לחזור אליו בעוד כמה שניות.',409);
            const execute=async()=>{
            try {
                const { raw, provider, model } = await aiJson(c, prompt);
                let data: Row;
                try {
                    data = JSON.parse(raw.replace(/^```json\s*|```$/g, ''));
                }
                catch {
                    throw new ApiError(502, 'ה-AI החזיר תוכן בפורמט לא תקין');
                }
                assert(data.title && data.content, 'תשובת AI חסרה כותרת או תוכן', 502);
                generated = { title: data.title, content: data.content };
                const result = await stmt("UPDATE articles SET title=?,content=?,data=?,status='draft',version=version+1,updated=? WHERE id=? AND version=?", maxText(data.title, 300), await aiArticleHtml(maxText(data.content, 150000), d), JSON.stringify({ ...d, meta_description: maxText(data.meta_description, 350) }), now(), a.id, a.version).run();
                assert(result.meta.changes, 'הכתבה עודכנה במהלך היצירה; הטקסט נמצא ביומן העבודה', 409);
                await stmt("UPDATE jobs SET status='succeeded',data=?,updated=? WHERE id=?", JSON.stringify({ article_id: a.id, title: data.title, content: data.content }), now(), job).run();
                await audit(u, a.id, 'נוצרה טיוטת AI', { provider, model });
                return;
            }
            catch (e) {
                const message=e instanceof GeminiRequestError?e.message:safeFailure(e);
                await stmt("UPDATE jobs SET status='failed',data=?,updated=? WHERE id=?", JSON.stringify({ article_id: a.id, error: message, ...(e instanceof GeminiRequestError?{provider_error:e.diagnostic}:{}), ...generated }), now(), job).run();
                throw e instanceof GeminiRequestError||e instanceof ApiError?e:new ApiError(502,message);
            }
            };
            return { job, execute };
}
async function validBrief(input: Row, w: Row, u: Row, cache?: BriefCache) { const d = { editorial: input.editorial === true, editorial_words: Math.max(100,Math.min(5000,Math.floor(Number(input.editorial_words)||400))), topic: maxText(input.topic, 500), brand: maxText(input.brand, 200), audience: maxText(input.audience, 500), style: maxText(input.style, 100), keywords: maxText(input.keywords, 300), target_url: httpUrl(input.target_url || ''), anchor: maxText(input.anchor, 200), target_url_2: httpUrl(input.target_url_2 || ''), anchor_2: maxText(input.anchor_2, 200), notes: maxText(input.notes, 6000), words: Math.max(300, Math.min(2500, Number(input.words) || 500)), content_type: input.content_type === PR_CONTENT_TYPE ? PR_CONTENT_TYPE : input.content_type === 'upload' ? 'upload' : 'ai', scheduled: input.scheduled || '', customer_id: input.customer_id || '', image_id: input.image_id || '', document_id: input.document_id || '', pixel: !!input.pixel, shared: !!input.shared, auto_ai: input.auto_ai === true && input.editorial !== true }; assert(d.topic, 'יש להזין נושא לכתבה'); if (d.content_type === PR_CONTENT_TYPE) {
    // A PR article (owner, 17.11.2026): written by our interviewer after a phone call, so the writing service is always on.
    const group = String(input.interview_group || ''); assert(/^[0-9a-f-]{36}$/.test(group), 'חסר מזהה ראיון');
    Object.assign(d, { editorial: true, interview: validInterview(input.interview), interview_group: group });
} if (w.single_link_only)
    assert(!d.target_url_2, 'באתר זה מותר קישור אחד בלבד'); if (d.scheduled) {
    try { d.scheduled=normalizeRequestedPublication(d.scheduled); } catch(e) { throw new ApiError(400,(e as Error).message); }
} if (d.customer_id) {
    const c = owns(u, await briefCached(cache, 'customer:' + d.customer_id, () => one('SELECT * FROM records WHERE id=? AND kind=?', d.customer_id, 'customer')));
    assert(c.kind === 'customer', 'לקוח לא תקין');
    // Agency centre: a site already used for this customer needs an explicit confirmation (spec section 7).
    if (hasAgencyCentre(u)) { const hit = usedSiteHitIn(await briefCached(cache, 'used:' + c.id, () => usedSitesOf(u, c.id)), w); if (hit) { assert(input.confirm_used_site === true || input.used_site_confirmed === true, 'USED_SITE:' + JSON.stringify({ site: w.name, customer: JSON.parse(c.data || '{}').name || '', ...hit }), 409); (d as Row).used_site_confirmed = true; } }
} const attached = [d.image_id, d.document_id].filter(Boolean), attachedFiles = await briefCached(cache, 'files:' + JSON.stringify(attached), () => mapIn('files', 'id', attached));
    for (const file of attached)
    owns(u, attachedFiles.get(String(file)) || null); if (d.image_id) assert(isArticleImage(attachedFiles.get(String(d.image_id))), 'יש לצרף קובץ תמונה תקין (JPG, PNG, WEBP או GIF)'); return d; }
type ResponseAccess={privileged:boolean};
async function handle(r: Request,access:ResponseAccess) {
    const p = new URL(r.url).pathname.replace(/^\/api\//, '').split('/');
    const method = r.method;
    const query = new URL(r.url).searchParams;
    if (!['GET', 'HEAD'].includes(method)) {
        const origin = r.headers.get('origin');
        assert(!origin || origin === new URL(r.url).origin, 'מקור הבקשה אינו מורשה', 403);
    }
    // "תנועה באתר" (owner 28.11.2026): a page view, from signed-in and signed-out visitors alike. No cookie, nothing personal.
    if(p[0]==='track'&&method==='POST'&&!p[1])return response(await trackView(r,await json(r),async()=>(await actor()).role==='admin').catch(()=>({ok:true})));
    if(p[0]==='sheets-sync'&&p[1]==='push'&&method==='POST'){const result=await receiveSheets(r);access.privileged=true;return response(result);}
    // Google sign-in: called only by the gateway over loopback, with the automation key (lib/google-account.ts).
    if(p[0]==='auth'&&p[1]==='google'&&['resolve','accept'].includes(p[2])&&method==='POST'){const key=String((env as any).POSTFLOW_AUTOMATION_KEY||'');assert(key&&matchingSignature(r.headers.get('authorization')||'','Bearer '+key),'נדרשת הרשאת שירות',403);const b=await json(r);return response(p[2]==='resolve'?await resolveGoogle(b):await acceptGoogle(b));}
    // 02.12.2026: e-mail + password accounts (gateway). Same two steps with provider 'email', and the one-time code mail.
    if(p[0]==='auth'&&p[1]==='email'&&['resolve','accept','send-code'].includes(p[2])&&method==='POST'){const key=String((env as any).POSTFLOW_AUTOMATION_KEY||'');assert(key&&matchingSignature(r.headers.get('authorization')||'','Bearer '+key),'נדרשת הרשאת שירות',403);const b=await json(r);if(p[2]==='send-code')return response(await sendAuthCode(b,new URL(r.url).origin));return response(p[2]==='resolve'?await resolveGoogle(b,'email'):await acceptGoogle(b,'email'));}
    if(p[0]==='maintenance'&&p[1]==='month-close'&&method==='POST'){const key=String((env as any).POSTFLOW_AUTOMATION_KEY||'');assert(key&&matchingSignature(r.headers.get('authorization')||'','Bearer '+key),'נדרשת הרשאת שירות',403);const b=await json(r);return response(await closeMonth(b.month,new URL(r.url).origin));}
    if(p[0]==='maintenance'&&p[1]==='scheduled-articles'&&method==='POST'){const key=String((env as any).POSTFLOW_AUTOMATION_KEY||'');assert(key&&matchingSignature(r.headers.get('authorization')||'','Bearer '+key),'נדרשת הרשאת שירות',403);const origin=new URL(r.url).origin;waitUntil(scheduledSheetsPull().catch(()=>{}));const exchanges=await syncExchanges(origin).catch(()=>null);const daily=await sendDailySummary(origin).catch(()=>({}));waitUntil(autoAiDrafts(origin).catch(()=>{}));waitUntil(siteAi().then(ai=>runSiteProfiles(ai,{limit:12})).catch(()=>{}));waitUntil(quoteReminders(origin).catch(()=>{}));waitUntil(autoSupplierReminders().catch(()=>{}));waitUntil(adminToday(()=>siteAi().catch(()=>null)).catch(()=>{}));waitUntil(maybeRunAnomalyCheck(()=>siteAi().catch(()=>null)).catch(()=>{}));return response({...daily,...await releaseScheduledApprovals(origin),...await dispatchScheduledArticles(origin),exchanges});}
    if(p[0]==='export'){const res=await stagingExport(r,p);if(res)return res;}
    if(p[0]==='selling'&&p[1]==='logo'&&p[2]&&method==='GET')return sellerLogo(p[2]);
    if(p[0]==='maintenance'&&p[1]==='seller-months'&&method==='POST'){const key=String((env as any).POSTFLOW_AUTOMATION_KEY||'');assert(key&&matchingSignature(r.headers.get('authorization')||'','Bearer '+key),'נדרשת הרשאת שירות',403);const origin=new URL(r.url).origin;return response({...(await closeSellerMonths(origin)),manual:await closeManualSupplierMonths(origin)});}
    if(p[0]==='branding'&&method==='GET')return response({brand:await setting('brand','פוסטפלואו')});
    const knowledgePublic=await knowledgePublicRoutes(r,p);if(knowledgePublic)return knowledgePublic;
    if(p[0]==='catalog-logo'&&p[1]&&method==='GET'){
        assert(/^[\da-f-]{36}$/i.test(p[1]),'לוגו לא נמצא',404);const image=await env.BUCKET?.get('public/catalog-logos/'+p[1]);assert(image,'לוגו לא נמצא',404);
        return new Response(image.body,{headers:{'Content-Type':image.httpMetadata?.contentType||'image/png','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'",'Cache-Control':'public, max-age=86400'}});
    }
    if(p[0]==='pricing-version'&&method==='GET')return response({pricing_version:await pricingVersion()});
    if (p[0] === 'catalog' && method === 'GET') {
        await ensureCatalog();
        const managing = query.get('scope') === 'admin';
        let viewer:Row|undefined;try{viewer=await actor();}catch(e){if(!(e instanceof ApiError)||e.status!==401)throw e;}if(managing){assert(viewer,'יש להתחבר כדי להמשיך',401);admin(viewer);}
        access.privileged=managing;
        const pricing_version=await pricingVersion(),pricing=await pricingContext(viewer?.id),meta=managing?await catalogPricingMeta():{};
        return response({ websites: (await all(managing ? `SELECT w.*,COALESCE(json_extract(w.data,'$.supplier_email'),(SELECT json_extract(r.data,'$.email') FROM records r WHERE r.id=json_extract(w.data,'$.supplier_id') AND r.kind='supplier'),'') AS supplier_email,COALESCE((SELECT sent_count FROM supplier_dispatch_counters c WHERE c.website_id=w.id AND c.demo=0),0) AS sent_real,COALESCE((SELECT sent_count FROM supplier_dispatch_counters c WHERE c.website_id=w.id AND c.demo=1),0) AS sent_demo FROM websites w WHERE json_extract(w.data,'$.archived_at') IS NULL ORDER BY dr DESC,name` : 'SELECT * FROM websites WHERE active=1 ORDER BY dr DESC,name')).map(w => managing ? ({ ...parse(w), ...websitePricing({ ...parse(w), price: w.price }),pricing_hints:Object.fromEntries((meta as Row).pricing_tiers.map((t:Row)=>{const fixed=(meta as Row).pricing_overrides.find((o:Row)=>o.owner_id===t.id&&o.website_id===w.id);return ['tier_'+t.id+'_ils',{calculated:customerPrice(parse(w)!,t,undefined,fixed?.price).customer_normal_price_cents,discount:t.discount_bps/100}];})),...Object.fromEntries((meta as Row).pricing_tiers.map((t:Row)=>['tier_'+t.id+'_ils',((meta as Row).pricing_overrides.find((o:Row)=>o.owner_id===t.id&&o.website_id===w.id)?.price??null)===null?'':(meta as Row).pricing_overrides.find((o:Row)=>o.owner_id===t.id&&o.website_id===w.id).price/100])) }) : pricedSite(w,pricing)), ...meta, pricing_version, ...(managing?{source: { count: 1186, date: '2026-10-04', url: 'https://ai.buypost.co.il/' }}:{}) });
    }
    // Owner 03.12.2026: "מבצעים וחבילות" is open to signed-out visitors. They read the active packages, in the same shape a
    // customer gets (customerSharedRecord); a signed-in request takes the usual path below.
    if (p[0] === 'records' && p[1] === 'bundle' && !p[2] && method === 'GET') {
        let viewer:Row|undefined;try{viewer=await actor();}catch(e){if(!(e instanceof ApiError)||e.status!==401)throw e;}
        if(!viewer)return response({records:(await all("SELECT r.*,'' AS user_name FROM records r WHERE kind='bundle' ORDER BY updated DESC LIMIT 1000")).map(row=>customerSharedRecord(row,'bundle')).filter((row:Row)=>row.active!==false)});
    }
    if (p[0] === 'payment-callback' && method === 'POST') {
        const raw = await r.text();
        assert(raw.length < 10000, 'הבקשה גדולה מדי', 413);
        const c = await connection('payments');
        assert(c.enabled && c.secret, 'החיבור אינו פעיל', 403);
        assert(matchingSignature(r.headers.get('x-postflow-signature') || '', await signature(c.secret, raw)), 'חתימת תשלום לא תקינה', 403);
        let b: Row;
        try {
            b = JSON.parse(raw);
        }
        catch {
            throw new ApiError(400, 'JSON לא תקין');
        }
        return await applyPaymentEvent(b, r);
    }
    // PayPlus calls here after a charge (owner 27.11.2026): signature and a fresh look-up at PayPlus, then the same flow.
    if (p[0] === 'payplus' && p[1] === 'callback' && method === 'POST') { const b = await payplusCallbackEvent(r); return b ? await applyPaymentEvent(b, r) : response({ ok: true, ignored: true }); }
    // E-mail preferences (owner 03.12.2026): the unsubscribe link of a mail. Its personal token is the key, so no sign-in.
    // GET shows the page (and the page posts back); POST makes the change. Gmail's one-click button posts the body
    // "List-Unsubscribe=One-Click"; the page posts do=off / do=on.
    if (p[0] === 'unsubscribe' && p[1] && p[2] && p[3] && !p[4] && ['GET','POST'].includes(method)) {
        const kind = MAIL_KINDS.find(k => k === p[2]), target = kind ? await userByMailToken(decodeURIComponent(p[1]), p[3]) : null, base = new URL(r.url).origin, action = new URL(r.url).pathname;
        const page = (state: 'confirm'|'done'|'undone'|'invalid', status = 200) => new Response(unsubscribePage({ state, kind, origin: base, action }), { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex', 'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; script-src 'sha256-YN8ofBZKEkRI6PvsgtRYSsMI/feRBhgfHL+HevHdSPQ='; form-action 'self'; base-uri 'none'; frame-ancestors 'none'" } });
        if (!kind || !target) return page('invalid', 404);
        if (method === 'GET') return page((await mailPrefs(target.id))[kind] ? 'confirm' : 'done');
        const raw = (await r.text()).slice(0, 2000), form = new URLSearchParams(raw), on = form.get('do') === 'on';
        await setMailPrefs(target, { [kind]: on }, 'link');
        return form.has('List-Unsubscribe') ? response({ ok: true }) : page(on ? 'undone' : 'done');
    }
    // A file from an email: the address carries the personal token of that message, so no sign-in is needed.
    if (p[0] === 'mail-file' && p[1] && method === 'GET') { const file = await mailFileByToken(p[1], Number(p[2])); assert(file, 'הקובץ אינו זמין. ייתכן שתוקף הקישור פג.', 404); return new Response(file.bytes as BodyInit, { headers: { 'Content-Type': file.content_type || 'application/octet-stream', 'Content-Disposition': "attachment; filename*=UTF-8''" + encodeURIComponent(file.filename), 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'", 'X-Robots-Tag': 'noindex' } }); }
    if (p[0] === 'supplier-invoice' && p[1]) return response(await supplierInvoiceRoute(r, p[1], method));
    if (p[0] === 'supplier' && p[1]) {
        const token = await one('SELECT * FROM tokens WHERE hash=? AND kind=?', await hash(p[1]), 'supplier');
        if (token?.used && (await one("SELECT status FROM articles WHERE id=?", token.resource))?.status === 'cancelled') assert(false, 'הכתבה בוטלה, ואין צורך לפרסם אותה', 410);
        // A used link shows a calm "closed" page once the article is published (owner decision, 11.11.2026).
        if (token?.used) {
            const done = await one("SELECT a.title,a.status,a.published_url,w.name AS website_name,w.url AS website_url FROM articles a JOIN websites w ON w.id=a.website_id WHERE a.id=?", token.resource);
            if (method === 'GET' && done && ['published','demo_completed'].includes(done.status)) return response({ closed: true, article: { title: done.title, website_name: done.website_name, website_url: done.website_url || '', published_url: done.published_url || '' } });
            assert(false, 'הקישור הזה כבר אינו פעיל. אם צריך, פנו אלינו.', 410);
        }
        assert(token, 'הקישור אינו תקין. בדקו שהעתקתם אותו במלואו מהמייל.', 403);
        assert(Date.parse(token.expires) > Date.now(), 'פג תוקף הקישור. פנו אלינו ונשלח קישור חדש.', 403);
        const a = await one('SELECT a.*,w.name AS website_name,w.url AS website_url FROM articles a JOIN websites w ON w.id=a.website_id WHERE a.id=?', token.resource);
        assert(a, 'כתבה לא נמצאה', 404);
        if(method==='GET'&&query.get('asset')==='word'){return new Response(await articleDocx(a) as BodyInit,{headers:{'Content-Type':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','Content-Disposition':articleDocxDisposition(a),'Cache-Control':'private, no-store'}});}
        if(method==='GET'&&['image','document','inline'].includes(query.get('asset')||'')){const data=JSON.parse(a.data);const fileId=query.get('asset')==='inline'?(await inlineImages(a.content)).find(i=>i.id===query.get('image'))?.id:query.get('asset')==='image'?(query.get('secondary')==='1'?data.secondary_image_id:data.image_id):data.document_id;assert(fileId,'לכתבה לא צורף קובץ',404);const f=await one('SELECT * FROM files WHERE id=?',fileId);assert(f,'הקובץ לא נמצא',404);const blob=await env.BUCKET?.get(f.key);assert(blob,'הקובץ לא נמצא',404);return new Response(blob.body,{headers:query.get('asset')==='document'?{'Content-Type':f.type,'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Content-Disposition':'attachment'}:storedFileHeaders(f,true)});}
        if (method === 'GET')
            return response({ article: { id: a.id, title: a.title, content: await supplierContent(a.content,'/api/supplier/'+p[1]+'?asset=inline&image='), website_name: a.website_name,website_url: a.website_url||'',scheduled:JSON.parse(a.data).scheduled||'',meta_description:JSON.parse(a.data).meta_description||'',client_notes:JSON.parse(a.data).client_notes||'',secondary_image:!!JSON.parse(a.data).secondary_image_id,secondary_image_credit:JSON.parse(a.data).secondary_image_credit||'',image_credit:JSON.parse(a.data).image_credit||'',image_credit_url:JSON.parse(a.data).image_credit_url||'',image:!!JSON.parse(a.data).image_id,document:!!JSON.parse(a.data).document_id,cancel_pending:!!JSON.parse(a.data).cancel_pending,waiting_fixes:!!JSON.parse(a.data).supplier_hold_at&&a.status!=='sent',issue:await issueForSupplier(a),link_review:await linkReviewForSupplier(a) }, expires: token.expires });
        if (method === 'POST') {
            const b = await json(r);
            // Owner decision (22.11.2026): the same link also takes a request for fixes or a rejection; it only reaches the admin.
            if(b.issue)return response(await requestSupplierIssue(a,token,b,new URL(r.url).origin));
            assert(!(await issueForSupplier(a))?.open,'שלחתם בקשה למנהל, והיא ממתינה לתשובה. נא להמתין עם הפרסום',409);
            assert(!JSON.parse(a.data).cancel_pending,'הכתבה ממתינה לביטול; דיווח פרסום חסום',409);
            assert(!(JSON.parse(a.data).supplier_hold_at&&a.status!=='sent'),'הכתבה חזרה ללקוח לתיקונים. נא להמתין עם פרסום הכתבה עד שנשלח הנחיות מעודכנות',409);
            // 24.11.2026 An address that is not a link gets its own message, not the general "הפעולה לא הושלמה".
            let url='';try{url=httpUrl(b.url);}catch{assert(false,'הקישור לא תקין. יש להדביק את הכתובת המלאה של הכתבה, שמתחילה ב־https://');}
            assert(url, 'יש להזין קישור לפרסום');assert(a.status==='sent','הכתבה כבר טופלה',409);const w=await website(a.website_id,true);const checked:Row=await verifyPublishedArticle(url,w.url,a);if(!checked.ok&&checked.manual_review)return response(await saveLinkReview(a,url,checked,{id:token.user_id},'token'));assert(checked.ok,checked.message,422);
            const publication=publicationPeriod();
            const reportResult=await db().batch([articleGuard(a),stmt('UPDATE tokens SET used=1 WHERE id=? AND used=0', token.id), stmt("UPDATE articles SET status='published',published_url=?,version=version+1,updated=?,data=json_set(data,'$.published_month',?,'$.published_at',?) WHERE id=? AND status='sent'", url, publication.stamp,publication.month,publication.stamp,a.id), stmt('INSERT INTO activity(id,user_id,resource,action,data,created) VALUES (?,?,?,?,?,?)', uid(), token.user_id, a.id, 'הספק דיווח על פרסום', JSON.stringify({ url }), now())]);
            assert(reportResult[1].meta.changes===1,'קישור הספק כבר נוצל',403);await stmt("UPDATE jobs SET status='completed',updated=? WHERE id=?",now(),'publication:'+a.id).run();await stmt("UPDATE tokens SET used=1 WHERE kind='supplier' AND resource=?",a.id).run();await articleMail({...a,published_url:url},'published',new URL(r.url).origin);await syncOrder(a.order_id);
            return response({ ok: true });
        }
    }
    let u: Row;
    if (p[0] === 'v1') {
        const bearer = r.headers.get('authorization') || '';
        assert(bearer.startsWith('Bearer '), 'נדרש מפתח API', 401);
        const token = await one('SELECT * FROM tokens WHERE hash=? AND kind=?', await hash(bearer.slice(7)), 'api');
        assert(token && !token.used && Date.parse(token.expires) > Date.now(), 'מפתח API אינו תקף', 401);
        u = (await one('SELECT * FROM users WHERE id=?', token.user_id))!;if(u)u={...u,role:'api'};
        assert(u, 'משתמש לא נמצא', 401);
        p.shift();
        const action = String(p[0]);
        if (action === 'pricelist') {
            await ensureCatalog();
            const pricing=await pricingContext(u.id);return response({ websites: (await all('SELECT * FROM websites WHERE active=1 ORDER BY name')).map(w=>pricedSite(w,pricing)) });
        }
        assert(['cart', 'quote', 'checkout', 'orders', 'articles'].includes(p[0]), 'הפעולה אינה זמינה ב-API', 403);
    }
    else
        u = await actor();
    access.privileged=u.role==='admin';
    if(u.role==='admin'&&method==='GET'){const origin=new URL(r.url).origin;await releaseScheduledApprovals(origin);await dispatchScheduledArticles(origin);}
    // 24.11.2026 What tonight's 18:00 summary mail would say right now (admin only, sends nothing).
    if(p[0]==='admin'&&p[1]==='daily-summary'&&method==='GET'){admin(u);const d=israelDay(new Date());return response({day:d.day,text:await dailySummaryText(d.start,d.day.slice(8,10)+'.'+d.day.slice(5,7)+'.'+d.day.slice(0,4))});}
    if(p[0]==='selling'&&p[1]==='articles'&&p[2]&&method==='POST'){
        // 24.11.2026 Also the supplier whose e-mail is written on the site (see customer-sellers.ts).
        const delivery=await one("SELECT j.id FROM jobs j JOIN articles a ON a.id=json_extract(j.data,'$.article_id') JOIN websites w ON w.id=a.website_id LEFT JOIN seller_sites s ON s.website_id=a.website_id AND s.user_id=? WHERE j.id=? AND j.kind='supplier_publication' AND ((json_extract(j.data,'$.owner_user_id')=? AND s.id IS NOT NULL) OR "+ownMail+") AND COALESCE(json_extract(j.data,'$.demo'),0)=0",u.id,decodeURIComponent(p[2]),u.id,mailOf(u));
        assert(delivery,'הפרסום לא נמצא',404);p.splice(0,p.length,'supplier-inbox',delivery.id);
    }
    // Exchange suppliers (owner 23.11.2026): the supplier's exchanges and site picker (no prices), and taking a site.
    if(p[0]==='selling'&&p[1]==='exchanges'){
        const supplierId=await exchangeSupplierOf(u.id);
        if(method==='GET'&&!p[2]){if(!supplierId)return response({exchange_account:false});await syncExchanges(new URL(r.url).origin);return response({exchange_account:true,...await supplierExchanges(supplierId)});}
        assert(supplierId,'החשבון אינו של ספק החלפות',403);
        if(method==='GET'&&p[2]==='sites')return response({sites:await exchangeSites(supplierId)});
        if(method==='POST'&&p[2]==='take')return response(await takeExchange(u,await json(r),(q,b)=>createOrder(u,u,q,b)),201);
    }
    // Admin: one supplier's exchanges with costs, a manual correction, the default cost and the sites open for exchanges.
    if(p[0]==='admin'&&p[1]==='exchanges'){
        admin(u);
        if(method==='GET'&&!p[2]){await syncExchanges(new URL(r.url).origin);return response(await adminSupplierExchanges(String(new URL(r.url).searchParams.get('supplier')||'')));}
        if(method==='POST'&&p[2]==='adjust'){const b=await json(r);return response(await adjustExchangeBalance(u,String(b.supplier_id||''),b));}
        if(p[2]==='settings'){if(method==='GET')return response({default_cents:await exchangeDefaultCents()});if(method==='PATCH'){const b=await json(r),v=Math.round(Number(b.default_ils)*100);assert(Number.isSafeInteger(v)&&v>=0&&v<=10000000,'סכום אינו תקין');await saveSetting('exchange_default_cents',v);await audit(u,'exchange_settings','עלות ברירת מחדל להחלפה עודכנה',{cents:v});return response({default_cents:v});}}
        if(method==='POST'&&p[2]==='sites'){const b=await json(r),id=String(b.website_id||''),on=b.available===true;const w=await one('SELECT id,data FROM websites WHERE id=?',id);assert(w,'האתר לא נמצא',404);const d=JSON.parse(w.data||'{}');
            if(on){assert(Number.isSafeInteger(Number(d.cost_cents))&&Number(d.cost_cents)>=0&&d.cost_cents!==null&&d.cost_cents!==undefined,'יש להגדיר לאתר עלות לפני שמסמנים אותו להחלפה',409);assert(d.stock_mode!=='exchange','אתר של ספק החלפות אינו נפתח להחלפה',409);}
            await stmt("UPDATE websites SET data=json_set(data,'$.exchange_available',?),updated=? WHERE id=?",on?1:0,now(),id).run();await audit(u,id,on?'האתר נפתח להחלפות':'האתר הוסר מההחלפות');return response({ok:true,available:on});}
    }
    const sellerResponse=await customerSellerRoutes(r,p,u);if(sellerResponse)return sellerResponse;
    const knowledgeAdmin=await knowledgeAdminRoutes(r,p,u,json);if(knowledgeAdmin)return knowledgeAdmin;
    const pricingResponse=await pricingRoutes(r,p,u,json);if(pricingResponse)return pricingResponse;
    // "הצעות מחיר" (owner 27.11.2026): the admin's quotes and chat, and the customer's pending quotes and approval.
    {const trafficResult=await trafficRoutes(r,p,u);if(trafficResult)return response(trafficResult);}
    {const quoteResult=await priceQuoteRoutes(r,p,u,json,validBrief);if(quoteResult)return quoteResult instanceof Response?quoteResult:response(quoteResult);}
    const financeResponse=await financeRoutes(r,p,u,json);if(financeResponse)return financeResponse;
    const accountResponse=await accountManagementRoutes(r,p,u);if(accountResponse)return accountResponse;
    const workflowResponse=await workflowRoutes(r,p,u);if(workflowResponse)return workflowResponse;
    if (p[0] === 'supplier-inbox') {
        const seller=await one('SELECT user_id FROM seller_profiles WHERE user_id=?',u.id);
        // 24.11.2026 Whoever signs in with the e-mail an article was sent to is that article's supplier, whatever the account type.
        const rows = (await all("SELECT j.* FROM jobs j WHERE j.kind='supplier_publication' ORDER BY j.created DESC")).map(parse).filter(j => j && (u.role==='admin' || String(j.recipient_email||'').toLowerCase()===mailOf(u) || (!!j.owner_user_id&&j.owner_user_id===u.id)));
        assert(u.role==='admin'||u.role==='supplier'||seller||rows.length,'הגישה זמינה לספק מורשה',403);
        if (method==='GET' && !p[1]) return response({ deliveries:u.role==='admin'?rows:rows.map(row=>supplierDelivery(row!)) });
        const job=rows.find(j=>j!.id===decodeURIComponent(p[1] || '')); assert(job,'המשלוח לא נמצא',404);
        const article=parse(await one('SELECT * FROM articles WHERE id=?',job.article_id)); assert(article,'כתבה לא נמצאה',404);
        if(method==='GET'&&query.get('asset')==='word')return new Response(await articleDocx(article) as BodyInit,{headers:{'Content-Type':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','Content-Disposition':articleDocxDisposition(article),'Cache-Control':'private, no-store'}});
        if (method==='GET' && query.get('inline')){const image=(await inlineImages(article.content)).find(i=>i.id===query.get('inline'));assert(image,'התמונה אינה חלק מהמשלוח',404);const f=await one('SELECT * FROM files WHERE id=?',image.id);assert(f,'התמונה לא נמצאה',404);const blob=await env.BUCKET?.get(f.key);assert(blob,'התמונה לא נמצאה',404);return new Response(blob.body,{headers:storedFileHeaders(f,true)});}
        if (method==='GET' && query.get('image')==='1') { const f=await one('SELECT * FROM files WHERE id=?',(query.get('secondary')==='1'?article.secondary_image_id:article.image_id)||''); assert(f,'תמונה לא נמצאה',404); const blob=await env.BUCKET?.get(f.key); assert(blob,'תמונה לא נמצאה',404); return new Response(blob.body,{headers:storedFileHeaders(f,true)}); }
        if (method==='GET') return response({delivery:u.role==='admin'?job:supplierDelivery(job),article:{id:article.id,title:article.title,content:await supplierContent(article.content,'/api/supplier-inbox/'+encodeURIComponent(job.id)+'?inline='),image_id:article.image_id,image_credit:article.image_credit,image_credit_url:article.image_credit_url,secondary_image_id:article.secondary_image_id,secondary_image_credit:article.secondary_image_credit,meta_description:article.meta_description,client_notes:article.client_notes,scheduled:article.scheduled||'',status:article.status,cancel_pending:!!article.cancel_pending}});
        if (method==='POST') { const b=await json(r); assert(!article.cancel_pending,'הכתבה ממתינה לביטול; דיווח פרסום חסום',409); assert(article.status==='sent','הכתבה אינה ממתינה לפרסום',409); assert(!['blocked','failed','requested','writing'].includes(job.status),'המשלוח אינו מוכן',409); assert(job.demo||String(b.url||'').trim(),'יש להזין קישור לפרסום');let url='';if(!job.demo){try{url=httpUrl(b.url||'');}catch{assert(false,'הקישור לא תקין. יש להדביק את הכתובת המלאה של הכתבה, שמתחילה ב־https://');}} if(!job.demo){const w=await website(article.website_id,true);const check:Row=await verifyPublishedArticle(url,w.url,article);if(!check.ok&&check.manual_review)return response(await saveLinkReview(article,url,check,u,'inbox'));assert(check.ok,check.message,422);}
            const publication=publicationPeriod();await db().batch([articleGuard(article),stmt("UPDATE articles SET status=?,published_url=?,version=version+1,updated=?,data=json_set(data,'$.published_month',?,'$.published_at',?) WHERE id=? AND status='sent'",job.demo?'demo_completed':'published',url,publication.stamp,publication.month,publication.stamp,article.id),stmt('UPDATE jobs SET status=?,updated=? WHERE id=?',job.demo?'demo_completed':'completed',now(),job.id)]);
            if(!job.demo){await stmt("UPDATE tokens SET used=1 WHERE kind='supplier' AND resource=?",article.id).run();await articleMail({...article,published_url:url},'published',new URL(r.url).origin);}await audit(u,article.id,job.demo?'הספק השלים הדגמת פרסום':u.role==='admin'?'מנהל דיווח על פרסום':'הספק דיווח על פרסום',{url}); await syncOrder(article.order_id); return response({ok:true}); }
    }
    const trashMove=await orderTrash(r,p,u,json);if(trashMove)return response(trashMove);
    // An order in the trash is gone for the customer: no payment report either way.
    if(p[0]==='orders'&&p[2]==='payment-report'&&u.role!=='admin')assert(!(await one("SELECT id FROM orders WHERE id=? AND NOT "+liveOrderSql('orders'),p[1]||'')),'ההזמנה אינה זמינה',404);
    const reportedPayment=await paymentReports(r,p,u,json);if(reportedPayment)return response(reportedPayment);
    if(p[0]==='payment-alerts'&&method==='GET'){admin(u);return response({orders:(await all("SELECT o.*,u.name AS user_name,u.email FROM orders o JOIN users u ON u.id=o.user_id WHERE o.paid=0 AND "+liveOrderSql()+" AND NOT "+fullyCancelledOrderSql()+" AND o.status IN ('pending','awaiting_approval') AND o.payment IN ('invoice','bank_transfer') AND COALESCE(json_extract(o.data,'$.demo'),0)=0 ORDER BY o.created")).map(parse)});}
    // The admin views a customer's centre as that customer (owner's decision 4, 12.11.2026): read only, each opening logged.
    if (p[0] === 'admin' && p[1] === 'agency-view' && p[2]) {
        admin(u); assert(method === 'GET', 'צפייה בלבד: אי אפשר לשנות דבר מכאן', 403);
        const target = await one('SELECT * FROM users WHERE id=?', p[2]); assert(target && hasAgencyCentre(target), 'לחשבון הזה אין ניהול לקוחות', 404);
        if (!p[3]) { await audit(u, target.id, 'צפייה במרכז הלקוחות של החשבון (קריאה בלבד)', {}); return response({ user: { id: target.id, name: target.name || '', company: target.company || '', role: target.role } }); }
        // Every section the admin opens is logged too, once per section in ten minutes so the log stays readable.
        { const section = [p[3], p[5]].filter(Boolean).join('/'), action = 'צפייה במרכז הלקוחות של החשבון: ' + maxText(section, 60); if (!await one('SELECT id FROM activity WHERE user_id=? AND resource=? AND action=? AND created>?', u.id, target.id, action, new Date(Date.now() - 600000).toISOString())) await audit(u, target.id, action, p[4] ? { customer_id: maxText(p[4], 100) } : {}); }
        u = target; p.splice(0, 3, 'agency');
    }
    if (p[0] === 'agency') {
        assertAgency(u);
        if (p[1] === 'customers' && !p[2] && method === 'GET') return response(await agencyCustomers(u));
        if (p[1] === 'customers' && !p[2] && method === 'POST') return response(await saveAgencyCustomer(u, null, await json(r)), 201);
        if (p[1] === 'customers' && p[2] && !p[3] && method === 'GET') return response({ customer: await agencyCustomer(u, p[2]) });
        if (p[1] === 'customers' && p[2] && !p[3] && method === 'PATCH') return response(await saveAgencyCustomer(u, p[2], await json(r)));
        if (p[1] === 'customers' && p[2] && p[3] === 'articles' && method === 'GET') return response(await agencyCustomerArticles(u, p[2]));
        if (p[1] === 'publications' && !p[2] && method === 'GET') return response(await agencyPublications(u, new URL(r.url).searchParams));
        if (p[1] === 'overview' && !p[2] && method === 'GET') return response(await agencyOverview(u));
        if (p[1] === 'calendar' && !p[2] && method === 'GET') return response(await agencyCalendar(u, String(new URL(r.url).searchParams.get('month') || '')));
        if (p[1] === 'settings' && !p[2] && method === 'GET') return response(await agencySettings(u));
        if (p[1] === 'settings' && !p[2] && method === 'PATCH') return response(await saveAgencySettings(u, await json(r)));
        if (p[1] === 'tasks' && !p[2] && method === 'GET') return response(await agencyTasks(u));
        if (p[1] === 'customers' && p[2] && p[3] === 'links' && !p[4] && method === 'GET') return response(await agencyLinks(u, p[2]));
        if (p[1] === 'customers' && p[2] && p[3] === 'notes') {
            if (!p[4] && method === 'GET') return response(await agencyNotes(u, p[2]));
            if (!p[4] && method === 'POST') return response(await addAgencyNote(u, p[2], await json(r)), 201);
            if (p[4] && method === 'PATCH') return response(await changeAgencyNote(u, p[2], decodeURIComponent(p[4]), await json(r)));
            if (p[4] && method === 'DELETE') return response(await changeAgencyNote(u, p[2], decodeURIComponent(p[4]), null));
        }
        if (p[1] === 'customers' && p[2] && p[3] === 'used-sites') {
            if (!p[4] && method === 'GET') return response(await agencyUsedSites(u, p[2]));
            if (!p[4] && method === 'PATCH') { const b = await json(r); return response(await setUsedMode(u, p[2], String(b.mode || ''))); }
            if (p[4] === 'import' && method === 'POST') { const b = await json(r); return response(await importUsedSites(u, p[2], String(b.text || ''))); }
            if (p[4] === 'remove' && method === 'POST') { const b = await json(r); return response(await removeUsedSite(u, p[2], String(b.domain || ''), String(b.path || ''))); }
        }
        assert(false, 'הבקשה אינה נתמכת', 404);
    }
    if (p[0] === 'me' && p[1] === 'mail-prefs' && !p[2]) {
        if (method === 'GET') return response({ prefs: await mailPrefs(u.id) });
        if (method === 'PATCH') { const b = await json(r); return response({ ok: true, prefs: await setMailPrefs(u, b.prefs || {}, 'account') }); }
    }
    if (p[0] === 'me' && p[1] === 'billing' && !p[2] && method === 'GET') return response({ billing: await billingDefaults(u.id) });
    if (p[0] === 'me' && p[1] === 'marketing' && method === 'PATCH') {
        const b = await json(r); assert(typeof b.subscribed === 'boolean', 'בקשה לא תקינה');
        await setMarketing(u, b.subscribed, 'account'); return response({ ok: true, marketing: await marketingStatus(u.id) });
    }
    if (p[0] === 'admin' && p[1] === 'agency' && p[2] && !p[3] && method === 'GET') {
        admin(u); const target = await one('SELECT * FROM users WHERE id=?', p[2]); assert(target, 'החשבון לא נמצא', 404);
        await audit(u, target.id, 'צפייה בלקוחות הסוכנות', {}); return response(await adminAgencyView(target));
    }
    if (p[0] === 'admin' && p[1] === 'marketing') {
        admin(u);
        if (!p[2] && method === 'GET') return response(await marketingList());
        if (p[2] === 'export' && method === 'GET') { await audit(u, 'marketing-list', 'ייצוא רשימת הדיוור השיווקי'); return new Response(await marketingCsv(), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename=megalinks-newsletter.csv', 'Cache-Control': 'no-store' } }); }
        if (p[2] === 'remove' && method === 'POST') { const b = await json(r); return response(await marketingRemove(u, String(b.text || '').slice(0, 200000))); }
    }
    if (p[0] === 'me') {
        if (method === 'GET') {
            const payments=u.role==='admin'?(await one("SELECT COUNT(*) AS n FROM orders o WHERE paid=0 AND status<>'cancelled' AND "+liveOrderSql()+" AND NOT "+fullyCancelledOrderSql()+" AND ((status IN ('pending','awaiting_approval') AND payment IN ('invoice','bank_transfer') AND COALESCE(json_extract(data,'$.demo'),0)=0) OR EXISTS(SELECT 1 FROM records r WHERE r.id='payment-report:'||o.id AND json_extract(r.data,'$.status')='pending'))"))!.n+await unappliedPaymentCount():0;
            return response({ user: {...u,credits_available:await walletAvailable(u),marketing:await marketingStatus(u.id),monthly_account:await one('SELECT * FROM credit_accounts WHERE user_id=?',u.id)}, counts: {...await one("SELECT (SELECT COUNT(*) FROM orders o WHERE o.user_id=? AND "+liveOrderSql()+") AS orders,(SELECT COUNT(*) FROM articles WHERE (?=1 OR user_id=?) AND status=?) AS approvals,(SELECT COUNT(*) FROM cart WHERE user_id=?) AS cart", u.id, u.role==='admin'?1:0, u.id, 'admin_review', u.id),payments} });
        }
        if (method === 'PATCH') {
            const b = await json(r);
            assert(!maxText(b.phone,30)||maxText(b.phone,30)===String(u.phone||'')||validPhone(b.phone),PHONE_ERROR);
            // 03.12.2026: the invoice details (invoice name, ח.פ, extra invoice e-mail) are saved with the same button.
            await setBillingProfile(u, b);
            await stmt('UPDATE users SET name=?,phone=?,company=? WHERE id=?', maxText(b.name, 100) || u.name, maxText(b.phone, 30), maxText(b.company, 200), u.id).run();
            return response({ ok: true });
        }
    }
    if (p[0] === 'cart' && p[1] === 'bundle' && method === 'POST') {
        const b = await json(r); const bundle = parse(await one('SELECT * FROM records WHERE id=? AND kind=?', b.bundle_id, 'bundle'));
        assert(bundle && bundle.active !== false, 'החבילה אינה זמינה', 404);
        assert(Array.isArray(bundle.website_ids) && bundle.website_ids.length, 'לחבילה לא הוגדרו אתרים');
        const group = uid(), statements = [], briefCache: BriefCache = new Map();
        for (const w of await websitesById(bundle.website_ids)) { const id = w.id; assert(w.active, 'אחד האתרים בחבילה אינו פעיל'); const brief = await validBrief({ ...b, topic: b.topic || 'כתבה עבור ' + w.name, words: b.words || 500 }, w, u, briefCache); statements.push(stmt('INSERT INTO cart(id,user_id,website_id,quantity,data,created) VALUES (?,?,?,?,?,?)', uid(), u.id, id, 1, JSON.stringify({ ...brief, bundle_id: bundle.id, bundle_group: group }), now())); }
        await db().batch(statements); return response({ added: statements.length, coupon: bundle.coupon || '' }, 201);
    }
if (p[0] === 'pr' && p[1] === 'cart' && method === 'POST') {
        // PR page (owner, 17.11.2026): one interview for one or more sites. Every site becomes its own cart line, all lines
        // share one interview id, and each article is written differently from the same call.
        const b = await json(r); const ids = [...new Set((Array.isArray(b.sites) ? b.sites : []).map(String))];
        assert(ids.length >= 1 && ids.length <= PR_MAX_SITES, 'יש לבחור בין אתר אחד ל-' + PR_MAX_SITES + ' אתרים');
        // Only the sites the PR page offers (live, active, not archived; the owner's chosen ones once marked).
        const offered = new Set((await prSites()).map(s => s.id)); assert(ids.every(id => offered.has(id)), 'אחד האתרים אינו זמין לכתבות יח״צ', 404);
        const interview = validInterview(b.interview), group = uid(), statements = [], briefCache: BriefCache = new Map();
        for (const w of await websitesById(ids)) {
            assert(w.active, 'אחד האתרים אינו זמין כרגע');
            const brief = await validBrief({ topic: 'כתבת יח״צ: ' + interview.business_name, brand: interview.business_name, target_url: interview.link, notes: interview.topic, content_type: PR_CONTENT_TYPE, interview, interview_group: group, editorial: true }, w, u, briefCache);
            statements.push(stmt('INSERT INTO cart(id,user_id,website_id,quantity,data,created) VALUES (?,?,?,?,?,?)', uid(), u.id, w.id, 1, JSON.stringify(brief), now()));
        }
        await db().batch(statements); return response({ added: statements.length, interview_group: group }, 201);
    }
if (p[0] === 'site-match' && method === 'POST') { const b = await json(r); const run = await siteAi(); return response(await recommendSites(u, b as any, async (prompt, cheap) => { await claimAiBudget(u, 'match'); return run(prompt, cheap); })); }
if (p[0] === 'cart') {
        if (method === 'GET')
            // Owner 29.11.2026: the invoice name and ח.פ / ת.ז of the customer's last order fill the checkout form again.
            { const billing = await billingDefaults(u.id);
                // 03.12.2026: the invoice details saved in "פרטי החשבון" come first; the last order fills what is not saved there.
                return response({ items: await cartItems(u), billing_defaults: billing }); }
        if (method === 'POST') {
            const b = await json(r);
            const w = await website(b.website_id);
            const brief = await validBrief(b, w, u);
            const quantity = Math.max(1, Math.min(20, Math.floor(Number(b.quantity) || 1)));
            const id = uid();
            await stmt('INSERT INTO cart(id,user_id,website_id,quantity,data,created) VALUES (?,?,?,?,?,?)', id, u.id, w.id, quantity, JSON.stringify(brief), now()).run();
            return response({ id }, 201);
        }
        if (p[1] && method === 'DELETE') {
            const line = owns(u, await one('SELECT * FROM cart WHERE id=?', p[1]));
            await stmt('DELETE FROM cart WHERE id=?', p[1]).run();
            // A line of an approved price quote: the quote's special prices are cancelled for the rest.
            await quoteLineRemoved({ id: line.user_id }, line);
            return response({ ok: true });
        }
        if (p[1] && method === 'PATCH') {
            const item = owns(u, await one('SELECT * FROM cart WHERE id=?', p[1]));
            const b = await json(r);
            const w = await website(item.website_id);
            const brief = await validBrief({ ...JSON.parse(item.data), ...b }, w, u);
            const asked = Math.max(1, Math.min(20, Math.floor(Number(b.quantity) || item.quantity)));
            // A price-quote line stays at one publication; extra units go to a regular line of the same site (its normal price).
            const quoteLine = !!JSON.parse(item.data).quote_id, quantity = quoteLine ? 1 : asked;
            if (quoteLine && asked > 1) {
                const plain = await one("SELECT id,quantity FROM cart WHERE user_id=? AND website_id=? AND id<>? AND json_extract(data,'$.quote_id') IS NULL AND json_extract(data,'$.bundle_group') IS NULL ORDER BY created LIMIT 1", item.user_id, item.website_id, item.id);
                if (plain) await stmt('UPDATE cart SET quantity=? WHERE id=?', Math.min(20, Number(plain.quantity) + asked - 1), plain.id).run();
                else await stmt('INSERT INTO cart(id,user_id,website_id,quantity,data,created) VALUES (?,?,?,?,?,?)', uid(), item.user_id, item.website_id, asked - 1, JSON.stringify(brief), now()).run();
            }
            await stmt('UPDATE cart SET data=?,quantity=? WHERE id=?', JSON.stringify({ ...brief, ...(JSON.parse(item.data).bundle_group ? { bundle_id: JSON.parse(item.data).bundle_id, bundle_group: JSON.parse(item.data).bundle_group } : {}), ...(JSON.parse(item.data).quote_id ? { quote_id: JSON.parse(item.data).quote_id } : {}) }), quantity, item.id).run();
            return response({ ok: true });
        }
    }
    if (p[0] === 'quote' && method === 'POST') {
        const b = await json(r);
        const q = await quote(u, b.coupon);
        return response({ ...q, coupon: q.coupon ? { code: q.coupon.code, percent: q.coupon.percent } : null });
    }
    if (p[0] === 'checkout' && method === 'POST') {
        const b = await json(r);
        assert(/^[a-zA-Z0-9-]{10,100}$/.test(b.idempotency || ''), 'מזהה הבקשה אינו תקין');
        const attempt=await one('SELECT data FROM records WHERE id=?','purchase:'+u.id+':'+b.idempotency);if(attempt)return response(JSON.parse(attempt.data));
        const existing = await one('SELECT id,number,status FROM orders WHERE user_id=? AND idempotency=?', u.id, b.idempotency);
        if (existing)
            return response(existing);
        const q = await quote(u, b.coupon);
        assert(b.pricing_token===q.pricing_token, 'פרטי המחירים השתנו. יש לרענן ולאשר שוב את סיכום ההזמנה',409);
        assert(Number(b.expected_total) === q.total, 'מחיר ההזמנה השתנה. רעננו את סיכום ההזמנה לפני אישור', 409);
        const demo = ['demo_card','demo_bit','demo_transfer','demo_credits','demo_monthly'].includes(b.payment);
        const monthly = ['monthly','demo_monthly'].includes(b.payment);
        if(monthly){const account=await one('SELECT * FROM credit_accounts WHERE user_id=?',u.id);assert(account?.enabled,'החשבון אינו מאושר לחשבון חודשי',403);assert((demo?account.demo_balance:account.balance)+q.total<=account.credit_limit,'ההזמנה חורגת ממסגרת החשבון החודשי',409);}
        assert(!demo||(env as any).POSTFLOW_ALLOW_DEMO_CHECKOUT==='true','מסלולי הדגמה אינם זמינים לרכישה באתר',403);
        assert(['card','invoice', 'credits','demo_card','demo_bit','demo_transfer','demo_credits','demo_monthly','monthly'].includes(b.payment), 'אמצעי תשלום אינו זמין');
        assert(b.accepted === true, 'יש לאשר את תנאי ההזמנה');
        if(b.payment==='card'||(b.payment==='credits'&&await walletAvailable(u)<q.total)){const c=await connection('payments');assert(cardReady(c),'נדרשת השלמה באשראי, אך חיבור הסליקה טרם הופעל. היתרה לא חויבה וההזמנה לא בוצעה',503);}

        const created=await createOrder(u,u,q,b);
        await quotesOrdered(q.items,String((created as Row).id||'')).catch(()=>{});
        // The newsletter box at checkout is separate and optional: only a ticked box subscribes; an empty box changes nothing.
        if(b.marketing===true)await setMarketing(u,true,'checkout');
        return response(created,201);
    }
    if (p[0] === 'orders') {
        if (method === 'GET' && !p[1]) {
            const rows = await all(u.role === 'admin' && query.get('scope') === 'all' ? `SELECT o.*,${orderSummarySql()},(SELECT settled FROM monthly_charges c WHERE c.order_id=o.id) AS payment_settled,(SELECT COUNT(*) FROM articles a WHERE a.order_id=o.id) AS item_count,u.name AS user_name,u.email FROM orders o JOIN users u ON u.id=o.user_id WHERE ${liveOrderSql()} ORDER BY o.created DESC LIMIT 1000` : `SELECT o.*,${orderSummarySql()},(SELECT settled FROM monthly_charges c WHERE c.order_id=o.id) AS payment_settled,(SELECT COUNT(*) FROM articles a WHERE a.order_id=o.id) AS item_count FROM orders o WHERE o.user_id=? AND ${liveOrderSql()} ORDER BY o.created DESC LIMIT 1000`, ...(u.role === 'admin' && query.get('scope') === 'all' ? [] : [u.id]));
            const receipts=u.role==='admin'?await paymentEvidenceRows():[];return response({orders:rows.map(raw=>{const o=parse(raw)!;return u.role==='admin'?{...o,payment_confirmation:orderPaymentEvidence(o,receipts)}:o;})});
        }
        const order = owns(u, await one(`SELECT o.*,${orderSummarySql()},(SELECT name FROM users WHERE id=o.user_id) AS user_name,(SELECT email FROM users WHERE id=o.user_id) AS user_email,(SELECT phone FROM users WHERE id=o.user_id) AS user_phone,(SELECT settled FROM monthly_charges c WHERE c.order_id=o.id) AS payment_settled FROM orders o WHERE id=?`, p[1]));
        if(order.data&&JSON.parse(order.data).trashed_at){assert(u.role==='admin','ההזמנה אינה זמינה',404);assert(method==='GET','ההזמנה בפח. יש לשחזר אותה לפני כל פעולה',409);}
        if(p[2]==='statement.pdf'&&method==='GET'){const pdf=await storedOrderPdf(order.id,new URL(r.url).origin);return new Response(pdf.bytes,{headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="'+pdf.filename+'"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});}
        // Official document from Green Invoice issued by hand (owner 29.11.2026): the window's details, and issuing it once.
        if (p[2] === 'official-document') {
            admin(u);
            if (method === 'GET') return response(await officialDraft(order.id));
            if (method === 'POST') return response(await issueOfficial(u, order.id, await json(r), new URL(r.url).origin));
        }
        // Moving items between the customer's monthly orders (owner 30.11.2026): the window's details, and the move.
        if (p[2] === 'move-items') {
            admin(u);
            if (method === 'GET') return response(await moveDraft(order.id));
            if (method === 'POST') return response(await moveItems(u, order.id, await json(r)));
        }
        if (p[2] === 'invoice') {
            if (method === 'POST') {
                admin(u); const b = await json(r); const f = owns(u, await one('SELECT * FROM files WHERE id=?', b.file_id));
                assert(f.type === 'application/pdf', 'יש לצרף חשבונית או קבלה בקובץ PDF');
                const blob = await env.BUCKET?.get(f.key); assert(blob, 'הקובץ לא נמצא', 404);
                const current=parse(order)!;if(b.expected_file_id!==undefined)assert(String(b.expected_file_id)===String(current.invoice_file_id||''),'מסמך ההזמנה השתנה. יש לרענן לפני החלפה',409);const stamp=now();const documentType=['invoice','receipt','invoice_receipt'].includes(b.document_type)?b.document_type:'invoice_receipt';
                const history=[...(Array.isArray(current.invoice_history)?current.invoice_history:[]),...(current.invoice_file_id?[{file_id:current.invoice_file_id,attached_at:current.invoice_attached_at,attached_by:current.invoice_attached_by,document_type:current.invoice_document_type,document_number:current.invoice_document_number}]:[])];
                const data={...JSON.parse(order.data),invoice_file_id:f.id,invoice_attached_at:stamp,invoice_attached_by:u.id,invoice_document_type:documentType,invoice_document_number:maxText(b.document_number,100),invoice_history:history};
                const recipient=await one('SELECT email FROM users WHERE id=?',order.user_id);const mailId='email:invoice:'+order.id+':'+uid();const mail={to:recipient?.email,subject:'מסמך תשלום זמין להזמנה '+order.number,text:'חשבונית / קבלה צורפה להזמנה '+order.number+'. ניתן להוריד אותה מתוך הארנק.',button:{label:'לארנק ולמסמכים שלי',url:new URL(r.url).origin+'/wallet'},demo:!!current.demo,order_id:order.id};
                const saved=await db().batch([stmt("UPDATE orders SET data=json_set(data,'$.invoice_file_id',?,'$.invoice_attached_at',?,'$.invoice_attached_by',?,'$.invoice_document_type',?,'$.invoice_document_number',?,'$.invoice_history',json(?),'$.invoice_event',?),updated=? WHERE id=? AND COALESCE(json_extract(data,'$.invoice_file_id'),'')=?",f.id,stamp,u.id,documentType,data.invoice_document_number,JSON.stringify(history),mailId,stamp,order.id,current.invoice_file_id||''),stmt("INSERT INTO jobs(id,user_id,kind,status,data,created,updated) SELECT ?,?,'email','requested',?,?,? WHERE EXISTS(SELECT id FROM orders WHERE id=? AND json_extract(data,'$.invoice_event')=?)",mailId,order.user_id,JSON.stringify(mail),stamp,stamp,order.id,mailId)]);assert(saved[0].meta.changes,'המסמך השתנה במקביל. יש לרענן לפני החלפה',409);
                await audit(u, order.id, 'מסמך חשבונית צורף להזמנה', {file_id:f.id,previous_file_id:current.invoice_file_id||'',document_number:data.invoice_document_number});let mailStatus='failed';try{mailStatus=(await queueMail(mailId,order.user_id,mail))?.status||'requested';}catch{}if(!current.demo)await invoiceCopyMail(mailId,order.user_id,mail);
                return response({ok:true,mail_status:mailStatus});
            }
            if (method === 'GET') {
                const fileId = JSON.parse(order.data).invoice_file_id; assert(fileId, 'טרם צורפה חשבונית להזמנה', 404);
                const f = await one('SELECT * FROM files WHERE id=?',fileId); assert(f && f.type === 'application/pdf', 'המסמך לא נמצא', 404);
                const blob = await env.BUCKET?.get(f.key); assert(blob,'המסמך לא נמצא',404);
                return new Response(blob.body,{headers:{'Content-Type':'application/pdf','Content-Disposition':`${query.get('view')==='inline'?'inline':'attachment'}; filename*=UTF-8''${encodeURIComponent('invoice-'+String(order.number).replace(/[^a-zA-Z0-9-]/g,'')+'.pdf')}`,'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store','Content-Security-Policy':"default-src 'none'"}});
            }
        }
        if (method === 'GET')
            return response({ ...(u.role==='admin'?{payment_confirmation:orderPaymentEvidence(parse(order)!,await paymentEvidenceRows(order.user_id))}:{}),order: parse(order), articles: (await all(`SELECT a.*,${articleCustomerColumns}${u.role==='admin'?','+exchangeCostColumns:''},w.name AS website_name,w.url AS website_url,json_extract(o.data,'$.vat_percent') AS order_vat_percent FROM articles a LEFT JOIN websites w ON w.id=a.website_id JOIN orders o ON o.id=a.order_id ${articleCustomerJoins} WHERE a.order_id=?`, order.id)).map(a=>customerArticle(a,u)), activity: activityFor(await all('SELECT a.*,u.name AS actor FROM activity a JOIN users u ON u.id=a.user_id WHERE resource=? ORDER BY created DESC', order.id),u) });
        if (p[2] === 'payment-link' && method === 'POST') {
            // Owner 01.12.2026: a customer who chose a bank transfer may pay by card instead ("מעדיפים לשלם באשראי?").
            // Not once they reported a transfer: that money may already be on its way, so a card charge could be a double payment.
            assert(!JSON.parse(order.data).demo && !order.paid && order.status!=='cancelled'&&(isCardPayment(order)||order.payment==='monthly'||(isBankPayment(order)&&order.status==='pending')), 'קישור אשראי זמין רק להזמנה שנבחר לה תשלום באשראי');
            if(isBankPayment(order))assert(!await one("SELECT id FROM records WHERE id=? AND json_extract(data,'$.status')='pending'",'payment-report:'+order.id),'כבר דיווחתם על העברה להזמנה הזו. אם תרצו לשלם באשראי במקום, דברו איתנו ונבטל את הדיווח.',409);
            const c = await connection('payments');
            assert(cardReady(c), 'סליקה טרם הוגדרה. ניתן לפנות למנהל לאימות העברה', 503);
            if(order.payment==='monthly'){const owner=await one('SELECT * FROM users WHERE id=?',order.user_id);assert(owner,'לקוח לא נמצא',404);const closing=await prepareOrderStatement(order.user_id,order.id,order.total,u.id,new URL(r.url).origin);if(closing.operations.length)await db().batch([financialGuard(owner),...closing.operations]);}
            const job = 'payment-link:' + order.id;
            const prior = await one('SELECT * FROM jobs WHERE id=?', job);
            // A link is good only for the amount it was made for. After an item was removed from the unpaid order,
            // a new link is made for what is left; the amounts already sent out are remembered for the callback.
            const due=cardAmount(order),priorData=prior?JSON.parse(prior.data||'{}'):{},issued:number[]=Array.isArray(priorData.amounts)?priorData.amounts:[];
            const stale=prior?.status==='succeeded'&&(priorData.amount_cents===undefined?Number(JSON.parse(order.data).refund_total||0)>0:Number(priorData.amount_cents)!==due);
            if (prior?.status === 'succeeded' && !stale)
                return response({payment_url:priorData.payment_url,order_id:order.id});
            if(stale){const again=await stmt("UPDATE jobs SET status='writing',updated=? WHERE id=? AND status='succeeded'",now(),job).run();assert(again.meta.changes,'בקשת הסליקה כבר בטיפול',409);}
            else if(prior){assert(prior.status==='failed','בקשת הסליקה כבר בטיפול. נסו שוב בעוד רגע',409);const retry=await stmt("UPDATE jobs SET status='writing',updated=? WHERE id=? AND status='failed'",now(),job).run();assert(retry.meta.changes,'בקשת הסליקה כבר בטיפול',409);}else await stmt('INSERT INTO jobs(id,user_id,kind,status,data,created,updated) VALUES (?,?,?,?,?,?,?)', job, u.id, 'payment_link', 'writing', JSON.stringify({ order_id: order.id }), now(), now()).run();
            try {
                const payer = await one('SELECT name,email FROM users WHERE id=?', order.user_id), orderData = JSON.parse(order.data);
                const payment_url = await gatewayPaymentUrl(c, job+':'+due, { event: 'create_payment', order_id: order.id, order_number: order.number, amount_cents: due, currency: 'ILS', customer: orderData, return_url:new URL('/order-confirmed/'+order.id,r.url).href,cancel_url:new URL(isBankPayment(order)?'/order-confirmed/'+order.id:'/wallet',r.url).href,callback_url: new URL('/api/payment-callback', r.url).href }, { name: orderData.invoice_name || payer?.name, email: payer?.email, phone: orderData.phone });
                await stmt("UPDATE jobs SET status='succeeded',data=?,updated=? WHERE id=?", JSON.stringify({ payment_url, order_id: order.id, amount_cents: due, amounts: [...new Set([...issued,...(priorData.amount_cents!==undefined?[Number(priorData.amount_cents)]:[]),due])] }), now(), job).run();
                return response({ payment_url });
            }
            catch (e) {
                await stmt("UPDATE jobs SET status='failed',updated=? WHERE id=?", now(), job).run();
                throw e;
            }
        }
        if (p[2] === 'approve' && method === 'POST') {
            admin(u);
            assert(order.status === 'awaiting_approval', 'ההזמנה אינה ממתינה לאישור', 409);
            const sites = await all('SELECT w.* FROM articles a JOIN websites w ON w.id=a.website_id WHERE a.order_id=?', order.id);
            assert(sites.length && sites.every(w => w.active && JSON.parse(w.data).procurement_verified), 'יש לאמת הסכם לכל אתרי ההזמנה בניהול האתרים לפני אישור', 409);
            await stmt("UPDATE orders SET status='pending',updated=? WHERE id=? AND status='awaiting_approval'", now(), order.id).run();
            await audit(u, order.id, 'הבקשה אושרה במחיר שהוזמן');
            return response({ ok: true });
        }
        if (p[2] === 'paid' && method === 'POST') {
            admin(u);
            const b = await json(r);
            assert(!JSON.parse(order.data).demo&&!order.paid&&['pending','awaiting_approval'].includes(order.status)&&isBankPayment(order),'אימות ידני זמין רק להזמנה שממתינה לאישור העברה בנקאית',409);
            assert(b.confirmed===true,'יש לאשר שהכספים התקבלו בפועל בחשבון הבנק');
            const paymentDate=String(b.payment_date||'');assert(/^\d{4}-\d{2}-\d{2}$/.test(paymentDate)&&!isNaN(Date.parse(paymentDate))&&new Date(paymentDate).toISOString().slice(0,10)===paymentDate&&paymentDate<=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jerusalem'}).format(new Date()),'יש להזין תאריך קבלת תשלום תקין');
            if(b.expected_total!==undefined)assert(Number(b.expected_total)===order.total,'סכום ההזמנה השתנה; יש לרענן לפני האישור',409);
            assert(maxText(b.reference, 300).length > 2, 'יש להזין אסמכתת תשלום');
            await requireUnusedReference(maxText(b.reference,300),order.id,b.confirm_duplicate_reference);
            const closedAt=now();await completeOrderPayment(order,'manual-paid:'+order.id,{reference:maxText(b.reference,300),payment_date:paymentDate,payment_method:'bank_transfer',amount_cents:order.total,actor:u.id},[stmt("UPDATE records SET data=json_set(data,'$.status','approved','$.handled_by',?,'$.handled_at',?),updated=? WHERE id=? AND json_extract(data,'$.status')='pending'",u.id,closedAt,closedAt,'payment-report:'+order.id)]);
            await audit(u, order.id, 'תשלום אומת ידנית', { method:'bank_transfer' });await paymentApprovedMail(order.id,new URL(r.url).origin);
            return response({ ok: true });
        }
        // A customer only asks: the admin approves (the cancel below) or rejects the request.
        // Owner 01.12.2026: the customer cancels an unpaid bank-transfer order at once ("ביטול ההזמנה" in העדכונים שלך).
        // Only before any money: not paid, no transfer reported (checked below), nothing sent to a site, not a demo.
        // Every other customer cancel stays a request for the admin.
        const cancelBody = p[2] === 'cancel' && method === 'POST' ? await json(r) : null;
        const selfCancel = !!cancelBody && u.role !== 'admin' && cancelBody.unpaid_self_cancel === true;
        if (selfCancel) { assert(u.id === order.user_id, 'רק הלקוח של ההזמנה יכול לבטל אותה', 403); assert(isBankPayment(order) && !order.paid && order.status === 'pending' && !JSON.parse(order.data).demo && !JSON.parse(order.data).on_account, 'אפשר לבטל בעצמך רק הזמנה בהעברה בנקאית שעוד לא שולמה. לביטול אחר יש לשלוח בקשה.', 409); }
        if (p[2] === 'cancel' && method === 'POST' && u.role !== 'admin' && !selfCancel) return response(await requestOrderCancel(order, u, cancelBody!, new URL(r.url).origin));
        if (p[2] === 'cancel-request' && p[3] === 'reject' && method === 'POST') return response(await rejectOrderCancel(order, u, await json(r), new URL(r.url).origin));
        if (p[2] === 'cancel' && method === 'POST') {
            const articles = await all(`SELECT a.*,${articleCustomerColumns},w.name AS website_name,w.url AS website_url,json_extract(o.data,'$.vat_percent') AS order_vat_percent FROM articles a LEFT JOIN websites w ON w.id=a.website_id JOIN orders o ON o.id=a.order_id ${articleCustomerJoins} WHERE a.order_id=?`, order.id);
            assert(!['cancelled', 'completed'].includes(order.status), 'ההזמנה כבר נסגרה');
            assert(articles.every(a => !['sent', 'published'].includes(a.status)), 'לא ניתן לבטל כתבה שכבר נשלחה לפרסום');
            assert(!order.paid || order.payment === 'credits' || u.role === 'admin', 'תשלום חיצוני דורש טיפול מנהל');
            // A reported payment is money the customer says they already sent. Cancelling would hide it from every queue,
            // so the report must be approved or rejected first (approved: the cancel then records the refund).
            const pendingReport = await one("SELECT id FROM records WHERE id=? AND json_extract(data,'$.status')='pending'", 'payment-report:' + order.id);
            assert(!pendingReport, u.role === 'admin' ? 'קיים דיווח תשלום ממתין להזמנה. יש לאשר או לדחות אותו בדיווחי התשלום לפני ביטול ההזמנה.' : 'דיווחתם על תשלום להזמנה הזו. כדי לבטל אותה יש לפנות אלינו, ונטפל גם בכסף ששולם.', 409);
            const b = cancelBody!;
            if (order.paid && order.payment !== 'credits')
                assert(b.reference, 'נדרשת אסמכתת החזר חיצוני');
            const refundUser=await one('SELECT * FROM users WHERE id=?',order.user_id);assert(refundUser,'הלקוח לא נמצא',404);
            const ops = [financialGuard(refundUser),orderGuard(order),stmt('INSERT INTO records(id,kind,user_id,data,created,updated) VALUES (?,?,?,?,?,?)', 'cancel:' + order.id, 'cancellation', u.id, '{}', now(), now()), stmt("UPDATE orders SET status='cancelled',updated=? WHERE id=? AND status<>'cancelled'", now(), order.id), stmt("UPDATE articles SET status='cancelled',version=version+1,updated=? WHERE order_id=?", now(), order.id),
                // Same release as an item refund: a blocked or failed supplier send leaves the delivery-problems queue, and any reserved stock slot returns.
                ...articles.flatMap(a => releaseSlotStatements(a.id, u.id, 'ההזמנה בוטלה'))];
            if (order.paid && order.payment === 'credits') {
                const remaining=Math.max(0,order.total-Number(JSON.parse(order.data).paid_refund_total||0));
                if(remaining)ops.push(stmt('INSERT INTO ledger(id,user_id,amount,reason,reference,created) VALUES (?,?,?,?,?,?)',uid(),order.user_id,remaining,'החזר הזמנה '+order.number,'refund:'+order.id,now()),stmt('UPDATE users SET credits=credits+? WHERE id=?',remaining,order.user_id));
                ops.push(stmt("UPDATE orders SET data=json_set(data,'$.paid_refund_total',?,'$.refund_total',COALESCE(json_extract(data,'$.refund_total'),0)+?) WHERE id=?",order.total,remaining,order.id));
            }
            const data = JSON.parse(order.data);
            if(data.on_account){const col=data.demo?'demo_balance':'balance';const charge=await one('SELECT * FROM monthly_charges WHERE order_id=?',order.id);assert(!charge?.settled,'הזמנה בחשבון חודשי שכבר שולמה דורשת טיפול זיכוי נפרד',409);if(charge)assert(!await one("SELECT id FROM records WHERE id=?",'monthly:'+charge.month+':'+order.user_id+':'+charge.demo),'החשבון החודשי כבר נסגר; נדרש טיפול זיכוי נפרד',409);ops.push(stmt(`UPDATE credit_accounts SET ${col}=${col}-(SELECT COALESCE(SUM(amount),0) FROM monthly_charges WHERE order_id=? AND settled=0) WHERE user_id=?`,order.id,order.user_id),stmt('DELETE FROM monthly_charges WHERE order_id=? AND settled=0',order.id));}
            if (data.coupon && !data.demo)
                // The coupon may have been deleted since (no row: nothing changes). Orders that keep the coupon's id only
                // give the use back to that same coupon, not to a new one that reuses the code.
                ops.push(stmt('UPDATE coupons SET uses=MAX(0,uses-1) WHERE code=? AND (? IS NULL OR id=?)', data.coupon, data.coupon_id || null, data.coupon_id || null));
            await db().batch(ops);
            await refreshOrderStatement(order.id);
            await audit(u, order.id, selfCancel ? 'הזמנה בוטלה על ידי הלקוח לפני תשלום' : 'הזמנה בוטלה', { reason: selfCancel ? 'ביטול עצמי לפני תשלום' : b.reason || '', reference: b.reference || '' });
            await approveOrderCancel(order, u, maxText(b.reason, 1500), new URL(r.url).origin);
            return response({ ok: true });
        }
    }
    if (p[0] === 'articles') {
        if(p[1]==='customer-options'&&method==='GET')return response(await articleCustomerList(u));
        if (method === 'GET' && !p[1]) {
            const scope = u.role === 'admin' && query.get('scope') === 'all';
            return response({ articles: (await all(`SELECT a.*,${articleCustomerColumns},o.number,o.paid,o.created AS purchased_at,w.name AS website_name,w.url AS website_url,json_extract(w.data,'$.logo_url') AS website_logo,u.name AS user_name FROM articles a JOIN orders o ON o.id=a.order_id JOIN websites w ON w.id=a.website_id JOIN users u ON u.id=a.user_id ${articleCustomerJoins} WHERE ${liveOrderSql()}${scope ? '' : ' AND a.user_id=?'} ORDER BY a.updated DESC LIMIT 2000`, ...(scope ? [] : [u.id]))).map(a=>customerArticle(a,u)) });
        }
        const a = owns(u, await one(`SELECT a.*,${articleCustomerColumns} FROM articles a ${articleCustomerJoins} WHERE a.id=?`, p[1]));
        if(p[2]==='customer'&&method==='POST')return response(await assignArticleCustomer(a,u,await json(r)));
        if(method!=='GET'){const purchase=parse(await one('SELECT * FROM orders WHERE id=?',a.order_id));assert(purchase&&canWorkOrder(purchase),'יש להשלים את התשלום לפני טיפול ושליחת כתבות',409);}
        if(method!=='GET')assert(!JSON.parse(a.data).cancel_pending,'הכתבה ממתינה לביטול; לא ניתן להמשיך לטפל בה',409);
        if(method==='GET'&&p[2]==='writing-brief.docx'){admin(u);const file=await writingBriefDocx(a.id);return new Response(file.bytes as BodyInit,{headers:{'Content-Type':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','Content-Disposition':'attachment; filename="'+file.filename+'"','Cache-Control':'private, no-store'}});}
        if(method==='GET'&&p[2]==='writing-brief.pdf'){admin(u);const file=await writingBriefFile(a.id,new URL(r.url).origin);return new Response(file.bytes as BodyInit,{headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="'+file.filename+'"','Cache-Control':'private, no-store'}});}
        if(method==='GET'&&p[2]==='document'&&u.role!=='admin'&&writingSubmitted(a))assert(writingCustomerEditor(a),'הטקסט עדיין בטיפול אצל עורך התוכן',409);
        if(method==='GET'&&p[2]==='document')return new Response(await articleDocx(a) as BodyInit,{headers:{'Content-Type':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','Content-Disposition':articleDocxDisposition(a),'Cache-Control':'private, no-store'}});
        if (method === 'GET') {
            const aiConfig = await connection('ai');
            return response({ ai_generation:await articleGenerationStatus(a.id), ai_available: !!(aiConfig.enabled && aiConfig.secret), article: {...customerArticle(a,u),...(u.role==='admin'?{...(await adminArticleExtras(a)),issue_request:await issueForAdmin(a),link_review:await linkReviewForAdmin(a)}:{})}, order: parse(await one('SELECT * FROM orders WHERE id=?', a.order_id)), website: u.role === 'admin' ? await website(a.website_id, true) : publicWebsite((await one('SELECT * FROM websites WHERE id=?', a.website_id))!), activity: activityFor(await all('SELECT a.*,u.name AS actor FROM activity a JOIN users u ON u.id=a.user_id WHERE resource=? ORDER BY created DESC', a.id),u) });
        }
        if(method==='PATCH'||method==='POST'&&['status','writing-request','writing-complete','writing-revisions'].includes(p[2]))assert((await articleGenerationStatus(a.id))?.status!=='writing','המאמר בהכנה. אפשר לערוך או לשלוח אותו לאחר שהכתיבה תסתיים.',409);
        if(['writing-complete','writing-revisions'].includes(p[2])&&method==='POST')return response(await writingAction(a,u,await json(r),new URL(r.url).origin,p[2]));
        if(p[2]==='interview-done'&&method==='POST'){
            // PR article (owner, 17.11.2026): the admin had the phone interview. Every article of the same interview moves to
            // writing together and continues in the normal professional-writing flow (one revision round is included).
            assert(u.role==='admin','רק מנהל יכול לסמן ראיון שבוצע',403);
            const data=JSON.parse(a.data);
            assert(data.content_type===PR_CONTENT_TYPE&&data.interview_group,'זו אינה כתבת יח״צ עם ראיון');
            const order=parse(await one('SELECT * FROM orders WHERE id=?',a.order_id))!;
            assert(canWorkOrder(order),'ההזמנה עוד לא שולמה. אפשר לתאם ראיון אחרי התשלום');
            const stamp=now(),moved:string[]=[],ops=[];
            for(const x of await all("SELECT * FROM articles WHERE order_id=? AND json_extract(data,'$.interview_group')=?",a.order_id,data.interview_group)){
                const d=JSON.parse(x.data);if(x.status!=='draft'||d.writing_requested_at)continue;
                d.interview_done_at=stamp;d.writing_requested_at=stamp;d.writing_first_requested_at||=stamp;d.words=Number(d.editorial_words)||400;
                d.writing_brief_snapshot={topic:d.topic||'',brand:d.brand||'',notes:d.notes||'',target_url:d.target_url||'',interview:d.interview||null,editorial_words:d.editorial_words||'',writing_requested_at:stamp};
                ops.push(stmt("UPDATE articles SET data=?,status='writing',version=version+1,updated=? WHERE id=? AND status='draft'",JSON.stringify(d),stamp,x.id));moved.push(x.id);
            }
            assert(moved.length,'הכתבות של הראיון הזה כבר בכתיבה',409);
            await db().batch(ops);
            // One activity row per article, written together (was one write per article).
            await db().batch(moved.map(id=>stmt('INSERT INTO activity(id,user_id,resource,action,data,created) VALUES (?,?,?,?,?,?)',uid(),u.id,id,'הראיון הטלפוני בוצע, הכתבה עברה לכתיבה',JSON.stringify({articles:moved.length}),now())));
            return response({moved:moved.length});
        }
        if(p[2]==='writing-request'&&method==='POST'){
            const b=await json(r),data=JSON.parse(a.data);
            assert(data.editorial,'לכתבה הזו לא נרכש שירות כתיבה',403);
            const order=parse(await one('SELECT * FROM orders WHERE id=?',a.order_id))!;
            assert(canWorkOrder(order),'נדרש תשלום לפני הזמנת כתיבה');
            assert(['draft','writing','revisions'].includes(a.status),'הכתבה כבר בתהליך אישור או פרסום',409);
            assert(Number(b.version)===a.version,'הפרטים עודכנו במקביל. טענו מחדש לפני שליחה',409);
            assert(data.anchor?.trim(),'יש להזין ביטוי מפתח');assert(data.target_url,'יש להזין קישור');
            for(const key of ['target_url','target_url_2']){const link=writingBriefLink(data[key]);assert(!link.error,(key==='target_url'?'כתובת הקישור לשילוב במאמר: ':'הקישור הנוסף: ')+link.error);data[key]=link.url;}if(data.target_url_2)assert(data.anchor_2?.trim(),'יש להזין את המילים של הקישור הנוסף');
            assert(!data.image_id||data.image_credit?.trim(),'יש להוסיף קרדיט לתמונה הראשית');
            assert(!data.secondary_image_id||data.secondary_image_credit?.trim(),'יש להוסיף קרדיט לתמונה המשנית');
            const fingerprint=await hash(JSON.stringify(['topic','brand','audience','style','keywords','notes','target_url','anchor','target_url_2','anchor_2','client_notes','image_id','image_credit','image_credit_url','secondary_image_id','secondary_image_credit','document_id','editorial_words','publish_without_review'].map(key=>data[key]||'')));
            if(data.writing_request_fingerprint===fingerprint&&a.status==='writing')return response({version:a.version,unchanged:true});
            data.writing_request_fingerprint=fingerprint;data.writing_requested_at=now();data.writing_first_requested_at||=data.writing_requested_at;data.words=Number(data.editorial_words)||400;
            data.writing_brief_snapshot=Object.fromEntries(['topic','brand','audience','style','keywords','notes','target_url','anchor','target_url_2','anchor_2','client_notes','image_id','image_credit','image_credit_url','secondary_image_id','secondary_image_credit','document_id','editorial_words','publish_without_review','writing_requested_at'].map(key=>[key,data[key]??'']));
            const result=await stmt("UPDATE articles SET title=?,data=?,status='writing',version=version+1,updated=? WHERE id=? AND version=?",maxText(data.topic?.trim()||a.title,300),JSON.stringify(data),now(),a.id,a.version).run();
            assert(result.meta.changes,'הפרטים עודכנו במקביל',409);
            await audit(u,a.id,'פרטי הכתיבה נשלחו לכותב',{words:data.words});
            let mail_status='requested';try{mail_status=(await writingRequestMail({...a,data:JSON.stringify(data),version:a.version+1},new URL(r.url).origin))?.status||'requested';}catch{mail_status='failed';}
            return response({version:a.version+1,mail_status});
        }
        if (method === 'PATCH') {
            if(u.role!=='admin'&&writingSubmitted(a))assert(['draft','review','revisions'].includes(a.status)&&writingCustomerEditor(a),'הכתבה בטיפול אצל עורך התוכן או כבר נשלחה לאישור',409);
            const b = await json(r);
            assert(!['published', 'cancelled', 'sent','demo_completed','scheduled'].includes(a.status), 'הכתבה סגורה לעריכה. כדי לשנות תזמון יש לבטל תחילה את השליחה המתוזמנת');
            // Owner rule: once the admin approved the article, the customer can no longer change it.
            assert(u.role==='admin'||a.status!=='approved','הכתבה אושרה לפרסום ואי אפשר לשנות אותה. לשינוי יש לפנות אלינו.',409);
            assert(Number(b.version) === a.version, 'הכתבה עודכנה במקביל. טענו מחדש לפני שמירה', 409);
            // Both forms go through the cleaner: plain text is turned into HTML with the brief's links first (security review 28.11.2026).
            const content = await sanitizeRichHtml(b.content_format === 'html' ? maxText(b.content,150000) : contentHtml(maxText(b.content, 150000), JSON.parse(a.data)));
            const embedded=await inlineImages(content);assert(embedded.length<=10,'אפשר לצרף עד 10 תמונות בתוך המאמר');
            for(const image of embedded)assert(image.id&&image.credit,'לכל תמונה בתוך המאמר נדרש קרדיט');const embeddedFiles=await mapIn('files','id',embedded.map(image=>image.id));for(const image of embedded){const file=owns(u,embeddedFiles.get(String(image.id))||null);assert(file.type.startsWith('image/'),'יש לצרף קובץ תמונה תקין');}
            const title = maxText(b.title, 300);
            // Drafts may be incomplete. articleChecks requires a title before submission.
            const priorData = JSON.parse(a.data);
            const data = { ...priorData, secondary_image_id:b.secondary_image_id===undefined?priorData.secondary_image_id||'':b.secondary_image_id, secondary_image_credit:b.secondary_image_credit===undefined?priorData.secondary_image_credit||'':maxText(b.secondary_image_credit,300), client_notes:b.client_notes===undefined?priorData.client_notes||'':maxText(b.client_notes,3000), ...(u.role==='admin'&&b.admin_notes!==undefined?{admin_notes:maxText(b.admin_notes,3000)}:{}), meta_description: b.meta_description===undefined?priorData.meta_description||'':maxText(b.meta_description, 350), image_id: b.image_id === undefined ? priorData.image_id || '' : b.image_id, image_credit: b.image_credit === undefined ? priorData.image_credit || '' : maxText(b.image_credit,300), image_credit_url: b.image_credit_url === undefined ? priorData.image_credit_url || '' : httpUrl(b.image_credit_url || '') };
            if(b.scheduled!==undefined&&b.scheduled!==(priorData.scheduled||'')){try{data.scheduled=normalizeRequestedPublication(b.scheduled);}catch(e){throw new ApiError(400,(e as Error).message);}}
            // A photo picked from a stock library keeps its source and photographer on the article (Pixabay: "מקור: Pixabay").
            const newMain=data.image_id&&data.image_id!==priorData.image_id?data.image_id:'',newSecond=data.secondary_image_id&&data.secondary_image_id!==priorData.secondary_image_id?data.secondary_image_id:'';
            if (newMain||newSecond) {
                const picks=await all("SELECT resource,action,data FROM activity WHERE resource IN (?,?) AND action IN ('נבחרה תמונה מ-Pexels','נבחרה תמונה מ-Pixabay') ORDER BY created DESC",newMain||'-',newSecond||'-');
                const pick=(id:string)=>{const row=id?picks.find(x=>x.resource===id):null;if(!row)return null;const a=JSON.parse(row.data);return {source:row.action.endsWith('Pixabay')?'Pixabay':'Pexels',photographer:String(a.photographer||''),url:String(a.url||'')};};
                const main=pick(newMain),second=pick(newSecond);
                if(main){data.image_credit=main.source==='Pixabay'?'צילום: '+main.photographer+' · מקור: Pixabay':'צילום: '+main.photographer+' / Pexels';data.image_credit_url=main.url;data.image_source=main.source;data.image_photographer=main.photographer;}
                else if(newMain){delete data.image_source;delete data.image_photographer;}
                if(second){data.secondary_image_source=second.source;data.secondary_image_photographer=second.photographer;if(!String(data.secondary_image_credit||'').trim())data.secondary_image_credit='צילום: '+second.photographer+(second.source==='Pixabay'?' · מקור: Pixabay':' / Pexels');}
                else if(newSecond){delete data.secondary_image_source;delete data.secondary_image_photographer;}
            }
            if(!data.image_id){delete data.image_source;delete data.image_photographer;}
            if(!data.secondary_image_id){delete data.secondary_image_source;delete data.secondary_image_photographer;}
            if (b.brief) {
                if(!writingSubmitted(a))data.publish_without_review=b.brief.publish_without_review===true;
                for (const key of ['topic','brand','audience','style','keywords','notes','anchor','anchor_2']) data[key]=maxText(b.brief[key],key==='notes'?6000:500);
                for (const key of ['target_url','target_url_2']) {const link=writingBriefLink(b.brief[key]);assert(!link.error,(key==='target_url'?'כתובת הקישור לשילוב במאמר: ':'הקישור הנוסף: ')+link.error);data[key]=link.url;}
                data.words= Math.max(100,Math.min(5000,Math.floor(Number(b.brief.words)||500)));
                const w=await website(a.website_id,true); assert(!w.single_link_only || !data.target_url_2,'באתר זה מותר קישור אחד בלבד');
            }
            if(data.secondary_image_id)assert(isArticleImage(owns(u,await one('SELECT * FROM files WHERE id=?',data.secondary_image_id))),'יש לצרף קובץ תמונה תקין (JPG, PNG, WEBP או GIF)');
            if (data.image_id)
                assert(isArticleImage(owns(u, await one('SELECT * FROM files WHERE id=?', data.image_id))), 'יש לצרף קובץ תמונה תקין (JPG, PNG, WEBP או GIF)');
            // An admin fixing an article during review or after approval keeps its status.
            // A customer edit of a submitted article sends it back for editing (approved articles are locked above).
            const keepReview = u.role==='admin' && ['admin_review','approved'].includes(a.status);
            if(keepReview&&a.status==='approved'&&(data.scheduled||'')!==(priorData.scheduled||'')){const at=dispatchAtFor(data);data.dispatch_at=at&&Date.parse(at)>Date.parse(now())?at:now();delete data.dispatch_attempted_at;}
            const result = await stmt('UPDATE articles SET title=?,content=?,data=?,status=?,version=version+1,updated=? WHERE id=? AND version=?', title, content, JSON.stringify(data), keepReview?a.status:['approved','admin_review'].includes(a.status)?(writingSubmitted(a)?'writing':'draft'):a.status, now(), a.id, a.version).run();
            assert(result.meta.changes, 'הכתבה עודכנה במקביל', 409);
            await audit(u, a.id, 'תוכן נשמר', { version: a.version + 1 });
            return response({ version: a.version + 1 });
        }
        if(p[2]==='unschedule'&&method==='POST'){const b=await json(r);assert(a.status==='scheduled','הכתבה אינה ממתינה לשליחה מתוזמנת',409);assert(b.version===a.version,'הכתבה עודכנה במקביל',409);const result=await stmt("UPDATE articles SET status=CASE WHEN json_extract(data,'$.scheduled_from_status') IN ('draft','review','revisions') THEN json_extract(data,'$.scheduled_from_status') ELSE 'draft' END,data=json_remove(data,'$.scheduled_submitted_at','$.scheduled_from_status'),version=version+1,updated=? WHERE id=? AND version=? AND status='scheduled'",now(),a.id,a.version).run();assert(result.meta.changes===1,'הכתבה עודכנה במקביל',409);await audit(u,a.id,'השליחה המתוזמנת בוטלה; הכתבה חזרה לטיוטה');return response({ok:true,version:a.version+1});}
        if(p[2]==='validate'&&method==='POST')return response(await articleChecks(a));
        // Owner decision (22.11.2026): the admin returns an approved (not yet published) article to the customer for editing.
        if(p[2]==='reopen'&&method==='POST'){admin(u);const reopened=await reopenApprovedArticle(a,u,await json(r),new URL(r.url).origin);await closeIssueOnReopen(a.id,u);return response(reopened);}
        // A published link the automatic check could not read (owner, 23.11.2026): the admin approves or rejects it.
        if(p[2]==='link-review'&&method==='POST'){admin(u);const b=await json(r);assert(['approve','reject'].includes(b.decision),'החלטה לא תקינה');return response(b.decision==='approve'?await approveLinkReview(a,u,new URL(r.url).origin):await rejectLinkReview(a,u,b));}
        // The admin lets the supplier publish as is (fixes) or refuses its rejection; the note reaches the supplier by e-mail.
        if(p[2]==='supplier-issue'&&method==='POST'){admin(u);return response(await dismissSupplierIssue(a,u,await json(r)));}
        if (p[2] === 'status' && method === 'POST') {
            const b = await json(r);
            let next = b.status;
            if(u.role!=='admin'&&JSON.parse(a.data).editorial){assert(next==='admin_review'&&['draft','review','revisions'].includes(a.status)&&writingCustomerEditor(a),'הטקסט עדיין אינו זמין לשליחה; תיקונים שולחים דרך בקשת תיקונים',409);}
            assert(next !== 'cancelled', 'ביטול כתבה נעשה דרך ביטול ההזמנה כדי לשמור על תיעוד התשלום');
            assert((articleTransitions[a.status] || []).includes(next), 'מעבר הסטטוס אינו אפשרי');
            if (next === 'approved' || next === 'sent') await assertNoCancelRequest(a.order_id, a.id);
            // A writer's text that needs changes stays with the writer; "revisions" would hand it to the customer as a manager note.
            assert(!(JSON.parse(a.data).editorial && a.status === 'writing' && next === 'revisions'), 'טקסט של הכותב מוחזר לכותב דרך בקשת התיקונים, לא ללקוח', 409);
            // A customer sends text for review, or asks for changes on text waiting for them. Pulling back an article that is
            // already with the supplier (or approved for sending) is the manager's call, because the supplier must be stopped.
            if (u.role !== 'admin')
                assert(next === 'admin_review' || next === 'revisions' && a.status === 'review', 'המעבר זמין למנהל בלבד', 403);
            const order = await one('SELECT * FROM orders WHERE id=?', a.order_id);
            assert(order&&canWorkOrder(parse(order)!), 'נדרש תשלום מאומת לפני התקדמות');
            assert(plainText(a.content).trim() || ['writing', 'cancelled'].includes(next), 'יש להוסיף תוכן לכתבה');
            assert(b.version === a.version, 'הכתבה עודכנה במקביל', 409);
            // 24.11.2026 The check that just passed stays valid for the version this save creates (the content did not change), so the admin does not see it as out of date.
            if(next==='approved'){const imgData=JSON.parse(a.data||'{}');for(const key of ['image_id','secondary_image_id'])if(imgData[key])assert(isArticleImage(await one('SELECT * FROM files WHERE id=?',imgData[key])),'התמונה של הכתבה אינה קובץ תמונה תקין. יש להחליף אותה לפני האישור',422);}
            let passed:Row|null=null;if(next==='admin_review'){const validation=await articleChecks(a);assert(validation.ok,validation.errors.join(' · '),422);passed=validation;}
            if(next==='revisions')assert(maxText(b.note,3000).trim(),'יש לפרט את הסיבה להחזרה לתיקון');
            const statusData=JSON.parse(a.data);if(passed)statusData.validation={...passed,article_version:a.version+1};if(next==='admin_review'){statusData.first_submitted_at||=now();statusData.submitted_at=now();statusData.review_requested_at=now();}if(next==='published')statusData.published_at=now();if(next==='approved'){const at=dispatchAtFor(statusData);if(at&&Date.parse(at)>Date.parse(now())){statusData.dispatch_at=at;delete statusData.dispatch_attempted_at;}else delete statusData.dispatch_at;}
            let url = a.published_url;if(next==='published'){try{url=httpUrl(b.url||'');}catch{assert(false,'הקישור לא תקין. יש להדביק את הכתובת המלאה של הכתבה, שמתחילה ב־https://');}}
            if (next === 'published'){assert(url,'יש להזין קישור לפרסום');const w=await website(a.website_id,true);const check=await checkLink(url,w.url);assert(check.ok,check.message,422);assert(!JSON.parse(order!.data).demo,'הדגמה אינה פרסום אמיתי');}
            const publication=publicationPeriod();if(next==='published')statusData.published_month=publication.month;
            const result = await stmt('UPDATE articles SET status=?,published_url=?,data=?,version=version+1,updated=? WHERE id=? AND version=?', next, url, JSON.stringify(statusData), publication.stamp, a.id, a.version).run();
            assert(result.meta.changes, 'הכתבה עודכנה במקביל', 409);
            // Pulled back from the supplier: stop the supplier link, free the stock slot and keep the old mail for the log,
            // so approving again sends a fresh delivery instead of reusing the finished one.
            if(a.status==='sent'&&next==='revisions'){const recalled=now();await db().batch([...releaseSlotStatements(a.id,u.id,'הכתבה הוחזרה לתיקון'),stmt("UPDATE jobs SET status='requested',updated=? WHERE id=?",recalled,'publication:'+a.id),stmt("UPDATE jobs SET id=id||':recalled:'||?,data=json_set(json_remove(data,'$.file_token'),'$.files_revoked',?),updated=? WHERE id=?",recalled,recalled,recalled,'email:supplier:'+a.id),
              // Security audit 01.12.2026: the download links of every earlier e-mail of this article close for good (a later
              // dispatch, maybe to another supplier, gets its own links), including the "updated version" follow-ups.
              stmt("UPDATE jobs SET data=json_set(json_remove(data,'$.file_token'),'$.files_revoked',?),updated=? WHERE kind='email' AND json_extract(data,'$.attach_article')=? AND json_extract(data,'$.file_token') IS NOT NULL",recalled,recalled,a.id),
              // Security audit 01.12.2026: the supplier's fix/reject request belongs to the delivery that was pulled back. An
              // open one is closed (as "החזרה לעריכה" does) and an answered one is no longer shown on the next delivery.
              stmt(`UPDATE records SET data=json_set(data,'$.status',CASE WHEN json_extract(data,'$.status')='pending' THEN 'returned' ELSE json_extract(data,'$.status') END,'$.handled_at',COALESCE(json_extract(data,'$.handled_at'),?),'$.handled_by',COALESCE(json_extract(data,'$.handled_by'),?),'$.recalled_at',?),updated=? WHERE id=? AND kind='${ISSUE_KIND}' AND json_extract(data,'$.status') IN ('pending','dismissed')`,recalled,u.id,recalled,recalled,issueRecordId(a.id)),
              // The same for a link waiting for the manual check: it was reported on the pulled-back delivery, so it can no
              // longer be approved as the publication of the next version, and an old rejection note is not shown again.
              stmt(`UPDATE records SET data=json_set(data,'$.status',CASE WHEN json_extract(data,'$.status')='pending' THEN 'recalled' ELSE json_extract(data,'$.status') END,'$.handled_at',COALESCE(json_extract(data,'$.handled_at'),?),'$.handled_by',COALESCE(json_extract(data,'$.handled_by'),?),'$.recalled_at',?),updated=? WHERE id=? AND kind='${LINK_REVIEW_KIND}' AND json_extract(data,'$.status') IN ('pending','rejected')`,recalled,u.id,recalled,recalled,linkReviewId(a.id))]);}
            // Published by the manager: close the supplier side the same way a supplier report does.
            if(next==='published')await db().batch([stmt("UPDATE jobs SET status='completed',updated=? WHERE id=? AND status IN ('requested','blocked','failed','succeeded')",now(),'publication:'+a.id),stmt("UPDATE tokens SET used=1 WHERE kind='supplier' AND resource=?",a.id)]);
            if(next==='admin_review'||next==='revisions'||next==='published')await articleMail({...a,version:a.version+1,published_url:url},next==='admin_review'?'submitted':next==='revisions'?'revisions':'published',new URL(r.url).origin,maxText(b.note,3000));
            await audit(u, a.id, 'סטטוס: ' + next, { note: maxText(b.note, 3000), url });
            await notify(u, 'article_status', { article_id: a.id, status: next, recipient_email: (await one('SELECT email FROM users WHERE id=?', a.user_id))?.email, recipient_phone: (await one('SELECT phone FROM users WHERE id=?', a.user_id))?.phone });
            // A chosen future day: approved now, the supplier gets it at 07:00 that day (dispatchScheduledArticles).
            if (next === 'approved' && !statusData.dispatch_at) await dispatchArticle({...a,status:'approved',version:a.version+1},u,new URL(r.url).origin);
            await syncOrder(a.order_id);
            const remaining = await one("SELECT COUNT(*) AS n FROM articles WHERE order_id=? AND status NOT IN ('published','cancelled')", a.order_id);
            if (!remaining?.n)
                await stmt("UPDATE orders SET status='completed',updated=? WHERE id=?", now(), a.order_id).run();
            return response({ ok: true,status:next,scheduled:statusData.scheduled||'',dispatch_at:statusData.dispatch_at||'' });
        }
        if(p[2]==='remind'&&method==='POST'){admin(u);assert(a.status==='sent','הכתבה אינה ממתינה לספק');const d=JSON.parse(a.data);const original=parse(await one("SELECT * FROM jobs WHERE id=? AND kind='email'",'email:supplier:'+a.id));assert(original,'לא נוצר מייל ספק',409);const result=await queueMail('reminder:'+a.id+':'+now().slice(0,10),a.user_id,{...original.data,subject:'תזכורת לפרסום: '+a.title});return response(result);}
        if (p[2] === 'dispatch' && method === 'POST') { admin(u); assert(a.status==='approved' || a.status==='sent','הכתבה טרם אושרה'); assert(!lossHeld(a),'הכתבה נעצרה כי המחיר האישי נמוך מהעלות. אשרו אותה בלובי, ב"מה חשוב היום"',409); return response(await dispatchArticle(a,u,new URL(r.url).origin)); }
        if (p[2] === 'supplier-link' && method === 'POST') {
            admin(u);
            assert(dispatchDue(a),'הכתבה תישלח לספק ביום שנבחר, ב־7:00 בבוקר',409);
            assert(a.status === 'approved' || a.status === 'sent', 'הכתבה חייבת להיות מאושרת');
            assert(!JSON.parse((await one('SELECT data FROM orders WHERE id=?',a.order_id))!.data).demo,'להזמנת הדגמה משתמשים בפורטל הספק בלבד');
            const token = uid() + uid();
            const expires = new Date(Date.now() + 14 * 86400000).toISOString();
            await db().batch([stmt('INSERT INTO tokens(id,hash,kind,user_id,resource,expires,used) VALUES (?,?,?,?,?,?,?)', uid(), await hash(token), 'supplier', u.id, a.id, expires, 0), stmt("UPDATE articles SET status='sent',version=version+1,updated=?,data=json_set(data,'$.supplier_sent_at',?) WHERE id=? AND status='approved'", now(),now(), a.id)]);
            await audit(u, a.id, 'נוצר קישור ספק', { expires });
            return response({ url: new URL('/supplier/' + token, r.url).href, expires });
        }
        if (p[2] === 'generate' && method === 'POST') {
            assert(!['published', 'sent', 'cancelled', 'approved','demo_completed','scheduled'].includes(a.status), 'הכתבה סגורה ליצירה');
            const o = await one('SELECT * FROM orders WHERE id=?', a.order_id);
            assert(o&&canWorkOrder(parse(o)!), 'יש להשלים רכישה לפני יצירת כתבה');
            assert(u.role==='admin'||!JSON.parse(a.data).editorial,'לכתבה זו נרכש שירות כתיבה מקצועי',403);
            const c = await connection('ai');
            assert(c.enabled && c.secret, 'יש להגדיר חיבור AI בצד הניהול', 503);
            await claimAiBudget(u,'article');
            const {job,execute}=await prepareAiDraft(a,u,c);
            if(query.get('background')==='1')return articleGenerationStream(job,execute);
            await execute();
            return response({ok:true});
        }
        if (p[2] === 'publish' && method === 'POST') {
            admin(u);
            assert(a.status === 'approved', 'נדרש אישור מנהל לפני פרסום');
            assert(!JSON.parse((await one('SELECT data FROM orders WHERE id=?',a.order_id))!.data).demo,'הזמנת הדגמה אינה נשלחת לפרסום חיצוני');
            const c = await connection('wordpress');
            assert(c.enabled && c.url && c.username && c.secret, 'יש להגדיר חיבור WordPress', 503);
            const assigned = await website(a.website_id);
            assert(assigned.data?.wordpress_connection === 'primary' && assigned.data?.procurement_verified, 'לאתר זה לא הוקצה חיבור WordPress והסכם פרסום מאומת');
            assert(new URL(assigned.url).hostname.replace(/^www\./, '') === new URL(c.url).hostname.replace(/^www\./, ''), 'כתובת חיבור WordPress אינה תואמת לאתר הפרסום');
            const d = JSON.parse(a.data);
            assert(!d.scheduled || Date.parse(d.scheduled) <= Date.now(), 'טרם הגיע מועד הפרסום. אפשר לשלוח טיוטה לספק');
            const existing = await one('SELECT * FROM jobs WHERE id=?', 'wp:' + a.id);
            assert(!existing, 'כבר קיימת בקשת פרסום. בדקו את יומן החיבורים לפני ניסיון נוסף', 409);
            await stmt('INSERT INTO jobs(id,user_id,kind,status,data,created,updated) VALUES (?,?,?,?,?,?,?)', 'wp:' + a.id, u.id, 'wordpress', 'writing', JSON.stringify({ article_id: a.id }), now(), now()).run();
            try {
                let mediaId = 0;
                if (d.image_id) {
                    const f = await one('SELECT * FROM files WHERE id=?', d.image_id);
                    assert(f && f.type.startsWith('image/'), 'תמונת הכתבה לא זמינה');
                    const blob = await env.BUCKET?.get(f.key);
                    assert(blob, 'קובץ התמונה לא נמצא');
                    const mediaResponse = await externalFetch(new URL('/wp-json/wp/v2/media', c.url).href, { method: 'POST', headers: { Authorization: basicAuth(c.username, c.secret), 'Content-Type': f.type, 'Content-Disposition': 'attachment; filename=postflow-image.' + (f.type === 'image/png' ? 'png' : 'jpg') }, body: await blob.arrayBuffer() });
                    assert(mediaResponse.ok, 'העלאת התמונה ל-WordPress נכשלה', 502);
                    const media: any = await mediaResponse.json();
                    mediaId = Number(media.id);
                }
                const res = await externalFetch(new URL('/wp-json/wp/v2/posts', c.url).href, { method: 'POST', headers: { 'Authorization': basicAuth(c.username, c.secret), 'Content-Type': 'application/json' }, body: JSON.stringify({ title: a.title, content: a.content+(d.image_credit?'<p>'+textToHtml(d.image_credit)+'</p>':''), status: c.auto_publish ? 'publish' : 'draft', ...(mediaId ? { featured_media: mediaId } : {}) }) });
                assert(res.ok, 'WordPress דחה את הפרסום', 502);
                const output: any = await res.json();
                const status = output.status === 'publish' ? 'published' : 'sent';
                await stmt('UPDATE articles SET status=?,published_url=?,version=version+1,updated=? WHERE id=?', status, output.link || '', now(), a.id).run();
                await stmt("UPDATE jobs SET status='succeeded',data=?,updated=? WHERE id=?", JSON.stringify({ article_id: a.id, wordpress_id: output.id, url: output.link }), now(), 'wp:' + a.id).run();
                await audit(u, a.id, 'נשלח ל-WordPress', { wordpress_id: output.id, status });
                await syncOrder(a.order_id);
                return response({ ok: true, url: output.link });
            }
            catch (e) {
                await stmt("UPDATE jobs SET status='failed',data=?,updated=? WHERE id=?", JSON.stringify({ article_id: a.id, error: safeFailure(e) }), now(), 'wp:' + a.id).run();
                throw e;
            }
        }
    }
    if (p[0] === 'files') {
        assert(env.BUCKET, 'אחסון הקבצים אינו זמין כרגע', 503);
        if (method === 'GET' && !p[1])
            return response({ files: await all('SELECT id,name,type,size,created FROM files WHERE user_id=? ORDER BY created DESC', u.id) });
        if (method === 'POST') {
            assert(Number(r.headers.get('Content-Length') || 0) <= 17 * 1024 * 1024, 'מותר קובץ עד 15MB', 413);
            const form = await r.formData();
            const f = form.get('file');
            assert(f instanceof File, 'לא נבחר קובץ');
            assert(f.size > 0 && f.size <= 15 * 1024 * 1024, 'מותר קובץ עד 15MB');
            const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain', 'text/html', 'text/csv'];
            let type = f.type;
            if (!type && /\.docx$/i.test(f.name))
                type = allowed[5];
            assert(allowed.includes(type), 'פורמט קובץ אינו נתמך');
            const bytes = new Uint8Array(await f.arrayBuffer());
            const matches = type === 'image/png' ? bytes.slice(0, 8).join(',') === '137,80,78,71,13,10,26,10' : type === 'image/jpeg' ? bytes[0] === 255 && bytes[1] === 216 : type === 'image/gif' ? new TextDecoder().decode(bytes.slice(0, 3)) === 'GIF' : type === 'image/webp' ? new TextDecoder().decode(bytes.slice(0, 4)) === 'RIFF' && new TextDecoder().decode(bytes.slice(8, 12)) === 'WEBP' : type === 'application/pdf' ? new TextDecoder().decode(bytes.slice(0, 5)) === '%PDF-' : type === allowed[5] ? bytes[0] === 80 && bytes[1] === 75 : true;
            assert(matches, 'תוכן הקובץ אינו תואם לפורמט');
            const id = uid(), key = u.id + '/' + id;
            await env.BUCKET.put(key, bytes, { httpMetadata: { contentType: type } });
            try {
                await stmt('INSERT INTO files(id,user_id,name,type,size,key,created) VALUES (?,?,?,?,?,?,?)', id, u.id, maxText(f.name, 200), type, f.size, key, now()).run();
            }
            catch (e) {
                await env.BUCKET.delete(key);
                throw e;
            }
            return response({ id, name: f.name, type, size: f.size, url: '/api/files/' + id }, 201);
        }
        if (method === 'GET' && p[1]) {
            const f=await one('SELECT * FROM files WHERE id=?',p[1]);assert(f,'הקובץ לא נמצא',404);if(u.role!=='admin'&&f.user_id!==u.id){const related=await one("SELECT id FROM articles WHERE user_id=? AND (json_extract(data,'$.image_id')=? OR json_extract(data,'$.document_id')=? OR json_extract(data,'$.secondary_image_id')=?)",u.id,f.id,f.id,f.id);let embedded=false;if(!related){const candidates=await all('SELECT content FROM articles WHERE user_id=? AND instr(content,?)>0',u.id,'src="/api/files/'+f.id+'"');embedded=(await Promise.all(candidates.map(async row=>(await inlineImages(row.content)).some(image=>image.id===f.id)))).some(Boolean);}assert(related||embedded,'אין הרשאה לקובץ',403);}
            const blob = await env.BUCKET.get(f.key);
            assert(blob, 'הקובץ לא נמצא', 404);
            return new Response(blob.body, { headers: { 'Content-Type': f.type, 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'", 'Content-Disposition': (f.type.startsWith('image/') ? 'inline' : 'attachment') + `; filename*=UTF-8''${encodeURIComponent(u.role==='admin'||f.user_id===u.id?f.name:'attachment-'+f.id+(({ 'image/jpeg':'.jpg','image/png':'.png','image/webp':'.webp','image/gif':'.gif','application/pdf':'.pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document':'.docx' } as Row)[f.type]||''))}`, 'Cache-Control': 'private, no-store' } });
        }
        if (method === 'DELETE' && p[1]) {
            const f = owns(u, await one('SELECT * FROM files WHERE id=?', p[1]));
            const referenced = await one('SELECT COUNT(*) AS n FROM articles WHERE data LIKE ? OR instr(content,?)>0', '%' + f.id + '%','src="/api/files/'+f.id+'"');
            assert(!referenced?.n, 'הקובץ משויך לכתבה. הסירו את השיוך לפני המחיקה');
            assert(!(await one("SELECT id FROM orders WHERE json_extract(data,'$.invoice_file_id')=?",f.id)), 'הקובץ משויך לחשבונית הזמנה ולא ניתן למחיקה');
            assert(!(await one("SELECT id FROM orders WHERE EXISTS(SELECT 1 FROM json_each(COALESCE(json_extract(data,'$.invoice_history'),'[]')) h WHERE json_extract(h.value,'$.file_id')=?)",f.id)), 'הקובץ שמור בהיסטוריית מסמכי התשלום');
            assert(!(await one("SELECT id FROM records WHERE kind IN ('wallet_topup','ticket','customer_payment_report') AND json_extract(data,'$.proof_file_id')=?",f.id)), 'הקובץ משויך לבקשה או לדיווח תשלום ולא ניתן למחיקה');
            assert(!(await one("SELECT id FROM seller_statements WHERE data LIKE ?",'%'+f.id+'%'))&&!await one("SELECT id FROM seller_requests WHERE proposal LIKE ?",'%'+f.id+'%'),'הקובץ משויך לפעילות ספק ולא ניתן למחיקה');
            await env.BUCKET.delete(f.key);
            await stmt('DELETE FROM files WHERE id=?', f.id).run();
            return response({ ok: true });
        }
    }
    // Stock photos (owner 23.11.2026): Pixabay first when it is connected, Pexels when Pixabay has nothing (or is off).
    // Hebrew is turned into English first (lib/image-search.ts); `exact=1` searches the words exactly as given.
    if (p[0] === 'image-search' && method === 'GET') {
        const [pix, pex, uns] = await Promise.all([connection('pixabay'), connection('images'), connection('unsplash')]);
        const pixOn = !!(pix.enabled && pix.secret), pexOn = !!(pex.enabled && pex.secret), unsOn = !!(uns.enabled && uns.secret);
        assert(pixOn || pexOn || unsOn, 'מאגר התמונות עדיין לא חובר. אפשר להעלות תמונה מהמכשיר.', 503);
        const raw = maxText(query.get('query'), 200).trim();
        assert(raw, 'יש להזין נושא לחיפוש');
        const ai = await connection('ai').catch(() => ({} as Row));
        const english = query.get('exact') === '1' ? { query: raw.slice(0, 100), translated: false, via: 'none' } : await englishQuery(raw, ai.enabled && ai.secret ? async (prompt: string) => { await claimAiBudget(u, 'image_translate'); return (await aiJson(ai, prompt)).raw; } : null);
        let photos: Row[] = [], source = pixOn ? 'pixabay' : unsOn ? 'unsplash' : 'pexels', pixabayError: unknown = null;
        // 02.12.2026: Unsplash runs side by side with Pixabay (one request each, both cached 24h). Results are
        // interleaved so both libraries show; if one fails or is busy, the other one's photos still come back.
        const [pixResult, unsResult] = await Promise.allSettled([pixOn ? pixabaySearchBroad(pix.secret, english.query) : Promise.resolve([] as Row[]), unsOn ? unsplashSearch(uns.secret, english.query) : Promise.resolve([] as Row[])]);
        const pixPhotos: Row[] = pixResult.status === 'fulfilled' ? pixResult.value : [], unsPhotos: Row[] = unsResult.status === 'fulfilled' ? unsResult.value : [];
        if (pixResult.status === 'rejected') pixabayError = pixResult.reason;
        for (let i = 0; i < Math.max(pixPhotos.length, unsPhotos.length); i++) { if (unsPhotos[i]) photos.push(unsPhotos[i]); if (pixPhotos[i]) photos.push(pixPhotos[i]); }
        photos = photos.slice(0, 36);
        if (photos.length) { pixabayError = null; source = pixPhotos.length && unsPhotos.length ? 'mixed' : unsPhotos.length ? 'unsplash' : 'pixabay'; }
        else if (unsResult.status === 'rejected' && !pixOn) pixabayError = unsResult.reason;
        if (!photos.length && pexOn) {
            const res = await externalFetch('https://api.pexels.com/v1/search?per_page=12&query=' + encodeURIComponent(english.query), { headers: { Authorization: pex.secret } });
            if (res.ok) { const payload: any = await res.json(); photos = (payload.photos || []).map((p: Row) => ({ id: p.id, source: 'pexels', url: p.url, photographer: p.photographer, src: p.src.medium, large: p.src.large })); source = 'pexels'; }
            else if (!pixOn || pixabayError) assert(false, 'מאגר התמונות דחה את הבקשה', 502);
        } else if (pixabayError) throw pixabayError;
        // Pixabay's own preview addresses (pixabay.com/get/…) open only for the server that asked, so those go through
        // /api/image-thumb; the public copies on cdn.pixabay.com load straight in the browser.
        const viaUs = (v: string) => { try { return new URL(v).hostname === 'pixabay.com' ? '/api/image-thumb?src=' + encodeURIComponent(v) : v; } catch { return v; } };
        photos = photos.map(ph => ph.source === 'pixabay' ? { ...ph, src: viaUs(String(ph.src)), fallbacks: (Array.isArray(ph.fallbacks) ? ph.fallbacks : []).map((v: string) => viaUs(String(v))) } : ph);
        return response({ photos, source: source || (pixOn ? 'pixabay' : unsOn ? 'unsplash' : 'pexels'), query: english.query, original: raw, translated: english.translated });
    }
    if (p[0] === 'image-thumb' && method === 'GET') {
        const src = String(query.get('src') || '');
        assert(pixabayImageHost(src), 'מקור תמונה לא מורשה', 400);
        const res = await externalFetch(src, {});
        assert(res.ok, 'התמונה לא התקבלה', 502);
        const type = (res.headers.get('Content-Type') || '').split(';')[0].trim();
        assert(['image/jpeg', 'image/png', 'image/webp'].includes(type), 'סוג תמונה לא נתמך', 502);
        assert(Number(res.headers.get('Content-Length') || 0) <= 3 * 1024 * 1024, 'התמונה גדולה מדי', 502);
        return new Response(res.body, { headers: { 'Content-Type': type, 'Cache-Control': 'private, max-age=3600', 'X-Content-Type-Options': 'nosniff' } });
    }
    const importBody: Row | null = p[0] === 'image-import' && method === 'POST' ? await json(r) : null;
    if (importBody?.source === 'unsplash') {
        // The chosen Unsplash photo is copied into our storage (like Pixabay's), Unsplash is told about the download,
        // and the credit names the photographer and Unsplash.
        const c = await connection('unsplash');
        assert(c.enabled && c.secret, 'חיבור Unsplash אינו פעיל', 503);
        assert(env.BUCKET, 'האחסון אינו זמין', 503);
        const id = String(importBody.photo_id || '');
        const download = async (fresh: boolean) => { const { hit, cached } = await unsplashPhoto(c.secret, id, fresh); assert(unsplashImageHost(hit.full), 'מקור תמונה לא מורשה', 502); const res = await externalFetch(hit.full, {}); return { hit, cached, res }; };
        let { hit, cached, res } = await download(false);
        if (!res.ok && cached) { await cacheDrop('unsplash:id:' + id); ({ hit, res } = await download(true)); }
        assert(res.ok, 'התמונה לא התקבלה', 502);
        assert(Number(res.headers.get('Content-Length') || 0) <= 15 * 1024 * 1024, 'התמונה גדולה מדי');
        const bytes = await res.arrayBuffer();
        assert(bytes.byteLength <= 15 * 1024 * 1024, 'התמונה גדולה מדי');
        const type = (res.headers.get('Content-Type') || 'image/jpeg').split(';')[0].trim();
        assert(['image/jpeg', 'image/png', 'image/webp'].includes(type), 'סוג תמונה לא נתמך');
        await unsplashTrackDownload(c.secret, hit);
        const fileId = uid(), key = u.id + '/' + fileId;
        await env.BUCKET.put(key, bytes, { httpMetadata: { contentType: type } });
        await stmt('INSERT INTO files(id,user_id,name,type,size,key,created) VALUES (?,?,?,?,?,?,?)', fileId, u.id, 'Unsplash-' + id + (type === 'image/png' ? '.png' : type === 'image/webp' ? '.webp' : '.jpg'), type, bytes.byteLength, key, now()).run();
        await audit(u, fileId, 'נבחרה תמונה מ-Unsplash', { photo_id: id, photographer: hit.user, url: hit.url, source: 'Unsplash' });
        return response({ id: fileId, credit: 'צילום: ' + hit.user + ' · מקור: Unsplash', credit_url: hit.url, source: 'Unsplash', photographer: hit.user });
    }
    if (importBody?.source === 'pixabay') {
        // Pixabay forbids lasting links to its images: the chosen one is copied into our storage, with its source and photographer.
        const c = await connection('pixabay');
        assert(c.enabled && c.secret, 'חיבור Pixabay אינו פעיל', 503);
        assert(env.BUCKET, 'האחסון אינו זמין', 503);
        const b = importBody;
        const id = Number(b.photo_id);
        assert(Number.isSafeInteger(id) && id > 0, 'תמונה לא תקינה');
        const download = async (fresh: boolean) => { const { hit, cached } = await pixabayPhoto(c.secret, id, fresh); assert(pixabayImageHost(hit.largeImageURL), 'מקור תמונה לא מורשה', 502); const res = await externalFetch(hit.largeImageURL, {}); return { hit, cached, res }; };
        let { hit, cached, res } = await download(false);
        if (!res.ok && cached) { await cacheDrop('pixabay:id:' + id); ({ hit, res } = await download(true)); }
        assert(res.ok, 'התמונה לא התקבלה', 502);
        assert(Number(res.headers.get('Content-Length') || 0) <= 15 * 1024 * 1024, 'התמונה גדולה מדי');
        const bytes = await res.arrayBuffer();
        assert(bytes.byteLength <= 15 * 1024 * 1024, 'התמונה גדולה מדי');
        const type = (res.headers.get('Content-Type') || 'image/jpeg').split(';')[0].trim();
        assert(['image/jpeg', 'image/png', 'image/webp'].includes(type), 'סוג תמונה לא נתמך');
        const fileId = uid(), key = u.id + '/' + fileId;
        await env.BUCKET.put(key, bytes, { httpMetadata: { contentType: type } });
        await stmt('INSERT INTO files(id,user_id,name,type,size,key,created) VALUES (?,?,?,?,?,?,?)', fileId, u.id, 'Pixabay-' + id + (type === 'image/png' ? '.png' : type === 'image/webp' ? '.webp' : '.jpg'), type, bytes.byteLength, key, now()).run();
        await audit(u, fileId, 'נבחרה תמונה מ-Pixabay', { photo_id: id, photographer: hit.user, url: hit.pageURL, source: 'Pixabay' });
        return response({ id: fileId, credit: 'צילום: ' + hit.user + ' · מקור: Pixabay', credit_url: hit.pageURL, source: 'Pixabay', photographer: hit.user });
    }
    if (p[0] === 'image-import' && method === 'POST') {
        const c = await connection('images');
        assert(c.enabled && c.secret, 'חיבור התמונות אינו פעיל', 503);
        assert(env.BUCKET, 'האחסון אינו זמין', 503);
        const b = importBody as Row;
        const id = Number(b.photo_id);
        assert(Number.isSafeInteger(id) && id > 0, 'תמונה לא תקינה');
        const metadata = await externalFetch('https://api.pexels.com/v1/photos/' + id, { headers: { Authorization: c.secret } });
        assert(metadata.ok, 'התמונה לא נמצאה', 404);
        const photo: any = await metadata.json();
        const imageUrl = new URL(photo.src.large);
        assert(imageUrl.hostname === 'images.pexels.com', 'מקור תמונה לא מורשה');
        const res = await externalFetch(imageUrl.href, {});
        assert(res.ok, 'התמונה לא התקבלה', 502);
        assert(Number(res.headers.get('Content-Length') || 0) <= 15 * 1024 * 1024, 'התמונה גדולה מדי');
        const bytes = await res.arrayBuffer();
        assert(bytes.byteLength <= 15 * 1024 * 1024, 'התמונה גדולה מדי');
        const fileId = uid(), key = u.id + '/' + fileId, type = res.headers.get('Content-Type') || 'image/jpeg';
        assert(['image/jpeg', 'image/png', 'image/webp'].includes(type), 'סוג תמונה לא נתמך');
        await env.BUCKET.put(key, bytes, { httpMetadata: { contentType: type } });
        await stmt('INSERT INTO files(id,user_id,name,type,size,key,created) VALUES (?,?,?,?,?,?,?)', fileId, u.id, 'Pexels-' + id + '.jpg', type, bytes.byteLength, key, now()).run();
        await audit(u, fileId, 'נבחרה תמונה מ-Pexels', { photo_id: id, photographer: photo.photographer, url: photo.url });
        return response({ id: fileId, credit: 'צילום: ' + photo.photographer + ' / Pexels', credit_url: photo.url });
    }
    // Bulk order (owner 26.11.2026): the page and the template offer "כתיבה עם AI" only when AI writing is configured.
    if (p[0] === 'bulk-options' && method === 'GET') { const ai = await connection('ai'); return response({ ai_available: !!(ai.enabled && ai.secret) }); }
    if (p[0] === 'favorites') {
        if (method === 'GET')
            return response({ favorites: await all('SELECT * FROM favorites WHERE user_id=?', u.id) });
        if (method === 'POST') {
            const b = await json(r);
            await website(b.website_id);
            assert(['favorite', 'alert'].includes(b.kind), 'סוג שמירה אינו תקין');
            const e = await one('SELECT id FROM favorites WHERE user_id=? AND website_id=? AND kind=?', u.id, b.website_id, b.kind);
            if (e)
                await stmt('DELETE FROM favorites WHERE id=?', e.id).run();
            else
                await stmt('INSERT INTO favorites(id,user_id,website_id,kind) VALUES (?,?,?,?)', uid(), u.id, b.website_id, b.kind).run();
            return response({ saved: !e });
        }
    }
    if (p[0] === 'records') {
        const kind = p[1];const bundleVersion=kind==='bundle'&&method!=='GET'?await pricingVersion():null;
        assert([...adminKinds, ...ownKinds].includes(kind), 'סוג רשומה אינו נתמך');
        if (adminKinds.includes(kind) && !['GET'].includes(method))
            admin(u);
        if(kind==='customer' && p[2] && p[3]==='articles' && method==='GET'){
            const customer=owns(u,await one('SELECT * FROM records WHERE id=? AND kind=?',p[2],'customer'));
            const articles=await all(`SELECT a.*,${articleCustomerColumns},o.number,o.paid,o.created AS purchased_at,w.name AS website_name,w.url AS website_url,json_extract(w.data,'$.logo_url') AS website_logo FROM articles a JOIN orders o ON o.id=a.order_id JOIN websites w ON w.id=a.website_id ${articleCustomerJoins} WHERE a.user_id=? AND assigned_customer.id=? AND ${liveOrderSql()} ORDER BY a.updated DESC`,customer.user_id,customer.id);
            return response({articles:articles.map(a=>customerArticle(a,u))});
        }
        if (method === 'GET' && p[2] && kind==='ticket') {
            const record=owns(u,await one("SELECT r.*,u.name AS user_name,u.email AS owner_email,u.role AS owner_role FROM records r LEFT JOIN users u ON u.id=r.user_id WHERE r.id=? AND r.kind='ticket'",p[2]));
            const team=u.role==='admin',{owner_email,owner_role,...row}=record,number=String(JSON.parse(row.data||'{}').order_number||'').replace(/^#/,'').trim();
            const order=number?await one('SELECT id,number FROM orders WHERE number IN (?,?) AND user_id=? LIMIT 1',number,'#'+number,row.user_id):null;
            const customer=team?{email:owner_email||'',role:owner_role||'',tickets:Number((await one("SELECT COUNT(*) AS n FROM records WHERE kind='ticket' AND user_id=? AND NOT (COALESCE(json_extract(data,'$.payment_method'),'')='bank_transfer' AND COALESCE(json_extract(data,'$.amount_cents'),0)>0)",row.user_id))?.n||0)}:undefined;
            return response({record:{...parse(row),order_id:order?.id||null},customer});
        }
        if (method === 'GET') {
            const global = adminKinds.includes(kind);
            if (global && !['bundle', 'package', 'announcement'].includes(kind))
                admin(u);
            const scope = u.role === 'admin' && query.get('scope') === 'all';
            return response({ records: (await all(`SELECT r.*,u.name AS user_name FROM records r LEFT JOIN users u ON u.id=r.user_id WHERE kind=? ${kind==='ticket'?"AND NOT (COALESCE(json_extract(r.data,'$.payment_method'),'')='bank_transfer' AND COALESCE(json_extract(r.data,'$.amount_cents'),0)>0)":''} ${global || scope ? '' : 'AND user_id=?'} ORDER BY updated DESC LIMIT 1000`, ...(!global && !scope ? [kind, u.id] : [kind]))).map(row=>global&&u.role!=='admin'?customerSharedRecord(row,kind):parse(row)) });
        }
        if (method === 'POST' && !p[2]) { // creating a record; actions on one record (p[2]) come below
            let b = await json(r);
            assert(b.name || b.title || b.subject, 'יש להזין שם או כותרת');
            if(kind==='supplier'){
                b.name=String(b.name||'').trim();assert(b.name&&b.name.length<=200,'יש להזין שם ספק תקין');
                b.email=String(b.email||'').trim().toLowerCase()||DEFAULT_SUPPLIER_EMAIL;assert(!b.email||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email)&&b.email.length<=254,'דוא״ל הספק אינו תקין');
                delete b.billing; // billing is per site since 16.11.2026; older clients may still send it
                delete b.stock_pool; // the supplier stock pool changes only through "הוספת מלאי" (admin/supplier-pool)
                assert(b.billing_default===undefined||['monthly','stock','pool','exchange'].includes(b.billing_default),'סוג התשלום אינו תקין');
                for(const key of ['contact','phone','url','notes','workflow'])if(b[key]!==undefined)assert(typeof b[key]==='string'&&b[key].length<=(['notes','workflow'].includes(key)?6000:1000),'פרט ספק ארוך מדי');
                if(b.url)b.url=httpUrl(b.url);
                if(b.email&&b.email!==DEFAULT_SUPPLIER_EMAIL){const existing=await one("SELECT id FROM records WHERE kind='supplier' AND lower(json_extract(data,'$.email'))=? AND lower(trim(COALESCE(json_extract(data,'$.name'),'')))=?",b.email,String(b.name||'').trim().toLowerCase());if(existing)return response({id:existing.id,existing:true});} // one address may serve several suppliers by name (owner, 20.11.2026)
            }
            if(kind==='instruction'){b={name:String(b.name||'').trim(),text:String(b.text||'').trim()};assert(b.name&&b.name.length<=200&&b.text&&b.text.length<=20000,'יש למלא שם ותוכן הנחיה תקינים');}
            if(kind==='ticket')assert(b.payment_method!=='bank_transfer'&&!b.amount_cents,'בקשות הטענה נשלחות דרך הארנק');
            if (kind === 'bundle') b = await normalizeBundle(b);
            const id = uid();
            const write=stmt('INSERT INTO records(id,kind,user_id,data,created,updated) VALUES (?,?,?,?,?,?)', id, kind, u.id, JSON.stringify({ ...b, ...(kind === 'ticket' ? { status: 'open', reply: '', messages: undefined, replied_at: undefined, closed_at: undefined, closed_mail: undefined, closed_by: undefined } : {}) }), now(), now());if(bundleVersion!==null)await db().batch([pricingGuard(bundleVersion),write]);else await write.run();
            await audit(u, id, 'נוצרה רשומת ' + kind,kind==='bundle'?{pricing_warning_acknowledged:b.acknowledge===true}:{});
            return response({ id }, 201);
        }
        const item = owns(u, await one('SELECT * FROM records WHERE id=? AND kind=?', p[2], kind));
        if(isTopUp(parse(item)!))assert(method==='GET','יש לטפל בבקשת ההטענה במסך בקשות הטענת יתרה',409);
        // Ticket conversation (10.11.2026): a team reply marks it answered and emails the customer;
        // a customer message marks it awaiting a reply and emails the team; closing marks it resolved,
        // and from then on the customer opens a new ticket instead of writing in this one.
        if(kind==='ticket'&&p[3]==='messages'&&method==='POST'&&!isTopUp(parse(item)!)){
            const b=await json(r),text=String(b.text||'').trim();
            assert(text&&text.length<=5000,'יש לכתוב הודעה (עד 5,000 תווים)');
            const data=JSON.parse(item.data),team=u.role==='admin',stamp=now();
            assert(team||!ticketClosed(data),'הפנייה נסגרה. אפשר לפתוח פנייה חדשה.',409);
            const message={id:uid(),from:team?'team':'customer',text,at:stamp,author:team?'צוות מגה לינקס':String(u.name||'')};
            const next={...data,messages:[...ticketFollowUps(data,item.updated),message],status:team?'answered':'awaiting_reply',...(team?{reply:text,replied_at:stamp}:{})};
            const changed=await stmt('UPDATE records SET data=?,updated=? WHERE id=? AND updated=?',JSON.stringify(next),stamp,item.id,item.updated).run();
            assert(changed.meta.changes,'הפנייה עודכנה במקביל. טענו אותה מחדש.',409);
            await audit(u,item.id,team?'נשלחה תשובה לפנייה':'הלקוח הוסיף הודעה לפנייה',{});
            let mail_status:string|null=null;try{mail_status=(await ticketMail({...item,data:JSON.stringify(next)},team?'reply':'customer',new URL(r.url).origin,text))?.status||'requested';}catch{mail_status='failed';}
            // The team sees on each reply whether the customer's email went out.
            if(team&&mail_status)await stmt('UPDATE records SET data=? WHERE id=? AND updated=?',JSON.stringify({...next,messages:next.messages.map((m:any)=>m.id===message.id?{...m,mail:mail_status}:m)}),item.id,stamp).run();
            return response({ok:true,status:next.status,message:{...message,mail:team?mail_status:undefined},mail_status});
        }
        if(kind==='ticket'&&p[3]==='close'&&method==='POST'&&!isTopUp(parse(item)!)){
            admin(u);const data=JSON.parse(item.data),stamp=now();
            if(ticketClosed(data))return response({ok:true,status:'resolved',already:true});
            const next={...data,status:'resolved',closed_at:stamp};
            const changed=await stmt('UPDATE records SET data=?,updated=? WHERE id=? AND updated=?',JSON.stringify(next),stamp,item.id,item.updated).run();
            assert(changed.meta.changes,'הפנייה עודכנה במקביל. טענו אותה מחדש.',409);
            await audit(u,item.id,'הפנייה נסגרה',{});
            let mail_status:string|null=null;try{mail_status=(await ticketMail({...item,data:JSON.stringify(next)},'closed',new URL(r.url).origin))?.status||'requested';}catch{mail_status='failed';}
            if(mail_status)await stmt('UPDATE records SET data=? WHERE id=? AND updated=?',JSON.stringify({...next,closed_mail:mail_status}),item.id,stamp).run();
            return response({ok:true,status:'resolved',mail_status});
        }
        if (method === 'PATCH') {
            let b = await json(r);
            if (kind === 'bundle') b = await normalizeBundle(b, JSON.parse(item.data));
            if (kind === 'ticket' && u.role !== 'admin') {
                // The conversation and its team replies are written only by the messages/close routes and the admin.
                for (const key of ['reply', 'status', 'messages', 'replied_at', 'closed_at', 'closed_mail', 'closed_by']) delete b[key];
            }
            if (kind === 'ticket' && u.role === 'admin') {
                if (b.status !== undefined) assert(['awaiting_reply', 'answered', 'resolved', 'open', 'closed'].includes(b.status), 'סטטוס פנייה לא תקין');
                const nextStatus = b.status ?? JSON.parse(item.data).status;
                const nextReply = b.reply ?? JSON.parse(item.data).reply;
                if (nextStatus === 'answered') assert(String(nextReply || '').trim(), 'יש לכתוב תשובה לפני סימון נענתה');
                const current=JSON.parse(item.data),replyText=String(b.reply??'').trim();
                if(b.reply!==undefined&&replyText&&replyText!==String(current.reply||'').trim())b={...b,reply:replyText,replied_at:now(),messages:[...ticketFollowUps(current,item.updated),{id:uid(),from:'team',text:replyText,at:now(),author:'צוות מגה לינקס'}]};
            }
            if(kind==='ticket')for(const key of ['payment_method','amount','amount_cents','reference','proof_file_id','decision','handled_by','handled_at','ledger_id'])delete b[key];
            if(kind==='supplier'){delete b.billing;delete b.stock_pool;assert(b.billing_default===undefined||['monthly','stock','pool','exchange'].includes(b.billing_default),'סוג התשלום אינו תקין');const expected=b.expected_updated_at;delete b.expected_updated_at;if(expected!==undefined){const write=await stmt('UPDATE records SET data=?,updated=? WHERE id=? AND updated=?',JSON.stringify({...JSON.parse(item.data),...b}),now(),item.id,expected).run();assert(write.meta.changes,'פרטי הספק השתנו במקביל. טענו מחדש לפני שמירה.',409);await audit(u,item.id,'עודכנה רשומת supplier');return response({ok:true});}}
            if(kind==='instruction'){const expected=b.expected_updated_at;const prompt={name:String(b.name||'').trim(),text:String(b.text||'').trim()};assert(prompt.name&&prompt.name.length<=200&&prompt.text&&prompt.text.length<=20000,'יש למלא שם ותוכן הנחיה תקינים');const changed=await stmt('UPDATE records SET data=?,updated=? WHERE id=? AND updated=?',JSON.stringify(prompt),now(),item.id,expected||item.updated).run();assert(changed.meta.changes,'ההנחיה עודכנה במקביל. פתחו אותה מחדש לפני עריכה.',409);await audit(u,item.id,'רשומה עודכנה',{kind});return response({ok:true});}
            const write=stmt('UPDATE records SET data=?,updated=? WHERE id=?', JSON.stringify({ ...JSON.parse(item.data), ...b }), now(), item.id);if(bundleVersion!==null)await db().batch([pricingGuard(bundleVersion),write]);else await write.run();
            await audit(u, item.id, 'עודכנה רשומת ' + kind,kind==='bundle'?{pricing_warning_acknowledged:b.acknowledge===true}:{});
            return response({ ok: true });
        }
        if (method === 'DELETE') {
            if (kind === 'supplier') assert(!(await one("SELECT COUNT(*) AS n FROM websites WHERE json_extract(data,'$.supplier_id')=? AND json_extract(data,'$.archived_at') IS NULL", item.id))?.n, 'יש להסיר את שיוך האתרים לפני מחיקת הספק', 409);
            if(kind==='instruction'){const body=await json(r);const changed=await stmt('DELETE FROM records WHERE id=? AND updated=?',item.id,body.expected_updated_at||item.updated).run();assert(changed.meta.changes,'ההנחיה עודכנה במקביל. פתחו אותה מחדש לפני מחיקה.',409);await audit(u,item.id,'רשומה נמחקה',{kind});return response({ok:true});}
            const write=stmt('DELETE FROM records WHERE id=?',item.id);if(bundleVersion!==null)await db().batch([pricingGuard(bundleVersion),write]);else await write.run();
            return response({ ok: true });
        }
    }
    if (p[0] === 'credits') {
        if (method === 'GET'){const transactions=await ledgerView(u.id);return response({ balance: u.credits,available:await walletAvailable(u),transactions,usage_history:walletUsageHistory(transactions) });}
        if (method === 'POST') {
            admin(u);
            const b = await json(r);
            const target = await one('SELECT * FROM users WHERE id=?', b.user_id);
            assert(target, 'משתמש לא נמצא');
            const amount = Math.round(Number(b.amount) * 100);
            assert(Number.isSafeInteger(amount) && amount !== 0 && Math.abs(amount) <= 100000000, 'סכום אינו תקין');
            assert(b.reason && b.reference, 'יש להזין סיבה ואסמכתה');
            const ref = 'manual:' + maxText(b.reference, 200);
            const existing = await one('SELECT * FROM ledger WHERE reference=?', ref);
            if (existing) {
                assert(existing.user_id === target.id && existing.amount === amount, 'האסמכתה כבר שימשה לפעולה אחרת', 409);
                return response({ ok: true, duplicate: true });
            }
            assert(amount>=0||await walletAvailable(target)+amount>=0,'היתרה זמינה אינה מספיקה; חלק מהיתרה שמור לתשלום באשראי',409);
            await db().batch([financialGuard(target),stmt('INSERT INTO ledger(id,user_id,amount,reason,reference,created) VALUES (?,?,?,?,?,?)', uid(), target.id, amount, maxText(b.reason, 500), ref, now()),stmt('UPDATE users SET credits=credits+? WHERE id=?',amount,target.id)]);
            await audit(u, target.id, 'תנועת יתרה', { amount, reference: ref });
            return response({ ok: true });
        }
    }
    if (p[0] === 'admin') {
        admin(u);
        // Reminders to the supplier for several articles in one request (the package screen sent one request per article).
        // Same checks as articles/:id/remind, all checked before anything is sent; the articles and their supplier
        // mails are read in one query each.
        if(p[1]==='supplier-remind'&&method==='POST'){const b=await json(r),ids=[...new Set((Array.isArray(b.article_ids)?b.article_ids:[]).map(String))];assert(ids.length>=1&&ids.length<=200,'יש לבחור כתבות לתזכורת');
            const articles=await mapIn('articles','id',ids),originals=await mapIn('jobs','id',ids.map(id=>'email:supplier:'+id),"kind='email'"),sends:Row[]=[];
            for(const id of ids){const a=articles.get(id);assert(a,'הכתבה לא נמצאה',404);assert(a.status==='sent','הכתבה אינה ממתינה לספק');const original=parse(originals.get('email:supplier:'+id)||null);assert(original,'לא נוצר מייל ספק',409);sends.push({a,original});}
            const day=now().slice(0,10);let sent=0;for(const {a,original} of sends){await queueMail('reminder:'+a.id+':'+day,a.user_id,{...original.data,subject:'תזכורת לפרסום: '+a.title});sent++;}
            return response({sent});}
        // Supplier stock pool (owner, 23.11.2026): stock added to the supplier, then the articles that waited for it are sent.
        if(p[1]==='supplier-pool'&&p[2]&&method==='POST'){const result=await addPoolStock(u,decodeURIComponent(p[2]),await json(r));let resent=0;const retryRows=await mapIn('articles','id',result.retry);for(const id of result.retry){const a=parse(retryRows.get(String(id))||null);if(!a)continue;try{const job=await dispatchArticle(a,u,new URL(r.url).origin);if(['succeeded','demo'].includes(job?.status))resent++;else if(job?.status==='blocked')break;}catch{}}return response({...result,resent});}
        if(p[1]==='supplier-stock'&&p[2]){const site=decodeURIComponent(p[2]);if(method==='GET')return response(await siteStock(site));assert(method==='POST','פעולה לא נתמכת',405);const result=await addStockPackage(u,site,await json(r));let resent=0;const retryRows=await mapIn('articles','id',result.retry);for(const id of result.retry){const a=parse(retryRows.get(String(id))||null);if(!a)continue;try{const job=await dispatchArticle(a,u,new URL(r.url).origin);if(['succeeded','demo'].includes(job?.status))resent++;}catch{}}return response({...result,resent});}
        if(p[1]==='supplier-billing'&&p[2]&&method==='GET')return response(await supplierBilling(decodeURIComponent(p[2])));
        if(p[1]==='supplier-order'){if(method==='GET')return response(await supplierOrder(String(query.get('key')||'')));if(p[2]==='send'&&method==='POST'){const b=await json(r);return response(await sendOrderSummary(new URL(r.url).origin,String(b.key||''),u));}}
        if(p[1]==='supplier-package'&&p[2]&&p[3]){const site=decodeURIComponent(p[2]),n=Number(p[3]);if(!p[4]&&method==='GET')return response(await supplierPackage(site,n));if(p[4]==='payment'&&method==='POST')return response(await updatePackagePayment(u,site,n,await json(r)));}
        if(p[1]==='supplier-overview'&&method==='GET')return response(await supplierOverview());
        if(p[1]==='supplier-invoice-file'&&method==='GET')return await supplierInvoiceFile(String(query.get('key')||''));
        if(p[1]==='supplier-months'&&p[2]==='send'&&method==='POST'){const b=await json(r);return response(await sendSupplierMonth(new URL(r.url).origin,String(b.supplier_id||''),String(b.month||''),u.id,true));}
        if(p[1]==='suppliers'){assert(method==='GET','פעולה לא נתמכת',405);if(!p[2])await linkOrphanSites(u.id);if(p[2]&&p[3]==='articles')return response(await supplierArticles(decodeURIComponent(p[2])));return response(p[2]?await supplierDetail(decodeURIComponent(p[2]),query):await supplierDirectory(query));}
        if(p[1]==='supplier-request-context'){assert(method==='GET','פעולה לא נתמכת',405);return response(await supplierRequestContext(query.get('id')||''));}
        if(p[1]==='supplier-settlements'){assert(method==='GET','פעולה לא נתמכת',405);return response(await supplierSettlements(query));}
        if(p[1]==='content'){
            assert(method==='GET','פעולה לא נתמכת',405);const exported=query.get('export')==='1',result=await adminContent(query,exported);
            if(!exported)return response(result);
            const rows=[['כתבה','לקוח','מספר הזמנה','אתר','ספק','מצב','שליחה לבדיקה','שליחה לספק'],...result.articles.map(a=>[a.title||a.topic,a.user_name,a.number,a.website_url,a.supplier_name,contentStages[a.stage]?.label||a.status,a.submitted_at||'',a.supplier_sent_at||''])];
            return new Response(framedWorkbook(rows,'כתבות',[50,30,20,45,22,28,28],[],result.articles.length) as BodyInit,{headers:{'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','Content-Disposition':'attachment; filename="articles.xlsx"','Cache-Control':'private, no-store'}});
        }
        if(p[1]==='orders'){
            assert(method==='GET','פעולה לא נתמכת',405);const exported=query.get('export')==='1',result=await adminOrders(query,exported);
            if(!exported)return response(result);
            const rows=[['מספר הזמנה','שם הלקוח','דוא״ל','טלפון','תאריך הזמנה','תאריך תשלום','סוג הזמנה','אופן תשלום','לפני מע״מ','מע״מ','כולל מע״מ','מצב דיווח','תאריך דיווח','סכום שדווח','אסמכתא'],...result.orders.map(o=>[o.number,o.user_name||o.name,o.user_email,o.user_phone,o.created,o.paid_date||o.payment_date||o.paid_at||'',adminOrderFilterLabels[result.filters.bucket],o.payment_label,o.amounts.net/100,o.amounts.vat/100,o.amounts.total/100,({pending:'ממתין לאישור',approved:'אושר',rejected:'נדחה'} as Record<string,string>)[o.payment_report?.status]||'טרם נשלח דיווח',o.payment_report?.reported_at||'',o.payment_report?o.payment_report.amount_cents/100:'',o.payment_report?.reference||''])];
            const bytes=framedWorkbook(rows,'הזמנות מסוננות',[22,30,36,22,28,28,30,28,23,22,23,24,28,23,30],[8,9,10,13],result.orders.length);
            return new Response(bytes as BodyInit,{headers:{'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','Content-Disposition':'attachment; filename="orders-'+result.filters.bucket+'-'+(result.filters.month||'all')+'.xlsx"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
        }
        if(p[1]==='month-close'){
            assert(method==='GET','פעולה לא נתמכת',405);const result=await adminMonthReport(query);if(query.get('export')!=='1')return response(result);
            return new Response(monthProfitWorkbook(result) as BodyInit,{headers:{'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','Content-Disposition':'attachment; filename="profit-report-'+result.from+'-'+result.to+'.xlsx"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
        }

        if(p[1]==='unapplied-payments'){if(method==='GET'&&!p[2])return response(await adminUnappliedPayments());assert(method==='POST'&&p[2]==='handle'&&!p[3],'פעולה לא נתמכת',405);return response(await handleUnappliedPayment(u,await json(r)));}
        // "מה חשוב היום" card in the lobby (owner 01.12.2026). No AI connection: the card shows the same facts without Claude.
        if(p[1]==='today'){const maybeAi=()=>siteAi().catch(()=>null);
            if(method==='GET'&&p.length===2)return response(await adminToday(maybeAi));
            if(method==='POST'&&p[2]==='refresh'&&p.length===3)return response(await adminToday(maybeAi,true));
            if(method==='POST'&&p[2]==='reminders'&&p.length===3)return response(await addReminder(await json(r),await maybeAi()));
            if(method==='POST'&&p[2]==='reminders'&&p[3]&&(p[4]==='done'||p[4]==='undo')&&p.length===5)return response(await finishReminder(decodeURIComponent(p[3]),p[4]==='undo'));
            if(method==='DELETE'&&p[2]==='reminders'&&p[3]&&p.length===4)return response(await deleteReminder(decodeURIComponent(p[3])));
            if(method==='POST'&&p[2]==='holds'&&p[3]&&p[4]==='approve'&&p.length===5)return response(await approveLossHold(decodeURIComponent(p[3]),u,(a:Row)=>dispatchArticle(a,u,new URL(r.url).origin)));
            if(method==='POST'&&p[2]==='anomalies'&&p[3]&&(p[4]==='dismiss'||p[4]==='undo')&&p.length===5)return response({anomalies:await dismissAnomaly(decodeURIComponent(p[3]),p[4]==='undo')});
            throw new ApiError(404,'כתובת לא נמצאה');}
        if(p[1]==='control-center'){if(p[2]==='updates'&&method==='POST'){assert(p.length===3||(p.length===4&&p[3]==='reopen'),'כתובת לא נמצאה',404);const body=await json(r);return response(p[3]==='reopen'?await reopenAdminUpdate(u,body):await handleAdminUpdate(u,body));}if(method==='POST'&&p[2]==='prices'&&p[3])return response(await reviewPriceChange(p[3],u));assert(method==='GET','פעולה לא נתמכת',405);if(p[2]==='updates')return response(await adminUpdates(query));if(p[2]==='pulse')return response(await adminPulse());if(p[2]==='search')return response(await adminLobbySearch(query.get('q')||''));if(p[2]==='prices')return response({prices:(await all("SELECT a.*,w.name AS website_name,w.url AS website_url FROM activity a LEFT JOIN websites w ON w.id=a.resource WHERE json_type(a.data,'$.before_price') IS NOT NULL AND COALESCE(json_extract(a.data,'$.after_price'),json_extract(a.data,'$.price'))<>json_extract(a.data,'$.before_price') AND NOT EXISTS(SELECT 1 FROM records r WHERE r.id='price-reviewed:'||a.id) ORDER BY a.created DESC")).map(parse)});return response(await adminControlCenter());}
        if(p[1]==='sheets')return response(await sheetsGoogleAdmin(r,p,u,json)??await sheetsAdmin(r,p,u,json));
        if (p[1] === 'users') {
            if (method === 'GET')
                return response({ users: await all("SELECT u.*,COALESCE(m.tier_id,'regular') AS tier_id,COALESCE(c.balance,0) AS monthly_balance,COALESCE(c.credit_limit,0) AS credit_limit,COALESCE(c.enabled,0) AS monthly_enabled,(SELECT COUNT(*) FROM records r JOIN orders po ON po.id=json_extract(r.data,'$.order_id') WHERE r.user_id=u.id AND r.kind='customer_payment_report' AND json_extract(r.data,'$.status')='pending' AND po.paid=0 AND po.status<>'cancelled') AS pending_payment_reports,(SELECT name FROM pricing_tiers t WHERE t.id=COALESCE(m.tier_id,'regular')) AS tier_name,(SELECT supplier_id FROM seller_profiles s WHERE s.user_id=u.id) AS supplier_id,(SELECT COUNT(*) FROM orders o WHERE o.user_id=u.id AND COALESCE(json_extract(o.data,'$.demo'),0)=0 AND COALESCE(json_extract(o.data,'$.trashed_at'),'')='') AS order_count,(SELECT MAX(o.created) FROM orders o WHERE o.user_id=u.id AND COALESCE(json_extract(o.data,'$.demo'),0)=0 AND COALESCE(json_extract(o.data,'$.trashed_at'),'')='') AS last_order_at FROM users u LEFT JOIN pricing_members m ON m.user_id=u.id LEFT JOIN credit_accounts c ON c.user_id=u.id ORDER BY u.name") });
            if (method === 'PATCH' && p[2]) {
                const b = await json(r);
                const target = await one('SELECT * FROM users WHERE id=?', p[2]);
                assert(target, 'לקוח לא נמצא', 404);
                assert(['admin', 'customer', 'agency', 'supplier'].includes(b.role), 'תפקיד לא תקין');
                const owner = await one('SELECT value FROM settings WHERE key=?', 'owner_id');
                assert(target.id !== owner?.value || b.role === 'admin', 'אין להסיר את הרשאות בעל המערכת');
                assert(!maxText(b.phone,30)||maxText(b.phone,30)===String(target.phone||'')||validPhone(b.phone),PHONE_ERROR);
                await stmt('UPDATE users SET role=?,name=?,phone=?,company=? WHERE id=?', b.role, maxText(b.name, 100) || target.name, maxText(b.phone, 30), maxText(b.company, 200), target.id).run();
                await audit(u, target.id, 'תפקיד עודכן', { role: b.role });
                return response({ ok: true });
            }
        }
        if(p[1]==='catalog-bulk'&&method==='POST')return response(await saveCatalogBatch(u,await json(r)));
        if(p[1]==='import-staging'&&method==='POST')return response(await importFromStaging(r,u,await json(r)));
        if(p[1]==='catalog-logo'&&method==='POST'){
            const form=await r.formData(),file=form.get('file');assert(file instanceof File&&file.size>0&&file.size<=5*1024*1024,'יש לבחור תמונת לוגו עד 5MB');
            assert(['image/png','image/jpeg','image/gif','image/webp'].includes(file.type),'ניתן להעלות PNG, JPG, GIF או WEBP בלבד');const bytes=new Uint8Array(await file.arrayBuffer());
            const valid=file.type==='image/png'?bytes.slice(0,8).join(',')==='137,80,78,71,13,10,26,10':file.type==='image/jpeg'?bytes[0]===255&&bytes[1]===216:file.type==='image/gif'?new TextDecoder().decode(bytes.slice(0,3))==='GIF':new TextDecoder().decode(bytes.slice(0,4))==='RIFF'&&new TextDecoder().decode(bytes.slice(8,12))==='WEBP';assert(valid,'תוכן הקובץ אינו תואם לפורמט התמונה');
            assert(env.BUCKET,'שמירת לוגו אינה זמינה',503);
            // 24.11.2026 Moving logos from Staging to the real site keeps each logo's id, so the sheet links only change host. Never overwrites.
            const keep=String(form.get('keep_id')||'');assert(!keep||/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i.test(keep),'מזהה לוגו לא תקין');if(keep&&await env.BUCKET.head('public/catalog-logos/'+keep))return response({id:keep,url:new URL('/api/catalog-logo/'+keep,new URL(r.url).origin).href,existing:true});
            const id=keep||uid();await env.BUCKET.put('public/catalog-logos/'+id,bytes,{httpMetadata:{contentType:file.type}});await audit(u,id,'העלאת לוגו לקטלוג');return response({id,url:new URL('/api/catalog-logo/'+id,new URL(r.url).origin).href},201);
        }
        if (p[1] === 'websites') {
            if (method === 'POST' || method === 'PATCH') {
                const input = await json(r);const pv=await pricingVersion();
                const id = p[2] || uid();
                const prev = p[2] ? await one('SELECT * FROM websites WHERE id=?', id) : null;
                assert(!p[2] || prev, 'אתר לא נמצא', 404);
                const prior = prev ? JSON.parse(prev.data) : {};
                const b = { ...prior, ...(prev ? { price_ils: prev.price / 100, active: !!prev.active } : {}), ...input };
                assert(b.name && b.url && b.category, 'שם, כתובת וקטגוריה הם שדות חובה');
                const amount = (value: any) => { const n = Math.round(Number(value) * 100); assert(Number.isSafeInteger(n) && n >= 0 && n <= 100000000, 'יש להזין מחיר תקין ולא שלילי'); return n; };
                const price = amount(b.price_ils);
                const cost = input.cost_ils !== undefined ? input.cost_ils===''?undefined:amount(input.cost_ils) : prior.cost_cents;
                const sale = input.sale_price_ils === '' ? undefined : input.sale_price_ils !== undefined ? amount(input.sale_price_ils) : prior.sale_price_cents;
                if (b.is_on_sale && sale !== undefined) assert(sale < price, 'מחיר המבצע חייב להיות נמוך מהמחיר הרגיל');
                if (b.sale_ends) assert(Number.isFinite(Date.parse(b.sale_ends)), 'תאריך סיום המבצע אינו תקין');
                if(!prev||price!==prev.price||cost!==prior.cost_cents||sale!==prior.sale_price_cents){const meta=await catalogPricingMeta();const warnings=[minimumWarning(b.name,price,cost),...(b.is_on_sale&&sale!=null?[minimumWarning(b.name+' מבצע',sale,cost)]:[])];for(const tier of meta.pricing_tiers){const fixed=meta.pricing_overrides.find(o=>o.owner_id===tier.id&&o.website_id===id);warnings.push(minimumWarning(b.name+' / '+tier.name,fixed?.price??Math.round(price*(10000-tier.discount_bps)/10000),cost));}const losses=prev&&cost!==prior.cost_cents?await personalLosses([{id,name:b.name,cost,before:prior.cost_cents}]):{warnings:[],personal:[]};warnPricing([...warnings,...losses.warnings],input.acknowledge,losses.personal);}
                const supplierId = String(b.supplier_id || '');
                const supplier = supplierId ? parse(await one('SELECT * FROM records WHERE id=? AND kind=?', supplierId, 'supplier')) : null;
                assert(!supplierId || supplier, 'הספק לא נמצא', 404);
                const data = { ...b, name: b.name, url: httpUrl(b.url), category: b.category, price_cents: price, cost_cents: cost, supplier_id: supplierId, supplier_name: supplier?.name || '', dr: Math.max(0, Math.min(100, Number(b.dr) || 0)), is_on_sale: !!b.is_on_sale, sale_price_cents: sale, procurement_verified: !!b.procurement_verified };
                for(const key of Object.keys(data))if(key.startsWith('tier_')||['sent_real','sent_demo','stock_remaining','acknowledge','expected_updated','pricing_version','pricing_hints'].includes(key))delete (data as Row)[key];delete data.data; delete data.cost_ils; delete data.sale_price_ils;
                // Word limit of the site's articles (owner 23.11.2026): a whole number 50-20000, or none.
                if((data as Row).max_words===''||(data as Row).max_words===null||Number((data as Row).max_words)===0)delete (data as Row).max_words;else if((data as Row).max_words!==undefined){const n=Number((data as Row).max_words);assert(Number.isInteger(n)&&n>=50&&n<=20000,'מגבלת המילים צריכה להיות מספר שלם בין 50 ל-20,000');(data as Row).max_words=n;}
                // A new site takes its supplier's payment type (owner 23.11.2026); each site can still be changed on its own.
                if(!prev&&supplier&&input.stock_mode===undefined&&input.stock_total===undefined){if(supplier.billing_default==='exchange')(data as Row).stock_mode='exchange';else if(supplier.billing_default==='stock'||supplier.billing_default==='pool')(data as Row).stock_mode='stock';}
                assert(!prev||!input.expected_updated||input.expected_updated===prev.updated,'האתר עודכן במקביל',409);
                await db().batch([pricingGuard(pv),stmt('INSERT INTO websites(id,name,url,category,price,dr,active,data,updated) VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,url=excluded.url,category=excluded.category,price=excluded.price,dr=excluded.dr,active=excluded.active,data=excluded.data,updated=excluded.updated', id, data.name, data.url, data.category, price, data.dr, b.active === false ? 0 : 1, JSON.stringify(data), now())]);
                await audit(u, id, 'אתר עודכן', { name: data.name, price, cost, before_price:prev?.price, before_cost:prior.cost_cents,pricing_warning_acknowledged:input.acknowledge===true });
                return response({ id });
            }
            if (method === 'DELETE' && p[2]) {
                const version=await pricingVersion();await db().batch([pricingGuard(version),stmt('UPDATE websites SET active=0,updated=? WHERE id=?', now(), p[2])]);
                return response({ ok: true });
            }
        }
        if (p[1] === 'coupons') {
            if (method === 'GET') {
                // Who used each coupon, for all coupons in ONE query (no query per coupon). Same rule as the `uses`
                // counter: a real (not demo) order that holds the code, and not cancelled (a full cancel gives the use back).
                // Newer orders also keep the coupon's id, so a coupon re-created later with the same code does not
                // inherit the customers of the one that was deleted.
                const used = await all("SELECT c.id AS coupon_id,o.id AS order_id,o.number,o.created,o.status,COALESCE(NULLIF(u.name,''),json_extract(o.data,'$.name'),'') AS name,COALESCE(NULLIF(u.email,''),json_extract(o.data,'$.email'),'') AS email FROM orders o JOIN coupons c ON c.code=json_extract(o.data,'$.coupon') AND (json_extract(o.data,'$.coupon_id') IS NULL OR json_extract(o.data,'$.coupon_id')=c.id) LEFT JOIN users u ON u.id=o.user_id WHERE json_extract(o.data,'$.coupon')<>'' AND o.status<>'cancelled' AND COALESCE(json_extract(o.data,'$.demo'),0)=0 ORDER BY o.created,o.number");
                const byCoupon = new Map<string, Row[]>();
                for (const row of used) { const { coupon_id, ...order } = row; byCoupon.set(coupon_id, [...(byCoupon.get(coupon_id) || []), order]); }
                return response({ coupons: (await all('SELECT * FROM coupons ORDER BY code')).map(c => ({ ...c, customers: byCoupon.get(c.id) || [] })) });
            }
            // Permanent delete (owner, 23.11.2026): the row goes away so the list does not fill up with old coupons.
            // Orders keep the code and the discount they already got in their own data, so totals, refunds and reports
            // do not change; a cancel later only lowers `uses` on a coupon that still exists (no row, nothing happens).
            if (method === 'DELETE' && p[2] && p[3] === 'permanent') {
                const c = await one('SELECT * FROM coupons WHERE id=?', p[2]);
                assert(c, 'הקופון לא נמצא. ייתכן שכבר נמחק', 404);
                // A bundle sends its buyers to the cart with its coupon code; deleting the coupon would break that link.
                const bundle = await one("SELECT json_extract(data,'$.name') AS name FROM records WHERE kind='bundle' AND upper(COALESCE(json_extract(data,'$.coupon'),''))=? AND COALESCE(json_extract(data,'$.active'),1)<>0 LIMIT 1", c.code);
                assert(!bundle, 'הקופון משויך לחבילה "' + (bundle?.name || '') + '". יש להסיר אותו מהחבילה לפני המחיקה, או להשבית אותו במקום.', 409);
                await stmt('DELETE FROM coupons WHERE id=?', c.id).run();
                await audit(u, c.id, 'קופון נמחק', { code: c.code, percent: c.percent, uses: c.uses, max_uses: c.max_uses });
                return response({ ok: true });
            }
            const b = method === 'DELETE' ? {} : await json(r);
            if (method === 'DELETE') {
                await stmt('UPDATE coupons SET active=0 WHERE id=?', p[2]).run();
                return response({ ok: true });
            }
            if (method === 'POST' || method === 'PATCH') {
                const id = p[2] || uid();
                assert(/^[A-Z0-9_-]{3,40}$/i.test(b.code || ''), 'קוד הקופון חייב להכיל 3–40 אותיות באנגלית או מספרים');
                const percent = Math.floor(Number(b.percent));
                assert(percent > 0 && percent <= 100, 'הנחה בין 1 ל־100 אחוז');
                await stmt('INSERT INTO coupons(id,code,percent,max_uses,uses,expires,user_email,min_total,active) VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET code=excluded.code,percent=excluded.percent,max_uses=excluded.max_uses,expires=excluded.expires,user_email=excluded.user_email,min_total=excluded.min_total,active=excluded.active', id, b.code.toUpperCase(), percent, Math.max(0, Math.floor(Number(b.max_uses) || 0)), 0, b.expires ? (String(b.expires).length === 10 ? b.expires + 'T23:59:59.999Z' : b.expires) : '', (b.user_email || '').toLowerCase(), Math.round((Number(b.min_total_ils) || 0) * 100), b.active === false ? 0 : 1).run();
                await audit(u, id, 'קופון עודכן');
                return response({ id });
            }
        }
        if (p[1] === 'site-profiles') {
            if (method === 'GET' && !p[2]) return response(await siteProfileStatus());
            if (method === 'POST' && p[2] === 'run') { const result = await runSiteProfiles(await siteAi(), { limit: 12, force: true }); return response({ ...result, status: await siteProfileStatus() }); }
            if (method === 'POST' && p[2] === 'pause') { const b = await json(r); await setSiteProfilesPaused(b.paused === true); return response(await siteProfileStatus()); }
            if (method === 'POST' && p[2] === 'retry') { await retryFailedProfiles(); return response(await siteProfileStatus()); }
            if (method === 'POST' && p[2] && p[3] === 'redo') { await runSiteProfiles(await siteAi(), { siteId: decodeURIComponent(p[2]) }); return response(await siteProfileStatus()); }
        }
        if (p[1] === 'settings') {
            if (method === 'GET') {
                const keys = ['ai', 'wordpress', 'payments', 'invoices', 'email', 'whatsapp', 'images', 'pixabay', 'unsplash'];
                const connections: Row = {};
                const stored = await settingsByKey([...keys.map(k => 'integration_' + k), 'vat', 'brand'], { ...Object.fromEntries(keys.map(k => ['integration_' + k, {}])), vat: 18, brand: 'פוסטפלואו' });
                for (const k of keys) {
                    const c = k==='ai'?{...stored['integration_' + k],provider:aiProvider(stored['integration_' + k])}:stored['integration_' + k];
                    const gemini=k==='ai'&&c.provider==='gemini',runtime=gemini?geminiEnvironmentConfigured():!!integrationEnvironmentSecret(k,c.provider);
                    const storage=c.secret_storage||(gemini?'environment':runtime?'environment':'encrypted_server');
                    connections[k] = { ...integrationMetadata(k,c),secret_storage:storage,has_secret:storage==='environment'?!!runtime:!!c.secret,has_environment_secret:!!runtime,has_stored_secret:!!c.secret,environment_key:integrationEnvironmentName(k,c.provider) };
                    if (k === 'payments') { const pp = payplusEnvironment(), ready = payplusConfigured(); connections[k].payplus = { api_key: !!pp.api_key, secret_key: !!pp.secret_key, page_uid: !!pp.page_uid, environment: pp.production ? 'production' : 'test' }; if (c.provider === 'payplus') Object.assign(connections[k], { secret_storage: 'environment', has_secret: ready, has_environment_secret: ready, environment_key: 'PAYPLUS_API_KEY' }); }
                }
                return response({ vat: stored.vat, brand: stored.brand, connections });
            }
            if (method === 'PATCH') {
                const b = await json(r);
                if (b.vat !== undefined) {
                    assert(Number(b.vat) >= 0 && Number(b.vat) <= 50, 'אחוז מע״מ אינו תקין');
                    await saveSetting('vat', Number(b.vat));
                }
                if (b.brand)
                    await saveSetting('brand', maxText(b.brand, 100));
                await audit(u, 'settings', 'הגדרות עודכנו');
                return response({ ok: true });
            }
        }
        // Green Invoice documents of one order or top-up, and issuing one again after a failure (owner 23.11.2026).
        if (p[1] === 'green-invoice') {
            if (method === 'GET') return response({ jobs: await invoiceJobs(String(new URL(r.url).searchParams.get('target') || '')) });
            if (method === 'POST' && p[2] && p[3] === 'retry') { const result = await retryInvoice(decodeURIComponent(p[2]), new URL(r.url).origin); assert(result.status !== 'missing', 'המסמך לא נמצא', 404); await audit(u, decodeURIComponent(p[2]), 'הפקת חשבונית ירוקה נוסתה שוב', { status: result.status }); return response(result); }
        }
        if (p[1] === 'integration' && p[2]) {
            const key = p[2];
            assert(['ai', 'wordpress', 'payments', 'invoices', 'email', 'whatsapp', 'images', 'pixabay', 'unsplash'].includes(key), 'חיבור אינו נתמך');
            if(p[3]==='models'){
                assert(key==='ai'&&method==='POST','פעולה אינה נתמכת',405);
                const b=await json(r),prev=await setting('integration_ai',{});
                const storage=b.secret_storage??(prev.provider==='gemini'?prev.secret_storage||'environment':'environment');
                assert(['environment','encrypted_server'].includes(storage),'אופן שמירת מפתח אינו תקין');
                assert(b.secret===undefined||typeof b.secret==='string'&&b.secret.length<=4000,'מפתח API אינו תקין');
                assert(storage==='encrypted_server'||!b.secret,'מפתח Gemini במצב משתנה סביבה מוגדר בסודות האירוח בלבד');
                const secret=storage==='environment'?await geminiServerKey():b.secret?.trim()||(prev.provider==='gemini'&&prev.secret_storage==='encrypted_server'?(await connection('ai')).secret:'');
                assert(secret,'יש להזין או לשמור מפתח Gemini לפני טעינת המודלים');
                return response({models:await availableGeminiModels(secret)});
            }
            if (method === 'PATCH') {
                const b = await json(r);
                const prev = await setting('integration_' + key, {});
                if (key === 'ai' && (b.provider === 'gemini' || (prev.provider === 'gemini' && b.provider === undefined))) {
                    const storage=b.secret_storage??(prev.provider==='gemini'?prev.secret_storage||'environment':'environment');
                    assert(['environment','encrypted_server'].includes(storage),'אופן שמירת מפתח אינו תקין');
                    assert(b.secret===undefined||typeof b.secret==='string'&&b.secret.length<=4000,'מפתח API אינו תקין');
                    assert(storage==='encrypted_server'||!b.secret,'מפתח Gemini במצב משתנה סביבה מוגדר בסודות האירוח בלבד');
                    const model=normalizeGeminiModel(b.model!==undefined?b.model:(prev.provider==='gemini'?prev.model:'')||GEMINI_DEFAULT_MODEL);
                    assert(validGeminiModel(model),GEMINI_MODEL_FORMAT_ERROR);
                    const retained=prev.provider==='gemini'&&prev.secret_storage==='encrypted_server'?prev.secret:'';
                    const secret=storage==='encrypted_server'?(b.clear_secret?'':b.secret?.trim()?await encrypt(b.secret.trim()):retained):'';
                    const value = { enabled: b.clear_secret?false:!!(b.enabled ?? prev.enabled), provider: 'gemini', model,secret_storage:storage,...(secret?{secret}: {}) };
                    assert(!value.enabled||(storage==='environment'?geminiEnvironmentConfigured():!!secret),'יש להגדיר מפתח API לפני הפעלת החיבור');
                    await saveSetting('integration_ai', value);
                    await audit(u, 'integration_ai', 'חיבור עודכן', { enabled: value.enabled });
                    return response({ ok: true });
                }
                const value = await updatedIntegration(key,b,prev);
                await saveSetting('integration_' + key, value);
                await audit(u, 'integration_' + key, 'חיבור עודכן', { enabled: !!value.enabled });
                return response({ ok: true });
            }
            if (p[3] === 'test' && method === 'POST') {
                if (key === 'payments') { const pc = await connection('payments'); assert(pc.provider === 'payplus', 'בדיקת חיבור זמינה ל-PayPlus'); return response(await testPayplus(new URL(r.url).origin)); }
                const c = await connection(key);
                assert(c.secret, 'לא הוגדר מפתח');
                if (key === 'invoices') { resetGreenInvoiceToken(); await greenInvoiceToken(c); return response({ ok: true }); }
                if (key === 'wordpress') {
                    const res = await externalFetch(new URL('/wp-json/wp/v2/users/me', c.url).href, { headers: { Authorization: basicAuth(c.username, c.secret) } });
                    assert(res.ok, 'החיבור נכשל. בדקו כתובת, משתמש וסיסמת אפליקציה', 502);
                    return response({ ok: true });
                }
                if (key === 'ai' && c.provider === 'anthropic') {
                    const model=normalizeAnthropicModel(c.model)||ANTHROPIC_DEFAULT_MODEL;
                    assert(validAnthropicModel(model),ANTHROPIC_MODEL_FORMAT_ERROR);
                    await anthropicModelCheck(c.secret,model,externalFetch);
                    return response({ ok: true });
                }
                if (key === 'ai') {
                    const selectedModel=c.provider==='gemini'?normalizeGeminiModel(c.model||GEMINI_DEFAULT_MODEL):'';
                    if(c.provider==='gemini')assert(validGeminiModel(selectedModel),GEMINI_MODEL_FORMAT_ERROR);
                    const url = c.provider === 'gemini' ? 'https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(selectedModel) : c.provider === 'groq' ? 'https://api.groq.com/openai/v1/models' : c.provider === 'grok' ? 'https://api.x.ai/v1/models' : 'https://api.openai.com/v1/models';
                    const request=c.provider==='gemini'?(url:string,init:RequestInit)=>geminiRequest(url,init,externalFetch):externalFetch;
                    const res = await request(url, c.provider === 'gemini' ? { headers: { 'x-goog-api-key': c.secret } } : { headers: { Authorization: 'Bearer ' + c.secret } });
                    assert(res.ok, c.provider==='gemini'?geminiModelFailure(res.status):'המפתח לא אומת', 502);
                    if(c.provider==='gemini'){const modelInfo:any=await res.json();assert(modelInfo.supportedGenerationMethods?.includes('generateContent'),'מודל Gemini שנבחר אינו תומך בכתיבת תוכן',502);}
                    return response({ ok: true });
                }
                if (key === 'unsplash') { assert(await unsplashKeyWorks(c.secret), 'מפתח Unsplash לא אומת', 502); return response({ ok: true }); }
                if (key === 'pixabay') {
                    assert(await pixabayKeyWorks(c.secret), 'מפתח Pixabay לא אומת', 502);
                    return response({ ok: true });
                }
                if (key === 'images') {
                    const res = await externalFetch('https://api.pexels.com/v1/curated?per_page=1', { headers: { Authorization: c.secret } });
                    assert(res.ok, 'מפתח Pexels לא אומת', 502);
                    return response({ ok: true });
                }
                assert(c.url, 'לא הוגדרה כתובת webhook');
                const res = await externalFetch(c.url, { method: 'POST', headers: { Authorization: 'Bearer ' + c.secret, 'Content-Type': 'application/json' }, body: JSON.stringify({ event: 'connection_test', sent_at: now() }) });
                assert(res.ok, 'החיבור נכשל', 502);
                return response({ ok: true });
            }
        }
        if (p[1] === 'reports' && method === 'GET') {
            const totals = await one("SELECT COUNT(*) AS count,COALESCE(SUM(CASE WHEN paid=1 AND status<>'cancelled' AND COALESCE(json_extract(data,'$.demo'),0)=0 THEN MAX(0,total-COALESCE(json_extract(data,'$.paid_refund_total'),0)) ELSE 0 END),0) AS revenue,SUM(CASE WHEN status='pending' THEN 1 ELSE 0 END) AS pending FROM orders o WHERE "+liveOrderSql()+"");
            const statuses = await all('SELECT status,COUNT(*) AS count FROM articles GROUP BY status');
            const bySite = await all("SELECT w.name,COUNT(*) AS count,SUM(MAX(0,CAST(json_extract(a.data,'$.paid_amount') AS INTEGER)-COALESCE(json_extract(a.data,'$.refund_total'),0))) AS total FROM articles a JOIN websites w ON w.id=a.website_id JOIN orders o ON o.id=a.order_id WHERE o.paid=1 AND a.status<>'cancelled' AND COALESCE(json_extract(o.data,'$.demo'),0)=0 GROUP BY w.id ORDER BY count DESC LIMIT 15");
            const confirmedRows=await all(`WITH ${adminOrderCte()} SELECT confirmed_date,total,data FROM classified WHERE paid=1 AND fully_cancelled=0 AND confirmed_date IS NOT NULL AND COALESCE(json_extract(data,'$.demo'),0)=0`),groups=new Map<string,Row>();for(const row of confirmedRows){const month=israelDate(row.confirmed_date).slice(0,7);if(!month)continue;const group=groups.get(month)||{month,count:0,total:0};group.count++;group.total+=Math.max(0,row.total-Number(JSON.parse(row.data).paid_refund_total||0));groups.set(month,group);}const byMonth=[...groups.values()].sort((a,b)=>a.month.localeCompare(b.month));
            return response({ totals, statuses, bySite, byMonth, customers: await one('SELECT COUNT(*) AS n FROM users'), websites: await one("SELECT COUNT(*) AS n FROM websites WHERE json_extract(data,'$.archived_at') IS NULL") });
        }
        if (p[1] === 'activity' && method === 'GET')
            return response({ activity: await all('SELECT a.*,u.name AS actor FROM activity a JOIN users u ON u.id=a.user_id ORDER BY created DESC LIMIT 400') });
        if (p[1] === 'jobs') {
            if (method === 'GET')
                return response({ jobs: (await all('SELECT * FROM jobs ORDER BY created DESC LIMIT 400')).map(parse) });
            if (p[2] && p[3] === 'dispatch' && method === 'POST') {
                const job = await one('SELECT * FROM jobs WHERE id=?', p[2]);
                assert(job && job.status === 'requested', 'הפעולה אינה ממתינה לשליחה');
                const b = await json(r);
                assert(['email', 'whatsapp', 'payments'].includes(b.channel), 'ערוץ לא נתמך');
                const c = await connection(b.channel);
                assert(c.enabled && c.url && c.secret, 'החיבור אינו מוגדר', 503);
                const result = await stmt("UPDATE jobs SET status='writing',updated=? WHERE id=? AND status='requested'", now(), job.id).run();
                assert(result.meta.changes, 'הפעולה כבר נשלחה', 409);
                try {
                    const res = await externalFetch(c.url, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + c.secret, 'Idempotency-Key': job.id }, body: JSON.stringify({ event: job.kind, data: JSON.parse(job.data), event_id: job.id }) });
                    assert(res.ok, 'הספק דחה את הבקשה', 502);
                    await stmt("UPDATE jobs SET status='succeeded',updated=? WHERE id=?", now(), job.id).run();
                    return response({ ok: true });
                }
                catch (e) {
                    await stmt("UPDATE jobs SET status='failed',updated=? WHERE id=?", now(), job.id).run();
                    throw e;
                }
            }
        }
    }
    if (p[0] === 'api-keys') {
        if (method === 'GET')
            return response({ keys: await all('SELECT id,kind,resource,expires,used FROM tokens WHERE user_id=? AND kind=?', u.id, 'api') });
        if (method === 'POST') {
            const b = await json(r);
            const raw = 'pf_' + uid().replaceAll('-', '') + uid().replaceAll('-', '');
            const id = uid();
            await stmt('INSERT INTO tokens(id,hash,kind,user_id,resource,expires,used) VALUES (?,?,?,?,?,?,?)', id, await hash(raw), 'api', u.id, maxText(b.name, 100) || 'API', new Date(Date.now() + 365 * 86400000).toISOString(), 0).run();
            return response({ id, key: raw });
        }
        if (method === 'DELETE' && p[1]) {
            owns(u, await one('SELECT * FROM tokens WHERE id=?', p[1]));
            await stmt('UPDATE tokens SET used=1 WHERE id=?', p[1]).run();
            return response({ ok: true });
        }
    }
    if (p[0] === 'strategy-generate' && method === 'POST') {
        const b = await json(r);
        assert(b.brand && b.topic, 'יש להזין מותג ותחום');
        const c = await connection('ai');
        assert(c.enabled && c.secret, 'יש להגדיר חיבור AI בצד הניהול', 503);
        await claimAiBudget(u,'strategy');
        const { raw } = await aiJson(c, `הכן אסטרטגיית תוכן בעברית למותג ${maxText(b.brand, 200)} בתחום ${maxText(b.topic, 500)}. קהל ${maxText(b.audience, 500)}. תקציב ${Number(b.budget) || 0} ש״ח. החזר JSON עם title, goals, articles (רשימה של topic, keywords, audience, category). אין להמציא אתרים או מחירים. 6 נושאי כתבות.`);
        let output: Row;
        try {
            output = JSON.parse(raw.replace(/^```json\s*|```$/g, ''));
        }
        catch {
            throw new ApiError(502, 'תשובת AI לא תקינה');
        }
        const id = uid();
        await stmt('INSERT INTO records(id,kind,user_id,data,created,updated) VALUES (?,?,?,?,?,?)', id, 'strategy', u.id, JSON.stringify({ ...b, ...output, name: output.title || b.brand }), now(), now()).run();
        return response({ id, ...output });
    }
    throw new ApiError(404, 'הפעולה לא נמצאה');
}
async function routeResult(r: Request,access:ResponseAccess) { try {
    return await handle(r,access);
}
catch (e) {
    if(e instanceof GeminiRequestError)return response({error:e.message},502);
    if (e instanceof ApiError)
        return response({ error: e.message, warnings:(e as any).warnings, personal:(e as any).personal }, e.status);
    const message = (e as Error).message || '';
    // Exception messages and paths can contain provider keys, SQL or supplier tokens.
    console.error('API failure', {code:'UNEXPECTED_SERVER_ERROR',method:r.method});
    if(/users.credit_guard|articles.version|orders.idempotency|monthly_charges.amount|records.data/.test(message))return response({error:'הנתונים השתנו במקביל. רעננו לפני ניסיון נוסף; הפעולה לא בוצעה'},409);
    if(message.includes('pricing_state.version'))return response({error:'המחירים השתנו במקביל. רעננו ואשרו שוב; לא בוצע חיוב'},409);
    if(message.includes('monthly_balance_limit'))return response({error:'החריגה ממסגרת החשבון החודשי חסמה את ההזמנה'},409);
    if (message.includes('insufficient_credits')||message.includes('users_nonnegative'))
        return response({ error: 'אין יתרה מספקת. הסל נשמר ולא בוצע חיוב.' }, 409);
    if (message.includes('coupon_exhausted')||message.includes('coupons_usage_limit'))
        return response({ error: 'הקופון נוצל במלואו. נסו שוב ללא קופון.' }, 409);
    if (message.includes('UNIQUE constraint'))
        return response({ error: 'הרשומה כבר קיימת. רעננו את הנתונים לפני ניסיון נוסף.' }, 409);
    return response({ error: 'הפעולה לא הושלמה. המידע שהזנתם נשמר בטופס, אפשר לנסות שוב.' }, 503);
} }
async function route(r:Request){const access={privileged:false};const result=await routeResult(r,access);try{return await protectCustomerResponse(result,access.privileged);}catch{return response({error:'המידע אינו זמין כרגע. נסו שוב מאוחר יותר.'},503);}}
export const GET = route, POST = route, PATCH = route, DELETE = route;
