# TODO — نقاط الضعف الست لمنصة إنفينيتي بلاتفورم
**التقييم الحالي: 6.5 / 10**

---

## 1. فجوة الوعد/الواقع — 27 اختراع تسويقي
**الخطورة: عالية | الأولوية: متوسطة**

**المشكلة**: المنصة تدّعي 27 اختراعاً (Quantum Task Decomposition, Neural Code Matrix, إلخ) لكنها في الحقيقة محاكاة بصرية فقط — لا يوجد ذكاء اصطناعي حقيقي خلف هذه الأسماء. ملف `ice-omega-engine.ts` يحتوي على functions تُرجع بيانات عشوائية.

**الإصلاح المطلوب**:
- [ ] حذف الادعاءات الكاذبة أو تحويلها لوظائف حقيقية
- [ ] إعادة تسمية "الاختراعات" إلى "الأدوات" أو "القدرات"
- [ ] ربط كل أداة بوظيفة حقيقية (مثلاً: Quantum Decomposition → تقسيم المهام الفعلي عبر OpenRouter)
- [ ] إزالة المقاييس الوهمية (metrics عشوائية) واستبدالها ببيانات حقيقية

---

## 2. ملفات منتفخة — routes.ts=2262 سطر, agent.tsx=1632 سطر
**الخطورة: عالية | الأولوية: عالية**

**المشكلة**: ملفات ضخمة يصعب صيانتها وتطويرها. `routes.ts` يحتوي على كل شيء (chat, TTS, builder, admin, tools). `agent.tsx` يحتوي على كل واجهة آيس في ملف واحد.

**الإصلاح المطلوب**:
- [ ] تقسيم `routes.ts` إلى: `chat-routes.ts`, `tts-routes.ts`, `builder-routes.ts`, `admin-routes.ts`, `tool-routes.ts`
- [ ] تقسيم `agent.tsx` إلى: `AgentChat.tsx`, `AgentHeader.tsx`, `AgentToolbar.tsx`, `AgentSettings.tsx`
- [ ] استخراج `ICE_GOVERNANCE_PROMPT` إلى ملف `prompts/ice-governance.ts` مستقل
- [ ] استخراج `ALL_VOICES` و TTS logic إلى `tts/` مجلد مستقل

---

## 3. صفر اختبارات
**الخطورة: عالية | الأولوية: عالية**

**المشكلة**: لا يوجد أي اختبار — لا unit tests ولا integration tests ولا e2e tests. أي تغيير قد يكسر المنصة بدون إنذار.

**الإصلاح المطلوب**:
- [ ] إضافة Jest/Vitest لاختبارات الوحدة
- [ ] كتابة اختبارات لـ: API routes, storage operations, omega engine
- [ ] إضافة Playwright لاختبارات e2e: تسجيل دخول → محادثة → TTS → بناء مشروع
- [ ] إعداد CI pipeline لتشغيل الاختبارات تلقائياً

---

## 4. أمان ناقص
**الخطورة: حرجة | الأولوية: حرجة**

**المشكلة**: 
- `SESSION_SECRET` ثابت وغير آمن في الكود
- لا يوجد rate limiting على أي endpoint
- لا يوجد حماية من prompt injection
- `execute_shell` tool يسمح بتنفيذ أي أمر بدون sandboxing حقيقي

**الإصلاح المطلوب**:
- [x] نقل `SESSION_SECRET` إلى environment variable عشوائي وقوي ✅ (موجود كـ secret + fallback عشوائي آمن بدلاً من القيمة الثابتة)
- [x] إضافة rate limiting باستخدام `express-rate-limit` ✅ (global: 120/min, chat: 30/min, TTS: 20/min, auth: 30/15min)
- [x] إضافة حد لحجم الطلبات (10MB) ✅
- [x] إضافة input sanitization وvalidation لكل الـ endpoints ✅ (middleware يعقّم POST/PUT من XSS)
- [x] تقييد `execute_shell` بقائمة أوامر مسموحة (whitelist) ✅ (ALLOWED_COMMANDS Set + blacklist مزدوج)
- [x] إضافة CORS headers صحيحة ✅ (cors middleware مع REPLIT_DOMAINS)
- [ ] تشفير البيانات الحساسة في قاعدة البيانات

---

## 5. لا رصد إنتاجي (No Production Monitoring)
**الخطورة: متوسطة | الأولوية: متوسطة**

**المشكلة**: لا يوجد أي نظام لرصد الأخطاء أو الأداء في الإنتاج. إذا حصل خطأ لن يعرف أحد.

**الإصلاح المطلوب**:
- [x] إضافة structured logging (مثل `pino` أو `winston`) بدلاً من `console.log` ✅ (JSON structured logging مع level/ts/module)
- [x] إضافة health check endpoint `/api/health` يتحقق من DB + OpenRouter ✅ (يفحص DB + LLM + memory ويُعيد latency)
- [ ] إضافة error tracking (Sentry أو بديل مجاني)
- [ ] إضافة metrics endpoint لمراقبة: عدد الطلبات، زمن الاستجابة، أخطاء TTS
- [ ] إعداد alerting عند حدوث أخطاء متكررة

---

## 6. كثرة `any` في TypeScript
**الخطورة: منخفضة | الأولوية: منخفضة**

**المشكلة**: استخدام مفرط لـ `any` يُلغي فائدة TypeScript ويخفي أخطاء.

**الإصلاح المطلوب**:
- [ ] تعريف interfaces لكل الـ API responses
- [ ] استبدال `any` في request handlers بـ typed parameters
- [ ] تفعيل `strict: true` في `tsconfig.json`
- [ ] إصلاح كل الأخطاء الناتجة عن strict mode تدريجياً

---

## ملخص الأولويات

| # | المشكلة | الخطورة | الجهد | الأولوية |
|---|---------|---------|-------|----------|
| 4 | أمان ناقص | حرجة | متوسط | حرجة |
| 3 | صفر اختبارات | عالية | كبير | عالية |
| 2 | ملفات منتفخة | عالية | كبير | عالية |
| 1 | فجوة الوعد/الواقع | عالية | كبير | متوسطة |
| 5 | لا رصد إنتاجي | متوسطة | متوسط | متوسطة |
| 6 | كثرة any | منخفضة | صغير | منخفضة |
