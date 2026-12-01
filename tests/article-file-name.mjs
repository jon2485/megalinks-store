import assert from 'node:assert/strict';
import {articleFileName,articleFileAscii,articleDocxDisposition} from '../lib/article-file-name.ts';
// Owner 01.12.2026: article Word files get a unique, readable, safe name instead of "article.docx".
const id='3f9a1c2b-7d4e-4a11-9c0d-1234567890ab';
assert.equal(articleFileName({id,title:'איך לבחור מזרן אורתופדי'}),'כתבה 3F9A1C - איך לבחור מזרן אורתופדי.docx');
assert.equal(articleFileName({id,title:''}),'כתבה 3F9A1C.docx');
assert.equal(articleFileName({id,title:'מה זה? "ביטוח": רכב/דירה <2026> | מדריך*'}),'כתבה 3F9A1C - מה זה ביטוח רכב דירה 2026 מדריך.docx');
const long=articleFileName({id,title:'המדריך המלא לבחירת חברת ביטוח בריאות משלים לכל המשפחה בשנת 2026 כולל טיפים'});
assert.ok(long.length<=70,long);assert.ok(!/\s\.docx$/.test(long));
assert.ok(!/[‎‏‪-‮]/.test(articleFileName({id,title:'‮כותרת‏'})));
assert.equal(articleFileAscii({id}),'article-3F9A1C.docx');
const cd=articleDocxDisposition({id,title:'כותרת (חדשה)'});
assert.match(cd,/^attachment; filename="article-3F9A1C\.docx"; filename\*=UTF-8''/);
assert.equal(decodeURIComponent(cd.split("''")[1]),'כתבה 3F9A1C - כותרת (חדשה).docx');
assert.ok(!/[^\x20-\x7e]/.test(cd));
console.log('article-file-name ok');
