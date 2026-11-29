'use client';
// Owner 29.11.2026 (approved mockup design/editor-notes/8-9): the site's publishing requirements sit at the top of the
// writing area, so the customer reads them before writing and not after. Limits first, then the site's own notes.
import React from 'react';
import './site-requirements.css';

export function SiteRequirements({maxWords,singleLink,notes}:{maxWords:number;singleLink:boolean;notes:string[]}){
 if(!maxWords&&!singleLink&&!notes.length)return null;
 return <section className="sv-req" aria-label="הערות האתר והנחיות המנהל">
  <h2><span>דרישות הפרסום באתר</span></h2>
  <ul>
   {maxWords>0&&<li><span>אורך הכתבה: עד <b>{maxWords.toLocaleString('he-IL')} מילים</b></span></li>}
   {singleLink&&<li><span><b>קישור אחד</b> בלבד במאמר</span></li>}
   {notes.map((note,i)=><li key={i}><span>{note}</span></li>)}
  </ul>
 </section>;
}
