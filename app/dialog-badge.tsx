'use client';
import React from 'react';
import {ArrowLeftRight,CreditCard,Headset,Image as ImageIcon,Link2,Pencil,Sparkles,Trash2,Undo2,Wallet,FileText,ShieldCheck,UserRound,MessageSquare,CalendarDays,Search,Layers,Eye,BookOpen,Tag} from 'lucide-react';

// Round-cornered icon at the start of every admin window header, same look as the AI-writing window (09.11.2026).
// 23.11.2026 "מחיקת …" / "הסרת …" windows show the trash can too (owner, coupon delete).
// 24.11.2026 More icons for the admin windows that got the shared header (instructions, tiers, blog editor, list search).
// 30.11.2026 "העברת פריטים" (moving items between orders) shows the two arrows.
// 20.11.2026 Support ticket windows show the support headset, whatever the ticket's subject says.
const pick=(title:string,kind?:string)=>kind==='support-ticket'?Headset:kind==='cancel-unpaid'?Trash2:kind==='article-revision'?MessageSquare:/תשלום|חשבונית|יתרה|קרדיט/.test(title)?CreditCard:/זיכוי|ביטול/.test(title)?Undo2:/צירוף|שיוך/.test(title)?Link2:/הסר[הת]|מחיק[הת]|לפח/.test(title)?Trash2:/החלפ|בתמורה|העברת פריטים/.test(title)?ArrowLeftRight:/תמונ/.test(title)?ImageIcon:/עריכה|פרטים|הרשאות|מסגרת/.test(title)?(/לקוח|חשבון|הרשאות/.test(title)?UserRound:Pencil):/אישור|בדיקה/.test(title)?ShieldCheck:/הזמנה|כתבה/.test(title)?FileText:kind==='wallet-topup'?Wallet:/למחוק/.test(title)?Trash2:/טיוטה/.test(title)?Undo2:/מועד|תאריך|תזמון/.test(title)?CalendarDays:/חיפוש/.test(title)?Search:/רמה|רמת|רמות/.test(title)?Layers:/תצוגה מקדימה/.test(title)?Eye:/הנחי/.test(title)?BookOpen:/קטגוריה/.test(title)?Tag:Sparkles;
export function DialogBadge({title,kind}:{title?:string;kind?:string}){const Icon=pick(String(title||''),kind);return <span className="admin-dialog-badge" aria-hidden="true"><Icon size={24} strokeWidth={1.9}/></span>;}
