<div align="center">

![Masar60 Autonomous Driving Research](docs/assets/masar60-banner.svg)

# Masar60 — Autonomous Driving Research Prototype

**منصة بحثية جامعية للقيادة الذاتية تجمع بين الإدراك المكاني، الذاكرة الزمنية، التنبؤ بالمسار، والتحكم المغلق الحلقة داخل محاكاة قابلة لإعادة التشغيل.**

[![Validate Defense Release](https://github.com/abdulwahabamernew-art/Masar60-Autonomous-Driving/actions/workflows/validate-release.yml/badge.svg)](https://github.com/abdulwahabamernew-art/Masar60-Autonomous-Driving/actions/workflows/validate-release.yml)
[![Defense Release](https://img.shields.io/badge/Defense%20Release-V5.2-10b981)](RELEASE_STATUS.md)
[![Future Work](https://img.shields.io/badge/Future%20Work-V6.1-22d3ee)](analysis/V5.2_vs_V6.1_COMPARISON.md)
[![Project Type](https://img.shields.io/badge/Project-Academic%20Research-64748b)](#حدود-الاستخدام)

</div>

## روابط سريعة

| الواجهة / المورد | الرابط | الحالة |
|---|---|---|
| **WebSim — تشغيل مباشر عبر GitHub Pages** | [فتح الواجهة](https://abdulwahabamernew-art.github.io/Masar60-Autonomous-Driving/) | يتطلب تفعيل GitHub Pages |
| **WebSim — ملف HTML** | [`Masar60_V52_Autonomous_WebSim.html`](websim/Masar60_V52_Autonomous_WebSim.html) | مصدر الواجهة |
| **WebSim — التشغيل المحلي** | [`websim/README.md`](websim/README.md) | يعمل دون اتصال |
| **معمارية النظام** | [`architecture.mmd`](docs/architecture.mmd) / [PNG](docs/assets/masar60-architecture.png) | مخطط قابل للتحرير وصورة جاهزة |
| **نتائج V5.2** | [`Masar60_V52_Eval_Report.json`](eval_and_demos/Masar60_V52_Eval_Report.json) | التقرير الكمي المحفوظ |
| **دليل المناقشة** | [`DEFENSE_RUNBOOK.md`](DEFENSE_RUNBOOK.md) | خطوات العرض والتشغيل |

> **ملاحظة عن رابط WebSim المباشر:** يعمل الرابط بعد تفعيل GitHub Pages وتشغيل Workflow باسم [`Deploy Masar60 WebSim`](.github/workflows/deploy-websim-pages.yml). أما رابط `/blob/` في GitHub فيعرض مصدر HTML ولا يشغّله.

## نظرة سريعة

Masar60 هو مشروع بحثي في **Autonomous Driving**، وليس نظامًا جاهزًا للاستخدام على الطرق العامة. النسخة الأساسية للمناقشة هي `V5.2`، وهي نظام **closed-loop simulation** يقرأ الإطار، يبني تمثيل `3D BEV`، يتنبأ بالعمق والعوائق والمسار، ثم ينتج أوامر توجيه وتسارع وكبح داخل المحاكاة.

أما `V6.1` فهو مسار مستقبلي مستقل للتعامل مع صور الطرق الحقيقية من `nuScenes mini`. يقيس الإدراك والتنبؤ على تسجيلات سابقة، ولا يمثل قيادة سيارة حقيقية ولا يحل محل طبقة التحكم المغلقة في `V5.2`.

## العرض المرئي

واجهة WebSim مستقلة لمحاكاة القيادة الذاتية، وتعرض الكاميرا الافتراضية، خريطة `BEV`، العمق، المسار المتوقع، أوامر التحكم، ومؤشرات الأداء. تعمل محليًا داخل المتصفح دون خادم أو اتصال بالإنترنت:

![Masar60 V5.2 WebSim preview](docs/assets/masar60-websim-preview.png)

> لتشغيل الواجهة: افتح [`websim/Masar60_V52_Autonomous_WebSim.html`](websim/Masar60_V52_Autonomous_WebSim.html) مباشرة في المتصفح.

> **مهم:** رابط GitHub من نوع `/blob/main/...html` يعرض الملف ولا يشغّله. استخدم [تعليمات WebSim](websim/README.md) للتشغيل المحلي أو GitHub Pages.

## المعمارية

![Masar60 architecture](docs/assets/masar60-architecture.png)

المخطط قابل للتحرير من خلال [`docs/architecture.mmd`](docs/architecture.mmd).

### مكونات V5.2

- `CNN encoder` مع `ConvGRU + GroupNorm` للذاكرة الزمنية.
- `3D BEV perception` لخريطة الطريق والعوائق الحالية والمستقبلية.
- `Depth bins` لتقدير العمق من صورة الكاميرا.
- `Waypoint prediction` للتنبؤ بالمسار المستقبلي.
- `Signed vehicle control` للتوجيه والتسارع والكبح.
- تدريب مرحلي يتضمن `Behavior Cloning / BPTT` ثم `DAgger` و`Residual PPO` في مراحل التطوير.
- تصدير `ONNX` مع فحص parity عددي بين النموذج الأصلي والنموذج المصدّر.

## النتائج الرئيسية — V5.2 Defense Release

النتائج مأخوذة من تقرير التقييم المحفوظ في [`eval_and_demos/Masar60_V52_Eval_Report.json`](eval_and_demos/Masar60_V52_Eval_Report.json)، ولا تعني تشغيل تجربة جديدة عند قراءة هذا المستودع.

| Regime | Progress | Laps | Collisions | Road IoU | Obstacle IoU | Future IoU | Waypoint ADE |
|---|---:|---:|---:|---:|---:|---:|---:|
| **Daylight** | **92.6%** | 3/4 | 37 | 0.897 | 0.420 | **0.368** | 2.400 m |
| **Night** | **95.6%** | 1/4 | **33** | **0.870** | **0.388** | 0.271 | **2.520 m** |
| **Night Fog** | 86.5% | 0/4 | **49** | 0.724 | 0.259 | 0.173 | 3.340 m |

### قراءة النتائج

- أكبر تحسن ظهر في `Night`: ارتفع `Progress` من `60.9%` في V5.1 إلى `95.6%`، وانخفضت التصادمات من `99` إلى `33`.
- تحسن `Night Fog` في التقدم وتقليل التصادمات، لكنه بقي أصعب نمط ولم يحقق إكمالًا كاملًا.
- في `Daylight` بقي التقدم قريبًا من V5.1، مع تحسن في `Obstacle IoU` و`Future IoU`، مقابل ارتفاع التصادمات وخطأ العمق.
- فروقات `ONNX parity` في التقرير من رتبة `1e-5` تقريبًا.

للاطلاع على الأرقام التفصيلية ومقارنة V5.1/V5.2، راجع [`analysis/V5.2_vs_V6.1_COMPARISON.md`](analysis/V5.2_vs_V6.1_COMPARISON.md) و[`tools/summarize_v52_results.py`](tools/summarize_v52_results.py).

## تشغيل المشروع محليًا

### المتطلبات

- Python 3.10+
- PyTorch
- NumPy
- OpenCV
- ONNX Runtime
- tqdm

```bash
pip install -r requirements.txt
```

### فحص الإصدار

```bash
python3 tools/validate_release.py
python3 tools/summarize_v52_results.py
python3 -m compileall -q src tools
```

أدوات التحقق تقرأ artifacts والتقارير المحفوظة فقط؛ لا تعيد التدريب ولا تدّعي تنفيذ تجربة جديدة.

### تشغيل WebSim

```text
websim/Masar60_V52_Autonomous_WebSim.html
```

افتح الملف مباشرة في المتصفح. الواجهة self-contained ولا تحتاج إلى خادم أو اتصال بالإنترنت.

### تشغيل دفاتر التدريب

الدفاتر الأصلية مهيأة أساسًا لـ Google Colab وتستخدم Google Drive لتحميل البيانات وcheckpoints. للتشغيل المحلي يجب تعديل `OUT_DIR` و`CKPT_DIR` ومسارات ملفات `.npz` و`.pt`، ثم توفير PyTorch وONNX Runtime المناسبين للعتاد.

## خريطة المستودع

```text
src/                 نموذج V5.x، البيئة، وأدوات بناء البيانات
notebooks/           دفاتر V5.1 وV5.2 الأصلية
websim/              واجهة HTML مستقلة للمحاكاة والعرض
eval_and_demos/      تقارير التقييم المحفوظة بصيغة JSON
configs/             إعدادات Defense Release لـ V5.2
analysis/             المقارنة والتحليل ومخطط الدمج المستقبلي
tools/               أدوات التحقق وتلخيص regression
docs/                المخطط المعماري وأصول العرض
v6.1/                فرع الإدراك الواقعي والتقرير التقني
```

## وثائق المناقشة

- [`DEFENSE_RUNBOOK.md`](DEFENSE_RUNBOOK.md): خطوات العرض والتشغيل في المناقشة.
- [`RELEASE_STATUS.md`](RELEASE_STATUS.md): سياسة تجميد الإصدار وحالة artifacts.
- [`configs/v5.2-final.yaml`](configs/v5.2-final.yaml): إعدادات التقييم النهائي.
- [`THESIS_OUTLINE_V5.2_PRIMARY_V6.1_FUTURE.md`](THESIS_OUTLINE_V5.2_PRIMARY_V6.1_FUTURE.md): هيكل الرسالة الجامعية.
- [`analysis/V5.2_vs_V6.1_COMPARISON.md`](analysis/V5.2_vs_V6.1_COMPARISON.md): مقارنة تفصيلية بين الفرعين.

## حدود الاستخدام

هذا مشروع أكاديمي تجريبي. النتائج محصورة في بيئة المحاكاة والتقارير المحددة، ولا تثبت السلامة أو الجاهزية للاستخدام الواقعي. لا تُرفع datasets أو checkpoints أو مفاتيح API إلى GitHub؛ الملفات الكبيرة والأسرار مستبعدة عبر `.gitignore`.

## المصدر والحالة

تمت مزامنة الملفات البرمجية والتوثيقية الخفيفة من مشروع Google Drive الأصلي. حالة المناقشة الحالية: **V5.2 Final Defense Release**، مع توثيق `V6.1` كـ **Future Work**.
