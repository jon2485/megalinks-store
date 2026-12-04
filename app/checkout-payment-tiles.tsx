'use client';
import React from 'react';
import {CreditCard,Landmark,Wallet,RefreshCw} from 'lucide-react';
import {RadioGroup,RadioGroupItem} from '@/components/ui/radio-group';

// Owner 04.12.2026: a method that is not connected yet (card, before the clearing connection is set) stays on screen, greyed out
// and not selectable, and its line becomes a contact link (customers can still pay the owner by card directly).
export default function CheckoutPaymentTiles({value,onChange,options,disabled=false,notes={},unavailable={}}:{value:string;onChange:(v:string)=>void;options:Record<string,string>;disabled?:boolean;notes?:Record<string,string>;unavailable?:Record<string,{label:string;href:string}>}){
 const icons={card:CreditCard,invoice:Landmark,credits:Wallet,monthly:RefreshCw};
 const descriptions={card:'המשך לשירות הסליקה',invoice:'אישור התשלום לאחר בדיקת ההעברה',credits:'שימוש ביתרת קרדיט',monthly:'ללקוחות שאושרו להתחשבנות חודשית'};
 return <RadioGroup dir="rtl" aria-label="אמצעי תשלום" value={value} onValueChange={onChange} disabled={disabled} className="checkout-payment-tiles" style={{gridTemplateColumns:`repeat(${Object.keys(options).length}, minmax(0, 1fr))`}}>{Object.entries(options).map(([key,label])=>{const Icon=icons[key as keyof typeof icons]||CreditCard;return <label key={key} className="checkout-payment-tile" data-method={key} data-selected={key===value} data-disabled={disabled} data-unavailable={unavailable[key]?true:undefined}><RadioGroupItem value={key} disabled={!!unavailable[key]}/><Icon size={27} aria-hidden="true"/><strong>{label}</strong><span>{unavailable[key]?<a className="checkout-payment-contact" href={unavailable[key].href} target="_blank" rel="noopener noreferrer">{unavailable[key].label}</a>:notes[key]||descriptions[key as keyof typeof descriptions]}</span></label>;})}</RadioGroup>;
}
