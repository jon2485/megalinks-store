import {env} from 'cloudflare:workers';
import type {Row} from './shared';
import {assert,encrypt,externalUrl} from './server';
import {RESEND_URL,RESEND_TEST_FROM} from './resend';
import {AI_PROVIDERS,ANTHROPIC_DEFAULT_MODEL,ANTHROPIC_MODEL_FORMAT_ERROR,aiProvider,normalizeAnthropicModel,validAnthropicModel} from './anthropic-model';

export function integrationEnvironmentName(key:string,provider?:string) {
    if(key==='ai')return ({anthropic:'ANTHROPIC_API_KEY',gemini:'GEMINI_API_KEY',openai:'OPENAI_API_KEY',groq:'GROQ_API_KEY',grok:'XAI_API_KEY'} as Row)[provider||'anthropic']||'';
    return ({email:'POSTFLOW_EMAIL_SECRET',wordpress:'POSTFLOW_WORDPRESS_PASSWORD',payments:'POSTFLOW_PAYMENTS_SECRET',invoices:'POSTFLOW_GREENINVOICE_SECRET',whatsapp:'POSTFLOW_WHATSAPP_SECRET',images:'PEXELS_API_KEY',pixabay:'PIXABAY_API_KEY',unsplash:'UNSPLASH_ACCESS_KEY'} as Row)[key]||'';
}
export function integrationEnvironmentSecret(key:string,provider?:string) {
    const name=integrationEnvironmentName(key,provider);return name?String((env as any)[name]||'').trim():'';
}
// PayPlus keys are Railway variables only, one set per environment (owner 27.11.2026). PAYPLUS_ENV=production means
// live keys; anything else is the PayPlus test environment.
export function payplusEnvironment(){const e=env as any,v=(k:string)=>String(e[k]||'').trim();return {api_key:v('PAYPLUS_API_KEY'),secret_key:v('PAYPLUS_SECRET_KEY'),page_uid:v('PAYPLUS_PAGE_UID'),production:v('PAYPLUS_ENV').toLowerCase()==='production'};}
// Only documented configuration fields may be persisted or returned. In
// particular, never spread arbitrary password/token fields into API responses.
export function integrationMetadata(key:string,config:Row):Row {
    const fields=['enabled','url','username','auto_publish','secret_storage',...(key==='ai'?['provider','model']:[]),...(key==='payments'?['provider']:[]),...(key==='email'?['provider','from','from_invoices','from_admin','test_to','reply_to']:[]),...(key==='invoices'?['environment']:[])];
    const result:Row={};for(const field of fields)if(config[field]!==undefined)result[field]=config[field];
    if(result.url){try{const url=new URL(result.url);url.username='';url.password='';url.search='';url.hash='';result.url=url.href;}catch{delete result.url;}}
    return result;
}
export async function updatedIntegration(key:string,b:Row,prev:Row) {
    const fields=['enabled','url','username','auto_publish','secret','clear_secret','secret_storage',...(key==='ai'?['provider','model']:[]),...(key==='payments'?['provider']:[]),...(key==='email'?['provider','from','from_invoices','from_admin','test_to','reply_to']:[]),...(key==='invoices'?['environment']:[])];
    assert(Object.keys(b).every(k=>fields.includes(k)),'הגדרות החיבור מכילות שדה שאינו נתמך');
    for(const field of ['enabled','auto_publish','clear_secret'])assert(b[field]===undefined||typeof b[field]==='boolean','מצב החיבור אינו תקין');
    for(const field of ['url','username','model'])assert(b[field]===undefined||typeof b[field]==='string'&&b[field].length<=(field==='url'?2000:200),'פרטי החיבור אינם תקינים');
    assert(b.secret===undefined||typeof b.secret==='string'&&b.secret.length<=4000,'מפתח החיבור אינו תקין');
    const value={...integrationMetadata(key,prev),...Object.fromEntries(Object.entries(b).filter(([k])=>!['secret','clear_secret'].includes(k)))};
    if(key==='ai'){
        // The provider is always saved explicitly; an old row without one stays OpenAI (see aiProvider).
        value.provider=b.provider??aiProvider(prev);
        assert(typeof value.provider==='string'&&AI_PROVIDERS.includes(value.provider),'ספק AI אינו נתמך');
        if(value.provider==='anthropic'){
            value.model=normalizeAnthropicModel(b.model!==undefined?b.model:aiProvider(prev)==='anthropic'?prev.model:'')||ANTHROPIC_DEFAULT_MODEL;
            assert(validAnthropicModel(value.model),ANTHROPIC_MODEL_FORMAT_ERROR);
        }
    }
    // Card payments: the original webhook, or PayPlus (owner 27.11.2026). PayPlus has no URL and no key here.
    if(key==='payments'){value.provider=(b.provider??(b.url!==undefined?'webhook':value.provider))==='payplus'?'payplus':'webhook';if(value.provider==='payplus'){assert(!b.secret,'את מפתחות PayPlus מגדירים ב-Railway בלבד');delete value.url;value.secret='';value.secret_storage='environment';if(b.clear_secret)value.enabled=false;if(b.enabled===true){const p=payplusEnvironment();assert(p.api_key&&p.secret_key&&p.page_uid,'יש להגדיר ב-Railway את PAYPLUS_API_KEY, PAYPLUS_SECRET_KEY ו-PAYPLUS_PAGE_UID לפני הפעלת החיבור');}return value;}}
    // Email can go to a webhook (Zapier and the like) or straight to Resend (owner, 16.11.2026). Resend has a fixed address;
    // `test_to` sends every message to one inbox only, with the real recipient in the subject. `reply_to` is where a
    // customer's "reply" lands, as an ordinary email in that inbox (owner, 22.11.2026).
    if(key==='email'){
        value.provider=value.provider||'webhook';assert(['webhook','resend'].includes(value.provider),'שירות דיוור אינו נתמך');
        for(const field of ['from','from_invoices','from_admin','test_to','reply_to'])assert(value[field]===undefined||typeof value[field]==='string'&&value[field].length<=254,'פרטי החיבור אינם תקינים');
        value.from=String(value.from||'').trim();value.from_invoices=String(value.from_invoices||'').trim();value.from_admin=String(value.from_admin||'').trim();value.test_to=String(value.test_to||'').trim().toLowerCase();value.reply_to=String(value.reply_to||'').trim().toLowerCase();
        assert(!value.test_to||/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value.test_to),'כתובת הבדיקה אינה תקינה');
        assert(!value.reply_to||/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value.reply_to),'הכתובת לתשובות אינה תקינה');
        if(value.provider==='resend'){value.url=RESEND_URL;value.from=value.from||RESEND_TEST_FROM;const sender=/^([^<>\r\n]{0,100}<)?[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+>?$/;assert(sender.test(value.from),'כתובת השולח אינה תקינה. לדוגמה: Mega Links <noreply@example.co.il>');
            assert(!value.from_invoices||sender.test(value.from_invoices),'כתובת השולח לחשבוניות אינה תקינה');assert(!value.from_admin||sender.test(value.from_admin),'כתובת השולח למיילים למנהל אינה תקינה');}
    }
    // Green Invoice (owner 23.11.2026): API key id in `username`, its secret in `secret`; `environment` live or sandbox.
    if(key==='invoices'){value.environment=value.environment==='sandbox'?'sandbox':'live';delete value.url;value.username=String(value.username||'').trim();if(value.enabled)assert(value.username,'יש להזין את מזהה מפתח ה-API של חשבונית ירוקה');}
    if(value.url){const url=externalUrl(value.url);assert(!url.search&&!url.hash,'אין לשמור סודות או פרמטרים בכתובת החיבור; השתמשו בשדה המפתח');value.url=url.href;}
    const environment=integrationEnvironmentSecret(key,value.provider);
    const storage=b.secret_storage??(b.secret?.trim()?'encrypted_server':prev.secret_storage|| (environment?'environment':'encrypted_server'));
    assert(['environment','encrypted_server'].includes(storage),'אופן שמירת מפתח אינו תקין');
    assert(storage!=='environment'||!b.secret,'מפתח במצב משתנה סביבה מוגדר בסודות האירוח בלבד');
    value.secret_storage=storage;
    const sameProvider=key==='email'?(prev.provider||'webhook')===(value.provider||'webhook'):key!=='ai'||aiProvider(prev)===value.provider;
    value.secret=storage==='environment'||b.clear_secret?'':b.secret?.trim()?await encrypt(b.secret.trim()):sameProvider?prev.secret||'':'';
    if(b.clear_secret)value.enabled=false;
    if(b.enabled===true)assert(storage==='environment'?!!environment:!!value.secret,'יש להגדיר מפתח לפני הפעלת החיבור');
    return value;
}
