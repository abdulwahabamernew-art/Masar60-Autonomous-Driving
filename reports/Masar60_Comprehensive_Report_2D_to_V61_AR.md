# مسار 60 · التقرير الشامل من 2D إلى V6.1

نسخة Markdown قابلة للتحرير من التقرير الأكاديمي التوثيقي، 5 ديسمبر 2026.

[مجلد المشروع](https://drive.google.com/drive/folders/1ShSatel5HOMnxEJsjIY9ZHbKikPo5Vws) · [النسخة المصوّرة وملاحقها](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view)

## المحتويات

- [الملخص التنفيذي وفهرس القراءة](#chapter-01)
- [ما قبل الكاميرا في «مسار 60»](#chapter-02)
- [من محاكي 3D إلى نموذج يرى الطريق](#chapter-03)
- [V3، إعادة التدريب وتجارب الأرشيف](#chapter-04)
- [V4، خط الأساس الزمني المعتمد](#chapter-05)
- [V5.0 وV5.1، الإدراك والتخطيط والتحكم](#chapter-06)
- [V5.2، ترقية مستهدفة للتعافي والليل](#chapter-07)
- [V6.0 وV6.1، فرع البيانات الحقيقية](#chapter-08)
- [كيف تُقرأ النتائج بين الإصدارات؟](#chapter-09)
- [خلاصة المناقشة والتسليم](#chapter-10)
- [العينات البصرية](#chapter-08-images)
- [فهرس التقارير والأدلة](#source-index)
- [الملحق النصي](#text-appendices)

<a id="chapter-01"></a>
## 01 · الملخص التنفيذي وفهرس القراءة

بدأ «مسار 60» بلعبة حارات ثنائية الأبعاد تتخذ قراراتها من حالة الطريق، ثم انتقل إلى محاكٍ ثلاثي الأبعاد بكاميرا أمامية، ثم إلى نماذج تتعلم القيادة من بكسلات المحاكي. أضافت V4 التتابع الزمني والقيادة التفاعلية، وأدخلت عائلة V5 تمثيل عين الطائر والذاكرة المكانية والتخطيط. اختبرت V6 وV6.1 تعلم الإدراك والمسار على مشاهد طرق حقيقية مسجلة من nuScenes.

> أقوى نتيجة للقيادة المغلقة في خط الأساس V4 هي 4 من 4 لفات دون اصطدام. وفي V6.1 انخفض متوسط خطأ المسار إلى 1.800 م نهارًا و0.176 م ليلًا على المشهدين المحجوزين. كل رقم يجيب عن سؤال مختلف وله بروتوكول تقييم خاص به.

| الباب | المحتوى |
| --- | --- |
| 02 | التجارب التمهيدية في Udacity والنسخة الأصلية 2D |
| 03 | V2 والكاميرا والحارة، ثم V3 والتدريب وإعادة التدريب |
| 04 | V4 من التقليد السلوكي إلى DAgger |
| 05 | V5.0 وV5.1 ومراحل BC وDAgger وPPO |
| 06 | V5.2 ونتائج الترقية المستهدفة |
| 07 | V6 وV6.1 وبيانات nuScenes ومعمارية 3D BEV |
| 08 | المقارنة النهائية والنتائج الموثقة وحدودها |
| 09 | التسليم، المناقشة، وفهرس التقارير الأصلية |

جمع التقرير بين الوثائق الأكاديمية وأدلة الدفاع وسجلات الأرشيف وتقارير التقييم الرقمية. يبيّن الفهرس موضع كل مصدر ويقود إلى الصفحات الأصلية المضمّنة. تدعم الدفاتر والشفرة تفسير مسار البيانات والمعمارية. الأرقام نتائج محفوظة أو محسوبة من السجلات، وترد مع حجم الاختبار وظروفه.


<a id="chapter-02"></a>
## 02 · ما قبل الكاميرا في «مسار 60»

### Udacity | فرع بصري تمهيدي مستقل

اختبرت دفاتر Udacity ثلاثة مسارات لمعالجة صور القيادة: PilotNet لصورة مفردة، CNN-GRU للتتابع، ودمج التدفق البصري. يحتوي السجل العام على 8,036 صفًا. في التحقق التاريخي كان MSE لـ PilotNet هو 0.02529، مقابل 0.00996 لـ CNN-GRU و0.00873 للتدفق البصري. رصد التدقيق احتمال اشتراك صور الالتقاط نفسها أو إطارات النوافذ المتجاورة عبر حدود التقسيم، لذلك تُقرأ هذه الأرقام في سياقها التاريخي.

في إعادة العرض على 8,033 إطارًا كان MAE هو 0.09324 لـ PilotNet و0.06801 لـ CNN-GRU و0.05118 للتدفق البصري و0.06872 للتوجيه الصفري. شملت الإعادة نطاقًا سبق استخدامه في التطوير. أمّا إعادة تدريب PilotNet بالتقسيم الزمني 3,600/800/3,536 فحققت MAE قدره 0.06708 مقابل 0.06880 للتوجيه الصفري، وعلى المنعطفات 0.13704 مقابل 0.22243.

تسجّل الوثائق محاولات تشغيل Unity، ثم تسجيل 210 صور من ثلاث جلسات عبر واجهة الوكيل، منها 192 صورة مختلفة. بقيت بعض الجولات على الطريق وقت اللقطة المرجعية، بينما انتهت جولات أخرى بالخروج أو التوقف قرب حاجز. لم يوثّق السجل إكمال لفة كاملة في Udacity.

**المصادر** [م49](#m49)، [م50](#m50)، [م51](#m51)، [م52](#m52)، [م53](#m53)، [م55](#m55)، [م56](#m56)

### الإصدار الأصلي | لعب من حالة الطريق

ترسم اللعبة باستخدام Canvas 2D. يقرأ MLP متجهًا من 18 قيمة يلخّص الحارة وأقنعة العوائق في ثلاث حارات عبر خمس خطوات. طبقتاه المخفيتان 64 ثم 48 وحدة، والقرار أحد ثلاثة خيارات: اليسار أو الاستمرار أو اليمين. تولّد دالة الخبير التسميات وفق حالة اللعبة، وتُشغّل أوزان الشبكة مباشرة في JavaScript داخل HTML.

أعاد التدقيق تشغيل 200 جولة. اجتاز النموذج والخبير 141 جولة لكل منهما بلا اصطدام، بمتوسط 0.355 اصطدام للجولة. قيادة الحارة الوسطى وحدها حققت صفر جولات سليمة. أثبتت التجربة إمكانية تضمين سياسة مدرّبة في لعبة صغيرة، ومدخلاتها المنظمة تفسّر الحاجة إلى نموذج مختلف عند الانتقال إلى صور الكاميرا.

**المصادر** [م31](#m31)، [م32](#m32)، [م45](#m45)


<a id="chapter-03"></a>
## 03 · من محاكي 3D إلى نموذج يرى الطريق

### V2 | محاكاة يدوية وكاميرا موحّدة

وثائق الأرشيف تسمّي V2 «V2_3D_Computer_Vision». أصبح المشهد ثلاثي الأبعاد بالفعل باستخدام Three.js وWebGL 2، وظلت حركة السيارة أرضية على محورين. اختبرت المرحلة الأولى حلبة ثابتة بعوائق ثابتة وفيزياء حتمية عند 120 Hz. تعطي كاميرا المقصورة RGB بدقة 160×90 وتبقى اللقطة مستقرة عند تبديل العرض إلى كاميرا المطاردة. عالج الفريق تداخل الأرض مع الأسفلت بتعديل ارتفاع سطح الأرض وهندسة الأكتاف، وسجل سبعة اختبارات فيزياء وثلاثة اختبارات متصفح ناجحة.

أضافت حزمة LaneVision تقديرًا بصريًا من علامات الحارة عبر معايرة الكاميرا وتقاطع الأشعة مع سطح الطريق. يقيس هذا المسار انحراف السيارة واتجاهها في المشهد، ويعتمد على ظهور العلامات وفرضية استواء الطريق. سجل V2 مرحلة بناء المحاكي والقيادة اليدوية وتجهيز واجهة جمع البيانات.

**المصادر** [م29](#m29)، [م30](#m30)، [م31](#m31)

### V3 | تعلم تقليد الخبير من صور المحاكي

يحسب الخبير الهندسي الأمر من حالة المحاكي. تُلتقط صورة RGB من المقصورة قبل تطبيق الأمر في خطوة الفيزياء نفسها. استخدم CNN ذو 193,322 معاملًا إطارًا واحدًا بدقة 96×54 وتنبأ بالتوجيه والتسارع والفرملة. فصلت البيانات حسب الجلسة والحلبة: 4,990 إطار تدريب و540 تحقق و992 اختبار في Ridge. درّب الفريق 26 حقبة واختار المخرج وفق قيادة مغلقة على التحقق.

أكمل النموذج الأصلي 4/4 جولات Ridge المحجوزة دون اصطدام. أخفق النموذج عند حجب الكاميرا في الجولات الأربع، وأظهر سجل ONNX مطابقة خرج النموذج المستقل لما نفّذته اللعبة. في الاختبار المفتوح كانت فرملة النموذج صفرًا في جميع الإطارات، بينما تجاوز الخبير العتبة 0.05 في 127 إطارًا. تجربة الحارة والعمق الهندسي والمنحدرات لها بروتوكولات منفصلة. تدريبات CNN ونتائج Ridge هنا تخص حلبات مستوية.

**المصادر** [م28](#m28)


<a id="chapter-04"></a>
## 03 · V3، إعادة التدريب وتجارب الأرشيف

### التجربة الأولى | الفرملة ومفاضلة النموذج

وسّعت التجربة البيانات إلى 6,070 إطار تدريب و990 إطار تحقق، وحافظت على اختبار Ridge الأصلي المجمد، 992 إطارًا في 4 جلسات. قورنت الوصفة الأصلية بتدريب غير موزون ونسخة ترفع وزن أمثلة الفرملة أربع مرات.

| النموذج | F1 للفرملة في التحقق | إكمال جولات التحقق |
| --- | --- | --- |
| الأصلي | 0.000 | 5/6 مع اصطدام واحد |
| غير الموزون المختار | 0.474 | 6/6 دون اصطدام |
| وزن الفرملة 4× | 0.521 | 3/6 دون اصطدام ضمن حد الخطوات |

أكمل المرشح 4/4 جولات Ridge بلا اصطدام، بمتوسط انحراف جانبي 0.168 م. انخفض MAE للخانق من 0.18135 إلى 0.12326، وارتفع خطأ التوجيه من 0.02151 إلى 0.02333. ظهر استدعاء فرملة 0.134 وF1 قدره 0.211، إذ اكتشف 17 من 127 إطار فرملة مرجعيًا. يفسّر نجاح المرشح في القيادة المغلقة اختياره رغم F1 تحقق أقل من النسخة الموزونة.

أُبقيت التجربة في حزمة مستقلة وبلغ أقصى فرق عددي PyTorch وONNX نحو 3.92×10⁻⁷. تقارن وثائق V3 أيضًا بين تقدير الحارة بالألوان والهندسة، وتقدير مسافة سطح الطريق، وتجربة المنحدرات اليدوية. في اختبار هندسي من أربع وضعيات توافق دعم الأسفلت في 3,232 من 3,235 نقطة مرجعية، ورفع خطأ ميل الكاميرا درجتين متوسط خطأ المسافة إلى 0.523 م.

**المصادر** [م26](#m26)، [م27](#m27)، [م28](#m28)

### مسار WebDev | الواجهة والتحقق من البناء

تُوثِّق حزم 30 نوفمبر تطوير HUD وتعريب مؤشرات السرعة والتقدّم وتصحيح اتجاه إشارة الانحراف. سجلت لقطة 18:11 نجاح 82 اختبارًا وبناء Vite. في فحص معاينة منفصل توقفت الواجهة بسبب تعذر إنشاء سياق WebGL، ثم وثّقت الحزمة المعدلة تعريب الخطأ وفحص تطابق 81 مفتاح ترجمة. تخص هذه الأدلة الواجهة والبناء، بينما ترتبط نتائج القيادة بملفات التقييم المخصصة لكل نموذج.

**المصادر** [م12](#m12)، [م13](#m13)، [م33](#m33)، [م34](#m34)، [م35](#m35)، [م36](#m36)، [م37](#m37)، [م38](#m38)، [م39](#m39)، [م40](#m40)، [م41](#m41)


<a id="chapter-05"></a>
## 04 · V4، خط الأساس الزمني المعتمد

رفع المحاكي صعوبة القيادة بمنعطفات S وست عشرة عقبة ثابتة. خصص أربع حلبات للتدريب وحلبتين للاختبار، ببذرتين لكل حلبة اختبار. استقبل Masar60V4TemporalNet أربع صور RGB متتابعة 96×54، تُدمج في 12 قناة، مع السرعة الحالية. حوّلت خمس طبقات التفاف السمات إلى تمثيل يدخله رأس تحكم مباشر للتوجيه والخانق والفرملة. بلغ حجم الشبكة 183,183 معاملًا.

### لماذا ظهرت حاجة إلى DAgger؟

التقليد السلوكي BC يدرب السياسة على الحالات التي يزورها الخبير. عندما تنحرف سيارتها قليلًا، تبدأ السياسة في رؤية أوضاع مختلفة، وتتراكم أخطاؤها مع تغيّر اللقطة الناتجة عن قرارها. في DAgger يقود النموذج داخل المحاكي، ويعطي الخبير القرار الصحيح في الحالات التي زارها النموذج، ثم تضاف العينات وتُدرّب السياسة من جديد.

```text
D ← D ∪ {(oₜ, π_expert(sₜ))}  ·  π ← argmin E_D[ℓ(π(o), a*)]
```

| تقييم الحلبتين المحجوزتين | BC | بعد DAgger |
| --- | --- | --- |
| إكمال اللفات | 1/4 | 4/4 |
| متوسط التقدم | 58.2% | 100% |
| مجموع الاصطدامات | 137 | 0 |
| متوسط الانحراف الجانبي | 2.000 م | 1.739 م |
| مدى استدعاء الفرملة | 0.000–0.713 | 0.695–0.810 |

حفظت النسخة النهائية دفتر Colab ونموذج ONNX ومحاكي ويب وفيديو Grad-CAM. يقيس فرق PyTorch وONNX العددي، 1.788×10⁻⁶، توافق تنفيذ الاستدلال. يوضح حجب الصورة مدى اعتماد السلوك على المدخل البصري، وتوضح Grad-CAM مناطق الصورة المؤثرة في الخرج. عائلة V5 أضافت لاحقًا رؤوس عمق وإشغال صريحة.

**المصادر** [م11](#m11)، [م23](#m23)، [م24](#m24)


<a id="chapter-06"></a>
## 05 · V5.0 وV5.1، الإدراك والتخطيط والتحكم

توسعت بيئة الاختبار من العقبات الثابتة إلى 10 عقبات ثابتة و5 مركبات متحركة و3 أجسام عابرة، مع النهار والليل والضباب. ترفع الشبكة ميزات الصورة باستخدام احتمالات العمق ومعايرة الكاميرا، ثم تجمعها في شبكة BEV ‏24×24 وتدمج الزمن بذاكرة ConvGRU مع GroupNorm. تحافظ الالتفافات على موضع الأجسام داخل الشبكة عبر تحديث الذاكرة. تتوقع الشبكة ثلاث فرضيات مسار، لكل منها ست نقاط، ورؤوسًا للطريق والعقبات والحركة المستقبلية والعمق والتحكم. تتحول إشارة الأمر الطولي إلى تسارع أو فرملة بحسب إشارتها.

### المراحل الثلاث

1. BC يستخلص سياسة أولية عبر تقليد قرارات الخبير على تسجيلاته.

2. Dynamic DAgger يضيف الحالات التي تزورها السياسة وتصحيحات الخبير. وصل سجل V5.1 إلى 31,948 إطارًا.

3. Residual PPO يجرب تعديلًا متبقيًا على التحكم مع تجميد مستخرج الإدراك. معيار اختياره هو أثره على القيادة المغلقة.

| التقييم المحجوز | V5.0 نهار، تقدم / لفات | V5.1 نهار، تقدم / لفات | V5.1 ليل وضباب، تقدم / لفات |
| --- | --- | --- | --- |
| BC | 9.2% / 0 من 4 | 55.6% / 0 من 4 | 31.4% / 0 من 4 |
| DAgger | 16.6% / 0 من 4 | 92.2% / 3 من 4 | 78.9% / 2 من 4 |
| PPO | 14.9% / 0 من 4 | 80.2% / 0 من 4 | 46.6% / 0 من 4 |

أُصدر V5.0 من مرحلة PPO وفق JSON الأرشيف، وكانت سجلات اللفات محدودة. اختار V5.1 سياسة الجولة الثانية من DAgger للتصدير بعد تراجع PPO في الإكمال على هذين الشرطين. بلغ V5.1 عدد معاملات 425,359 وحجم ONNX قدره 3,972,536 بايت. في DAgger النهاري سجل IoU الطريق 0.927، والعقبات 0.378، والحركة المستقبلية 0.267، وMAE للعمق 0.32 م.

**المصادر** [م10](#m10)، [م19](#m19)، [م21](#m21)، [م22](#m22)، [م44](#m44)


<a id="chapter-07"></a>
## 06 · V5.2، ترقية مستهدفة للتعافي والليل

بدأ V5.2 من نقطة حفظ DAgger في V5.1. أضافت الجولة الثالثة 19,200 إطار من الليل والمنعطفات الحادة وحالات الاستعادة من حافة الطريق. أصبح الإجمالي 51,148 إطارًا. بقي عدد معاملات المعمارية ثابتًا، ودُرّبت 18 حقبة مع إعادة وزن أمثلة التوجيه الحاد والفرملة وإشغال العقبات باستخدام خسارة حساسة للتكلفة وSoft Dice.

| الظرف، أربع جولات لكل نسخة | التقدم V5.1 ← V5.2 | الاصطدامات V5.1 ← V5.2 | اللفات V5.1 ← V5.2 |
| --- | --- | --- | --- |
| نهار | 92.2% إلى 92.6% | 10 إلى 37 | 3/4 إلى 3/4 |
| ليل | 60.9% إلى 95.6% | 99 إلى 33 | 0/4 إلى 1/4 |
| ليل وضباب | 78.9% إلى 86.5% | 110 إلى 49 | 2/4 إلى 0/4 |
| إجمالي 12 جولة | 77.3% إلى 91.6% تقريبًا | 219 إلى 119 | 5/12 إلى 4/12 |

أبرز تحسن في الليل هو انخفاض اصطدامات العينة بنحو الثلثين وتراجع Waypoint ADE من 5.12 إلى 2.52 م، وارتفاع IoU العقبات من 0.191 إلى 0.388. تراجعت حصيلة إكمال اللفات الإجمالية، وزادت الاصطدامات نهارًا. ارتفع خطأ العمق في الحالات الثلاث: 0.32 إلى 0.98 م نهارًا، و0.70 إلى 1.08 م ليلًا، و0.66 إلى 0.90 م في الليل مع الضباب.

تجمع هذه النتائج بين تحسن متوسط التقدم وانخفاض الاصطدامات عبر الحالات الثلاث وبين تراجع بعض مؤشرات الإكمال. فحص ONNX سجّل أقصى فرق مطلق يقارب 1.91×10⁻⁵، وحافظ الملف المصدر على حجم 3,972,536 بايت. يضم الإصدار كذلك أوزان JavaScript ومحاكيًا ومختبرًا بصريًا ضمن وثائق التسليم.

**المصادر** [م09](#m09)، [م17](#m17)، [م18](#m18)، [م19](#m19)، [م20](#m20)


<a id="chapter-08"></a>
## 07 · V6.0 وV6.1، فرع البيانات الحقيقية

### البيانات وتكوين العينة

استخدم الفرع كاميرا nuScenes mini الأمامية CAM_FRONT، وسرعة المركبة وحالة الذاكرة السابقة عند الاستدلال. يوثق الكاش 323 إطار تدريب، تكوّن منها 283 نافذة متداخلة بطول ستة إطارات، مع حجز مشهد نهاري من 41 إطارًا ومشهد ليلي من 40 إطارًا. يُستخدم العمق المشتق من LiDAR للإشراف التدريبي وفق وصف المصدر، وتستخدم المعايرة لنقل الميزات إلى إحداثيات المركبة. اختبارات الصور الخارجية عروض نوعية على صور جديدة بلا حقيقة أرضية للمقارنة.

### من الصورة إلى عين الطائر

تستخرج ResNet18 حتى layer2 ميزات من صور RGB ‏144×256. يتعلم النموذج توزيع عمق لكل موقع من الميزات ثم يرفعها إلى نقاط ثلاثية الأبعاد مرشحة. تجمع عملية Lift-Splat الميزات على سطح BEV أفقي أمام المركبة. تدمج ConvGRU الذاكرة عبر القنوات المكانية وتنتج الشبكة إشغالًا بقناتين وعمقًا متوقعًا وست نقاط مسار وحالة الذاكرة التالية.

```text
p_cam = d K⁻¹ [u, v, 1]ᵀ    ·    p_ego = R p_cam + t
```

```text
F(u, v, d) = C(u, v) P(d | u, v)
```

تغطي الشبكة 40 م أمام المركبة و32 م عرضًا، موزعة على 32×32 خلية. العمق على الشعاع معلومة مرجحة يتعلمها النموذج. يحتفظ التمثيل النهائي بخريطة أفقية ثنائية الأبعاد مبنية بإسقاط ثلاثي الأبعاد. تغطي الخريطة المجال الأمامي وتترك تقدير المناطق خارج مجال الكاميرا بلا دعم مباشر.

### ما الذي غيّرته V6.1؟

زاد عدد شرائح العمق من 16 إلى 24، واتسع مداها القريب من مترين إلى 1.5 م مع بقاء الحد الأبعد 40 م. أضافت النسخة قناع مجال الرؤية FOV لخسارة BEV، ورأس عمق أعمق وتعزيز Gamma، ومخططًا يبدأ بست نقاط حركية بسرعة ثابتة ثم يتعلم تصحيحًا يتناقص عند انخفاض السرعة.

```text
wpₖᵢₙ(t) = (v t, 0)    ·    wp = wpₖᵢₙ + clamp(0.15 + v/2.5, 0.15, 1) Δwp
```

التدريب في الإصدارين إشرافي متعدد المهام على التسجيلات، ولكل منهما نموذج ونقاط حفظ مستقلة. يحمل الفرع هندسة BEV والذاكرة من فكرة V5، ويبدأ مستخرج السمات من أوزان ImageNet.

**المصادر** [م01](#m01)، [م03](#m03)، [م04](#m04)، [م05](#m05)، [م06](#m06)، [م07](#m07)، [م08](#m08)


<a id="chapter-09"></a>
## 08 · كيف تُقرأ النتائج بين الإصدارات؟

| الاختبار | V6.0 | V6.1 | الفرق |
| --- | --- | --- | --- |
| ADE نهارًا، م | 4.900 | 1.800 | انخفاض 63.3% |
| FDE نهارًا، م | 8.866 | 4.019 | انخفاض 54.7% |
| Depth MAE نهارًا، م | 4.005 | 3.986 | انخفاض 0.5% |
| ADE ليلًا، م | 17.734 | 0.176 | انخفاض 99.0% |
| FDE ليلًا، م | 30.302 | 0.324 | انخفاض 98.9% |
| Depth MAE ليلًا، م | 3.866 | 4.667 | ارتفاع 20.7% |
| Vehicle IoU نهارًا | 0.151 | 0.159 | نطاق حساب مختلف |
| Vehicle IoU ليلًا | 0.053 | 0.143 | نطاق حساب مختلف |

يحسب V6.0 ‏Vehicle IoU على كامل الشبكة، ويحسبه V6.1 داخل FOV. يلزم إعادة قياس الإصدارين بالقناع والعتبة نفسيهما لعزو فرق IoU إلى النموذج. كما يحتوي المشهد الليلي على سرعة منخفضة أو توقف ظاهر في العينة، وهو ظرف تستفيد منه قاعدة المسار الحركي. بقي خطأ العمق الليلي أعلى في V6.1، والاختبار يغطي مشهدين.

محاكاة V4 وV5 تقييم حلقة مغلقة: ينتج القرار حالة جديدة ثم تُلتقط اللقطة التالية. قياسات V6 وV6.1 تخص التنبؤ على تسجيلات حقيقية ثابتة. لذلك يبقى نجاح لفات المحاكي دليلًا على الاستجابة التفاعلية في بيئته، ويبقى ADE على nuScenes دليلًا على جودة توقع المسار في مشاهد الاختبار المسجلة.

التصدير محفوظ بصيغة ONNX في النسخ المرئية. بلغ الفرق العددي الأقصى 1.24×10⁻⁵ لـ V6 و1.91×10⁻⁵ لـ V6.1 على عينة التحقق، وبلغ حجم النموذجين نحو 41.53 و60.72 ميغابايت عشريًا. فحص التصدير يثبت التقارب العددي في العينة. قياس تعميم الإدراك وأداء القيادة يحتاج اختبارات مستقلة مخصوصة.

**المصادر** [م01](#m01)، [م05](#m05)، [م06](#m06)، [م09](#m09)، [م10](#m10)، [م11](#m11)


<a id="chapter-08-images"></a>
## عينات بصرية من الاختبار الحقيقي

- [صورة نتائج V6.0 على المشهدين المحجوزين](https://drive.google.com/file/d/1Fz9E5qQUmTfT2qbZ5XA0tcXnURjseYtE/view)
- [صورة نتائج V6.1 على المشهدين المحجوزين](https://drive.google.com/file/d/1trC4Bi5Paa1r4FSqwIt-G9Z2e9t2t7ed/view)

الصور مع التعليقات في الصفحة 11 من [التقرير المصوّر](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=11).

<a id="chapter-10"></a>
## 09 · خلاصة المناقشة والتسليم

| ماذا نعرض؟ | الدليل المناسب | ماذا نستنتج؟ |
| --- | --- | --- |
| الفكرة الأولى للوكيل | HTML النسخة 2D وسجل 200 جولة | شبكة مدربة تتخذ قرار اختيار الحارة من حالة اللعبة |
| كيفية الانتقال إلى الرؤية | V2 وV3، الكاميرا الأمامية وسجل ONNX والحجب | الصورة تصبح مدخل القرار، وتثبت التجربة أن المحاكي ينفذ خرج النموذج |
| سبب DAgger | مقارنة BC وDAgger في V4 | أمثلة التعافي تجعل السياسة أكثر قدرة على التعامل مع الحالات التي تصنعها أخطاؤها |
| ماذا أضاف 3D BEV؟ | V5.1 وV5.2 ومخرجات الإشغال والمسار | تمثيل مكاني يربط العمق والمعايرة والذاكرة بالتخطيط والتحكم |
| ماذا تثبت V6.1؟ | دفتر nuScenes وتقرير المشهدين المحجوزين | إدراك ومسار من كاميرا أمامية مع سرعة على بيانات طرق مسجلة |

### مصطلحات القياس

ADE متوسط المسافة بين نقاط المسار المتوقعة والمرجعية الصالحة. FDE يقيس المسافة عند آخر نقطة صالحة. IoU يقسم مساحة التقاطع على الاتحاد. Depth MAE يقيس متوسط الخطأ المطلق للعمق على القيم الصالحة. Brake Recall يقيس نسبة أحداث الفرملة المرجعية المكتشفة، وF1 يوازن الاستدعاء والدقة.

### حدود ما يمكن ادعاؤه

تُقرأ المقارنات مع عدد الجولات والمشاهد ومصدر العلامات. العينة المحجوزة أهم من انخفاض خسارة التدريب، ونتائج الأطر المفردة تحتاج اختبارًا مغلقًا لقياس أثر تراكم القرارات. تفيد المقارنات المستقبلية بتوحيد قناع IoU، وقياس أثر المخطط الحركي بمعزل عن بقية تعديلات V6.1، وتوسيع الاختبار إلى مشاهد مستقلة وحالات سرعة وإضاءة متنوعة.

**المصادر** [م02](#m02)، [م14](#m14)، [م15](#m15)، [م16](#m16)، [م18](#m18)، [م19](#m19)، [م21](#m21)، [م24](#m24)، [م01](#m01)


<a id="source-index"></a>
## فهرس التقارير والأدلة

يفتح رابط المصدر ملف Google Drive الأصلي، أو حزمة ZIP التي تحتوي الوثيقة. تشير الأرقام إلى صفحات الملاحق في النسخة المصوّرة. تظهر نصوص الوثائق النصية المتاحة بالكامل في الملحق أدناه.

| الرمز | المصدر | النوع | موضعه في المشروع | الملحق |
| --- | --- | --- | --- | --- |
| <a id="m01"></a>م01 | [مسار 60 - تقرير تقني تكميلي خاص بالإصدارين V6.0 وV6.1 فقط - ليس التقرير الرسمي الشامل.pdf](https://drive.google.com/file/d/1LlZpOn6w3b91BHAOqtv-tqVfqVNDPWr7/view?usp=drivesdk) | تقرير أو سجل | 03_Masar60_V6_RealWorld_nuScenes | [ص 129](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=129) |
| <a id="m02"></a>م02 | [Project_Index_AR.md](https://docs.google.com/document/d/16bYrmEqe5yWt1FeU_gDRRF86BcP697JqgZZSTC9ohE0/edit?usp=drivesdk) | تقرير أو سجل | 00_Academic_Submission_and_Docs | [ص 139](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=139) |
| <a id="m03"></a>م03 | [Masar60_V61_Final_RealWorld_3DBEV.ipynb](https://drive.google.com/file/d/1x6IKHy5tHCxjALesoF5fUfdCRzgkrEIR/view?usp=drivesdk) | دليل تقني | 03_Masar60_V6_RealWorld_nuScenes/notebooks | رابط المصدر |
| <a id="m04"></a>م04 | [Masar60_V6_RealWorld_3DBEV_AutoResume.ipynb](https://drive.google.com/file/d/185Ww2KKo-Eyg8UMW3yoSp0xTKzF9JSaU/view?usp=drivesdk) | دليل تقني | 03_Masar60_V6_RealWorld_nuScenes/notebooks | رابط المصدر |
| <a id="m05"></a>م05 | [Masar60_V61_Final_Eval_Report.json](https://drive.google.com/file/d/1vPrIB6ruCn4Pm7HEVeigkSpfA3pKPd5o/view?usp=drivesdk) | دليل تقني | 03_Masar60_V6_RealWorld_nuScenes/outputs | مرفق في PDF |
| <a id="m06"></a>م06 | [Masar60_V6_RealWorld_Eval_Report.json](https://drive.google.com/file/d/1UFijBT7cI-a6XVcubWgw4cQ44OqFB2g1/view?usp=drivesdk) | دليل تقني | 03_Masar60_V6_RealWorld_nuScenes/outputs | مرفق في PDF |
| <a id="m07"></a>م07 | [masar60_v61_real_bev.py](https://drive.google.com/file/d/1_Uh0wx99cQ-lH80E0ZMLRZnMvT1PG4ew/view?usp=drivesdk) | دليل تقني | 03_Masar60_V6_RealWorld_nuScenes/src | رابط المصدر |
| <a id="m08"></a>م08 | [masar60_v6_real_bev.py](https://drive.google.com/file/d/180vnPkAIQAGPlSiIxycW46M571vQcIk4/view?usp=drivesdk) | دليل تقني | 03_Masar60_V6_RealWorld_nuScenes/src | رابط المصدر |
| <a id="m09"></a>م09 | [Masar60_V52_Eval_Report.json](https://drive.google.com/file/d/1mkExm6CQ2zmdN-0xwZ4Ofh-xKnSVMWCH/view?usp=drivesdk) | دليل تقني | 01_Masar60_V5_Active/eval_and_demos | مرفق في PDF |
| <a id="m10"></a>م10 | [Masar60_V51_Eval_Report.json](https://drive.google.com/file/d/12jNW5F1IX88u0vxhpKw2JNKmZspJFoyh/view?usp=drivesdk) | دليل تقني | 01_Masar60_V5_Active/eval_and_demos | مرفق في PDF |
| <a id="m11"></a>م11 | [Masar60_V4_Eval_Report.json](https://drive.google.com/file/d/1zhhRToDv_G7ybvyUNLq43Dn2jBXzEb6V/view?usp=drivesdk) | دليل تقني | 02_Masar60_V4_Baseline/final | مرفق في PDF |
| <a id="m12"></a>م12 | [ANTIGRAVITY_CONTEXT.md](https://docs.google.com/document/d/1_905LwfEow0Bjt4x2vHqjGVim5Wxkjqv/edit?usp=drivesdk&ouid=104577179217926505755&rtpof=true&sd=true) | تقرير أو سجل | 00_Academic_Submission_and_Docs/Resume_and_Context | [ص 144](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=144) · [النص](#appendix-12) |
| <a id="m13"></a>م13 | [نقطة استئناف دمج مسار60 - 2026-11-30.md](https://docs.google.com/document/d/1ImOvmh2vIZuYBx6ZbwR_7BrCB2jmyEoJ/edit?usp=drivesdk&ouid=104577179217926505755&rtpof=true&sd=true) | تقرير أو سجل | 00_Academic_Submission_and_Docs/Resume_and_Context | [ص 148](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=148) · [النص](#appendix-13) |
| <a id="m14"></a>م14 | [Masar60_V52_V61_Defense_AR.pptx](https://docs.google.com/presentation/d/1YRmhE2vklNqUaBycTlx2O2P2ePba-tGM/edit?usp=drivesdk&ouid=104577179217926505755&rtpof=true&sd=true) | عرض مناقشة | 00_Academic_Submission_and_Docs/Reports_and_Defense | رابط المصدر |
| <a id="m15"></a>م15 | [Masar60_Full_Journey_V61_Defense_Presentation.pptx](https://docs.google.com/presentation/d/1sWjb9L6u7WwAwZmTimT36345-PfVY_aY/edit?usp=drivesdk&ouid=104577179217926505755&rtpof=true&sd=true) | عرض مناقشة | 00_Academic_Submission_and_Docs/Reports_and_Defense | رابط المصدر |
| <a id="m16"></a>م16 | [Masar60_Full_Journey_Defense_Presentation.pptx](https://docs.google.com/presentation/d/12Q8MwEZw4Aho7lwKuTiZ9gXDo1PoDzLC/edit?usp=drivesdk&ouid=104577179217926505755&rtpof=true&sd=true) | عرض مناقشة | 00_Academic_Submission_and_Docs/Reports_and_Defense | رابط المصدر |
| <a id="m17"></a>م17 | [Masar60_V52_Defense_Presentation.pptx](https://docs.google.com/presentation/d/1zTHjWsqOMvUPcRL9ho0FrbkH8dYeQiuv/edit?usp=drivesdk&ouid=104577179217926505755&rtpof=true&sd=true) | عرض مناقشة | 00_Academic_Submission_and_Docs/Reports_and_Defense | رابط المصدر |
| <a id="m18"></a>م18 | [Masar60_V52_Defense_Guide.pdf](https://drive.google.com/file/d/1ua7Vrl5oFoYmbfbGowDeTTXP0eFtcA1j/view?usp=drivesdk) | تقرير أو سجل | 00_Academic_Submission_and_Docs/Reports_and_Defense | [ص 123](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=123) |
| <a id="m19"></a>م19 | [دليل المناقشة الشامل ومعجم المصطلحات — مشروع مسار 60 (V5.1 & V5.2)](https://docs.google.com/document/d/1OUZ-un3akD-aKPXWRtdc4KEjDS6Y2HUb2Z8d38-E7lo/edit?usp=drivesdk) | تقرير أو سجل | 00_Academic_Submission_and_Docs/Reports_and_Defense | [ص 90](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=90) |
| <a id="m20"></a>م20 | [التقرير الأكاديمي النهائي المحدّث — مشروع مسار 60 V5.2 (التطوير المستهدف والإدراك 3D BEV والتحكم الذاتي)](https://docs.google.com/document/d/1uZuhPEOzxG8EAX7OwsXUwcr8-61znkRwuG0La542f_s/edit?usp=drivesdk) | تقرير أو سجل | 00_Academic_Submission_and_Docs/Reports_and_Defense | [ص 110](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=110) |
| <a id="m21"></a>م21 | [Masar60_V51_Defense_Guide.pdf](https://drive.google.com/file/d/1OZNoXuTpGReQTmxCOl6IjWNnVNN7q5G4/view?usp=drivesdk) | تقرير أو سجل | 00_Academic_Submission_and_Docs/Reports_and_Defense | [ص 83](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=83) |
| <a id="m22"></a>م22 | [التقرير الأكاديمي النهائي المقارن — مشروع مسار 60 V5.1 (الإدراك 3D BEV والتعميم البصري والتحكم الذاتي)](https://docs.google.com/document/d/1pjj19Irk8FMIOeWmdzLDCcCdqwf1A1rB6aIkNJC-4H4/edit?usp=drivesdk) | تقرير أو سجل | 00_Academic_Submission_and_Docs/Reports_and_Defense | [ص 72](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=72) |
| <a id="m23"></a>م23 | [دليل وتقرير تعليمي — كيف بنينا مشروع مسار 60 V4 للقيادة الذاتية خطوة بخطوة](https://docs.google.com/document/d/1F9BKmC99i3IazWD4qIMFPgGbXhr6d-RIWNe-ZZoUKmY/edit?usp=drivesdk) | تقرير أو سجل | 00_Academic_Submission_and_Docs/Reports_and_Defense | [ص 65](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=65) |
| <a id="m24"></a>م24 | [التقرير الأكاديمي النهائي — مشروع مسار 60 V4 (الرؤية الحاسوبية 3D والتحكم الذاتي)](https://docs.google.com/document/d/1fxV_SSftFCWtFvS2UdrOOh_7B1l1wvwl4iint9uaskM/edit?usp=drivesdk) | تقرير أو سجل | 00_Academic_Submission_and_Docs/Reports_and_Defense | [ص 53](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=53) |
| <a id="m25"></a>م25 | [SelfDriving_Project_Index_AR.pdf](https://drive.google.com/file/d/1BkR5-frLXtqnsMJatCZHgkoTWCRLMIdL/view?usp=drivesdk) | تقرير أو سجل | 99_Archive_Legacy/Old_Indexes_and_Empty_Wrappers | [ص 47](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=47) |
| <a id="m26"></a>م26 | [Masar60_V3_Retrained_Exp1_Package.zip](https://drive.google.com/file/d/1GlJ4lPjqqQ4TW9BTMYzvkYctniaBNGMK/view?usp=drivesdk) | حزمة مصدر | 99_Archive_Legacy/Masar60_V3_Autonomous | رابط المصدر |
| <a id="m27"></a>م27 | [Masar60_V3_Retraining_Report_Exp1_AR.md](https://docs.google.com/document/d/1OD7ut7DVpOzgY4r8LAqYPeT7DpY6ZASE/edit?usp=drivesdk&ouid=104577179217926505755&rtpof=true&sd=true) | تقرير أو سجل | 99_Archive_Legacy/Masar60_V3_Autonomous | [ص 51](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=51) · [النص](#appendix-27) |
| <a id="m28"></a>م28 | [Masar60_V3_Project.zip](https://drive.google.com/file/d/1tbCdjl6T8OXFy_Y3OVTCjfRxhTxLojfX/view?usp=drivesdk) | حزمة مصدر | 99_Archive_Legacy/Masar60_V3_Autonomous | رابط المصدر |
| <a id="m29"></a>م29 | [Masar60_3D_LaneVision.zip](https://drive.google.com/file/d/1FkTxEJwoDw-myiU9gaCbLbA9GVtIf_3T/view?usp=drivesdk) | حزمة مصدر | 99_Archive_Legacy/Masar60_V2_3D_Vision | رابط المصدر |
| <a id="m30"></a>م30 | [PROGRESS.md](https://docs.google.com/document/d/1uEOdiLQGIfSZ9h-8oyhgxsV9oDvMCKBC/edit?usp=drivesdk&ouid=104577179217926505755&rtpof=true&sd=true) | تقرير أو سجل | 99_Archive_Legacy/Masar60_V2_3D_Vision | [ص 49](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=49) · [النص](#appendix-30) |
| <a id="m31"></a>م31 | [V2_3D_Computer_Vision.zip](https://drive.google.com/file/d/1dywf7WnaRhOToHky288tRgjWNH4EaODg/view?usp=drivesdk) | حزمة مصدر | 99_Archive_Legacy/Masar60_V2_3D_Vision | رابط المصدر |
| <a id="m32"></a>م32 | [Masar60_Project.zip](https://drive.google.com/file/d/1WsS1e8HPwejKL1MVlbuOqA3J48TEHW3R/view?usp=drivesdk) | حزمة مصدر | 99_Archive_Legacy/Masar60_2D_Original | رابط المصدر |
| <a id="m33"></a>م33 | [Masar60_Colab_Test_Build_Log.txt](https://drive.google.com/file/d/1nSdixk9yfYduct08pwYhn5urvFxJkQ-D/view?usp=drivesdk) | تقرير أو سجل | 99_Archive_Legacy/WebDev_Iteration_2026-11-30 | [ص 150](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=150) · [النص](#appendix-33) |
| <a id="m34"></a>م34 | [Masar60_HUD_Review_Patch_2026-11-30.md](https://docs.google.com/document/d/1qcNS3a_wtPTSBwz0Np7Fuvktinu9xausU2pzzMNzbCI/edit?usp=drivesdk) | تقرير أو سجل | 99_Archive_Legacy/WebDev_Iteration_2026-11-30 | [ص 153](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=153) |
| <a id="m35"></a>م35 | [Masar60x_code_patched_2026-11-30.zip](https://drive.google.com/file/d/14AzZBPK5Yf5H3IJ0fPjyOh0RX71ssZVo/view?usp=drivesdk) | حزمة مصدر | 99_Archive_Legacy/WebDev_Iteration_2026-11-30 | رابط المصدر |
| <a id="m36"></a>م36 | [Masar60x_code_only_2026-11-30_1811.zip](https://drive.google.com/file/d/1bGk64uZrh752zTQfziphRI0Igr377rZr/view?usp=drivesdk) | حزمة مصدر | 99_Archive_Legacy/WebDev_Iteration_2026-11-30 | رابط المصدر |
| <a id="m37"></a>م37 | [Masar60_Preview_Check_AR.md](https://docs.google.com/document/d/1t8YkP2THvMtFD1gnXXQQS5a5Gt3Zi2j0/edit?usp=drivesdk&ouid=104577179217926505755&rtpof=true&sd=true) | تقرير أو سجل | 99_Archive_Legacy/WebDev_Iteration_2026-11-30 | [ص 155](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=155) · [النص](#appendix-37) |
| <a id="m38"></a>م38 | [Masar60_1811_Archive_Verification_AR.md](https://docs.google.com/document/d/19KB9PjNWS9fhUtpn8pnftecdGlf4ZuSx/edit?usp=drivesdk&ouid=104577179217926505755&rtpof=true&sd=true) | تقرير أو سجل | 99_Archive_Legacy/WebDev_Iteration_2026-11-30 | [ص 156](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=156) · [النص](#appendix-38) |
| <a id="m39"></a>م39 | [Masar60_Drive_Verification_2026-11-30.md](https://docs.google.com/document/d/156hld6ATPwcaSyPJGP9KVgXDLP5Q0MtY/edit?usp=drivesdk&ouid=104577179217926505755&rtpof=true&sd=true) | تقرير أو سجل | 99_Archive_Legacy/WebDev_Iteration_2026-11-30 | [ص 157](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=157) · [النص](#appendix-39) |
| <a id="m40"></a>م40 | [نقطة استئناف - نسخة WebDev 2026-11-30 1811.md](https://docs.google.com/document/d/11x_ZezijrUiWg6_OkMyO4-w19geBDnFT/edit?usp=drivesdk&ouid=104577179217926505755&rtpof=true&sd=true) | تقرير أو سجل | 99_Archive_Legacy/WebDev_Iteration_2026-11-30 | [ص 148](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=148) · [النص](#appendix-13) |
| <a id="m41"></a>م41 | [نقطة استئناف - نسخة WebDev 2026-11-30.md](https://docs.google.com/document/d/1X4acdTs2GsVscY7Eb9KfPM_NbZsQzrnK/edit?usp=drivesdk&ouid=104577179217926505755&rtpof=true&sd=true) | تقرير أو سجل | 99_Archive_Legacy/WebDev_Iteration_2026-11-30 | [ص 158](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=158) · [النص](#appendix-41) |
| <a id="m44"></a>م44 | [Masar60_V5_Eval_Report.json](https://drive.google.com/file/d/1Ip_GB9DqJCCLKFX1ttZrGayqU1EBvMcY/view?usp=drivesdk) | دليل تقني | 01_Masar60_V5_Active/_archive_v5/v50_initial | مرفق في PDF |
| <a id="m45"></a>م45 | [Masar60_Project_Index_AR.pdf](https://drive.google.com/file/d/1-gzbLOYnTCdSsEFluOZwCPnD2mwoMPJW/view?usp=drivesdk) | تقرير أو سجل | 99_Archive_Legacy/Old_Indexes_and_Empty_Wrappers/Masar60 | [ص 48](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=48) |
| <a id="m46"></a>م46 | [TASKS.md](https://docs.google.com/document/d/15Zd-cSZay-ssw8OxbB2RZI1she1TYK4l/edit?usp=drivesdk&ouid=104577179217926505755&rtpof=true&sd=true) | تقرير أو سجل | 99_Archive_Legacy/Udacity_Legacy/04_Documentation | [ص 160](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=160) · [النص](#appendix-46) |
| <a id="m48"></a>م48 | [README.md](https://docs.google.com/document/d/1pdnRs8q65kFPtPUq3HaiLtzgc1jL0rAt0HqUIcepdcc/edit?usp=drivesdk) | تقرير أو سجل | 99_Archive_Legacy/Udacity_Legacy/04_Documentation | [ص 161](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=161) |
| <a id="m49"></a>م49 | [Academic_Report_Autonomous_Driving_Behavioral_Cloning_CV](https://docs.google.com/document/d/17yrR5f2JeyC3Ze7L0-ewiG8LPq2Un2V9fwSP_DqLobo/edit?usp=drivesdk) | تقرير أو سجل | 99_Archive_Legacy/Udacity_Legacy/04_Documentation | [ص 29](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=29) |
| <a id="m50"></a>م50 | [EXPERIMENT_LOG.md](https://docs.google.com/document/d/1TRK_d6yS7ipqp31jbnb3obKWmAGsebW2/edit?usp=drivesdk&ouid=104577179217926505755&rtpof=true&sd=true) | تقرير أو سجل | 99_Archive_Legacy/Udacity_Legacy/03_Results_and_Logs | [ص 165](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=165) · [النص](#appendix-50) |
| <a id="m51"></a>م51 | [PROJECT_STATUS.md](https://docs.google.com/document/d/1zPdsKPhABESP4PM7-1vqv77RHFw2d8RD/edit?usp=drivesdk&ouid=104577179217926505755&rtpof=true&sd=true) | تقرير أو سجل | 99_Archive_Legacy/Udacity_Legacy/03_Results_and_Logs | [ص 167](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=167) · [النص](#appendix-51) |
| <a id="m52"></a>م52 | [replay_smoke_2026-11-29.json](https://drive.google.com/file/d/1GXPggV49kmbU5OWJLIxvLUMt2q0-P2Av/view?usp=drivesdk) | دليل تقني | 99_Archive_Legacy/Udacity_Legacy/03_Results_and_Logs | مرفق في PDF |
| <a id="m53"></a>م53 | [replay_udacity_2026-11-29.json](https://drive.google.com/file/d/1ckdavPGzxY4nUOzyr9Nd4OFbhXIJzOdJ/view?usp=drivesdk) | دليل تقني | 99_Archive_Legacy/Udacity_Legacy/03_Results_and_Logs | مرفق في PDF |
| <a id="m54"></a>م54 | [Udacity_Computer_Vision_Submission.zip](https://drive.google.com/file/d/1r_sxsoAz1sapvAqWHWe4SgE44xiZByJC/view?usp=drivesdk) | حزمة مصدر | 99_Archive_Legacy/Udacity_Legacy/04_Documentation/Academic_Submission_2026-11-29 | رابط المصدر |
| <a id="m55"></a>م55 | [Academic_Report_AR.pdf](https://drive.google.com/file/d/1lGCihN9DjfdkmIPzwJ8DjO_gVt3A7sPT/view?usp=drivesdk) | تقرير أو سجل | 99_Archive_Legacy/Udacity_Legacy/04_Documentation/Academic_Submission_2026-11-29 | [ص 22](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=22) |
| <a id="m56"></a>م56 | [Project_Presentation_AR.pdf](https://drive.google.com/file/d/19VsuUy_z4gJxFZpymvbOxsnx4TbVs3tQ/view?usp=drivesdk) | تقرير أو سجل | 99_Archive_Legacy/Udacity_Legacy/04_Documentation/Academic_Submission_2026-11-29 | [ص 40](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=40) |
| <a id="m57"></a>م57 | [Project_Presentation_AR.pptx](https://docs.google.com/presentation/d/1yGn_-FbFZtz6gJoWjAaaPL9hDLdo2SmL/edit?usp=drivesdk&ouid=104577179217926505755&rtpof=true&sd=true) | عرض مناقشة | 99_Archive_Legacy/Udacity_Legacy/04_Documentation/Academic_Submission_2026-11-29 | رابط المصدر |
| <a id="m59"></a>م59 | [README.md](https://drive.google.com/file/d/14AzZBPK5Yf5H3IJ0fPjyOh0RX71ssZVo/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/WebDev_Iteration_2026-11-30/Masar60x_code_patched_2026-11-30.zip | [ص 169](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=169) · [النص](#appendix-59) |
| <a id="m60"></a>م60 | [TODO.md](https://drive.google.com/file/d/14AzZBPK5Yf5H3IJ0fPjyOh0RX71ssZVo/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/WebDev_Iteration_2026-11-30/Masar60x_code_patched_2026-11-30.zip | [ص 172](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=172) · [النص](#appendix-60) |
| <a id="m61"></a>م61 | [┘å┘é╪╖╪⌐_╪º╪│╪¬╪ª┘å╪º┘ü_╪»┘à╪¼_┘à╪│╪º╪▒60.md](https://drive.google.com/file/d/14AzZBPK5Yf5H3IJ0fPjyOh0RX71ssZVo/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/WebDev_Iteration_2026-11-30/Masar60x_code_patched_2026-11-30.zip | [ص 173](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=173) · [النص](#appendix-61) |
| <a id="m62"></a>م62 | [ManusCC0-LICENSE.txt](https://drive.google.com/file/d/14AzZBPK5Yf5H3IJ0fPjyOh0RX71ssZVo/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/WebDev_Iteration_2026-11-30/Masar60x_code_patched_2026-11-30.zip/public/fonts | [ص 175](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=175) · [النص](#appendix-62) |
| <a id="m63"></a>م63 | [requirements.txt](https://drive.google.com/file/d/14AzZBPK5Yf5H3IJ0fPjyOh0RX71ssZVo/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/WebDev_Iteration_2026-11-30/Masar60x_code_patched_2026-11-30.zip/training/source_bundle/project/training | [ص 178](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=178) · [النص](#appendix-63) |
| <a id="m64"></a>م64 | [Masar60_V3_Improved.zip](https://drive.google.com/file/d/163XlQ4hRJMGb2jHaYJhxBBCqWgilbYrH/view?usp=drivesdk) | حزمة مصدر | 99_Archive_Legacy/Masar60_V3_Autonomous | رابط المصدر |
| <a id="m65"></a>م65 | [QUICKSTART_AR.md](https://drive.google.com/file/d/163XlQ4hRJMGb2jHaYJhxBBCqWgilbYrH/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Improved.zip/Masar60_V3_Improved/docs | [ص 179](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=179) · [النص](#appendix-65) |
| <a id="m66"></a>م66 | [RESULTS_AR.md](https://drive.google.com/file/d/163XlQ4hRJMGb2jHaYJhxBBCqWgilbYrH/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Improved.zip/Masar60_V3_Improved/docs | [ص 181](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=181) · [النص](#appendix-66) |
| <a id="m67"></a>م67 | [TEMPORAL_RL_AR.md](https://drive.google.com/file/d/163XlQ4hRJMGb2jHaYJhxBBCqWgilbYrH/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Improved.zip/Masar60_V3_Improved/docs | [ص 183](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=183) · [النص](#appendix-67) |
| <a id="m68"></a>م68 | [ACADEMIC_AR.md](https://drive.google.com/file/d/163XlQ4hRJMGb2jHaYJhxBBCqWgilbYrH/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Improved.zip/Masar60_V3_Improved/docs | [ص 185](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=185) · [النص](#appendix-68) |
| <a id="m69"></a>م69 | [ROAD_DEPTH.md](https://drive.google.com/file/d/163XlQ4hRJMGb2jHaYJhxBBCqWgilbYrH/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Improved.zip/Masar60_V3_Improved/reports | [ص 188](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=188) · [النص](#appendix-69) |
| <a id="m70"></a>م70 | [requirements.txt](https://drive.google.com/file/d/163XlQ4hRJMGb2jHaYJhxBBCqWgilbYrH/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Improved.zip/Masar60_V3_Improved/training | [ص 178](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=178) · [النص](#appendix-63) |
| <a id="m71"></a>م71 | [README.md](https://drive.google.com/file/d/163XlQ4hRJMGb2jHaYJhxBBCqWgilbYrH/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Improved.zip/Masar60_V3_Improved/training | [ص 189](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=189) · [النص](#appendix-71) |
| <a id="m72"></a>م72 | [PROGRESS.md](https://drive.google.com/file/d/163XlQ4hRJMGb2jHaYJhxBBCqWgilbYrH/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Improved.zip/Masar60_V3_Improved | [ص 190](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=190) · [النص](#appendix-72) |
| <a id="m73"></a>م73 | [LEGACY_AUDIT.md](https://drive.google.com/file/d/163XlQ4hRJMGb2jHaYJhxBBCqWgilbYrH/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Improved.zip/Masar60_V3_Improved | [ص 192](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=192) · [النص](#appendix-73) |
| <a id="m74"></a>م74 | [README.md](https://drive.google.com/file/d/163XlQ4hRJMGb2jHaYJhxBBCqWgilbYrH/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Improved.zip/Masar60_V3_Improved | [ص 195](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=195) · [النص](#appendix-74) |
| <a id="m75"></a>م75 | [IMPROVEMENTS_AR.md](https://drive.google.com/file/d/163XlQ4hRJMGb2jHaYJhxBBCqWgilbYrH/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Improved.zip/Masar60_V3_Improved | [ص 198](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=198) · [النص](#appendix-75) |
| <a id="m76"></a>م76 | [PROGRESS.md](https://drive.google.com/file/d/1FkTxEJwoDw-myiU9gaCbLbA9GVtIf_3T/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V2_3D_Vision/Masar60_3D_LaneVision.zip/Masar60_3D_LaneVision | [ص 199](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=199) · [النص](#appendix-76) |
| <a id="m77"></a>م77 | [LEGACY_AUDIT.md](https://drive.google.com/file/d/1FkTxEJwoDw-myiU9gaCbLbA9GVtIf_3T/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V2_3D_Vision/Masar60_3D_LaneVision.zip/Masar60_3D_LaneVision | [ص 192](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=192) · [النص](#appendix-73) |
| <a id="m78"></a>م78 | [README.md](https://drive.google.com/file/d/1FkTxEJwoDw-myiU9gaCbLbA9GVtIf_3T/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V2_3D_Vision/Masar60_3D_LaneVision.zip/Masar60_3D_LaneVision | [ص 201](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=201) · [النص](#appendix-78) |
| <a id="m79"></a>م79 | [RETRAINING_REPORT_AR.md](https://drive.google.com/file/d/1GlJ4lPjqqQ4TW9BTMYzvkYctniaBNGMK/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Retrained_Exp1_Package.zip/Masar60_Retrained_Exp1_Package | [ص 51](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=51) · [النص](#appendix-27) |
| <a id="m80"></a>م80 | [QUICKSTART_AR.md](https://drive.google.com/file/d/1GlJ4lPjqqQ4TW9BTMYzvkYctniaBNGMK/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Retrained_Exp1_Package.zip/Masar60_Retrained_Exp1_Package/project/docs | [ص 179](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=179) · [النص](#appendix-65) |
| <a id="m81"></a>م81 | [RESULTS_AR.md](https://drive.google.com/file/d/1GlJ4lPjqqQ4TW9BTMYzvkYctniaBNGMK/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Retrained_Exp1_Package.zip/Masar60_Retrained_Exp1_Package/project/docs | [ص 181](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=181) · [النص](#appendix-66) |
| <a id="m82"></a>م82 | [TEMPORAL_RL_AR.md](https://drive.google.com/file/d/1GlJ4lPjqqQ4TW9BTMYzvkYctniaBNGMK/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Retrained_Exp1_Package.zip/Masar60_Retrained_Exp1_Package/project/docs | [ص 183](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=183) · [النص](#appendix-67) |
| <a id="m83"></a>م83 | [ACADEMIC_AR.md](https://drive.google.com/file/d/1GlJ4lPjqqQ4TW9BTMYzvkYctniaBNGMK/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Retrained_Exp1_Package.zip/Masar60_Retrained_Exp1_Package/project/docs | [ص 185](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=185) · [النص](#appendix-68) |
| <a id="m84"></a>م84 | [ROAD_DEPTH.md](https://drive.google.com/file/d/1GlJ4lPjqqQ4TW9BTMYzvkYctniaBNGMK/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Retrained_Exp1_Package.zip/Masar60_Retrained_Exp1_Package/project/reports | [ص 188](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=188) · [النص](#appendix-69) |
| <a id="m85"></a>م85 | [requirements.txt](https://drive.google.com/file/d/1GlJ4lPjqqQ4TW9BTMYzvkYctniaBNGMK/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Retrained_Exp1_Package.zip/Masar60_Retrained_Exp1_Package/project/training | [ص 178](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=178) · [النص](#appendix-63) |
| <a id="m86"></a>م86 | [README.md](https://drive.google.com/file/d/1GlJ4lPjqqQ4TW9BTMYzvkYctniaBNGMK/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Retrained_Exp1_Package.zip/Masar60_Retrained_Exp1_Package/project/training | [ص 189](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=189) · [النص](#appendix-71) |
| <a id="m87"></a>م87 | [PROGRESS.md](https://drive.google.com/file/d/1GlJ4lPjqqQ4TW9BTMYzvkYctniaBNGMK/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Retrained_Exp1_Package.zip/Masar60_Retrained_Exp1_Package/project | [ص 190](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=190) · [النص](#appendix-72) |
| <a id="m88"></a>م88 | [LEGACY_AUDIT.md](https://drive.google.com/file/d/1GlJ4lPjqqQ4TW9BTMYzvkYctniaBNGMK/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Retrained_Exp1_Package.zip/Masar60_Retrained_Exp1_Package/project | [ص 192](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=192) · [النص](#appendix-73) |
| <a id="m89"></a>م89 | [README.md](https://drive.google.com/file/d/1GlJ4lPjqqQ4TW9BTMYzvkYctniaBNGMK/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Retrained_Exp1_Package.zip/Masar60_Retrained_Exp1_Package/project | [ص 195](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=195) · [النص](#appendix-74) |
| <a id="m90"></a>م90 | [IMPROVEMENTS_AR.md](https://drive.google.com/file/d/1GlJ4lPjqqQ4TW9BTMYzvkYctniaBNGMK/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Retrained_Exp1_Package.zip/Masar60_Retrained_Exp1_Package/project | [ص 198](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=198) · [النص](#appendix-75) |
| <a id="m91"></a>م91 | [README_AR.md](https://drive.google.com/file/d/1GlJ4lPjqqQ4TW9BTMYzvkYctniaBNGMK/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Retrained_Exp1_Package.zip/Masar60_Retrained_Exp1_Package | [ص 203](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=203) · [النص](#appendix-91) |
| <a id="m92"></a>م92 | [Masar60x_snapshot_2026-11-30_1809.zip](https://drive.google.com/file/d/1U4-xuF9iYt5SXq4-gl3nZpzdwG_T9qBO/view?usp=drivesdk) | حزمة مصدر | 99_Archive_Legacy/WebDev_Iteration_2026-11-30 | رابط المصدر |
| <a id="m93"></a>م93 | [ManusCC0-LICENSE.txt](https://drive.google.com/file/d/1U4-xuF9iYt5SXq4-gl3nZpzdwG_T9qBO/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/WebDev_Iteration_2026-11-30/Masar60x_snapshot_2026-11-30_1809.zip/public/fonts | [ص 175](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=175) · [النص](#appendix-62) |
| <a id="m94"></a>م94 | [README.md](https://drive.google.com/file/d/1U4-xuF9iYt5SXq4-gl3nZpzdwG_T9qBO/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/WebDev_Iteration_2026-11-30/Masar60x_snapshot_2026-11-30_1809.zip | [ص 169](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=169) · [النص](#appendix-59) |
| <a id="m95"></a>م95 | [TODO.md](https://drive.google.com/file/d/1U4-xuF9iYt5SXq4-gl3nZpzdwG_T9qBO/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/WebDev_Iteration_2026-11-30/Masar60x_snapshot_2026-11-30_1809.zip | [ص 172](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=172) · [النص](#appendix-60) |
| <a id="m96"></a>م96 | [requirements.txt](https://drive.google.com/file/d/1U4-xuF9iYt5SXq4-gl3nZpzdwG_T9qBO/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/WebDev_Iteration_2026-11-30/Masar60x_snapshot_2026-11-30_1809.zip/training/source_bundle/project/training | [ص 178](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=178) · [النص](#appendix-63) |
| <a id="m97"></a>م97 | [┘å┘é╪╖╪⌐_╪º╪│╪¬╪ª┘å╪º┘ü_╪»┘à╪¼_┘à╪│╪º╪▒60.md](https://drive.google.com/file/d/1U4-xuF9iYt5SXq4-gl3nZpzdwG_T9qBO/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/WebDev_Iteration_2026-11-30/Masar60x_snapshot_2026-11-30_1809.zip | [ص 204](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=204) · [النص](#appendix-97) |
| <a id="m98"></a>م98 | [README.md](https://drive.google.com/file/d/1WsS1e8HPwejKL1MVlbuOqA3J48TEHW3R/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_2D_Original/Masar60_Project.zip | [ص 206](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=206) · [النص](#appendix-98) |
| <a id="m99"></a>م99 | [ManusCC0-LICENSE.txt](https://drive.google.com/file/d/1bGk64uZrh752zTQfziphRI0Igr377rZr/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/WebDev_Iteration_2026-11-30/Masar60x_code_only_2026-11-30_1811.zip/public/fonts | [ص 175](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=175) · [النص](#appendix-62) |
| <a id="m100"></a>م100 | [README.md](https://drive.google.com/file/d/1bGk64uZrh752zTQfziphRI0Igr377rZr/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/WebDev_Iteration_2026-11-30/Masar60x_code_only_2026-11-30_1811.zip | [ص 169](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=169) · [النص](#appendix-59) |
| <a id="m101"></a>م101 | [TODO.md](https://drive.google.com/file/d/1bGk64uZrh752zTQfziphRI0Igr377rZr/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/WebDev_Iteration_2026-11-30/Masar60x_code_only_2026-11-30_1811.zip | [ص 172](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=172) · [النص](#appendix-60) |
| <a id="m102"></a>م102 | [requirements.txt](https://drive.google.com/file/d/1bGk64uZrh752zTQfziphRI0Igr377rZr/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/WebDev_Iteration_2026-11-30/Masar60x_code_only_2026-11-30_1811.zip/training/source_bundle/project/training | [ص 178](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=178) · [النص](#appendix-63) |
| <a id="m103"></a>م103 | [┘å┘é╪╖╪⌐_╪º╪│╪¬╪ª┘å╪º┘ü_╪»┘à╪¼_┘à╪│╪º╪▒60.md](https://drive.google.com/file/d/1bGk64uZrh752zTQfziphRI0Igr377rZr/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/WebDev_Iteration_2026-11-30/Masar60x_code_only_2026-11-30_1811.zip | [ص 173](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=173) · [النص](#appendix-61) |
| <a id="m104"></a>م104 | [Masar60x_snapshot_2026-11-30_1755.zip](https://drive.google.com/file/d/1bnTKTOPaKxlbw6tCsr05FRsUD5d27o62/view?usp=drivesdk) | حزمة مصدر | 99_Archive_Legacy/WebDev_Iteration_2026-11-30 | رابط المصدر |
| <a id="m105"></a>م105 | [ManusCC0-LICENSE.txt](https://drive.google.com/file/d/1bnTKTOPaKxlbw6tCsr05FRsUD5d27o62/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/WebDev_Iteration_2026-11-30/Masar60x_snapshot_2026-11-30_1755.zip/public/fonts | [ص 175](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=175) · [النص](#appendix-62) |
| <a id="m106"></a>م106 | [README.md](https://drive.google.com/file/d/1bnTKTOPaKxlbw6tCsr05FRsUD5d27o62/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/WebDev_Iteration_2026-11-30/Masar60x_snapshot_2026-11-30_1755.zip | [ص 169](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=169) · [النص](#appendix-59) |
| <a id="m107"></a>م107 | [TODO.md](https://drive.google.com/file/d/1bnTKTOPaKxlbw6tCsr05FRsUD5d27o62/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/WebDev_Iteration_2026-11-30/Masar60x_snapshot_2026-11-30_1755.zip | [ص 172](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=172) · [النص](#appendix-60) |
| <a id="m108"></a>م108 | [requirements.txt](https://drive.google.com/file/d/1bnTKTOPaKxlbw6tCsr05FRsUD5d27o62/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/WebDev_Iteration_2026-11-30/Masar60x_snapshot_2026-11-30_1755.zip/training/source_bundle/project/training | [ص 178](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=178) · [النص](#appendix-63) |
| <a id="m109"></a>م109 | [┘å┘é╪╖╪⌐_╪º╪│╪¬╪ª┘å╪º┘ü_╪»┘à╪¼_┘à╪│╪º╪▒60.md](https://drive.google.com/file/d/1bnTKTOPaKxlbw6tCsr05FRsUD5d27o62/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/WebDev_Iteration_2026-11-30/Masar60x_snapshot_2026-11-30_1755.zip | [ص 158](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=158) · [النص](#appendix-41) |
| <a id="m110"></a>م110 | [PROGRESS.md](https://drive.google.com/file/d/1dywf7WnaRhOToHky288tRgjWNH4EaODg/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V2_3D_Vision/V2_3D_Computer_Vision.zip/V2_3D_Computer_Vision | [ص 49](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=49) · [النص](#appendix-30) |
| <a id="m111"></a>م111 | [LEGACY_AUDIT.md](https://drive.google.com/file/d/1dywf7WnaRhOToHky288tRgjWNH4EaODg/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V2_3D_Vision/V2_3D_Computer_Vision.zip/V2_3D_Computer_Vision | [ص 192](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=192) · [النص](#appendix-73) |
| <a id="m112"></a>م112 | [README.md](https://drive.google.com/file/d/1dywf7WnaRhOToHky288tRgjWNH4EaODg/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V2_3D_Vision/V2_3D_Computer_Vision.zip/V2_3D_Computer_Vision | [ص 207](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=207) · [النص](#appendix-112) |
| <a id="m113"></a>م113 | [START_HERE.md](https://drive.google.com/file/d/1r_sxsoAz1sapvAqWHWe4SgE44xiZByJC/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Udacity_Legacy/04_Documentation/Academic_Submission_2026-11-29/Udacity_Computer_Vision_Submission.zip | [ص 209](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=209) · [النص](#appendix-113) |
| <a id="m114"></a>م114 | [README.md](https://drive.google.com/file/d/1r_sxsoAz1sapvAqWHWe4SgE44xiZByJC/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Udacity_Legacy/04_Documentation/Academic_Submission_2026-11-29/Udacity_Computer_Vision_Submission.zip/results/closed_loop_release | [ص 211](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=211) · [النص](#appendix-114) |
| <a id="m115"></a>م115 | [requirements-core.txt](https://drive.google.com/file/d/1r_sxsoAz1sapvAqWHWe4SgE44xiZByJC/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Udacity_Legacy/04_Documentation/Academic_Submission_2026-11-29/Udacity_Computer_Vision_Submission.zip/source | [ص 212](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=212) · [النص](#appendix-115) |
| <a id="m116"></a>م116 | [PROGRESS.md](https://drive.google.com/file/d/1tbCdjl6T8OXFy_Y3OVTCjfRxhTxLojfX/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Project.zip/Masar60_V3 | [ص 190](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=190) · [النص](#appendix-72) |
| <a id="m117"></a>م117 | [QUICKSTART_AR.md](https://drive.google.com/file/d/1tbCdjl6T8OXFy_Y3OVTCjfRxhTxLojfX/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Project.zip/Masar60_V3/docs | [ص 213](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=213) · [النص](#appendix-117) |
| <a id="m118"></a>م118 | [RESULTS_AR.md](https://drive.google.com/file/d/1tbCdjl6T8OXFy_Y3OVTCjfRxhTxLojfX/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Project.zip/Masar60_V3/docs | [ص 181](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=181) · [النص](#appendix-66) |
| <a id="m119"></a>م119 | [TEMPORAL_RL_AR.md](https://drive.google.com/file/d/1tbCdjl6T8OXFy_Y3OVTCjfRxhTxLojfX/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Project.zip/Masar60_V3/docs | [ص 183](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=183) · [النص](#appendix-67) |
| <a id="m120"></a>م120 | [ACADEMIC_AR.md](https://drive.google.com/file/d/1tbCdjl6T8OXFy_Y3OVTCjfRxhTxLojfX/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Project.zip/Masar60_V3/docs | [ص 185](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=185) · [النص](#appendix-68) |
| <a id="m121"></a>م121 | [ROAD_DEPTH.md](https://drive.google.com/file/d/1tbCdjl6T8OXFy_Y3OVTCjfRxhTxLojfX/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Project.zip/Masar60_V3/reports | [ص 188](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=188) · [النص](#appendix-69) |
| <a id="m122"></a>م122 | [requirements.txt](https://drive.google.com/file/d/1tbCdjl6T8OXFy_Y3OVTCjfRxhTxLojfX/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Project.zip/Masar60_V3/training | [ص 178](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=178) · [النص](#appendix-63) |
| <a id="m123"></a>م123 | [README.md](https://drive.google.com/file/d/1tbCdjl6T8OXFy_Y3OVTCjfRxhTxLojfX/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Project.zip/Masar60_V3/training | [ص 214](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=214) · [النص](#appendix-123) |
| <a id="m124"></a>م124 | [LEGACY_AUDIT.md](https://drive.google.com/file/d/1tbCdjl6T8OXFy_Y3OVTCjfRxhTxLojfX/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Project.zip/Masar60_V3 | [ص 192](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=192) · [النص](#appendix-73) |
| <a id="m125"></a>م125 | [README.md](https://drive.google.com/file/d/1tbCdjl6T8OXFy_Y3OVTCjfRxhTxLojfX/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Masar60_V3_Autonomous/Masar60_V3_Project.zip/Masar60_V3 | [ص 215](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=215) · [النص](#appendix-125) |
| <a id="m126"></a>م126 | [Udacity_Legacy_Colab.zip](https://drive.google.com/file/d/1vomQYx6_nJV46pW76jSZwrhVt3ToUZgR/view?usp=drivesdk) | حزمة مصدر | 99_Archive_Legacy/Udacity_Legacy/02_Runtime_and_Models | رابط المصدر |
| <a id="m127"></a>م127 | [README_AR.md](https://drive.google.com/file/d/1vomQYx6_nJV46pW76jSZwrhVt3ToUZgR/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/Udacity_Legacy/02_Runtime_and_Models/Udacity_Legacy_Colab.zip/Udacity_Legacy_Colab | [ص 218](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=218) · [النص](#appendix-127) |
| <a id="m128"></a>م128 | [Masar60x_snapshot_2026-11-30_1811.zip](https://drive.google.com/file/d/1wdXIFy_jf1lvpTmwXhZdc0Kzd1qk6h0I/view?usp=drivesdk) | حزمة مصدر | 99_Archive_Legacy/WebDev_Iteration_2026-11-30 | رابط المصدر |
| <a id="m129"></a>م129 | [ManusCC0-LICENSE.txt](https://drive.google.com/file/d/1wdXIFy_jf1lvpTmwXhZdc0Kzd1qk6h0I/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/WebDev_Iteration_2026-11-30/Masar60x_snapshot_2026-11-30_1811.zip/public/fonts | [ص 175](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=175) · [النص](#appendix-62) |
| <a id="m130"></a>م130 | [README.md](https://drive.google.com/file/d/1wdXIFy_jf1lvpTmwXhZdc0Kzd1qk6h0I/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/WebDev_Iteration_2026-11-30/Masar60x_snapshot_2026-11-30_1811.zip | [ص 169](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=169) · [النص](#appendix-59) |
| <a id="m131"></a>م131 | [TODO.md](https://drive.google.com/file/d/1wdXIFy_jf1lvpTmwXhZdc0Kzd1qk6h0I/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/WebDev_Iteration_2026-11-30/Masar60x_snapshot_2026-11-30_1811.zip | [ص 172](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=172) · [النص](#appendix-60) |
| <a id="m132"></a>م132 | [requirements.txt](https://drive.google.com/file/d/1wdXIFy_jf1lvpTmwXhZdc0Kzd1qk6h0I/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/WebDev_Iteration_2026-11-30/Masar60x_snapshot_2026-11-30_1811.zip/training/source_bundle/project/training | [ص 178](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=178) · [النص](#appendix-63) |
| <a id="m133"></a>م133 | [┘å┘é╪╖╪⌐_╪º╪│╪¬╪ª┘å╪º┘ü_╪»┘à╪¼_┘à╪│╪º╪▒60.md](https://drive.google.com/file/d/1wdXIFy_jf1lvpTmwXhZdc0Kzd1qk6h0I/view?usp=drivesdk) | وثيقة داخل حزمة | 99_Archive_Legacy/WebDev_Iteration_2026-11-30/Masar60x_snapshot_2026-11-30_1811.zip | [ص 173](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=173) · [النص](#appendix-61) |
| <a id="m134"></a>م134 | [Masar60_V4_Autonomous_WebSim](https://docs.google.com/document/d/1cRNw2APVCsRzmFICnVb34-WIdGcUhbVu0ZHWM25FBdY/edit?usp=drivesdk) | تقرير أو سجل | 02_Masar60_V4_Baseline/_archive_v4 | [ص 219](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=219) |
| <a id="m135"></a>م135 | [Masar60_V52_Autonomous_WebSim](https://docs.google.com/document/d/1I9wBpX4QxaIUvGc13OdUFfxgMWMDNf5xm2i86PYfT7E/edit?usp=drivesdk) | تقرير أو سجل | 01_Masar60_V5_Active/_archive_v5/websim_drafts | [ص 221](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=221) |
| <a id="m136"></a>م136 | [Masar60_V51_Autonomous_WebSim_Redesigned](https://docs.google.com/document/d/1rL3rD-cPJrFLnaecv1RJVnp0xGawob6hCFVOY7C7sOM/edit?usp=drivesdk) | تقرير أو سجل | 01_Masar60_V5_Active/_archive_v5/websim_drafts | [ص 225](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=225) |
| <a id="m137"></a>م137 | [Masar60_V51_Autonomous_WebSim_Final](https://docs.google.com/document/d/1TqXLx7yRBFtXVfr90fEWSRlb_DPw6q3Cg-YuM3l7W40/edit?usp=drivesdk) | تقرير أو سجل | 01_Masar60_V5_Active/_archive_v5/websim_drafts | [ص 228](https://drive.google.com/file/d/1IUjmJb-IBors8POaW3hTbwTKzCtN8pTU/view#page=228) |

<a id="text-appendices"></a>
## الملحق النصي

تُعرض هنا الوثائق النصية من الملاحق مع إحالة كل وثيقة إلى مصدرها. تُعرض نسخة التقارير المصممة والأدلة المصوّرة كاملة في ملفاتها الأصلية وفي صفحات الملاحق المشار إليها في الفهرس.

<a id="appendix-12"></a>
### م12 · ANTIGRAVITY_CONTEXT.md

[المصدر في الفهرس](#m12)

#### Masar60 V5.1 — Project Handoff Context for Google Antigravity

> Drop this file into the root of your local **Masar60 V5.1** workspace before starting a session in **Google Antigravity**. It contains the canonical architecture, verified metrics, non-negotiable constraints, and a **low-bandwidth resumable Google Drive sync protocol** tailored for unstable upload connections.

---

##### 1. Project Overview & Canonical Google Drive Structure

- **Project**: Autonomous Driving via 3D Computer Vision & Imitation Learning (`Masar60`)
- **Drive Root**: `MyDrive/CV_SelfDriving_ImitationLearning_Project`
- **Active Workspace Folder**: `Masar60/3D_Computer_Vision/V5_Unified_3DBEV_RL`
- **Frozen / Legacy Branches (DO NOT MODIFY OR OVERWRITE)**:
  - `Udacity_Legacy`
  - `Masar60 V3`
  - `V4_HardTrack_Autonomous` (approved baseline: 4-frame Temporal CNN, 183,183 params, 4/4 unseen laps, 0 collisions)
  - `WebDev_Iteration_2026-11-30`

###### Key Files in `V5_Unified_3DBEV_RL`
| File | Role | Key Specs / Verified Numbers |
| :--- | :--- | :--- |
| `masar60_v5_env.py` | 3D Dynamic Driving Environment | 10 static + 5 moving traffic cars + 3 lateral crossing agents; Beer-Lambert depth fog; 5 weather modes (`daylight`, `sunset`, `overcast_fog`, `night`, `night_fog` OOD); exact Z-buffer Depth + 3D BEV GT + Future Flow (`t+0.5s`, `t+1.0s`) + 6 Waypoints + TTC Oracle (`12/12` laps). |
| `masar60_v51_model.py` | PyTorch Architecture | `Masar60V5UnifiedNet` (`425,359` params; RL Head `16,837` params); pinhole `K^-1` Lift-Splat to `24×24` 3D BEV; GroupNorm `ConvGRU`; Soft Dice + BCE BEV loss; 3-mode Multi-Modal Waypoints (MTP); signed `accel_cmd`; Frozen-Encoder Residual PPO Head. |
| `Masar60_V51_Unified_3DBEV_RL_AutoResume.ipynb` | Colab Auto-Resume Training Notebook | 31,948 frames after 2× Dynamic DAgger + 16 PPO updates. Exported policy: `Stage 2 (2x Dynamic DAgger)`. |
| `Masar60_V51_Unified_Driver.onnx` | Exported ONNX Model | `3,972,536` bytes; PyTorch↔ONNX max diff `1.19e-7` to `1.05e-5`. |
| `Masar60_V51_Eval_Report.json` | Verified Closed-Loop Evaluation | Daylight unseen tracks: `3/4` laps (`92.2%` avg progress, `BEV Road IoU=0.927`, `Depth MAE=0.32m`). OOD Night+Fog unseen: `2/4` laps (`78.9%` avg progress, `BEV Road IoU=0.627`, `Depth MAE=0.66m`). |
| `Masar60_V51_Autonomous_WebSim_Final.html` | Original Offline 3D WebSim | `2,253,760` bytes; Zero-CDN offline Float32 JS engine; sparse `K^-1` Lift-Splat (`1,496` triplets); verified ONNX↔JS parity `3.58e-7` to `1.72e-5`. |
| `Masar60_V51_Autonomous_WebSim_Redesigned.html` | Redesigned Cockpit-HUD WebSim | `2,284,206` bytes; upgraded dark cockpit RTL UI, floating HUD speedometer/lap bar, segmented camera switcher, bidirectional steering gauge, touch controls, keyboard shortcuts (`WASD`, `Space`, `M`, `B`, `C`, `R`), focus mode; 100% verbatim neural engine & weights preserved. |

---

##### 2. Hard Engineering Invariants (For Antigravity Agents)

1. **Zero-CDN Offline Guarantee**: The final WebSim deliverable MUST run 100% offline with zero external CDN scripts, stylesheets, or web fonts.
2. **Exact Neural Parity**: NEVER modify `V51_META`, `V51_SPARSE_F`, `V51_SPARSE_B`, `V51_SPARSE_W`, `V51_WEIGHTS_B64`, or the Float32 inference math unless explicitly re-exporting from ONNX and re-verifying parity against `Masar60_V51_Unified_Driver.onnx`.
3. **Preserve Canonical DOM Hooks (or update bindings cleanly)**:
   - Controls: `#trackSel`, `#weatherSel`, `#camSel`, `#modeBtn`, `#blindBtn`, `#pauseBtn`, `#resetBtn`
   - Canvases: `#mainCanvas`, `#bevCanvas` (`144×144`), `#futCanvas` (`144×144`), `#sensorCanvas` (`96×54`), `#depthCanvas` (`96×54`), `#mapCanvas`
   - Readouts: `#kSpeed`, `#kProg`, `#kCol`, `#kLat`, `#kMode`, `#kMs`, `#bSteer`/`#vSteer`, `#bThr`/`#vThr`, `#bBrk`/`#vBrk`, `#ctrlModeLbl`, `#blindBanner`
4. **Arabic RTL UI**: Keep user-facing labels in crisp Arabic RTL while isolating numeric telemetry (`m/s`, `km/h`, `ms`, `%`, `ONNX↔JS`) with `direction: ltr; unicode-bidi: isolate;`.
5. **Mandatory WebSim Dev-Edit & Build Workflow**: Any future modifications to the simulator UI or code MUST ALWAYS be made **only** in `Masar60_V51_WebSim_Dev.html`—NEVER open or edit `v51_weights.js`. Once edits are complete, run `python split_and_build.py build` (or `py split_and_build.py build` on Windows) to regenerate the standalone offline `Masar60_V51_Autonomous_WebSim_Enhanced.html`.

---

##### 3. Low-Bandwidth & Resumable Google Drive Sync Protocol

> **Context**: The user has an unstable local internet connection, especially on **upload**. Antigravity agents MUST minimize upload payload size and ALWAYS use resumable, retry-tolerant uploads when syncing to Google Drive.

###### Rule A — Minimize What Gets Uploaded from Local PC
- **Split heavy weights during local development**: Extract `V51_WEIGHTS_B64` (~2.2 MB) into a local `weights_v51.js` file that stays unchanged, and edit lightweight `app.js`, `styles.css`, and `index.html` (~20–40 KB). Only run a build script to bundle the standalone `.html` when ready to release.
- **Keep heavy ML binaries in Colab**: Never upload `.pt`, `.onnx`, or `.mp4` files from the local machine; run training/export in Google Colab so files write directly to `/content/drive/MyDrive/...` over Google's cloud network.

###### Rule B — Automated Resumable Upload via `rclone` (Recommended for Antigravity Terminal)
Configure a Google Drive remote once (`rclone config`, remote name `gdrive`, per [Rclone Google Drive Docs](https://rclone.org/drive/)). Whenever Antigravity syncs updated files to Drive, run:

```bash
rclone copy ./dist \
  "gdrive:CV_SelfDriving_ImitationLearning_Project/Masar60/3D_Computer_Vision/V5_Unified_3DBEV_RL" \
  --transfers 1 \
  --checkers 2 \
  --drive-chunk-size 2M \
  --retries 15 \
  --low-level-retries 30 \
  --retries-sleep 5s \
  --tpslimit 4 \
  --checksum \
  --progress
```

- **Why these flags matter on unstable uploads**:
  - `--transfers 1` prevents saturating a weak uplink with parallel streams.
  - `--drive-chunk-size 2M` (must be a power-of-2 multiple of 256 KB) keeps each chunk small enough that a mid-upload drop only retries 2 MB instead of restarting the whole file.
  - `--retries 15 --low-level-retries 30 --retries-sleep 5s` automatically recovers from transient disconnects.
  - `--checksum` skips unchanged files so `rclone` never re-uploads identical data.
  - Use `rclone copy` (NOT `rclone sync`) so existing Drive files like notebooks, videos, and reports are never accidentally deleted.

###### Rule C — Python Fallback (Google Drive API Resumable Upload)
If `rclone` is not installed, use `google-api-python-client` with `MediaFileUpload(..., chunksize=512*1024, resumable=True)` and exponential backoff per [Google Drive Resumable Uploads](https://developers.google.com/workspace/drive/api/guides/manage-uploads) and [google-api-python-client Media Upload](https://googleapis.github.io/google-api-python-client/docs/media.html). Chunks must be multiples of 256 KB.

###### Rule D — Zero-CLI Alternative
Open the project folder inside **Google Drive for Desktop** (set the `V5_Unified_3DBEV_RL` folder to *Available Offline*). Antigravity edits files locally, and Google Drive for Desktop handles background resumable syncing automatically whenever the connection recovers.

---

##### 4. Suggested Next Milestones for Antigravity

1. **Modularize the WebSim**: Split `Masar60_V51_Autonomous_WebSim_Redesigned.html` into `src/` (`ui.css`, `engine.js`, `renderer.js`, `weights.js`) + a 1-command `build_offline.py` script that outputs the single Zero-CDN HTML file and verifies `V51_WEIGHTS_B64` SHA-256 parity.
2. **Optional 3D Visual Upgrade**: Upgrade the 2D-projected canvas renderer to richer road/vehicle shading or offline-bundled Three.js while keeping the exact `96×54` sensor camera projection calibrated for `V51` inference parity.
3. **Automated Browser Verification**: Use Antigravity's built-in browser to run a smoke test across all 6 tracks, 5 weather modes, blindfold toggle, and manual controls with zero console errors.

---

<a id="appendix-13"></a>
### م13 · نقطة استئناف دمج مسار60 - 2026-11-30.md

[المصدر في الفهرس](#m13)

#### نقطة استئناف — تطوير 3D_Computer_Vision (2026-11-30، دفعة 2)

##### ما تغيّر فعليًا في نسخة التطوير
- أنشئت الحلبة والمحاكاة في `src/game/drive-course.ts` و`src/game/drive-simulation.ts`: حلقة مغلقة غير متناظرة، 192 عينة، 22/34/48 عقبة بحسب صعوبة 1/2/3، أنواع أقماع وحواجز وبراميل ومركبات ثابتة، وبذور حتمية. المحاكاة تستخدم تسارع/مقاومة/فرملة وتوجيهًا بدراجة هوائية وحدود تماسك وتكشف خروج الطريق والاصطدام والتقدم.
- أنشئت `src/game/driving-game.ts` وربطت `src/main.ts` بها بدل لعبة Sky Cores. تستخدم مشهد Three.js للطريق والعقبات والكاميرا، وتحميل GLB المسجل عبر المسار الثابت `/manus-storage/public/game/sha256/53e5d4009d65774aeb35ffcbb90b40f2ae0e393589182a780406f661cf3bf221.glb` مع سيارة بديلة إجرائية عند فشل التحميل.
- سُجلت السيارة عبر `sync-assets.mjs` في `assets.lock.json`، وحجمها 902,156 بايت وبصمتها `53e5d400…`.
- أضيف قاموس عربي `src/i18n/ar.json` وثُبت `lang=ar`, `dir=rtl` مع إخفاء خيارات لغات أخرى وزر لوحة النتائج من القائمة. تغيرات الحفظ/الترجمة واختباراتها في `src/engine/save.ts`, `src/engine/i18n.ts`, `tests/i18n.test.ts`, `tests/save.test.ts`, `src/ui/ui.ts`.
- الاختبارات بعد آخر التغييرات: **82 اختبارًا ناجحًا في 12 ملفًا**. بناء الإنتاج نجح، وتقرير الحجم: JS مضغوط 0.17 MB، خطوط 1.00 MB، النقل 1.17 MB.

##### مكان النسخة في Drive
- المصدر الأصلي لمجلد 3D Computer Vision محفوظ، ولم تُستبدل بيانات أو نماذج Drive الأصلية.
- أُنشئ داخل `3D_Computer_Vision` فرع مستقل باسم `WebDev_Iteration_2026-11-30` لنسخة تطوير WebDev وأرشيف المصدر القابل للتنزيل. أُنشئت نقطة استئناف أولية سابقة في المجلد الأعلى `Masar60`، ويجب إبقاؤها وتحديثها عند مراحل العمل التالية.
- لا تعتبر الأرشيف بديلًا عن مشروع WebDev المرتبط أو checkpoint Git؛ الهدف مزامنة نسخة قابلة للاسترجاع على Drive أيضًا.

##### ما لم يكتمل أو يثبت بعد
- لم تُفحص اللعبة بصريًا داخل Preview، ولم يثبت بعد اتجاه/مقياس السيارة الحقيقي أو أن عنوان التخزين يُحمّل من كل بيئة؛ مسار fallback متاح.
- واجهة HTML ما زالت في أجزاء كبيرة منها موروثة من قالب Sky Cores؛ تحتاج ضبطًا خاصًا للقيادة، مع عرض السرعة/عدد الاصطدامات ومساعدة التحكم بشكل أوضح. لا تدّعِ أن إعادة التصميم اكتملت.
- بنية `DriveSimulation` تقبل الصعوبات 1–3 والبذور، لكن الواجهة لا تتيح اختيارها بعد. لا يوجد حتى الآن وضع قيادة نموذج ONNX ولا مقارنة نموذج/إنسان على حلبة واحدة، ولا تسجيل بيانات جديدة ولا تقييم مغلق.
- ملف ONNX الرئيسي في حزمة Exp1 بصمة `11acf0a8a32ef490c5db929710331b07bcb56f59fecf2e1b843b02ef25b2dbb4`، الأصلي `0344ff77ae2a47bdf3c230d420d46390d59e7bca824d3eb0f7a4e56c4681902f`. `onnxruntime` غير مثبّت ولم تُشغّل مجموعة الاختبار المستقلة بعد، لذلك لا تفسّر نتائج تقارير الحزمة على أنها تخص الملف الصحيح.
- إعدادات backend، قاعدة البيانات وOAuth ما زالت معطلة لتجنب تكاليف غير معلومة. النشر العام غير مطلوب.

##### خطوات المتابعة
1. أنشئ/استعمل بيئة Preview الموجودة للمشروع دون إعادة التهيئة؛ تحقق من تحميل الصفحة ومسار GLB واصنع معاينة عملية حسب قيود WebDev، ثم أصلح أي أخطاء واجهة/Console.
2. حسّن UI القيادة العربية والتحكم: W/S تسارع/فرملة، A/D توجيه، Space فرملة إضافية، وإظهار السرعة، خطأ المسار، الاصطدامات، التقدم والزمن بوضوح. أضف اختيار التدريب المتدرج والبذور القابلة للمقارنة.
3. راجع معادلات التقدم/الاتجاه عند خط البداية، وتحقق من تصادم العوائق والخروج عن الطريق في محاكاة طويلة؛ أضف قياسات حالات إكمال وفشل.
4. حدّد إمكانية تشغيل ONNX على الويب وتقييم ملف `11acf0a8…` على الاختبار المحجوز بعد حل اعتماداته؛ لا تعِد التدريب حتى تُقرأ النتائج والبصمات. اذكر القياسات والقصور بصدق.
5. أعد `pnpm test` و`pnpm build` بعد التعديلات، حدّث هذا الملف وارفع أرشيفًا جديدًا إلى مجلد `WebDev_Iteration_2026-11-30` قبل أي توقف.
6. اتبع إجراء حفظ WebDev/Git checkpoint بعد فحص الدمج مع `origin/main`، ولا تفعّل OAuth أو تنشر علنًا دون طلب وتوضيح التكلفة.

##### تحديث الجولة 18:08 (+03:00) — مزامنة وتسليم
- بعد إضافة مؤشرات HUD الحية (السرعة، الاصطدامات، انحراف المسار) في `ui.ts`, `driving-game.ts`, `main.ts`, `main.css` وقواميس `ar.json` و`en.json`، أعيد التحقق: 82/82 اختبارًا عبر 12 ملفًا، وبناء Vite ناجح؛ حجم النقل المبلغ 1.17 MB.
- تحقق HTTP حديث من مضيف المعاينة المسجل: الصفحة 200 و`/manus-routes.json` 200؛ المسار `/` وعنوانه «مسار 60: تحدي القيادة الذاتية». هذا ليس فحصًا بصريًا؛ لم يُثبت اتجاه السيارة/مقياسها ولا جودة مظهر اللعبة.
- رُفع أرشيف تطوير ختامي `Masar60x_snapshot_2026-11-30_1811.zip` إلى مجلد التطوير (ID `1wdXIFy_jf1lvpTmwXhZdc0Kzd1qk6h0I`, 21,058,287 bytes). وفُحص محليًا أن الأرشيف يتضمن manifest وملفات driving-game وHUD. أُبقي الأرشيفان المرحليان الأقدمين. رُفعت نقطة الاستئناف المحدّثة إلى المجلد نفسه (ID `11x_ZezijrUiWg6_OkMyO4-w19geBDnFT`).
- حُدّثت نقطة الاستئناف الموجودة في مجلد Masar60 الأعلى دون تغيير معرّفها (ID `1ImOvmh2vIZuYBx6ZbwR_7BrCB2jmyEoJ`).
- WebDev config الحالي: preview على المنفذ 3000، `publishing.auto_publish=false`، مشروع WebDev `wdp_75b2dabf14294681b9667b6d`، Git repository provider Manus. لا يوجد إذن نشر عام.
- بصمات ONNX كما أعلاه؛ لم يُقيّم المرشح ولم يبدأ تدريب. `onnxruntime` غير متوفر حسب الفحص السابق، ويجب مطابقة النموذج ومجموعة الاختبار وسجل التقييم قبل أي ادعاء أداء.
- تم تنفيذ الخطوات (1–4): أرشيف ونقطة استئناف في مجلد التطوير، وتحديث ملف Masar60 الأعلى، وحفظ Three.js، ثم `git fetch origin main` قبل الدفع؛ كان `origin/main` سلفًا للـ HEAD المحلي، ولم يحتج دمجًا. دُفع fast-forward عادي إلى `origin/main`. checkpoint مسجل: `f65813d18046a206ed8e89b96ccf607f9a136294`.
- أُجري تحقق HTTP فقط (المعاينة وmanifest=200) ولم يُجر فحص بصري. لا تزال الخطوة البصرية والتحقق من اتجاه/مقياس السيارة غير منجزة. لا تزال إضافة اختيار الصعوبة والبذرة وربط ONNX والمقارنة والتقييم غير منجزة.
- المسار النشط لأداة حفظ Three.js: `/home/ubuntu/.manus-addons/manus-webdev-sha-151764f34af68c07/runtime/game-dev/save-threejs.mjs`. الأداة تنشئ commit محليًا وتزامن الأصول ولا تدفع بنفسها؛ اتبع تعليمات `webdev/references/git-checkpoints.md`، ولا تستخدم force push.
- ملفات الأصول الأصلية على Drive لم تُستبدل. لا تفعّل OAuth أو الخدمات المدفوعة، ولا تولّد أصولًا/فيديو، ولا تنشر عامًا دون طلب.

---

<a id="appendix-27"></a>
### م27 · Masar60_V3_Retraining_Report_Exp1_AR.md

[المصدر في الفهرس](#m27)

#### تقرير إعادة تدريب Masar60 V3 — التجربة 1

**التاريخ:** 30 نوفمبر 2026  
**الحالة:** مرشح تجريبي مختار للاستخدام داخل نسخة منفصلة من المحاكي؛ لم تُستبدل ملفات المشروع أو النموذج الأصليين.

##### الخلاصة التنفيذية

أُعيد تدريب نموذج CNN للتعلّم بالتقليد على بيانات محاكاة إضافية تتضمن مواقف تباطؤ وفرملة. قورنت وصفة التدريب الأصلية بوصفتين: تدريب غير موزون، ومضاعفة وزن أمثلة الفرملة أربع مرات. اختير المرشح غير الموزون لأنّه أكمل **6/6** جولات التحقق بلا اصطدام، فيما أكمل المرشح الموزون **3/6** فقط ضمن حد 600 قرار للجولة. بعد اختيار المرشح على التحقق، اجتاز اختبار Ridge الأصلي المحجوز **4/4** جولات بلا اصطدام.

هذه نتائج محاكاة فقط. لم تُسجّل البيانات بواسطة سائق بشري، ولا تثبت هذه التجربة صلاحية القيادة على طرق حقيقية أو سلامة تشغيلية.

##### البيانات والعزل

| المجموعة | الإطارات | الجلسات | الاستخدام |
|---|---:|---:|---|
| تدريب موسّع | 6,070 | 30 | التدريب؛ يشمل البيانات الأصلية و6 جلسات محاكاة تدريب جديدة |
| تحقق موسّع | 990 | 6 | اختيار الوصفة ومقارنة الإكمال المغلق؛ يشمل 3 جلسات تحقق جديدة |
| اختبار Ridge الأصلي المحجوز | 992 | 4 | تقييم نهائي بعد اختيار المرشح، دون ضبط أو تدريب عليه |

تغطي جلسات التدريب والتحقق مسارات `desert` و`mirror` و`valley`، بينما اختبار Ridge منفصل. تدقيق البيانات أكد عدم تداخل إطارات RGB بين أقسام التدريب والتحقق والاختبار، وأن سجلات الجلسات الخام اجتازت فحص إعادة التشغيل. الاختبار النهائي مأخوذ من أرشيف البيانات الأصلي المجمد. ملف Ridge الذي أُعيد التقاطه أثناء توليد البيانات الجديدة **لم يُستخدم** للاختيار النهائي أو للتقييم النهائي.

##### أسلوب التدريب

استُخدمت بنية المشروع نفسها: شبكة CNN ذات **193,322** معاملًا، دخل RGB بحجم `96×54`، ومخرجات `steer`, `throttle`, `brake`. دُرّبت الوصفات 26 حقبة ببذرة عشوائية 47، باستخدام AdamW، ودفعات 96، ومعدل تعلم من 0.0018 إلى 0.00012، ووزن اضمحلال 0.0003. تضمنت التحسينات التدريبية انعكاسًا أفقيًا مع عكس التوجيه، وتغييرات لونية طفيفة. بقي اختبار Ridge خارج التدريب والاختيار.

- **الأصلية:** وزن الفرملة 1×.
- **غير الموزونة المختارة:** وزن الفرملة 1×؛ أفضل حقبة 24.
- **الموزونة المرفوضة:** وزن الفرملة 4×؛ أفضل حقبة 25.

##### المقارنة على التحقق

عند عتبة فرملة `0.05`، وعلى 123 إطارًا موسومًا بالفرملة في مجموعة التحقق الموسّعة:

| النموذج | TP / FP / FN | Precision | Recall | F1 | الإكمال المغلق |
|---|---:|---:|---:|---:|---:|
| النموذج الأصلي | 0 / 0 / 123 | — | 0.000 | 0.000 | 5/6، مع اصطدام واحد |
| غير الموزون | 51 / 41 / 72 | 0.554 | 0.415 | 0.474 | **6/6، بلا اصطدام** |
| موزون 4× | 67 / 67 / 56 | 0.500 | 0.545 | **0.521** | 3/6، بلا اصطدام، ومتوسط تقدم 72.1% |

على التحقق، بلغ متوسط الانحراف الجانبي المطلق للمرشح غير الموزون 0.190 م مقابل 0.366 م للنموذج الأصلي في التجربة المغلقة. رُفض المرشح الموزون رغم F1 الأعلى، لأنّه لم يُكمل إلا نصف الجولات ضمن حد القرارات المحدد؛ لذلك لم يكن أعلى F1 على الإطارات كافيًا وحده لاختياره.

##### النتيجة النهائية على Ridge المحجوز

قُيّم المرشح المختار على 992 إطارًا و4 جلسات Ridge من الاختبار الأصلي، بعد تثبيت الاختيار اعتمادًا على التحقق:

- **القيادة المغلقة:** 4/4 جولات مكتملة، صفر اصطدامات، ومتوسط انحراف جانبي مطلق 0.168 م. وهذا يحافظ على نتيجة الإكمال وعدم الاصطدام المنشورة للنموذج الأصلي؛ لا يُظهر تفوقًا في هذا المقياس.
- **MAE للأوامر، الأصل ← المرشح:** التوجيه 0.02151 ← 0.02333 (أسوأ قليلًا)، الخانق 0.18135 ← 0.12326 (أفضل)، الفرملة 0.01592 ← 0.01703 (أسوأ قليلًا إجمالًا).
- **أحداث الفرملة عند العتبة 0.05:** تحرك النموذج الأصلي إلى الفرملة في 0 إطار من أصل 127 إطارًا مرجعيًا (F1=0). المرشح أصدر فرملة في 34 إطارًا: 17 صحيحة و17 إيجابية كاذبة، وفوّت 110 إطارات مرجعية؛ Precision=0.50، Recall=0.134، F1=0.211.

إذًا، بدأ المرشح باكتشاف بعض حالات الفرملة على الاختبار المحجوز وتحسن خطأ الخانق، لكنه **ما زال يفوّت معظم أحداث الفرملة**، ولم تتحسن كل مقاييس الأوامر. لا ينبغي تفسير هذا على أنه تحسن شامل أو ضمان سلامة.

##### التوافق والتحقق البرمجي

- اجتاز فحص ONNX؛ أقصى فرق مطلق بين خرج PyTorch وONNX هو `3.92e-7`.
- اجتازت النسخة المنفصلة من التطبيق 14 اختبار JavaScript، و7 اختبارات متصفح، و3 اختبارات تدريب.
- تضمّنت اختبارات المتصفح تشغيل ONNX المضمّن على صور RGB الحقيقية الصادرة من كاميرا المحاكي والتحقق من تقدّم المحاكاة وفق خرج النموذج.

##### الملفات والبصمات

- النموذج المختار: `masar60_bc_retrained_exp1.onnx`، SHA-256: `11acf0a8a32ef490c5db929710331b07bcb56f59fecf2e1b843b02ef25b2dbb4`.
- النموذج الأصلي محفوظ دون تعديل: SHA-256 `0344ff77ae2a47bdf3c230d420d46390d59e7bca824d3eb0f7a4e56c4681902f`.
- بصمة قسم اختبار Ridge المجمد: `f69a14efe48353288f5abb123b4b2b07a8f1a1c81130f81e9f443c59f1edcad5`.
- المرشح الموزون غير المختار محفوظ داخل حزمة التجربة للمقارنة، ولا يحل محل النموذج الافتراضي في النسخة المسلّمة.

##### حدود الاستخدام

الاختبارات شملت محاكي Masar60 V3 فقط وببيانات خبير اصطناعي مضمّن. لم تشمل طرقًا حقيقية أو مركبات حقيقية أو حالات سلامة مستقلة. تظل هذه النسخة **تجريبية ومحاكاة فقط**؛ ويجب إجراء جمع بيانات بشرية مضبوطة، وتحسين استدعاء الفرملة، واختبارات سلامة مستقلة قبل أي ادعاء بصلاحية خارج المحاكي.

---

<a id="appendix-30"></a>
### م30 · PROGRESS.md

[المصدر في الفهرس](#m30)

#### سجل التنفيذ والاستئناف

##### 29 نوفمبر 2026 | المرحلة الأولى

- تمت مراجعة 36 ملفًا ومجلدين في الإصدار السابق. يسجل `LEGACY_AUDIT.md` محتوى الملفات وحدود التحقق وإعادة تشغيل تقييم Masar60 السابق.
- بُنيت محاكاة حلبة مستقلة باستخدام Three.js 0.180.0 وWebGL 2. وُلدت عناصر الحلبة والسيارة والبيئة هندسيًا. هذه النسخة تعمل على مسار واحد ثابت وبعوائق ثابتة، مع حركة أرضية ثنائية المحور داخل مشهد 3D.
- طُبقت فيزياء حتمية بتردد 120 Hz، مع التسارع والتوجيه والفرملة والرجوع، وحواجز حافة الطريق والاصطدام بالعوائق، وإحصاء اللفات وإعادة البداية. يستخدم التصادم غلافًا هندسيًا محافظًا للسيارة، وتبعد القضبان المعدنية المرئية 0.42 م خارج خط حافة التصادم.
- يفصل التطبيق التحكم والرسم عن حالة المحاكاة. يستقبل مسار التقاط RGB نسخة حالة المحاكاة ويعيد الإطار من الكاميرا الأمامية حتى عند عرض كاميرا المطاردة. إعادة العرض مصورة في هدف رسم 160×90، وترتيب البكسلات صفوف من الأعلى. لوحة الإحصاءات ترسمها واجهة HTML خارج المشهد.
- جُمعت الأصول والمصادر في HTML مستقل، واختُبر مباشرة بفتح ملف محلي مع حجب الطلبات الخارجية.
- جرت مراجعة مستقلة لفحص الإصدار السابق، وواجهة الفيزياء مع الرسم، وتطابق بكسلات الكاميرا في Chromium عند تبديل زاوية العرض.

##### الاختبارات والأخطاء

| الاختبار أو العارض | النتيجة |
|---|---|
| اختبارات الفيزياء في Node.js | 7 حالات ناجحة تشمل التوجيه، والتكرار الحتمي، والفرملة والرجوع، وتصادم الحافة والعائق، وإكمال لفة وإعادة الضبط. |
| Chromium في بيئة الاختبار | غاب الملف التنفيذي وراء مسار Chromium المثبت، وتعذر تنزيل Playwright من مزوده. نجح تشغيل Chromium 158 من حزمة npm مع SwiftShader. |
| قراءة العمق أثناء الرسم | ظهرت الأرض بلون رملي فوق الأسفلت في الكاميرا الأولية. انخفض سطح الأرض 0.20 م وفُصلت هندسة الأكتاف عن سطح الأسفلت. أُعيد اختبار الكاميرا على الرسم المصحح. |
| اختبارات المتصفح | 3 حالات ناجحة في Chromium 158. غطت WebGL 2 والتشغيل دون اتصال، وتطابق سطح الأسفلت في اللقطة والعرض، وثبات بكسلات الكاميرا عند تبديل العرض، وحفظ PNG بدقة 160×90، والتسارع والاصطدام وإعادة البداية، والتسارع باللمس دون تجاوز عرض شاشة 390 بكسل. |
| حفظ المصدر عبر Git | حُفظ تاريخ المرحلة في حزمة Git قابلة للاستعادة. بحث حساب المشروع في GitHub لم يُظهر مستودعًا مطابقًا، وطلبت صفحة إنشاء المستودع تسجيل الدخول. نشر GitHub معلّق. |

##### بداية المرحلة التالية

1. اقرأ `README.md` لتثبيت واجهة التنسيق ووحدات القياس. استعد مستودع Git من الحزمة بواسطة `git clone phase1.git.bundle Masar60_V2`، أو استعمل ملفات المصدر المرفقة مباشرة.
2. أضف الخبير إلى وحدة مستقلة تقرأ حالة الطريق وتحسب التوجيه والسرعة المستهدفة، واختبر إكماله لفات متعددة مع اختلاف البذور ومواضع البدء. المسار الواحد الحالي يكفي للتحقق الهندسي من الواجهة.
3. صمّم جلسات توليد قابلة للاستئناف، وولّد إطارات فعلية من `captureFront` قبل تطبيق القرار الذي يسمّيها. اربط الصورة والقرار بالخطوة نفسها، وسجّل وضع البداية والبذرة ومعلمات الكاميرا ونسخة الكود. افصل الجلسات أو المسارات كاملةً قبل التدريب.
4. خصص جلسات مغلقة غير مستخدمة في التدريب، وسجّل اللفات والاصطدامات والخروج عن المسار ومصدر كل قرار. تحقّق لاحقًا من تشغيل ONNX بإيقاف الاستدلال والتأكد من توقف التحكم الذاتي دون انتقال صامت إلى الخبير.
5. عمق المحرك المرجعي وتقدير العمق، وCNN-LSTM وReinforcement Learning، مراحل بعد خط أساس CNN وتقييمه. تبقى سجلات هذا الإصدار لمرحلة المحاكاة اليدوية، ويبدأ تسجيل نتائج التدريب بعد تنفيذ تجاربه فعليًا.

##### عناوين الحفظ

- ملف التشغيل `Masar60_3D.html`.
- حزمة المرحلة `V2_3D_Computer_Vision.zip` وتشمل المصدر وسجل التقدم وفحص النسخة القديمة ونسخة Git.

---

<a id="appendix-33"></a>
### م33 · Masar60_Colab_Test_Build_Log.txt

[المصدر في الفهرس](#m33)

##### pnpm install tool (rc=0)

added 1 package in 2s

1 package is looking for funding
  run `npm fund` for details
npm notice
npm notice New major version of npm available! 10.8.2 -> 12.2.3
npm notice Changelog: https://github.com/npm/cli/releases/tag/v12.2.3
npm notice To update run: npm install -g npm@12.2.3
npm notice


##### install (rc=0)
Lockfile is up to date, resolution step is skipped
Progress: resolved 1, reused 0, downloaded 0, added 0
Packages: +49
+++++++++++++++++++++++++++++++++++++++++++++++++

   ╭──────────────────────────────────────────╮
   │                                          │
   │   Update available! 10.18.0 → 12.23.0.   │
   │   Changelog: https://pnpm.io/v/12.23.0   │
   │     To update, run: pnpm add -g pnpm     │
   │                                          │
   ╰──────────────────────────────────────────╯

Progress: resolved 49, reused 0, downloaded 10, added 0
Progress: resolved 49, reused 0, downloaded 14, added 0
Progress: resolved 49, reused 0, downloaded 26, added 4
Progress: resolved 49, reused 0, downloaded 49, added 49, done

dependencies:
+ @dimforge/rapier3d-compat 0.21.0
+ three 0.186.1

devDependencies:
+ @types/three 0.186.0
+ playwright 1.63.0
+ typescript 5.9.3
+ vite 8.3.1
+ vitest 5.0.2

Done in 4.7s using pnpm v10.18.0


##### typecheck (rc=0)


##### test (rc=0)

> masar60x@0.1.0 test /content/masar60x_build
> vitest run


 RUN  v5.0.2 /content/masar60x_build

 ✓ tests/input.test.ts (16 tests) 26ms
 ✓ tests/tuning.test.ts (6 tests) 152ms
 ✓ tests/loop.test.ts (9 tests) 17ms
 ✓ tests/player-jump.test.ts (8 tests) 158ms
 ✓ tests/game-tutorial.test.ts (12 tests) 31ms
 ✓ tests/rules.test.ts (8 tests) 7ms
 ✓ tests/save.test.ts (4 tests) 8ms
 ✓ tests/drive-simulation.test.ts (4 tests) 31ms
 ✓ tests/preview.test.mjs (9 tests) 338ms
 ✓ tests/level.test.ts (2 tests) 26ms
 ✓ tests/i18n.test.ts (3 tests) 12ms
 ✓ tests/ui-input.test.ts (1 test) 5ms

 Test Files  12 passed (12)
      Tests  82 passed (82)
   Start at  16:46:36
   Duration  3.63s (tests 41%, import 36%, transform 20%, worker 3%)

    Isolate  12 workers spawned · ~127ms startup each (spawn + environment, per file)
             at least ~1.40s faster with isolate: false — reuses workers across files instead of one per file



##### build (rc=0)
vite v8.3.1 building client environment for production...
transforming...
✓ 35 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                         0.82 kB │ gzip:  0.45 kB
dist/assets/index-B1CSwX4Y.css         22.15 kB │ gzip:  5.79 kB
dist/assets/index-zEm5IDoK.js          41.08 kB │ gzip: 13.72 kB
dist/assets/driving-game-Dke1W0xr.js   56.47 kB │ gzip: 17.80 kB
dist/assets/three.core-CYMWA_R6.js    217.49 kB │ gzip: 57.68 kB
dist/assets/renderer-Bc_XHH1Z.js      373.02 kB │ gzip: 89.54 kB

✓ built in 669ms
bundle (gzip): js 0.17 MB / fonts 1.00 MB / transfer 1.17 MB

---

<a id="appendix-37"></a>
### م37 · Masar60_Preview_Check_AR.md

[المصدر في الفهرس](#m37)

#### فحص معاينة مسار 60 — 30 نوفمبر 2026
الرابط الذي اختُبر: https://masar60x-ipdy8ozv.manus.game/
ظهرت شاشة «جارٍ تجهيز الحلبة» ثم رسالة Failed to start: THREE.WebGLRenderer: Error creating WebGL context.
أظهر سجل متصفح الفحص GL_RENDERER = Disabled. تعذر بدء الجولة. ظهور السيارة واتجاهها وحجمها والكاميرا والعقبات وسلوك مؤشرات القيادة أثناء الحركة ما زالت غير متحققة. ظهرت رسالة تعذر التشغيل بالإنجليزية وسط الواجهة العربية.
الرابط متاح للعب فقط من السياق الذي اختُبر، ولم تتوفر مساحة تحرير المشروع الأصلية. لم يُجرَ تغيير على الكود أو إعدادات النشر ولم تُشغّل اختبارات بناء جديدة.

---

<a id="appendix-38"></a>
### م38 · Masar60_1811_Archive_Verification_AR.md

[المصدر في الفهرس](#m38)

#### ملحق نقطة استئناف Masar60 — تحقق 30 نوفمبر 2026

تأكد اتصال حساب binamergpt123@gmail.com بمجلد التطوير. نُزّل الأرشيف Masar60x_snapshot_2026-11-30_1811.zip من Drive (1wdXIFy_jf1lvpTmwXhZdc0Kzd1qk6h0I، 21,058,287 بايت) واجتاز فحص CRC لكل العناصر. يتضمن public/manus-routes.json وملفات src/ui/ui.ts وsrc/game/driving-game.ts وsrc/main.ts وsrc/styles/main.css وقاموسي ar.json وen.json. ظهرت مفاتيح السرعة والاصطدامات وانحراف المسار العربية وكود نقل القياسات وعرضها في المصدر المؤرشف.

نقطة 18:11 تسجل نجاح 82 اختبارًا عبر 12 ملفًا وبناء Vite بحجم نقل مضغوط 1.17 MB ودفع f65813d18046a206ed8e89b96ccf607f9a136294. هذه نتائج الجولة السابقة. لا تتاح شجرة العمل الحية لمقارنتها بالأرشيف أو إعادة الاختبارات عليها. رابط Manus المشارك يفتح إعادة عرض للمهمة. يلزم رابط المعاينة الخاصة وفحص السيارة واتجاهها وحجمها والكاميرا والعقبات والمؤشرات أثناء القيادة، ثم توثيق التغييرات داخل المشروع الأصلي إن وجدت.

لم يُشغّل تدريب أو تقييم. يشترط تقييم ONNX توفر onnxruntime والاختبار المحجوز ومطابقة بياناته وبصمة المرشح مع سجل التقييم الصحيح.

---

<a id="appendix-39"></a>
### م39 · Masar60_Drive_Verification_2026-11-30.md

[المصدر في الفهرس](#m39)

#### Masar60 — تحقق الوصول، 30 نوفمبر 2026

قُرئت نقطة استئناف 18:11 بالحساب binamergpt123@gmail.com. تسجل النقطة السابقة أرشيف المصدر ونتائج HUD ودفع Git. المسار /home/ubuntu/masar60x غير موجود في بيئة هذه الجلسة. لاستكمال المراجعة افتح مشروع WebDev القائم wdp_75b2dabf14294681b9667b6d وأتح رابط المعاينة الخاصة. لم تُشغّل الاختبارات أو المعاينة أو التدريب في هذه الجلسة. يبقى تقييم ONNX معلقًا حتى يتوفر onnxruntime والاختبار المحجوز وتُطابق بصمة المرشح وبيانات الاختبار مع سجل التقييم الصحيح.

---

<a id="appendix-41"></a>
### م41 · نقطة استئناف - نسخة WebDev 2026-11-30.md

[المصدر في الفهرس](#m41)

#### نقطة استئناف — تطوير 3D_Computer_Vision (2026-11-30، دفعة 2)

##### ما تغيّر فعليًا في نسخة التطوير
- أنشئت الحلبة والمحاكاة في `src/game/drive-course.ts` و`src/game/drive-simulation.ts`: حلقة مغلقة غير متناظرة، 192 عينة، 22/34/48 عقبة بحسب صعوبة 1/2/3، أنواع أقماع وحواجز وبراميل ومركبات ثابتة، وبذور حتمية. المحاكاة تستخدم تسارع/مقاومة/فرملة وتوجيهًا بدراجة هوائية وحدود تماسك وتكشف خروج الطريق والاصطدام والتقدم.
- أنشئت `src/game/driving-game.ts` وربطت `src/main.ts` بها بدل لعبة Sky Cores. تستخدم مشهد Three.js للطريق والعقبات والكاميرا، وتحميل GLB المسجل عبر المسار الثابت `/manus-storage/public/game/sha256/53e5d4009d65774aeb35ffcbb90b40f2ae0e393589182a780406f661cf3bf221.glb` مع سيارة بديلة إجرائية عند فشل التحميل.
- سُجلت السيارة عبر `sync-assets.mjs` في `assets.lock.json`، وحجمها 902,156 بايت وبصمتها `53e5d400…`.
- أضيف قاموس عربي `src/i18n/ar.json` وثُبت `lang=ar`, `dir=rtl` مع إخفاء خيارات لغات أخرى وزر لوحة النتائج من القائمة. تغيرات الحفظ/الترجمة واختباراتها في `src/engine/save.ts`, `src/engine/i18n.ts`, `tests/i18n.test.ts`, `tests/save.test.ts`, `src/ui/ui.ts`.
- الاختبارات بعد آخر التغييرات: **82 اختبارًا ناجحًا في 12 ملفًا**. بناء الإنتاج نجح، وتقرير الحجم: JS مضغوط 0.17 MB، خطوط 1.00 MB، النقل 1.17 MB.

##### مكان النسخة في Drive
- المصدر الأصلي لمجلد 3D Computer Vision محفوظ، ولم تُستبدل بيانات أو نماذج Drive الأصلية.
- أُنشئ داخل `3D_Computer_Vision` فرع مستقل باسم `WebDev_Iteration_2026-11-30` لنسخة تطوير WebDev وأرشيف المصدر القابل للتنزيل. أُنشئت نقطة استئناف أولية سابقة في المجلد الأعلى `Masar60`، ويجب إبقاؤها وتحديثها عند مراحل العمل التالية.
- لا تعتبر الأرشيف بديلًا عن مشروع WebDev المرتبط أو checkpoint Git؛ الهدف مزامنة نسخة قابلة للاسترجاع على Drive أيضًا.

##### ما لم يكتمل أو يثبت بعد
- لم تُفحص اللعبة بصريًا داخل Preview، ولم يثبت بعد اتجاه/مقياس السيارة الحقيقي أو أن عنوان التخزين يُحمّل من كل بيئة؛ مسار fallback متاح.
- واجهة HTML ما زالت في أجزاء كبيرة منها موروثة من قالب Sky Cores؛ تحتاج ضبطًا خاصًا للقيادة، مع عرض السرعة/عدد الاصطدامات ومساعدة التحكم بشكل أوضح. لا تدّعِ أن إعادة التصميم اكتملت.
- بنية `DriveSimulation` تقبل الصعوبات 1–3 والبذور، لكن الواجهة لا تتيح اختيارها بعد. لا يوجد حتى الآن وضع قيادة نموذج ONNX ولا مقارنة نموذج/إنسان على حلبة واحدة، ولا تسجيل بيانات جديدة ولا تقييم مغلق.
- ملف ONNX الرئيسي في حزمة Exp1 بصمة `11acf0a8a32ef490c5db929710331b07bcb56f59fecf2e1b843b02ef25b2dbb4`، الأصلي `0344ff77ae2a47bdf3c230d420d46390d59e7bca824d3eb0f7a4e56c4681902f`. `onnxruntime` غير مثبّت ولم تُشغّل مجموعة الاختبار المستقلة بعد، لذلك لا تفسّر نتائج تقارير الحزمة على أنها تخص الملف الصحيح.
- إعدادات backend، قاعدة البيانات وOAuth ما زالت معطلة لتجنب تكاليف غير معلومة. النشر العام غير مطلوب.

##### خطوات المتابعة
1. أنشئ/استعمل بيئة Preview الموجودة للمشروع دون إعادة التهيئة؛ تحقق من تحميل الصفحة ومسار GLB واصنع معاينة عملية حسب قيود WebDev، ثم أصلح أي أخطاء واجهة/Console.
2. حسّن UI القيادة العربية والتحكم: W/S تسارع/فرملة، A/D توجيه، Space فرملة إضافية، وإظهار السرعة، خطأ المسار، الاصطدامات، التقدم والزمن بوضوح. أضف اختيار التدريب المتدرج والبذور القابلة للمقارنة.
3. راجع معادلات التقدم/الاتجاه عند خط البداية، وتحقق من تصادم العوائق والخروج عن الطريق في محاكاة طويلة؛ أضف قياسات حالات إكمال وفشل.
4. حدّد إمكانية تشغيل ONNX على الويب وتقييم ملف `11acf0a8…` على الاختبار المحجوز بعد حل اعتماداته؛ لا تعِد التدريب حتى تُقرأ النتائج والبصمات. اذكر القياسات والقصور بصدق.
5. أعد `pnpm test` و`pnpm build` بعد التعديلات، حدّث هذا الملف وارفع أرشيفًا جديدًا إلى مجلد `WebDev_Iteration_2026-11-30` قبل أي توقف.
6. اتبع إجراء حفظ WebDev/Git checkpoint بعد فحص الدمج مع `origin/main`، ولا تفعّل OAuth أو تنشر علنًا دون طلب وتوضيح التكلفة.

---

<a id="appendix-46"></a>
### م46 · TASKS.md

[المصدر في الفهرس](#m46)

#### مهام الاستكمال

- [x] تحقق من المجلد والدفاتر والأكواد والأوزان ومخرجات العرض.
- [x] اختبر تحميل الأوزان الثلاثة واستدلالها على إطارات حقيقية.
- [x] أضف مقيّم إعادة عرض موحدًا مع مرجع التوجيه الصفري ومقياس للمنعطفات.
- [ ] قيّم الأوزان على جولة جديدة مستقلة ذات سجل وصور، بعد التحقق من المصدر وتغطية الانعطاف في الاتجاهين. شغّل المقيّم لكل جولة على حدة.
- [ ] اختبر التحكم المغلق على محاكي Udacity في السحابة باستخدام عدة بدايات ثابتة. سجّل إكمال اللفة، الخروج من المسار وزمن الاستدلال. لا تعدّل وزنًا حتى تتضح حالات الفشل.
- [ ] إذا أثبتت النتائج حاجة إلى تحسين، خصص جولات منفصلة للتدريب والتحقق والاختبار. نفّذ تجربة قصيرة من أوزان متوافقة فقط عندما لا تتداخل بيانات التدريب السابق مع التقييم المستقل. احفظ النموذج الجديد باسم مختلف.
- [x] أضف سكربت سحابيًا دون HUD واختبر توجيه رسائل Socket.IO إلى العميل المعني على اتصال WebSocket حقيقي.
- [ ] GitHub عند الحاجة وبعد مراجعة ملفات النشر. RL وWorld Models بعد إثبات نجاح النموذج الأساسي.
- [x] اجمع ثلاث جولات جديدة من وكيل PilotNet داخل محاكي Udacity في الوضع الذاتي، وتحقق من الصور والسجلات. اكتمل الجمع الأولي على مسارين، وبقي قياس إكمال اللفة والتقييم المستقل.

##### الإصدار الأكاديمي

- [x] تدقيق تداخل التقسيم التاريخي، ثم إعادة تدريب PilotNet بتقسيم زمني وتقييم المقطع المحجوز مقابل التوجيه الصفري.
- [x] تشغيل أربع جولات مقارنة داخل Udacity، وتجربة إضافية للأوزان الجديدة. يبقى اختبار إكمال اللفة والتعميم بندًا بحثيًا مفتوحًا.
- [x] تجهيز تقرير وشرائح وعرض فيديو وحزمة إعادة تشغيل، والتحقق من رفعها إلى https://drive.google.com/drive/folders/1jsEv3JZLRJdQwMMHjdql-dQcCczjL9SP.

---

<a id="appendix-50"></a>
### م50 · EXPERIMENT_LOG.md

[المصدر في الفهرس](#m50)

#### سجل التجارب

##### 29 نوفمبر 2026 — تدقيق الأوزان وإعادة عرض Udacity

- بيئة التنفيذ السحابية CPU، Python 3.12، ‏PyTorch 2.11.0+cpu، ‏OpenCV 5.1.0.
- استُخدم رابط أرشيف Udacity في دفتر 01. بصمة SHA-256 للأرشيف هي `7ca6aba7f72df475de32959b3b7a5a825b345c94307e715639dc2a13eb61dd0c`.
- فُحصت صياغة خلايا بايثون في الدفاتر الستة بعد تحويل صيغ IPython، وفُحصت صياغة سكربت Windows. حُمّلت الأوزان الثلاثة باستخدام weights_only=True وstrict=True، وتحقق البرنامج من محدودية الأوزان والمخرجات.
- اختبار 32 إطارًا: اكتمل الاستدلال. شريحة البداية لا تحوي منعطفات وفق العتبة المستخدمة، لذلك لا يُرتّب أداء النماذج اعتمادًا عليها.
- إعادة العرض التالية شملت 8,033 إطارًا بعد استخدام أول ثلاثة إطارات لتهيئة النافذة، من سجل عدد صفوفه 8,036. استُخدمت صور الكاميرا الوسطى والمعالجة الأصلية لكل نموذج. شريحة المنعطفات تضم 2,113 إطارًا عند `abs(steering) >= 0.10`.

| النموذج | MAE | MSE | MAE للمنعطفات |
|---|---:|---:|---:|
| PilotNet | 0.09324 | 0.01519 | 0.10701 |
| Optical Flow | 0.05118 | 0.00648 | 0.08728 |
| CNN-GRU | 0.06801 | 0.00941 | 0.08994 |
| التوجيه الصفري | 0.06872 | 0.01662 | 0.21974 |

المقاييس إعادة عرض مفتوحة على مصدر التدريب التاريخي. لم تُنفّذ جولة مستقلة أو إعادة تدريب أو تجربة قيادة مغلقة. لم يُستخدم Colab خلال هذه الجولة.

```bash
python evaluate_replay.py --data /path/to/udacity/data --limit 32
python evaluate_replay.py --data /path/to/udacity/data --limit 8036
```

استخدم `--project` مع جذر المشروع في Drive إذا شغلت الأداة من مسار مختلف، وعيّن `--data` لمجلد جولة واحدة يحتوي ملف driving_log.csv والصور التابعة له. يمكن حفظ نتيجة JSON باسم جديد عبر `--output`.

##### 29 نوفمبر 2026 — اختبار واجهة المحاكي

اختُبر drive_simulator_headless.py في السحابة بخادم وعميلين WebSocket فعليين، باستخدام python-socketio 4.6.1 وpython-engineio 3.14.2 وeventlet 0.41.3. أرسل أحد العميلين صورة كاميرا وسطى من Udacity بسرعة محاكاة مقدارها 12. أعاد PilotNet توجيهًا قدره -0.085159 وخانقًا قدره 0.695227. عند إرسال صورة تالفة أعاد الخادم قيم تحكم صفرية. وصل كل رد إلى العميل المرسل فقط. اختبار الواجهة منفصل عن تشغيل محاكي Unity وإكمال اللفة.

```bash
pip install python-socketio==4.6.1 python-engineio==3.14.2 eventlet==0.41.3
python drive_simulator_headless.py --project /path/to/project
```

يستمع الخادم على الشبكة المحلية للبيئة (127.0.0.1:4567). يلزم تشغيل المحاكي في البيئة نفسها.

جُرّبت حزمة Udacity Term 1 Linux في البيئة السحابية. انتهت عملية Unity بإشارة SIGSEGV قبل إنشاء سجل تشغيل. أُعيدت المحاولة باستخدام شاشة Xvfb، وتعذر إنشاء مقبس عرض X11 في البيئة. لذلك لا يوجد اتصال من لعبة Unity حقيقية ولا نتائج لاختبار اللفة.

##### 29 نوفمبر 2026 — جمع جولات PilotNet من محاكي Udacity

سُجّلت 210 صورة كاميرا أمامية بدقة 320×160 من ثلاث جلسات قيادة مغلقة على مسارين. تطابقت الصور مع صفوف CSV، وبلغ مجموع الصور المختلفة داخل الجولات 192. عدد الإطارات لكل جلسة هو 41 و51 و118 على التوالي. استُخدمت أوزان PilotNet الأصلية وواجهة WebSocket متوافقة مع Engine.IO 4. عمل المحاكي مع Xorg dummy وبرنامج llvmpipe.

خرجت السيارة عن الطريق في جولة المسار الأول بالخَانق الأصلي. في المسار الثاني توقفت قرب حاجز. استخدمت الجولة الثالثة هدف سرعة 7 أميال/ساعة وشُوهدت السيارة على الطريق في لقطة نهاية التسجيل. لم يُقَس إكمال لفة كاملة. أوامر الوكيل تصلح لتحليل أدائه وتحديد حالات التصحيح، ويتطلب تقييم التقليد أو التدريب على قيادة خبيرة مرجعًا مستقلًا.

الحزمة داخل Collected_Data: https://drive.google.com/file/d/1_kh7xlcRgvjfQRgLBuWAOYYKLz6QLzUP/view?usp=drivesdk

##### 29 نوفمبر 2026 — الإصدار الأكاديمي

اكتمل تدقيق تقسيم البيانات التاريخي وإعادة تدريب PilotNet من الصفر بالتقسيم الزمني 3600/800/3536. تحقق تدقيق مستقل من عدم تكرار صف المصدر أو بصمة JPEG أو بصمة مدخل النموذج بين الأقسام. في الاختبار الزمني بلغ MAE للنموذج 0.06708 مقابل 0.06880 للتوجيه الصفري، وبلغ MAE للمنعطفات 0.13704 مقابل 0.22243.

في أربع جولات مقارنة بأوزان PilotNet الأصلية، بقي متحكم هدف السرعة 7 أميال في الساعة على طريق البحيرة في لقطة الثانية 80 بينما خرج متحكم الخانق الأصلي عن الطريق. في المسار الجبلي توقفت السيارة قرب حاجز في الحالتين. اختُبرت أوزان التقسيم الزمني أيضًا على طريق البحيرة وسُجلت 97 صورة خلال 85.67 ثانية، بسرعة 7.375 ميلًا/ساعة قرب الثانية 80. لم تُقَس لفة كاملة ولم يثبت تعميم الأداء خارج البيانات المسجلة.

حزمة التسليم والتقرير والشرائح وفيديو المقارنة: https://drive.google.com/drive/folders/1jsEv3JZLRJdQwMMHjdql-dQcCczjL9SP

---

<a id="appendix-51"></a>
### م51 · PROJECT_STATUS.md

[المصدر في الفهرس](#m51)

#### حالة المشروع في 29 نوفمبر 2026

| المرحلة | الحالة والدليل |
|---|---|
| البيانات الأصلية | Udacity public driving data. استُرجعت من رابط الدفتر إلى بيئة سحابية وفُكّت. السجل يحتوي على 8,036 صف بيانات. |
| تدريب PilotNet وGrad-CAM | دفتر 01 يحتوي مخرجات 12 حقبة وحفظ الأوزان والرسوم. أقل Validation MSE تاريخي ظاهر 0.02529. |
| Optical Flow وCNN-GRU | دفتر 03 يحتوي مخرجات تدريب النموذجين لعشر حقب وملفي أوزان ورسم المقارنة. |
| HUD | ffprobe قرأ فيديو العرض. 450 إطارًا، 22.5 ثانية، 960×290. الدفتر يستخدم سجل قيادة موجودًا مسبقًا. |
| تسجيل بيانات جديدة | أُضيفت حزمة تسجيل PilotNet من ثلاث جلسات قيادة مغلقة على مسارين. انظر نتيجة الجمع أدناه. |
| اختبار الأوزان الحالي | تحمّلت الأوزان الثلاثة على CPU بمطابقة صارمة للمفاتيح والأبعاد، وكانت جميع القيم محدودة. نجح اختبار الاستدلال القصير. |
| التشغيل الحي | ملف Windows موجود ونجح فحص الصياغة. نُفذت جلسات القيادة السحابية بالمسجّل المرفق مع الحزمة. حساب الخانق في الملف تحكم يدوي برمجي. |
| GitHub | آخر إخراج لدفتر 04 يعرض FileNotFoundError في خلية التجهيز. خلية النشر بلا تنفيذ محفوظ. |

##### ملاحظات تؤثر في صلاحية التقييم

- دفتر 01 يوسّع زوايا صور الكاميرات قبل تقسيم عشوائي للصور. يمكن أن تظهر صور من اللحظة نفسها عبر جانبي التقسيم.
- دفتر 03 يبني نوافذ متداخلة أولًا ثم يقسمها، ويمكن أن تتشارك النوافذ إطارات عند الحد. يخفف العينات المستقيمة أيضًا قبل التقسيم، فتتغير عينة التحقق.
- دفتر 03 يعيد MAE من آخر حقبة بينما يحفظ النموذج ذي أقل MSE. انسب كل مقاييس النسخة المحفوظة إلى الحقبة نفسها.
- دفتر 00 يختار أول CSV تلقائيًا ويجمع الصور من عدة مجلدات في فهرس أسماء واحد. عند المقارنة، حدّد جولة واحدة صراحةً لكل تشغيل.
- راجع سجل التجارب لتقييم مشترك على البيانات العامة. اختبار التعميم يتطلب جولة مستقلة، واختبار القيادة المغلقة يتطلب محاكيًا متصلًا.

##### إعادة العرض الموحدة

اكتملت إعادة عرض 8,033 إطارًا مستهدفًا من البيانات الأصلية، منها 2,113 إطارًا بلغت القيمة المطلقة لتوجيه الخبير فيها 0.10 على الأقل. سجل Optical Flow أقل MAE في هذه الإعادة، 0.05118. تشمل الإعادة بيانات متاحة خلال التدريب السابق، ولذلك لا تستخدم المقاييس لترتيب التعميم. يُحفظ التفصيل في replay_udacity_2026-11-29.json.

أُضيف drive_simulator_headless.py لتشغيل PilotNet في المحاكي دون HUD. نجح اختبار WebSocket بعميلين وصورة كاميرا حقيقية من التسجيل، مع عزل الردود ومعالجة الصورة التالفة. كانت تجربة القيادة المغلقة داخل Unity معلقة في هذه المحاولة السابقة.

استُرجعت حزمة محاكي Udacity Term 1 Linux وجُرّب تشغيلها سحابيًا. خرج ملف Unity بإشارة SIGSEGV في محاولة التشغيل، وتعذر إنشاء مقبس عرض X11 في محاولة Xvfb. سبب انهيار Unity لم يُحدّد.

##### 29 نوفمبر 2026 — جمع جولات PilotNet من محاكي Udacity

سُجّلت 210 صورة كاميرا أمامية بدقة 320×160 من ثلاث جلسات قيادة مغلقة على مسارين. تطابقت الصور مع صفوف CSV، وبلغ مجموع الصور المختلفة داخل الجولات 192. عدد الإطارات لكل جلسة هو 41 و51 و118 على التوالي. استُخدمت أوزان PilotNet الأصلية وواجهة WebSocket متوافقة مع Engine.IO 4. عمل المحاكي مع Xorg dummy وبرنامج llvmpipe.

خرجت السيارة عن الطريق في جولة المسار الأول بالخَانق الأصلي. في المسار الثاني توقفت قرب حاجز. استخدمت الجولة الثالثة هدف سرعة 7 أميال/ساعة وشُوهدت السيارة على الطريق في لقطة نهاية التسجيل. لم يُقَس إكمال لفة كاملة. أوامر الوكيل تصلح لتحليل أدائه وتحديد حالات التصحيح، ويتطلب تقييم التقليد أو التدريب على قيادة خبيرة مرجعًا مستقلًا.

الحزمة داخل Collected_Data: https://drive.google.com/file/d/1_kh7xlcRgvjfQRgLBuWAOYYKLz6QLzUP/view?usp=drivesdk

##### 29 نوفمبر 2026 — الإصدار الأكاديمي

اكتمل تدقيق تقسيم البيانات التاريخي وإعادة تدريب PilotNet من الصفر بالتقسيم الزمني 3600/800/3536. تحقق تدقيق مستقل من عدم تكرار صف المصدر أو بصمة JPEG أو بصمة مدخل النموذج بين الأقسام. في الاختبار الزمني بلغ MAE للنموذج 0.06708 مقابل 0.06880 للتوجيه الصفري، وبلغ MAE للمنعطفات 0.13704 مقابل 0.22243.

في أربع جولات مقارنة بأوزان PilotNet الأصلية، بقي متحكم هدف السرعة 7 أميال في الساعة على طريق البحيرة في لقطة الثانية 80 بينما خرج متحكم الخانق الأصلي عن الطريق. في المسار الجبلي توقفت السيارة قرب حاجز في الحالتين. اختُبرت أوزان التقسيم الزمني أيضًا على طريق البحيرة وسُجلت 97 صورة خلال 85.67 ثانية، بسرعة 7.375 ميلًا/ساعة قرب الثانية 80. لم تُقَس لفة كاملة ولم يثبت تعميم الأداء خارج البيانات المسجلة.

حزمة التسليم والتقرير والشرائح وفيديو المقارنة: https://drive.google.com/drive/folders/1jsEv3JZLRJdQwMMHjdql-dQcCczjL9SP

---

<a id="appendix-59"></a>
### م59 · README.md

[المصدر في الفهرس](#m59)

#### game-3d starter (three.js + Rapier)

A complete, small 3D game — **Sky Cores**: run, jump and dash across floating islands to collect
every energy core before the clock runs out, avoiding patrol drones. It exists to be *changed*:
the engine layer is fixed scaffolding, the game layer is the part you rewrite.

```bash
pnpm install
pnpm dev      # http://localhost:5173
pnpm build    # typecheck + production build + JS/font budgets + total-size report
pnpm test     # unit tests (rules, save, i18n, level)
pnpm smoke    # after build: headless browser playthrough + screenshots in shots/
```

##### Layout

| Path | Role | Change it? |
| --- | --- | --- |
| `src/engine/loop.ts` | Fixed 60 Hz simulation + interpolated rendering | Rarely |
| `src/engine/input.ts` | Keyboard/mouse, gamepad, touch → one action state | Add actions here |
| `src/engine/physics.ts` | Rapier world, collider helpers, render interpolation | Rarely |
| `src/engine/renderer.ts` | WebGL renderer, quality presets, bloom | Rarely |
| `src/engine/audio.ts` | Music/SFX buses, synthesized SFX, `load()` for files | Add sounds |
| `src/engine/save.ts` | Versioned localStorage save + leaderboard | Add fields + parsing |
| `src/engine/i18n.ts` | en / zh-CN, browser detection, saved choice wins | Rarely |
| `src/engine/assets.ts` | Cached GLTF/texture loading with progress | Use it for models |
| `src/game/config.ts` | Source defaults and active gameplay configuration | Yes |
| `src/game/tuning.ts` | Tweak catalog, atomic validation and activation boundaries | Yes |
| `src/game/rules.ts` | Pure score/lives/clock/win rules (unit tested) | Yes |
| `src/game/world.ts` | Level layout, sky, lights, islands, stones, lifts | Yes |
| `src/game/player.ts` | Character controller + game feel + procedural model | Yes |
| `src/game/*.ts` | Camera, cores, drones, particles, scene orchestration | Yes |
| `src/ui/`, `src/styles/main.css` | HTML/CSS title, HUD, pause, settings, results | Yes |
| `src/i18n/*.json` | All player-facing text (both files, same keys) | Yes |

##### Rules for changes

- **Simulation in `step()`, visuals in `render()`/`animate()`.** Gameplay state only changes in
  fixed steps; read presses there with `input.consume(action)`, never `pressed()`.
- **Rules stay pure.** Scoring, win/lose and progression go in `rules.ts` with tests; scene code
  reports events and reads state.
- **Every visible string is an i18n key** in both `en.json` and `zh-CN.json` (a test enforces
  matching keys and placeholders). English and Chinese use the bundled Manus CC0 fonts in `public/fonts/`;
  if you add new Chinese text, check it renders (missing glyphs fall back to system fonts).
- **UI is HTML/CSS**, not canvas. Keep the game look: display font, outlined text, hard offset
  shadows, skewed buttons, notched panels. Menus must stay keyboard/gamepad navigable
  (`data-nav` on focusable controls).
- **Colliders come from the helpers** in `physics.ts` with the same sizes as the meshes.
- Keep `npm run build` within the JS/font budgets (`scripts/check-size.mjs`) and `npm run smoke` green.
  Total game asset size is reported without a hard limit.

##### Controls

Keyboard/mouse: WASD move, mouse look (click to capture), Space jump (hold = higher), Shift
sprint, F or left click dash, Esc pause. Gamepad: left stick, right stick, A jump, X/RB dash,
LB sprint, Start pause. Touch: left-side stick, right-side drag to look, JUMP / DASH buttons.

##### Credits

Fonts: ManusCC0 (regular, medium, bold) and ManusCC0 Sans CJK SC — CC0 1.0.
The bundled Chinese font preserves its 6,547-codepoint repertoire; no font download is required.
See `public/fonts/ManusCC0-LICENSE.txt`.
Libraries: three.js (MIT), Rapier (Apache-2.0).

##### Preview Tweak

`src/game/tuning.ts` is this game's parameter manager. The Addon panel reads its
catalog; `config.ts` owns source defaults and the active configuration used by gameplay.
When adapting the game, keep only controls with actual gameplay consumers, and preserve
stable IDs for unchanged parameters. Define ranges, units and the correct activation
boundary. Register through `scripts/manus-tuning/adapter.js` only under `import.meta.env.DEV`.
Keep the Vite plugin and `scripts/__manus__/` helpers intact; production builds exclude
the browser adapter and never inject the bridge.

Apply changes preview state only. `LIVE` parameters are read in the next game update;
`NEXT_ACTION` parameters activate at the relevant jump/dash start; `NEXT_RUN` parameters
activate in `Game.start`. Model/collider size and gravity are not exposed by this version.
Do not mutate the source defaults or persist Apply to localStorage. Save with Manus
checks the snapshot against the current catalog and edits `DEFAULT_CONFIG`, then uses
the normal Three.js Web build/checkpoint workflow. Keep existing gameplay parameter
managers when extending an older project; do not create a competing store.

For server-authoritative multiplayer, expose local cosmetic controls only until gameplay
parameters have explicit server-side development support. The descriptor's GAMEPLAY flag
is a classification, not server authorization or ranked-score enforcement.

The preview plugin reads the ignored `.manus-webdev/preview-identity.json` v1 projection
written by the Runtime when initializing, attaching or restoring this project. It contains
only the resource ID and canonical project directory; private Host bindings and starter
receipts are not template dependencies. Missing identity disables the bridge.
The manager latches `tuning.unranked` when non-default GAMEPLAY values become active and
resets it only at the next run using that run's active values. `Game` snapshots this onto
`RunState.unranked`; local results cannot save such runs. Preserve this guard when changing
scoring. When adding online leaderboards, skip submissions for unranked runs and enforce
eligibility in the authoritative server too; client flags are not proof of a fair score.

---

<a id="appendix-60"></a>
### م60 · TODO.md

[المصدر في الفهرس](#m60)

#### مهام استكمال «مسار 60: تحدي القيادة الذاتية»

##### تصميم المحاكي وحلقة القيادة

- [ ] إعادة تصميم المشهد وواجهة اللعبة العربية لأن الشكل الحالي وطريقة اللعب لم يرضياك، مع تحسين الإحساس بالسرعة والكاميرات والقراءة البصرية للطريق دون إضافة أصول مدفوعة غير لازمة.
- [ ] إنشاء دورة تدريب كاملة ومتصلة تحتوي منعطفات يمينية ويسارية متتابعة في اللفة نفسها، مع انتقالات قابلة للفهم بدل مسار مستقيم/ثابت.
- [ ] توزيع عدد كبير ومتنوع من العقبات عبر الدورة، وضبط تصادماتها ومسافات رؤيتها بحيث تزيد الصعوبة دون عشوائية غير عادلة.
- [ ] رفع واقعية القيادة بالمحاكاة: تسارع وكبح وتوجيه وحدود تماسك/انحراف، واحتساب الاصطدامات والخروج عن الطريق وإعادة المحاولة بوضوح.
- [ ] توفير مستويات تدريب تدريجية وبذور قابلة لإعادة الإنتاج، مع الحفاظ على إمكان مقارنة اليدوي والنموذج على الحلبة نفسها.

##### النموذج والبيانات وصدق النتائج

- [ ] توثيق عدم تطابق حزمة Exp1: النموذج الرئيسي يحمل بصمة غير البصمة الموجودة في سجل اختيار المرشح وسجلات التقييم؛ إبقاء النموذج الأصلي والتجريبي منفصلين إلى أن تتطابق الملفات.
- [ ] التأكد أن صور الكاميرا والأوامر ترتبط بالخطوة نفسها عند تسجيل القيادة، ثم تنظيم الجلسات بحيث تُفصل بيانات التدريب والتحقق والاختبار حسب الجلسة أو المسار.
- [ ] تحسين النموذج بعد وجود بيانات مناسبة، ثم تقييمه في حلقات قيادة مغلقة على بذور/مسارات لم تدخل التدريب.
- [ ] عرض نتائج فعلية تشمل إكمال اللفة، الاصطدامات، الخروج عن الطريق، الانحراف، أخطاء التوجيه والسرعة والفرملة، والجولات الفاشلة. عدم عرض أو ادعاء خطأ صفري أو دقة 100% إلا إذا كان القياس المحدد يبرهن ذلك فعليًا؛ والإفصاح عن حدود الاختبار.

##### ميزات إضافية موافق عليها في مخطط اللعبة

- [ ] دعم Manus OAuth فقط بعد مراجعة التكلفة المتوقعة وتأكيد تفعيل موارد البنية التحتية؛ لا تُضف لوحات صدارة أو مدفوعات.

##### التسليم والتحقق

- [ ] التحقق من البناء والاختبارات القائمة واختبارات المتصفح على المشهد وتغيرات المسار والعقبات وتشغيل النموذج.
- [ ] تحديث نقطة الاستئناف والتوثيق ببصمات النماذج ومصادر البيانات والنتائج التي أُجريت فعلًا، ثم حفظ نسخة مشروع قابلة للاستعادة دون استبدال ملفات Drive الأصلية.

---

<a id="appendix-61"></a>
### م61 · ┘å┘é╪╖╪⌐_╪º╪│╪¬╪ª┘å╪º┘ü_╪»┘à╪¼_┘à╪│╪º╪▒60.md

[المصدر في الفهرس](#m61)

#### نقطة استئناف — تطوير 3D_Computer_Vision (2026-11-30، دفعة 2)

##### ما تغيّر فعليًا في نسخة التطوير
- أنشئت الحلبة والمحاكاة في `src/game/drive-course.ts` و`src/game/drive-simulation.ts`: حلقة مغلقة غير متناظرة، 192 عينة، 22/34/48 عقبة بحسب صعوبة 1/2/3، أنواع أقماع وحواجز وبراميل ومركبات ثابتة، وبذور حتمية. المحاكاة تستخدم تسارع/مقاومة/فرملة وتوجيهًا بدراجة هوائية وحدود تماسك وتكشف خروج الطريق والاصطدام والتقدم.
- أنشئت `src/game/driving-game.ts` وربطت `src/main.ts` بها بدل لعبة Sky Cores. تستخدم مشهد Three.js للطريق والعقبات والكاميرا، وتحميل GLB المسجل عبر المسار الثابت `/manus-storage/public/game/sha256/53e5d4009d65774aeb35ffcbb90b40f2ae0e393589182a780406f661cf3bf221.glb` مع سيارة بديلة إجرائية عند فشل التحميل.
- سُجلت السيارة عبر `sync-assets.mjs` في `assets.lock.json`، وحجمها 902,156 بايت وبصمتها `53e5d400…`.
- أضيف قاموس عربي `src/i18n/ar.json` وثُبت `lang=ar`, `dir=rtl` مع إخفاء خيارات لغات أخرى وزر لوحة النتائج من القائمة. تغيرات الحفظ/الترجمة واختباراتها في `src/engine/save.ts`, `src/engine/i18n.ts`, `tests/i18n.test.ts`, `tests/save.test.ts`, `src/ui/ui.ts`.
- الاختبارات بعد آخر التغييرات: **82 اختبارًا ناجحًا في 12 ملفًا**. بناء الإنتاج نجح، وتقرير الحجم: JS مضغوط 0.17 MB، خطوط 1.00 MB، النقل 1.17 MB.

##### مكان النسخة في Drive
- المصدر الأصلي لمجلد 3D Computer Vision محفوظ، ولم تُستبدل بيانات أو نماذج Drive الأصلية.
- أُنشئ داخل `3D_Computer_Vision` فرع مستقل باسم `WebDev_Iteration_2026-11-30` لنسخة تطوير WebDev وأرشيف المصدر القابل للتنزيل. أُنشئت نقطة استئناف أولية سابقة في المجلد الأعلى `Masar60`، ويجب إبقاؤها وتحديثها عند مراحل العمل التالية.
- لا تعتبر الأرشيف بديلًا عن مشروع WebDev المرتبط أو checkpoint Git؛ الهدف مزامنة نسخة قابلة للاسترجاع على Drive أيضًا.

##### ما لم يكتمل أو يثبت بعد
- لم تُفحص اللعبة بصريًا داخل Preview، ولم يثبت بعد اتجاه/مقياس السيارة الحقيقي أو أن عنوان التخزين يُحمّل من كل بيئة؛ مسار fallback متاح.
- واجهة HTML ما زالت في أجزاء كبيرة منها موروثة من قالب Sky Cores؛ تحتاج ضبطًا خاصًا للقيادة، مع عرض السرعة/عدد الاصطدامات ومساعدة التحكم بشكل أوضح. لا تدّعِ أن إعادة التصميم اكتملت.
- بنية `DriveSimulation` تقبل الصعوبات 1–3 والبذور، لكن الواجهة لا تتيح اختيارها بعد. لا يوجد حتى الآن وضع قيادة نموذج ONNX ولا مقارنة نموذج/إنسان على حلبة واحدة، ولا تسجيل بيانات جديدة ولا تقييم مغلق.
- ملف ONNX الرئيسي في حزمة Exp1 بصمة `11acf0a8a32ef490c5db929710331b07bcb56f59fecf2e1b843b02ef25b2dbb4`، الأصلي `0344ff77ae2a47bdf3c230d420d46390d59e7bca824d3eb0f7a4e56c4681902f`. `onnxruntime` غير مثبّت ولم تُشغّل مجموعة الاختبار المستقلة بعد، لذلك لا تفسّر نتائج تقارير الحزمة على أنها تخص الملف الصحيح.
- إعدادات backend، قاعدة البيانات وOAuth ما زالت معطلة لتجنب تكاليف غير معلومة. النشر العام غير مطلوب.

##### خطوات المتابعة
1. أنشئ/استعمل بيئة Preview الموجودة للمشروع دون إعادة التهيئة؛ تحقق من تحميل الصفحة ومسار GLB واصنع معاينة عملية حسب قيود WebDev، ثم أصلح أي أخطاء واجهة/Console.
2. حسّن UI القيادة العربية والتحكم: W/S تسارع/فرملة، A/D توجيه، Space فرملة إضافية، وإظهار السرعة، خطأ المسار، الاصطدامات، التقدم والزمن بوضوح. أضف اختيار التدريب المتدرج والبذور القابلة للمقارنة.
3. راجع معادلات التقدم/الاتجاه عند خط البداية، وتحقق من تصادم العوائق والخروج عن الطريق في محاكاة طويلة؛ أضف قياسات حالات إكمال وفشل.
4. حدّد إمكانية تشغيل ONNX على الويب وتقييم ملف `11acf0a8…` على الاختبار المحجوز بعد حل اعتماداته؛ لا تعِد التدريب حتى تُقرأ النتائج والبصمات. اذكر القياسات والقصور بصدق.
5. أعد `pnpm test` و`pnpm build` بعد التعديلات، حدّث هذا الملف وارفع أرشيفًا جديدًا إلى مجلد `WebDev_Iteration_2026-11-30` قبل أي توقف.
6. اتبع إجراء حفظ WebDev/Git checkpoint بعد فحص الدمج مع `origin/main`، ولا تفعّل OAuth أو تنشر علنًا دون طلب وتوضيح التكلفة.

##### تحديث الجولة 18:08 (+03:00) — مزامنة وتسليم
- بعد إضافة مؤشرات HUD الحية (السرعة، الاصطدامات، انحراف المسار) في `ui.ts`, `driving-game.ts`, `main.ts`, `main.css` وقواميس `ar.json` و`en.json`، أعيد التحقق: 82/82 اختبارًا عبر 12 ملفًا، وبناء Vite ناجح؛ حجم النقل المبلغ 1.17 MB.
- تحقق HTTP حديث من مضيف المعاينة المسجل: الصفحة 200 و`/manus-routes.json` 200؛ المسار `/` وعنوانه «مسار 60: تحدي القيادة الذاتية». هذا ليس فحصًا بصريًا؛ لم يُثبت اتجاه السيارة/مقياسها ولا جودة مظهر اللعبة.
- رُفع أرشيف التطوير الجديد `Masar60x_snapshot_2026-11-30_1809.zip` إلى مجلد التطوير (ID `1U4-xuF9iYt5SXq4-gl3nZpzdwG_T9qBO`, 21,058,166 bytes). وفُحص محليًا أنه يشمل manifest وملفات driving-game وHUD. رُفعت نقطة الاستئناف المحدّثة إلى المجلد نفسه (ID `11x_ZezijrUiWg6_OkMyO4-w19geBDnFT`).
- حُدّثت نقطة الاستئناف الموجودة في مجلد Masar60 الأعلى دون تغيير معرّفها (ID `1ImOvmh2vIZuYBx6ZbwR_7BrCB2jmyEoJ`).
- WebDev config الحالي: preview على المنفذ 3000، `publishing.auto_publish=false`، مشروع WebDev `wdp_75b2dabf14294681b9667b6d`، Git repository provider Manus. لا يوجد إذن نشر عام.
- بصمات ONNX كما أعلاه؛ لم يُقيّم المرشح ولم يبدأ تدريب. `onnxruntime` غير متوفر حسب الفحص السابق، ويجب مطابقة النموذج ومجموعة الاختبار وسجل التقييم قبل أي ادعاء أداء.
- تم تنفيذ الخطوات (1–4): أرشيف ونقطة استئناف في مجلد التطوير، وتحديث ملف Masar60 الأعلى، وحفظ Three.js، ثم `git fetch origin main` قبل الدفع؛ كان `origin/main` سلفًا للـ HEAD المحلي، ولم يحتج دمجًا. دُفع fast-forward عادي إلى `origin/main`. checkpoint مسجل: `f65813d18046a206ed8e89b96ccf607f9a136294`.
- أُجري تحقق HTTP فقط (المعاينة وmanifest=200) ولم يُجر فحص بصري. لا تزال الخطوة البصرية والتحقق من اتجاه/مقياس السيارة غير منجزة. لا تزال إضافة اختيار الصعوبة والبذرة وربط ONNX والمقارنة والتقييم غير منجزة.
- المسار النشط لأداة حفظ Three.js: `/home/ubuntu/.manus-addons/manus-webdev-sha-151764f34af68c07/runtime/game-dev/save-threejs.mjs`. الأداة تنشئ commit محليًا وتزامن الأصول ولا تدفع بنفسها؛ اتبع تعليمات `webdev/references/git-checkpoints.md`، ولا تستخدم force push.
- ملفات الأصول الأصلية على Drive لم تُستبدل. لا تفعّل OAuth أو الخدمات المدفوعة، ولا تولّد أصولًا/فيديو، ولا تنشر عامًا دون طلب.

---

<a id="appendix-62"></a>
### م62 · ManusCC0-LICENSE.txt

[المصدر في الفهرس](#m62)

Creative Commons Legal Code

CC0 1.0 Universal

    CREATIVE COMMONS CORPORATION IS NOT A LAW FIRM AND DOES NOT PROVIDE
    LEGAL SERVICES. DISTRIBUTION OF THIS DOCUMENT DOES NOT CREATE AN
    ATTORNEY-CLIENT RELATIONSHIP. CREATIVE COMMONS PROVIDES THIS
    INFORMATION ON AN "AS-IS" BASIS. CREATIVE COMMONS MAKES NO WARRANTIES
    REGARDING THE USE OF THIS DOCUMENT OR THE INFORMATION OR WORKS
    PROVIDED HEREUNDER, AND DISCLAIMS LIABILITY FOR DAMAGES RESULTING FROM
    THE USE OF THIS DOCUMENT OR THE INFORMATION OR WORKS PROVIDED
    HEREUNDER.

Statement of Purpose

The laws of most jurisdictions throughout the world automatically confer
exclusive Copyright and Related Rights (defined below) upon the creator
and subsequent owner(s) (each and all, an "owner") of an original work of
authorship and/or a database (each, a "Work").

Certain owners wish to permanently relinquish those rights to a Work for
the purpose of contributing to a commons of creative, cultural and
scientific works ("Commons") that the public can reliably and without fear
of later claims of infringement build upon, modify, incorporate in other
works, reuse and redistribute as freely as possible in any form whatsoever
and for any purposes, including without limitation commercial purposes.
These owners may contribute to the Commons to promote the ideal of a free
culture and the further production of creative, cultural and scientific
works, or to gain reputation or greater distribution for their Work in
part through the use and efforts of others.

For these and/or other purposes and motivations, and without any
expectation of additional consideration or compensation, the person
associating CC0 with a Work (the "Affirmer"), to the extent that he or she
is an owner of Copyright and Related Rights in the Work, voluntarily
elects to apply CC0 to the Work and publicly distribute the Work under its
terms, with knowledge of his or her Copyright and Related Rights in the
Work and the meaning and intended legal effect of CC0 on those rights.

1. Copyright and Related Rights. A Work made available under CC0 may be
protected by copyright and related or neighboring rights ("Copyright and
Related Rights"). Copyright and Related Rights include, but are not
limited to, the following:

  i. the right to reproduce, adapt, distribute, perform, display,
     communicate, and translate a Work;
 ii. moral rights retained by the original author(s) and/or performer(s);
iii. publicity and privacy rights pertaining to a person's image or
     likeness depicted in a Work;
 iv. rights protecting against unfair competition in regards to a Work,
     subject to the limitations in paragraph 4(a), below;
  v. rights protecting the extraction, dissemination, use and reuse of data
     in a Work;
 vi. database rights (such as those arising under Directive 96/9/EC of the
     European Parliament and of the Council of 11 March 1996 on the legal
     protection of databases, and under any national implementation
     thereof, including any amended or successor version of such
     directive); and
vii. other similar, equivalent or corresponding rights throughout the
     world based on applicable law or treaty, and any national
     implementations thereof.

2. Waiver. To the greatest extent permitted by, but not in contravention
of, applicable law, Affirmer hereby overtly, fully, permanently,
irrevocably and unconditionally waives, abandons, and surrenders all of
Affirmer's Copyright and Related Rights and associated claims and causes
of action, whether now known or unknown (including existing as well as
future claims and causes of action), in the Work (i) in all territories
worldwide, (ii) for the maximum duration provided by applicable law or
treaty (including future time extensions), (iii) in any current or future
medium and for any number of copies, and (iv) for any purpose whatsoever,
including without limitation commercial, advertising or promotional
purposes (the "Waiver"). Affirmer makes the Waiver for the benefit of each
member of the public at large and to the detriment of Affirmer's heirs and
successors, fully intending that such Waiver shall not be subject to
revocation, rescission, cancellation, termination, or any other legal or
equitable action to disrupt the quiet enjoyment of the Work by the public
as contemplated by Affirmer's express Statement of Purpose.

3. Public License Fallback. Should any part of the Waiver for any reason
be judged legally invalid or ineffective under applicable law, then the
Waiver shall be preserved to the maximum extent permitted taking into
account Affirmer's express Statement of Purpose. In addition, to the
extent the Waiver is so judged Affirmer hereby grants to each affected
person a royalty-free, non transferable, non sublicensable, non exclusive,
irrevocable and unconditional license to exercise Affirmer's Copyright and
Related Rights in the Work (i) in all territories worldwide, (ii) for the
maximum duration provided by applicable law or treaty (including future
time extensions), (iii) in any current or future medium and for any number
of copies, and (iv) for any purpose whatsoever, including without
limitation commercial, advertising or promotional purposes (the
"License"). The License shall be deemed effective as of the date CC0 was
applied by Affirmer to the Work. Should any part of the License for any
reason be judged legally invalid or ineffective under applicable law, such
partial invalidity or ineffectiveness shall not invalidate the remainder
of the License, and in such case Affirmer hereby affirms that he or she
will not (i) exercise any of his or her remaining Copyright and Related
Rights in the Work or (ii) assert any associated claims and causes of
action with respect to the Work, in either case contrary to Affirmer's
express Statement of Purpose.

4. Limitations and Disclaimers.

 a. No trademark or patent rights held by Affirmer are waived, abandoned,
    surrendered, licensed or otherwise affected by this document.
 b. Affirmer offers the Work as-is and makes no representations or
    warranties of any kind concerning the Work, express, implied,
    statutory or otherwise, including without limitation warranties of
    title, merchantability, fitness for a particular purpose, non
    infringement, or the absence of latent or other defects, accuracy, or
    the present or absence of errors, whether or not discoverable, all to
    the greatest extent permissible under applicable law.
 c. Affirmer disclaims responsibility for clearing rights of other persons
    that may apply to the Work or any use thereof, including without
    limitation any person's Copyright and Related Rights in the Work.
    Further, Affirmer disclaims responsibility for obtaining any necessary
    consents, permissions or other rights required for any use of the
    Work.
 d. Affirmer understands and acknowledges that Creative Commons is not a
    party to this document and has no duty or obligation with respect to
    this CC0 or use of the Work.

---

<a id="appendix-63"></a>
### م63 · requirements.txt

[المصدر في الفهرس](#m63)

numpy>=1.26,<3
torch==2.6.0
onnx==1.17.0
onnxruntime==1.20.1

---

<a id="appendix-65"></a>
### م65 · QUICKSTART_AR.md

[المصدر في الفهرس](#m65)

#### التشغيل السريع لمحاكي Masar60 V3

##### تشغيل المحاكي

افتح `Demos/Masar60_V3_Autonomous_Improved.html` في Chrome أو Edge مع دعم WebGL 2. هذه نسخة جاهزة للعرض مبنية من الشيفرة المحسنة، مع إبقاء ملف العرض السابق كما هو. اختر **داخل السيارة** لمشاهدة الطريق من الكاميرا الأمامية أو **مطاردة** لرؤية السيارة من الخارج. مفاتيح الأسهم أو WASD للقيادة اليدوية، وR لإعادة السيارة إلى نقطة البداية.

| عندما تريد | ما تفعله |
|---|---|
| مشاهدة قرار الشبكة | اضغط **شغّل ONNX** وتابع التوجيه والتسارع والفرملة وحالة النموذج. |
| توثيق جلسة الاستدلال | اضغط **حفظ سجل الاستدلال JSON** أثناء التشغيل. |
| مقارنة تقدير الحارة | اضغط **اختبر اليمين** ثم **اختبر اليسار**. قارن عمود الكاميرا بعمود المحاكي؛ الإشارة الموجبة تعني اليمين. |
| مشاهدة تقدير العمق | افتح `Demos/Masar60_RoadDepth.html`، واختر نقطة على الطريق للمقارنة مع المرجع. |
| تشغيل تجربة الارتفاع | افتح `Demos/Masar60_3D_Hills_Improved.html`. |

ابدأ بالقيادة اليدوية لمعاينة الصورة من الكاميرا، ثم شغّل ONNX. نتائج القيادة وحدود التجربة موضحة في [تقرير النتائج](RESULTS_AR.md)، بما في ذلك أن استخدام الفرملة ما زال قصورًا مسجلًا.

##### بناء النسخة من المصدر

من جذر المشروع، باستخدام Node.js:

```bash
npm ci
npm run build
npm run build:hills
```

ينشئ الأمران `dist/Masar60_3D.html` و`dist/Masar60_3D_Hills.html`. ملفات `Demos/` هي نسخ العرض الجاهزة، بينما `index.html` صفحة المصدر غير المجمّعة؛ شغّلها من خادم ملفات محلي بعد تثبيت الاعتماديات بدل فتحها مباشرة عبر `file://`.

##### الاختبارات

```bash
npm test
npx playwright install chromium
npm run test:browser
```

`npm test` يشغّل اختبارات الوحدات بما فيها الفيزياء وتقدير العمق. `npm run test:browser` يبني ملفات العرض والارتفاع ثم يشغّل اختبارات WebGL وONNX في Chromium. لاختبارات مقاييس الفرملة في Python، ثبّت الاعتماديات أولًا ثم شغّل:

```bash
python -m pip install -r training/requirements.txt
npm run test:training
```

##### اختبار ONNX خارج المتصفح

استخدم دفتر `Masar60_V3_ONNX_Test_Colab.ipynb` في مجلد المشروع على Drive. يدعم تحميل حزمة المشروع، التحقق من بصمة النموذج، وإعادة تنفيذ صورة RGB من سجل المحاكي ومقارنة مخرجات ONNX بالأمر المسجل. تقييم `test.npz` اختياري؛ مجموعة البيانات الخام غير مضمنة في حزمة المصدر.

##### وثائق المشروع

- [نتائج V3 وحدودها](RESULTS_AR.md)
- [الدراسة الأكاديمية وأسئلة المناقشة](ACADEMIC_AR.md)
- [دراسة CNN-LSTM والتعلّم المعزز](TEMPORAL_RL_AR.md)
- [الدليل الرئيسي للمشروع](../README.md)

---

<a id="appendix-66"></a>
### م66 · RESULTS_AR.md

[المصدر في الفهرس](#m66)

#### نتائج Masar60 V3

##### البيانات والتدريب

| القسم | الصور | الجلسات | الحلبات |
|---|---:|---:|---|
| التدريب | 4,990 | 24 | Desert وMirror وValley |
| التحقق | 540 | 3 | بدايات مستقلة على حلبات التدريب |
| الاختبار | 992 | 4 | Ridge |
| الإجمالي | 6,522 | 31 | 4 |

أُعيد تشغيل أوامر الجلسات مع الفيزياء للتحقق من تزامنها. طابقت المراجعة المستقلة جميع بايتات RGB وقيم الأوامر والمعرّفات في ملفات NPZ مع التسجيلات الخام، ولم تجد إطارات متطابقة بالبايت بين الأقسام. تشمل أوامر التدريب 1,099 انعطافًا يسارًا و2,177 يمينًا و1,714 أمرًا قريبًا من الاستقامة، و679 إطارًا فيه فرملة وفق عتبات ملف الملخص. استخدم التدريب قلبًا أفقيًا لبعض الصور مع عكس إشارة التوجيه. تظل البيانات الملتقطة أكثر تمثيلًا لليمين.

تدرّب CNN على CPU لمدة 26 حقبة. استخدم صور RGB بدقة 96×54، واختير نموذج الحقبة 26 عبر جولات تحقق مغلقة على ثلاث حلبات. أكمل 3 من 3 لفات، وأكمل كل من مرشحي الحقبتين 6 و14 لفتين. على عينات التحقق، كان أكبر فرق عددي بين PyTorch وONNX نحو 0.000000477. النموذج المثبت في اللعبة له SHA-256 مطابق لما في `results/selection.json`.

##### اختبار Ridge في حلقة مغلقة

بُدئت أربع جولات من أوضاع مختلفة على الحلبة المحجوزة وثُبّطت الجولة بعد إكمال دورة، أو أول اصطدام، أو 60 ثانية محاكاة. اعتُبر بلوغ 99.9% من المسافة الدورية دون اصطدام إكمالًا للفة، لأن القرارات تأتي كل 0.1 ثانية.

| مصدر القرار | لفات مكتملة | الجولات التي اصطدمت |
|---|---:|---:|
| CNN من صورة كاميرا المقصورة | 4/4 | 0/4 |
| الخبير الهندسي | 4/4 | 0/4 |
| توجيه صفري وخانق ثابت | 0/4 | 4/4 |
| النموذج نفسه مع حجب الصورة | 0/4 | 4/4 |

كان متوسط الانحراف الجانبي المطلق لقيادة النموذج بين 0.12 و0.17 م بحسب نقطة البداية. يعرض فيديو ONNX الجولة 28، التي أكملها النموذج في 52.8 ثانية محاكاة. تمثل النتائج أربع بدايات في حلبة محجوزة واحدة، وتستخدم البيئة نمط الرسم ومعايرة الكاميرا نفسيهما.

في التقييم من الإطارات المسجلة، بلغ متوسط خطأ التوجيه 0.0215 على المجال [−1، 1]، مقابل 0.1814 لخط أساس أمر التدريب الوسيط. كان خطأ اليسار 0.0438 واليمين 0.0191. بلغ خطأ التسارع 0.1813، وهو قريب من خط الأساس 0.1806. كانت فرملة النموذج **صفرًا في كل إطارات الاختبار المسجلة**، بينما تجاوزت فرملة الخبير 0.05 في 127 إطارًا. يثبت هذا نجاحًا في توجيه السيارة وإكمال اللفات في ظروف الاختبار، ويحدد قصورًا واضحًا في تعلم الفرملة.

##### كيف تحققنا من مصدر القيادة؟

يصدّر التطبيق سجلًا فيه بصمة النموذج، وحالة بدء الاستدلال، وأول إطار RGB، والأوامر وتوقيت تطبيقها. يقرأ اختبار Chromium الإطار من السجل، ويشغّل النموذج في جلسة استدلال منفصلة، ثم يقارن الخرج مع أمر اللعبة ويعيد تشغيل خطوات الفيزياء. عند غياب ONNX يتوقف وضع القيادة. شُغّل ملف HTML المجمّع مباشرة من القرص دون طلبات شبكة.

##### تقدير الحارة والعمق والمنحدرات

- جولة الخبير على Ridge سجّلت 512 تقديرًا بصريًا. بلغ متوسط خطأ الانحراف 0.10 م على المستقيم، و0.39 م في المنعطفات اليسرى، و0.21 م في اليمنى. بلغ خطأ الزاوية 3.22° و15.18° و8.10° على الترتيب. العمود المرجعي يأتي من المحاكي، وهذه الخوارزمية الهندسية مستقلة عن CNN.
- تجربة العمق قارنت تقدير مسافة سطح الطريق بمرجع تقاطع الشعاع مع المجسّمات عبر 6,360 نقطة. غطّى التقدير 99.91% من نقاط الأسفلت المرجعية. كان 2.03% من النقاط المقدرة على مجسّم آخر بحسب المرجع. أحدث خطأ درجتين في ميل الكاميرا خطأً متوسطًا قدره 0.523 م. تستخدم التجربة طريقًا مستويًا ومعايرة معلومة، ومجالها سطح الطريق المرئي.
- تعمل حلبة المنحدرات كتجربة يدوية مستقلة. أظهر اختبار المتصفح ميلًا نحو +14.5% في وضع الصعود و−7.0% في وضع النزول. يربط المحاكي ارتفاع الكاميرا وميلها بسطح الطريق ويضيف أثر الجاذبية على السرعة. نطاق تدريب CNN وتقييمه هو الحلبات المستوية.
- يشمل ملف الدراسة مقارنة تصميمات CNN-LSTM وDAgger وPPO، وبروتوكولًا لقياس الفرملة قبل إضافة أي متحكم آخر. نتائج هذا الإصدار تخص CNN المدرّب بالتقليد.

##### ملفات الأدلة

- [تدقيق البيانات](../results/dataset_audit.json) و[سجل التدريب](../results/training.log).
- [اختيار ONNX](../results/selection.json) و[تقييم Ridge](../results/ridge_closed_loop.json) و[خطأ الأوامر والفرملة](../results/held_out_actions.json).
- [قياسات الحارة](../results/lane_dynamic.csv) و[ملخص الحارة](../results/lane_dynamic.json) و[تجربة العمق](../reports/ROAD_DEPTH.md).

---

<a id="appendix-67"></a>
### م67 · TEMPORAL_RL_AR.md

[المصدر في الفهرس](#m67)

#### دراسة امتدادات الوكيل الزمني والتعلم المعزز

يمثل **CNN بإطار واحد** خط الأساس. هذه الوثيقة تصمم التجارب التالية وتحدد إثبات النجاح قبل تشغيلها. تُسجل نتائج النماذج التي تُدرّب وتُقيّم فعليًا في ملفات التجربة.

##### ما الذي نريد قياس أثره؟

قد تتشابه صورتان مع اختلاف سرعة السيارة أو حركة الانحراف بين اللحظتين. يمكن لتسلسل الصور كشف العلاقة الزمنية بين الحركة والمشهد. وقد يواجه نموذج التقليد أيضًا وضعيات تعافٍ مختلفة عن صور الخبير عندما يصبح مسؤولًا عن قراراته. لذلك تفصل التجارب بين أثر **ذاكرة بصرية قصيرة** وأثر **التدريب على الحالات الناتجة عن السياسة**.

| التجربة | الملاحظة | إشارة التحسين | السؤال |
|---|---|---|---|
| CNN، خط الأساس | إطار واحد | أوامر الخبير | كيف يقود النموذج الحالي؟ |
| CNN مع تكديس إطارات | عدة إطارات سببية | أوامر الخبير نفسها | هل تكفي الحركة الظاهرة بين اللقطات؟ |
| CNN-LSTM | تسلسل سببي | أوامر الخبير نفسها | هل تضيف الذاكرة الزمنية تحسنًا فوق تكديس الإطارات؟ |
| DAgger | إطارات من الجولات التي يقودها النموذج | تسميات الخبير للحالات التي زارها النموذج | هل يتحسن التعافي من الحالات الصعبة؟ |
| PPO مهيّأ بالتقليد | سياسة بصرية مع ملاحظة تناسب التجربة | مكافأة البيئة | هل يزيد التقدم وتقل الاصطدامات بعد التفاعل مع البيئة؟ |

##### CNN-LSTM

1. اختبر نوافذ من 4 و8 إطارات، وعند 10 إطارات في الثانية تغطي نحو 0.3 و0.7 ثانية بين أقدم وآخر لقطة. ترتب الإطارات من الأقدم إلى الحالي، وتُنسب التسمية إلى أمر الخبير عند آخر إطار. كل نافذة داخل جلسة وتقسيم واحد.
2. طبق CNN بأوزان مشتركة على كل إطار، ثم مرر متجهات الخصائص إلى LSTM بالترتيب الزمني. يصدر رأس الإخراج ثلاثة أوامر من الحالة الأخيرة. عند بدء جلسة جديدة، أعد تهيئة الحالة المخفية؛ وعند تجميع دفعات التدريب افصل الحالات المتكررة بين الجلسات.
3. اختبر نموذج تكديس الإطارات بنفس المدخلات الزمنية مرجعًا وسيطًا. اجعل اختلاف حجم الشبكات وزمن الاستدلال ظاهرًا في المقارنة.
4. عند التصدير، اختبر النموذج بسياسة مدخل نافذة ثابتة أو مدخل ومخرج صريحين لحالتي LSTM. استعمل عقد ONNX واحدًا ثابتًا لكل نسخة، وافحص تطابق الأوامر مع Python ومدة الاستدلال قبل تشغيل حلقات التقييم.

تقدم ورقة Hochreiter وSchmidhuber صياغة LSTM لتعلّم الاعتماد الزمني والتعامل مع اضمحلال تدفق خطأ التعلم عبر التسلسل. طول النافذة المناسب للمحاكي سؤال تجريبي مستقل. [Long Short-Term Memory](https://doi.org/10.1162/neco.1997.9.8.1735)

##### المقارنة بين DAgger وPPO

في **DAgger** نجمع بعض المشاهد أثناء قيادة النموذج، ثم نطلب من الخبير وسمها ونضيفها إلى بيانات التدريب. تفصل التجربة بين معلومات خبير التسمية ومدخلات الشبكة عند القيادة. هذه المقارنة تستفيد من وجود خبير هندسي قادر على تسمية وضعيات التصحيح. [Ross وآخرون، 2011](https://proceedings.mlr.press/v15/ross11a.html)

في **PPO** تبدأ السياسة من أوزان التقليد ثم تتفاعل مع المحاكي لتتعلم من مكافأة مرتبطة بالمسار. يصف البحث الأصلي تعلمًا بالتناوب بين توليد عينات بتفاعل السياسة مع البيئة وتحديث المعاملات بهدف بديل. [Schulman وآخرون، 2017](https://arxiv.org/abs/1707.06347)

يمكن تصميم مكافأة أولية على الصورة الآتية، حيث تضبط الأوزان في التحقق:

```text
المكافأة = التقدم الموقّع على المسار
          − عقوبة الاصطدام
          − عقوبة الخروج عن الحارة
          − عقوبة القفز الكبير في أمر التوجيه
```

يُقاس التقدم على طول مركز المسار مع معالجة عبور نقطة الإغلاق. تستخدم البيئة حالة المحاكي لحساب المكافأة. وتظل ملاحظة الوكيل بصرية لكي تكون المقارنة مع التقليد منصفة. تجربة بدء متغيرات التدريب تشمل موضع البداية وتباين المشهد ضمن حلبات التدريب. تُراجع حالة الدوران المتكرر، التحرك بالخلف والتوقف لتحديد أي سلوك يكسب مكافأة بطريقة غير مقصودة.

##### بروتوكول الحكم

- تثبت مسارات الاختبار ومواضع البدء وحالات التقييم المغلق قبل مقارنة النماذج. تُستخدم حلبات وجلسات التحقق لضبط عدد الإطارات والمكافآت واختيار النموذج.
- تكرر كل تجربة تدريب عبر عدة بذور متى كانت الموارد كافية، ثم تقارن تقدّم المسار وإكمال اللفة والاصطدام والخروج عن الحارة. تعرض النتائج حسب الحلبة ونوع المشهد مع عدد الجولات.
- تقاس نعومة التوجيه بتغيّر الأمر بين القرارات المتتالية، وتُسجل التردد الفعلي للقرارات وزمن الاستدلال في المتصفح.
- الفائز في تجربة القيادة هو النموذج الذي يحقق تقدّمًا أفضل أو إكمالًا أكثر للفات ضمن شروط السلامة وزمن الاستدلال المحددة في بروتوكول التجربة. ويمكن لقياس مطابقة الخبير تفسير النتيجة مع القياس المغلق.

---

<a id="appendix-68"></a>
### م68 · ACADEMIC_AR.md

[المصدر في الفهرس](#m68)

#### Masar60 | القيادة الذاتية بالرؤية الحاسوبية في محاكٍ ثلاثي الأبعاد

**تقرير المنهجية والتحضير للمناقشة**

##### سؤال المشروع

إلى أي مدى يتعلّم نموذج صغير قرارات التوجيه والتسارع والفرملة من صور كاميرا داخل السيارة، ثم يطبقها أثناء قيادة حلقة مغلقة داخل المحاكي؟ ونقيس، في تجربة إدراك مستقلة، مدى دقة تقدير موقع السيارة واتجاهها بالنسبة إلى الحارة من صور الكاميرا.

المحاكي يعرض طريقًا وعوائق وسيارة في مشهد ثلاثي الأبعاد، ويحدّث حركة السيارة على مستوى الطريق. الكاميرا أحادية العدسة، وتنتج صورة RGB منظورها من المقصورة. هندسة البيئة تجعل الإشارات البصرية مثل المنظور وتغيّر الأحجام متاحة للنموذج. تقاس حالة الطريق والمسافة داخل إطار المحاكي، وتخص نتائج التقييم حلباته وقواعد فيزيائه.

##### مسار البيانات

1. يحسب **الخبير الهندسي** قرارًا انطلاقًا من موقع السيارة واتجاهها وسرعتها وخط مركز المسار. يحدد نقطة أمامية يتجه نحوها، ويعدّل السرعة حسب الانعطاف. يمكن التحقق من طريقة حسابه في [expert.mjs](../src/expert.mjs).
2. يلتقط المصيّر لقطة RGB من كاميرا المقصورة في حالة المحاكاة الحالية. تُحفظ الصورة وقرار الخبير عند خطوة الفيزياء نفسها، قبل تطبيق القرار. يستمر الأمر 12 خطوة فيزياء، أي 0.1 ثانية عند معدل 120 خطوة في الثانية.
3. صورة التدريب أبعادها **96×54**. يحتوي خرج السياسة على ثلاثة أعداد بترتيب **التوجيه، التسارع، الفرملة**. التوجيه بين −1 و1، والإشارة الموجبة باتجاه اليمين، والتسارع والفرملة بين صفر و1. يسجّل النظام موضع المحاكي واتجاهه وسرعته لتحليل النتائج وإعادة التجربة.
4. خصائص التدريب تأتي من بكسلات RGB وحدها، وتحول إلى أعداد حقيقية في المجال [0، 1]. يتعلم النموذج المطابقة بين الإطار وأمر الخبير بأسلوب **Behavioral Cloning**. يُحدد ملف الاستدلال ONNX تنسيق القنوات والخروج، وينفّذ المتصفح تلك السياسة على صور الكاميرا أثناء جولة جديدة.
5. تستخرج طبقات الالتفاف خصائص الصورة، ويتعلم رأس الإخراج قيمتين داخليتين هما التوجيه والأمر الطولي الموقّع. الجزء الموجب من الأمر الطولي يصبح تسارعًا، والجزء السالب يصبح فرملة بقيمته المطلقة. يضمن هذا الترميز صدور أمر طولي واحد في اللحظة نفسها. تُعكس بعض صور التدريب أفقيًا مع عكس إشارة التوجيه وتغيير طفيف في السطوع.
6. يرتبط كل قرار برقم الجلسة ورقم الخطوة، وتبقى الجلسة كاملة في قسم واحد. تؤخذ الحلبة المحجوزة من هندسة مستقلة. تُعامل النسخة المعكوسة للحلبة بوصفها مشتقة عند تفسير التعميم. الصور المتجاورة من جلسة واحدة مترابطة زمنيًا، ولذلك فإن وحدة التقسيم هي الجلسة أو الحلبة بحسب التجربة.

| المكوّن | ما يستخدمه | ما ينتجه |
|---|---|---|
| الخبير | حالة المحاكي وهندسة الطريق | أوامر الإشراف أثناء جمع البيانات |
| CNN | صورة RGB من المقصورة | توجيه وتسارع وفرملة |
| قياس الحارة | RGB وخطّا الحارة ومعايرة ثابتة | انحراف بالمتر وزاوية بالدرجة |
| مرجع المحاكي | مركز السيارة وهندسة الحارة | انحراف وزاوية مرجعيان لحساب الخطأ |

##### موقع السيارة بالنسبة إلى الحارة

ترصد الخوارزمية الخطين السماويين وتربط نقاطهما بسطح الطريق المستوي باستخدام ارتفاع الكاميرا وميلها ومجال رؤيتها. يلائم المقدّر مراكز الحارة محليًا بخط مستقيم أو منحنى تربيعي. ويستخرج من هذا التقريب الإزاحة الجانبية وزاوية الاتجاه عند موضع السيارة. القيمة الموجبة تدل على اليمين في الحالتين. عندما لا تتوفر نقاط كافية من الخطين، يسجّل المقدّر أن القراءة غير متاحة.

| قياس | تفسير الخطأ |
|---|---|
| الانحراف الجانبي | الفرق بين إزاحة مركز السيارة المقدّرة والإزاحة المرجعية من منتصف الحارة |
| زاوية الاتجاه | أقصر فرق زاوي بين تقدير اتجاه السيارة بالنسبة للحارة والقيمة المرجعية |
| التغطية | نسبة الإطارات التي أعاد فيها المقدّر قراءة صالحة إلى جميع الإطارات المقاسة |

تفسر التغطية سبب اختلاف متوسط الخطأ بين تجربتين. قد يقل المتوسط لأن الخوارزمية امتنعت عن القياس في المنعطفات الصعبة. يظهر المتوسط مع التغطية وتوزيع الخطأ عبر المستقيمات والمنعطفات. تعتمد هندسة الإسقاط على طريق مستوٍ وعلامات مرئية ومعايرة توافق الكاميرا المستخدمة.

##### ماذا نثبت عند التقييم؟

- **مطابقة المعلّم في الاختبار المفتوح.** نحسب خطأ كل أمر على صور جلسات اختبار محجوزة. تعزل هذه التجربة جودة التنبؤ للأطر المسجلة.
- **القيادة في الحلقة المغلقة.** قرار النموذج يغيّر حالة المحاكاة، ثم يلتقط الإطار التالي من الحالة الناتجة. تُقاس المسافة، تقدّم المسار، إكمال اللفة، وخروج المسار أو الاصطدام حسب تعريف كل تجربة. تقارن السياسات من وضعيات بداية وظروف متماثلة.
- **ربط القرار بالنموذج.** نتحقق من أنّ الصورة تمر إلى جلسة ONNX وأنّ قيم خرجها تُطبّق على الفيزياء. تدل الواجهة وسجل الاستدلال على مصدر القرار. يُختبر سلوك التطبيق عند فشل تحميل النموذج أو الاستدلال. ويُقاس تطابق الأوامر بين تشغيل Python والمتصفح على شواهد RGB مشتركة حين يتوفر اختبار المطابقة.
- **توثيق التجربة.** تُقرأ أعداد العينات والجلسات من بيان مجموعة البيانات، وتُقرأ مقاييس النموذج والقيادة المغلقة من ملفات النتائج المنتجة بالتشغيل. عدد اللفات أو نسبة النجاح تُقرأ مع حجم الاختبار وأسماء الحلبات ووضعيات البدء.

تعود أهمية الحلقة المغلقة إلى أن الأمر الذي يخطئ في التوجيه قد ينقل السيارة إلى منظور قلّ ظهوره في صور الخبير. وقدّم Ross وزملاؤه هذه المشكلة باعتبارها أثرًا لاعتماد الملاحظات اللاحقة على قرارات السياسة السابقة. [ورقة DAgger](https://proceedings.mlr.press/v15/ross11a.html)

##### أسئلة للمناقشة

**ماذا يرى النموذج فعليًا؟**
يرى إطار RGB من الكاميرا داخل السيارة. تسجل المحاكاة الموقع والسرعة والمرجع الهندسي لأغراض التسجيل والتقييم، ويستخدمها الخبير لتوليد تسمية القرار. تتلقى شبكة القيادة مصفوفة الصورة فقط.

**كيف يمكن توقع التسارع والفرملة من صورة واحدة؟**
قد ترتبط قرارات التسارع والفرملة بالمنعطفات وقرب العوائق، فتتعلم الشبكة هذه القرائن البصرية. قد تبدو الصورة الحالية متشابهة عند سرعتين مختلفتين، ولذلك تبقى جودة التحكم الطولي مسألة اختبار. يقارن مسار البحث الزمني بين إطار واحد وعدة إطارات سببية.

**لماذا يمكن تدريب الشبكة على قرارات خبير يعرف هندسة الحلبة؟**
المعلّم يوفّر المثال المطلوب. تستعمل الشبكة الأنماط المرئية لتعلّم الارتباط بين المشهد وهذا المثال. جودة هذا الارتباط تُختبر في جولات يتخذ النموذج فيها قراراته تباعًا.

**كيف نثبت أن البرنامج يقود بالنموذج؟**
نعرض وضع المصدر وعدد الاستدلالات وأوامر الشبكة، ونربط كل أمر بالخطوة التي طُبق فيها. ثم نتحقق من توقف القيادة الآلية عند تعطيل النموذج. المسار الواصل من صورة الكاميرا إلى خرج ONNX ثم إلى التحريك قابل للتتبع في المصدر.

**هل خطأ التوجيه القليل يعني إنهاء اللفة؟**
إنه يصف تطابق النموذج مع الخبير على الإطارات المسجلة. نقيس إنهاء اللفة بتشغيل النموذج في حلقة تتحول فيها كل نتيجة استدلال إلى حركة تغيّر الصورة التالية.

**هل الإحداثيات التي تراها على الشاشة موقع عالمي للسيارة؟**
القياس البصري الحالي يصف موقع السيارة داخل الحارة بالانحراف والزاوية. الموضع العالمي في المحاكي له نظام إحداثيات منفصل ويستخدم لبناء مرجع التقييم.

**لماذا تضيف تجربة العمق؟**
توضح كيف يتحول موضع بكسل من الكاميرا إلى مسافة عند معرفة مستوى الطريق. يُقارن التقدير بمرجع هندسة المشهد. نطاق القياس تحدده البكسلات الصالحة والافتراضات الهندسية الموثقة في تجربة العمق.

**أين تقف ادعاءات المشروع؟**
يقيّم البروتوكول القيادة داخل المحاكي. تؤثر هندسة الحلبة، ظهور الحدود، وتوزيع الحالات في صحة القياسات. الحلبات الجديدة داخل المحاكي تختبر التعميم ضمن هذا العالم. يحتاج تشغيل منظومة مركبة حقيقية إلى منظومة قياس وفيزياء وحساسات واختبارات مختلفة.

##### خلفية مختصرة

يوضح عمل Bojarski وزملائه تطبيقًا سابقًا لتعلم التوجيه مباشرةً من صور أمامية وإشارات سائق. يستخدم Masar60 إشارات تسمية من خبير هندسي ويخرج ثلاث قيم تحكم، وله بروتوكول تقييم خاص بالمحاكي. [End to End Learning for Self-Driving Cars](https://arxiv.org/abs/1604.07316)

تتضمن [دراسة امتدادات CNN-LSTM والتعلم المعزز](TEMPORAL_RL_AR.md) الفرضيات، مقاييس المقارنة، وكيفية حماية مجموعة الاختبار.

---

<a id="appendix-69"></a>
### م69 · ROAD_DEPTH.md

[المصدر في الفهرس](#m69)

#### تقدير المسافة إلى سطح الطريق

يتضمن `Masar60_RoadDepth.html` أربع وضعيات لكاميرا المقصورة ويعرض بجوار اللقطة اللونية خريطة المسافة المقدّرة ومرجع الهندسة على شبكة أشعة. الملف المبني يعمل عبر `file://` في متصفح يدعم WebGL 2.

يختار خط الأساس بكسلات تشبه لون الأسفلت في صورة RGB. يحوّل مركز كل بكسل إلى شعاع باستخدام مجال الرؤية الرأسي ومركز الصورة، ويدوّر اتجاه الشعاع بميل الكاميرا. يحسب نقطة التقاطع مع مستوى الطريق عند ارتفاع معروف. **المسافة المعروضة هي طول الشعاع من العدسة إلى التقاطع**. تتوفر قيمة للمجال من متر إلى 35 م، وتبقى الخانات غير المدعومة داكنة.

إذا كان إحداثيا مركز البكسل المقاسان من مركز الصورة والمقيسان بالبعد البؤري هما `u` و`v` بحيث الموجب في `v` للأعلى، وميل الكاميرا للأسفل هو `p`، وارتفاع العدسة فوق سطح الطريق هو `h`، فالمسافة هي:

```text
range = h * sqrt(u*u + v*v + 1) / (sin(p) - v*cos(p))
```

يقيّم مرجع مستقل أول تقاطع لكل شعاع مختبر مع مجسّمات الحلبة الفعلية في Three.js. تُستخدم مادة أول سطح اصطدم به الشعاع لتحديد دعم الأسفلت الحقيقي. مرجع الهندسة متاح للتقييم وحده.

| مقياس الوضعيات الأربع | النتيجة |
|---|---:|
| أشعة مختبرة | 6,360 |
| نقاط الأسفلت التي شملها التقدير | 3,232 من 3,235، أي 99.91% |
| نقاط مقدّرة خارج الأسفلت | 67 من 3,299، أي 2.03% |
| متوسط خطأ المسافة في نقاط الأسفلت المشتركة | 8.39×10⁻⁸ م |
| متوسط الخطأ عند زيادة ميل المعايرة درجتين | 0.523 م |

التوافق العددي الدقيق متوقع عند استخدام مستوى أسفلت المحاكي ومعايرة الكاميرا الصحيحة. تقيس التجربة توافق الهندسة ونجاح قناع اللون في أربع وضعيات للحلبة المستوية. يكشف اختبار الميل حساسية الطريقة لمعايرة الكاميرا. تتطلب المنحدرات نموذجًا لسطح محلي متغير، وتتطلب مسافات الأجسام المرتفعة استدلالًا إضافيًا. تُستخدم هذه الصفحة لتشخيص الرؤية ولا تدخل نتائجها في قرارات نموذج القيادة.

##### إعادة التشغيل

```sh
node --test test/depth-vision.test.mjs
node tools/build-depth.mjs
node tools/evaluate-depth.mjs
```

يمكن تحديد Chromium موجود عبر متغير بيئة `CHROMIUM_BINARY`. يرفض الاختبار طلبات الشبكة ويكتب `reports/road_depth_metrics.json`.

---

<a id="appendix-71"></a>
### م71 · README.md

[المصدر في الفهرس](#m71)

#### تدريب نموذج القيادة من صور المقصورة

يشغّل البرنامج PyTorch على CPU ويحفظ نموذج ONNX مستقلًا يستخدم صورة RGB واحدة بدقة 96×54. يتدرّب على الأمر المتزامن من الخبير. يطبّق قلبًا أفقيًا لصور التدريب مع عكس إشارة التوجيه وتغييرًا محدودًا في شدة الإضاءة. تبقى مجموعتا التحقق والاختبار بالصورة التي رُصدت في المحاكي. يراقب المدرب عدم تداخل معرّفات الجلسات بين المجموعات التي يقرأها.

##### إعادة التنفيذ

نفّذ من جذر المصدر. يمكن تنفيذ الأوامر داخل بيئة Colab بعد ربط Drive وجعل مجلد المصدر هو مجلد العمل. استخدم كامل مجموعة NPZ المرفقة مع نتائج الإصدار أو أنشئها من بيئة المحاكاة بأداة الجمع.

```bash
python -m pip install -r training/requirements.txt
python training/train_bc.py --dataset /path/to/dataset --output models --candidates /path/to/candidates
```

يولد المدرب نماذج في الحقب 6 و14 و26 إذا مرّرت مجلد المرشحين. يحفظ كذلك أفضل نموذج على مجموعة التحقق بحسب خطأ التوجيه مضافًا إليه 0.28 من مجموع خطأَي الخانق والفرملة. يُستخدم الاختبار بقيادة مغلقة على سيناريوهات التحقق لتثبيت المرشح النهائي قبل فتح المجموعة المستقلة. سجّل بصمة SHA-256 للمرشح المعتمد، ثم احسب خطأ التنبؤ على الاختبار فقط بعد تثبيته.

```bash
python training/evaluate_held_out.py --dataset /path/to/dataset \
  --model models/masar60_bc.onnx --expected-model-sha256 <frozen-model-sha256>
```

يتضمن تقرير التقييم الآن مؤشرات أحداث الفرملة عند العتبة 0.05: عدد الإطارات المرجعية والمتوقعة، true/false positives وnegatives، وprecision وrecall وF1، إضافة إلى MAE/RMSE. تُحسب المؤشرات إجمالًا ولكل جلسة ضمن `by_session`، بحيث لا يخفي المتوسط الكلي عدم كشف الفرملة. إذا لم يتنبأ النموذج بأي فرملة، يكون precision غير معرّف (`null`) وrecall صفرًا عندما توجد حالات فرملة مرجعية.

يمكن تشغيل اختبارات هذه المقاييس دون إعادة تدريب النموذج بعد تثبيت NumPy واعتماديات التدريب:

```bash
npm run test:training
```

هذه الاختبارات تستخدم أمثلة صغيرة ثابتة للتحقق من الحسابات فقط، ولا تمثل تقييمًا جديدًا لأداء النموذج على مجموعة البيانات.

##### عقد الاستدلال

- الإدخال `rgb` مصفوفة Float32 بالشكل `[1,3,54,96]` وترتيب القنوات RGB. القيم بايتات الكاميرا مقسومة على 255.
- الإخراج `action` مصفوفة Float32 بالشكل `[1,3]` مرتبة `[steer, throttle, brake]`. التوجيه بين −1 و1، والخانق والفرملة بين 0 و1.
- يستخدم النموذج معامل دفع موقّعًا واحدًا. الجزء الموجب يولّد الخانق والجزء السالب يولّد الفرملة، لذلك لا يصدر الأمران معًا.
- تتحقق الأداة من سلامة ONNX opset 17 ومن تطابق المخرجات مع PyTorch على أمثلة التحقق. يبقى خطأ تنبؤ الأمر في وضع الإعادة منفصلًا عن قياس القيادة المغلقة كإكمال اللفات أو الاصطدامات.

الصورة المفردة تصلح كتجربة أساس؛ تقدير السرعة أو تسارع المركبة من إطار واحد محدود. يمكن لتجربة لاحقة مقارنة CNN-LSTM أو نوافذ صور قصيرة على مقاييس ثابتة. عند دراسة التعلم المعزز، يجب إعادة استخدام حالات الاختبار المثبتة وقياس المسافة حتى الاصطدام ومعدل إتمام اللفات، ومقارنة أي زيادة في sample complexity مع خط أساس التقليد.

---

<a id="appendix-72"></a>
### م72 · PROGRESS.md

[المصدر في الفهرس](#m72)

#### سجل التنفيذ والاستئناف

##### 29 نوفمبر 2026 | المرحلة الأولى

- تمت مراجعة 36 ملفًا ومجلدين في الإصدار السابق. يسجل `LEGACY_AUDIT.md` محتوى الملفات وحدود التحقق وإعادة تشغيل تقييم Masar60 السابق.
- بُنيت محاكاة حلبة مستقلة باستخدام Three.js 0.180.0 وWebGL 2. وُلدت عناصر الحلبة والسيارة والبيئة هندسيًا. هذه النسخة تعمل على مسار واحد ثابت وبعوائق ثابتة، مع حركة أرضية ثنائية المحور داخل مشهد 3D.
- طُبقت فيزياء حتمية بتردد 120 Hz، مع التسارع والتوجيه والفرملة والرجوع، وحواجز حافة الطريق والاصطدام بالعوائق، وإحصاء اللفات وإعادة البداية. يستخدم التصادم غلافًا هندسيًا محافظًا للسيارة، وتبعد القضبان المعدنية المرئية 0.42 م خارج خط حافة التصادم.
- يفصل التطبيق التحكم والرسم عن حالة المحاكاة. يستقبل مسار التقاط RGB نسخة حالة المحاكاة ويعيد الإطار من الكاميرا الأمامية حتى عند عرض كاميرا المطاردة. إعادة العرض مصورة في هدف رسم 160×90، وترتيب البكسلات صفوف من الأعلى. لوحة الإحصاءات ترسمها واجهة HTML خارج المشهد.
- جُمعت الأصول والمصادر في HTML مستقل، واختُبر مباشرة بفتح ملف محلي مع حجب الطلبات الخارجية.
- جرت مراجعة مستقلة لفحص الإصدار السابق، وواجهة الفيزياء مع الرسم، وتطابق بكسلات الكاميرا في Chromium عند تبديل زاوية العرض.

##### الاختبارات والأخطاء

| الاختبار أو العارض | النتيجة |
|---|---|
| اختبارات الفيزياء في Node.js | 7 حالات ناجحة تشمل التوجيه، والتكرار الحتمي، والفرملة والرجوع، وتصادم الحافة والعائق، وإكمال لفة وإعادة الضبط. |
| Chromium في بيئة الاختبار | غاب الملف التنفيذي وراء مسار Chromium المثبت، وتعذر تنزيل Playwright من مزوده. نجح تشغيل Chromium 158 من حزمة npm مع SwiftShader. |
| قراءة العمق أثناء الرسم | ظهرت الأرض بلون رملي فوق الأسفلت في الكاميرا الأولية. انخفض سطح الأرض 0.20 م وفُصلت هندسة الأكتاف عن سطح الأسفلت. أُعيد اختبار الكاميرا على الرسم المصحح. |
| اختبارات المتصفح | 3 حالات ناجحة في Chromium 158. غطت WebGL 2 والتشغيل دون اتصال، وتطابق سطح الأسفلت في اللقطة والعرض، وثبات بكسلات الكاميرا عند تبديل العرض، وحفظ PNG بدقة 160×90، والتسارع والاصطدام وإعادة البداية، والتسارع باللمس دون تجاوز عرض شاشة 390 بكسل. |
| حفظ المصدر عبر Git | حُفظ تاريخ المرحلة في حزمة Git قابلة للاستعادة. بحث حساب المشروع في GitHub لم يُظهر مستودعًا مطابقًا، وطلبت صفحة إنشاء المستودع تسجيل الدخول. نشر GitHub معلّق. |

##### بداية المرحلة التالية

1. اقرأ `README.md` لتثبيت واجهة التنسيق ووحدات القياس. استعد مستودع Git من الحزمة بواسطة `git clone phase1.git.bundle Masar60_V2`، أو استعمل ملفات المصدر المرفقة مباشرة.
2. أضف الخبير إلى وحدة مستقلة تقرأ حالة الطريق وتحسب التوجيه والسرعة المستهدفة، واختبر إكماله لفات متعددة مع اختلاف البذور ومواضع البدء. المسار الواحد الحالي يكفي للتحقق الهندسي من الواجهة.
3. صمّم جلسات توليد قابلة للاستئناف، وولّد إطارات فعلية من `captureFront` قبل تطبيق القرار الذي يسمّيها. اربط الصورة والقرار بالخطوة نفسها، وسجّل وضع البداية والبذرة ومعلمات الكاميرا ونسخة الكود. افصل الجلسات أو المسارات كاملةً قبل التدريب.
4. خصص جلسات مغلقة غير مستخدمة في التدريب، وسجّل اللفات والاصطدامات والخروج عن المسار ومصدر كل قرار. تحقّق لاحقًا من تشغيل ONNX بإيقاف الاستدلال والتأكد من توقف التحكم الذاتي دون انتقال صامت إلى الخبير.
5. عمق المحرك المرجعي وتقدير العمق، وCNN-LSTM وReinforcement Learning، مراحل بعد خط أساس CNN وتقييمه. تبقى سجلات هذا الإصدار لمرحلة المحاكاة اليدوية، ويبدأ تسجيل نتائج التدريب بعد تنفيذ تجاربه فعليًا.

##### عناوين الحفظ

- ملف التشغيل `Masar60_3D.html`.
- حزمة المرحلة `V2_3D_Computer_Vision.zip` وتشمل المصدر وسجل التقدم وفحص النسخة القديمة ونسخة Git.

##### تقدير وضع السيارة من كاميرا المقصورة

- ثبتت الكاميرا على المحور الطولي داخل المقصورة، عند ارتفاع 1.01 م وعلى بُعد 0.36 م إلى الأمام من مركز السيارة، وبميل 0.155 راديان إلى أسفل. دقة القراءة 320×180، ومجال الرؤية الرأسي 58°. تشترك المعاينة وقراءة RGB في وضع الكاميرا.
- أضيف خطان سماويان يرسمان الحارة التجريبية بعرض 3.6 م، ويظل المسار الأوسع متاحًا للقيادة اليدوية. تبحث الخوارزمية في RGB عن الخطين، وتسقط نقاطهما على سطح الطريق المستوي بمعايرة الكاميرا، ثم تلائم منتصف الحارة بخط مستقيم أو منحنى تربيعي محلي. تنتج انحرافًا بالمتر وزاوية بالدرجة، وتعرض عدم توفر القياس عندما تقل المشاهدات الصالحة.
- يعرض التطبيق قياس الرؤية ومرجع هندسة الحلبة في عمودين. لا يتلقى المقدّر إحداثيات السيارة أو خريطة الطريق. الإشارة الموجبة تشير إلى اليمين.
- اللوحة تعرض زري اختبار لوضع السيارة على جانبي الحارة بانحراف مرجعي 0.65 م وزاوية 7 درجات. يمكن تكرار التجربة أو القيادة يدويًا. المحاكي التجريبي يعتمد على علامات ملوّنة وأرض مستوية. قرب المنعطفات والانسدادات أو عند الخروج عن الحارة تصبح القراءة أقل موثوقية. لا تمثل اختبارات الوضعيات الثابتة تقييمًا لقيادة ذاتية.
- نجحت 12 حالة اختبار آلي، منها 4 في Chromium. في وضع المستقيم المركزي تطابق تقدير الكاميرا والمرجع ضمن دقة العرض. في وضعي الإزاحة يمينًا ويسارًا قرأت الكاميرا ±0.63 م و±7.2° مقابل مرجع ±0.65 م و±7.0°. هذه نتائج الحالات المعروضة بالزرين.

##### إصدار V3 — تشغيل CNN في اللعبة

- جُمعت 6,522 لقطة من 31 جلسة، ودُقّقت اللقطات والأوامر مقابل التسجيلات الخام. بقيت Ridge حلبة اختبار مستقلة، واختير النموذج بالتحقق المغلق على الحلبات الثلاث الأخرى.
- اكتمل تدريب Behavioral Cloning على CPU وتصدير ONNX وتثبيت المرشح من الحقبة 26، ثم اختُبر في أربع جولات مستقلة على Ridge. يدعم ملف HTML التشغيل المستقل، ويصدر سجلًا يربط صورة المقصورة بمخرجات ONNX والأوامر المطبّقة.
- أثناء اختبار سجل القيادة تبيّن أن وقت بدء النموذج قد يأتي بعد خطوات يدوية خاملة. أضيفت حالة بداية الاستدلال ورقم الخطوة إلى السجل، وأُعيد اختبار مطابقة أوامر ONNX وإعادة خطوات الفيزياء.
- تبيّن من الإطارات المسجلة أن النموذج يتجاهل الفرملة فعليًا على Ridge، وأن خطأ التوجيه الأيسر أعلى من الأيمن. راجع `docs/RESULTS_AR.md` لتفسير النتائج ومقاييس الاختبار. الدراسة الزمنية وخطة تحسين الفرملة في `docs/TEMPORAL_RL_AR.md`.
- أضيف تشخيص منفصل لعمق الأسفلت وحلبة يدوية تجريبية بالصعود والنزول. يتناول نموذج التقليد الحلبات المستوية المستخدمة في الدراسة. احتُفظ بتاريخ Git في حزمة المصدر؛ خطوة النشر على GitHub تحتاج مستودعًا متاحًا وحسابًا مسجل الدخول.

---

<a id="appendix-73"></a>
### م73 · LEGACY_AUDIT.md

[المصدر في الفهرس](#m73)

#### فحص إصدار Masar60 ومشروع Udacity

فُحص [مجلد المشروع](https://drive.google.com/drive/folders/1ShSatel5HOMnxEJsjIY9ZHbKikPo5Vws?usp=sharing) للقراءة فقط. أحصى الفحص 38 عنصرًا، منها 36 ملفًا ومجلدان فرعيان. فُتحت الأكواد والدفاتر والسجلات وحزم المصدر. تحققت سلامة حاويات ZIP وPTH، وطابقت نسخة Masar60 داخل الحزمة ملف HTML المنفصل. رُصد ملفا Google Vids في قائمة المجلد، وفُحص فيديو MP4 المرفق. لم يُعد تنفيذ دفاتر التدريب أو تشغيل محاكي Udacity في هذا الفحص.

| النوع | نطاق التحقق |
|---|---|
| المصدر والدفاتر والسجلات | قراءة المصدر والسجلات، وتحليل ملفات JSON للدفاتر الستة ومراجعة وظائف الخلايا والمخرجات المحفوظة. |
| الأوزان والبيانات والحزم | فحص سلامة الأرشيفات وحصر محتوياتها. أُعيد تشغيل الأوزان المضمّنة في Masar60 أثناء التقييم. نتائج استدلال أوزان Udacity مأخوذة من سجلات المشروع السابقة. |
| مواد العرض | تحقّق من بنية ملفات PNG، واستخراج نص التقرير والشرائح بصيغة PDF، والتحقق من شرائح PPTX السبع، وفك ترميز الفيديوهين MP4 كاملين. اقتصر فحص النسختين الأصليتين بصيغة Google Vids على البيانات الوصفية. |

##### كيف تقود كل نسخة

- **Masar60.** ترسم اللعبة عبر Canvas 2D. يولّد `Road.observe` مدخلًا من 18 قيمة تشمل الحارة الحالية وأقنعة العوائق في ثلاث حارات خلال خمس خطوات. تعالج القيم شبكة MLP بطبقتين مخفيتين من 64 ثم 48 وحدة، وثلاثة مخرجات لتحديد يسار أو استمرار أو يمين. يستعمل `Road.infer` الأوزان المضمّنة في المسار الذاتي ويمنع اختيارات الخروج عن الحارات. يستعمل `generate.js` الخبير لتوليد قرارات التدريب. غياب صور RGB من المدخل يفسر الحاجة إلى تدريب نموذج جديد على كاميرا V2.
- **Udacity.** خط بصري مستقل يستعمل PilotNet للتوجيه من صور الطريق. يستقبل التشغيل الحي الصورة من المحاكي، ويحسب الخانق بقواعد برمجية تعتمد على التوجيه والسرعة. يتضمن المشروع أيضًا نماذج التدفق البصري وCNN-GRU. توثق السجلات مخاطر تداخل الإطارات أو النوافذ في التقسيمات التاريخية، وتعرض محاولة تقييم بتقسيم زمني. لم تُقَس لفة كاملة في الاختبارات المحفوظة.

تحققتُ من ارتباط كل صف CSV بصورة JPEG بدقة 320×160 في تسجيلات Udacity المجمعة. سجلت الجولات 41 و51 و118 صورة، منها على الترتيب 38 و47 و107 صور مختلفة حسب البصمة داخل كل جولة. يعرّف بيان الحزمة التسميات كأوامر PilotNet والخانق المرسلة بعد رؤية الصورة. هذه بيانات أداء وكيل Udacity، والمصدر المقترح لتسميات V2 هو خبير يجمع صور كاميرا البيئة الجديدة وأوامرها في الجلسة نفسها.

##### إعادة تشغيل تحقق Masar60

أعطى `node evaluate.js` فعليًا 141 من 200 جولة بلا اصطدام لكل من النموذج والخبير، بمتوسط 0.355 اصطدام للجولة. حقق تثبيت الحارة الوسطى صفرًا من 200 جولة سليمة. نجح `node smoke_ui.js` في اختبار 60 خطوة والوضع اليدوي وإعادة البداية بتحكم محاكى. هذه قياسات للإصدار الثنائي الأبعاد.

##### محتويات حزمة Masar60

| الملف | الوظيفة |
|---|---|
| `Masar60.html` | نسخة HTML واحدة تتضمن المحرك والأوزان لفتحها مباشرة في المتصفح. |
| `README.md` | بنية اللعبة وخطوات إعادة الإنتاج ومقاييسها. |
| `engine.js` | مسار حتمي بالبذرة، بناء المدخلات، خبير، انتقال خطوة واستدلال الأوزان. |
| `template.html` | هيكل واجهة اللعبة وعناصر التحكم والرسم. |
| `generate.js` | توليد عينات من بذور منفصلة وتسميتها بقرارات الخبير. |
| `train.py` | تدريب MLP وتصدير الأوزان والنتائج. |
| `evaluate.js` | مقارنة أداء النموذج والخبير والحارة الوسطى والتخطيط الكامل. |
| `build.js` | تجميع المحرك والأوزان مع قالب HTML. |
| `smoke_ui.js` | فحص مسارات التحكم في واجهة بمحاكاة عناصر المتصفح. |
| `weights.json` و`lane_policy.pth` | الأوزان لتشغيل JavaScript أو استخدام PyTorch. |
| `training_metrics.json` و`game_metrics.json` | مقاييس تعلم القرارات وسجل اللعب المغلق. |

##### ملفات جذر المشروع

| الملف | الوظيفة |
|---|---|
| `TASKS.md` | مهام الاستكمال وإصدار التسليم الأكاديمي. |
| `EXPERIMENT_LOG.md` | سجل التدقيق وإعادة العرض والتجارب المغلقة السابقة. |
| `PROJECT_STATUS.md` | حالة التدريب والاختبارات ومخاطر تسرب البيانات ومخرجات التسليم. |
| `Academic_Submission_2026-11-29` | مجلد اللعبة المستقلة وحزمة التقرير والعرض والفيديو. |
| `drive_simulator_headless.py` | خادم Socket.IO لفك إطار الكاميرا واستدلال PilotNet وحساب الخانق بقواعد سرعة وتوجيه. |
| `replay_smoke_2026-11-29.json` | مقاييس فحص استدلال قصير محفوظ من العمل السابق. |
| `replay_udacity_2026-11-29.json` | مقاييس إعادة العرض على بيانات Udacity الأصلية، وتشمل أمثلة سابقة من نطاق التدريب. |
| `AGENTS.md` | تعليمات المحافظة على الأوزان الأصلية والتقييم وفصل الجولات. |
| `evaluate_replay.py` | يقارن استدلال النماذج على نفس إطارات الجولات المسجلة مع مرجع التوجيه الصفري. |
| `00_Data_Validation_and_Preparation_Colab.ipynb` | يتحقق من سجلات القيادة والصور ويجهز البيانات. |
| `Collected_Data` | مجلد تسجيلات القيادة السابقة. |
| `4_Publish_Project_to_GitHub.ipynb` | دفتر محاولة نشر قديمة. تتضمن مخرجاته خطأ فقدان README وخلية نشر غير منفذة. |
| `2_Udacity_Autonomous_Drive_and_HUD_With_Video_Generator.ipynb` | يشغّل استدلال PilotNet على إطارات مسجلة ويولّد فيديو HUD. |
| `autonomous_hud_demo.mp4` | عرض HUD مسجّل، 450 إطارًا خلال 22.5 ثانية. |
| `drive_windows_live.py` | يستقبل إطار المحاكي، يقصه ويحوله إلى YUV بدقة 200×66 ويستدل PilotNet مع Grad-CAM وعرض التدفق. يحسب الخانق بقاعدة مبرمجة. |
| `README.md` | مقدمة بنية المشروع البصري وتشغيل دفاتر Udacity. |
| `Academic_Report_Autonomous_Driving_Behavioral_Cloning_CV` | وثيقة التقرير الأكاديمي الأصلي لخط القيادة البصري. |
| `3_SpatioTemporal_CNN_GRU_and_OpticalFlow_Ablation.ipynb` | يقارن CNN-GRU ودمج التدفق البصري. |
| `ablation_study_comparison.png` | رسم مقارنة تجارب النماذج. |
| `model_spatio_temporal_gru.pth` | أوزان CNN-GRU. |
| `model_optical_flow_fusion.pth` | أوزان CNN مع دمج التدفق البصري. |
| `2_Udacity_Autonomous_Drive_and_HUD.ipynb` | دفتر الاستدلال والعرض المسجل. |
| `1_Udacity_Colab_Training_GradCAM.ipynb` | تدريب PilotNet وتقارير التحقق وGrad-CAM. |
| `academic_evaluation_gradcam.png` | لوحة تقييم بصري وخرائط Grad-CAM. |
| `learning_curve.png` | منحنى سجل التدريب السابق. |
| `model_best.pth` | أوزان PilotNet المرجعية. |
| `steering_distribution.png` | توزيع أوامر التوجيه. |

##### مجلد التسليم الأكاديمي

| الملف | الوظيفة |
|---|---|
| `closed_loop_demo` | ملف Google Vids؛ يوجد اسمان متطابقان بمعرّفين مستقلين. تتضمن الحزمة الفيديو المقابل بصيغة MP4. |
| `closed_loop_demo` | ملف Google Vids؛ يوجد اسمان متطابقان بمعرّفين مستقلين. تتضمن الحزمة الفيديو المقابل بصيغة MP4. |
| `Masar60.html` | اللعبة النهائية ذات Canvas 2D مع تضمين الأوزان. |
| `Masar60_Project.zip` | حزمة كاملة للعبة، تضم المصدر والمدرب والأوزان والمقاييس. |
| `Udacity_Computer_Vision_Submission.zip` | تقرير وشرائح وأدلة القيادة المغلقة وأصول التدريب السابقة مع بصمات الملفات. |
| `Academic_Report_AR.pdf` | التقرير الأكاديمي العربي، 17 صفحة. |
| `Project_Presentation_AR.pdf` | شرائح العرض العربي PDF، 7 صفحات. |
| `Project_Presentation_AR.pptx` | نسخة الشرائح القابلة للتحرير. |
| `closed_loop_demo.mp4` | عرض تجربة القيادة المغلقة في Udacity، 401 إطارًا خلال 26.73 ثانية. |

##### مجلد البيانات المسجلة

| الملف | الوظيفة |
|---|---|
| `Udacity_Agent_Rollouts_2026-11-29.zip` | ثلاث جلسات من وكيل PilotNet على مسارين، مع الصور الأمامية وسجلات CSV. |
| `UPLOAD_DATA_HERE.md` | تعليمات حفظ الصور وسجل القيادة في المجلد. |

---

<a id="appendix-74"></a>
### م74 · README.md

[المصدر في الفهرس](#m74)

#### Masar60 | محاكي القيادة الذاتية ثلاثي الأبعاد — V3

مشروع محاكاة قيادة ثلاثي الأبعاد باستخدام Three.js، يتضمن قيادة يدوية، قراءة RGB من كاميرا المقصورة، نموذج قيادة ONNX، وتجارب مستقلة لتقدير الحارة والعمق والارتفاع. يصف هذا الدليل ملفات V3 الموجودة في الحزمة؛ نتائج النموذج وحدودها موثقة في [تقرير النتائج](docs/RESULTS_AR.md).

##### التشغيل السريع

###### تشغيل العرض الجاهز

افتح `Demos/Masar60_V3_Autonomous_Improved.html` في Chrome أو Edge مع دعم WebGL 2. هذه النسخة مجمّعة وتتضمن موارد التشغيل والنموذج اللازمين للعرض دون تثبيت اعتماديات Node.js. أُبقيت نسخة العرض السابقة باسمها الأصلي. استخدم **داخل السيارة** أو **مطاردة** لتغيير زاوية المشاهدة، واختر **شغّل ONNX** لتفعيل القيادة من صورة الكاميرا.

###### تشغيل المصدر أو بناء نسخة جديدة

يتطلب المصدر Node.js. من جذر المشروع:

```bash
npm ci
npm run build
```

ينتج الملف `dist/Masar60_3D.html`. يمكن فتح ملف التوزيع مباشرة، أو تقديمه عبر خادم محلي:

```bash
python -m http.server 8000 --directory dist
```

ثم افتح `http://127.0.0.1:8000`. صفحة المصدر `index.html` غير مجمعة؛ شغّل خادم الملفات من جذر المشروع بعد `npm ci` بدل فتحها مباشرة من `file://`، كي تعمل وحدات ES والموارد المحلية كما ينبغي.

##### التحكم

| المفتاح | الوظيفة |
|---|---|
| W أو ↑ | تسارع |
| S أو ↓ | فرملة، ثم رجوع عند التوقف |
| A وD أو ← و→ | توجيه يسار ويمين |
| R | إعادة السيارة والعدادات إلى البداية |

توفر الواجهة أزرار لمس للشاشات الصغيرة. تسجل لوحة الكاميرا صورة RGB من منظور المقصورة، ويمكن حفظ سجل استدلال ONNX بصيغة JSON لإعادة التحقق.

##### البناء والاختبارات

```bash
npm ci
npm test                    # اختبارات Node.js للوحدات والفيزياء والرؤية
npm run build               # بناء محاكي القيادة الرئيسي
npm run build:hills         # بناء تجربة الارتفاع
npx playwright install chromium
npm run test:browser        # WebGL، الارتفاع، وONNX عند وجود النموذج
npm run test:all            # جميع اختبارات Node.js والمتصفح
```

يُنتج البناء الرئيسي `dist/Masar60_3D.html`، وتنتج تجربة الارتفاع `dist/Masar60_3D_Hills.html`. يمكن ضبط `CHROMIUM_BINARY` لاستخدام Chromium مثبت مسبقًا، أو `MASAR_TEST_URL` لاختبار عنوان نسخة التوزيع/خادم المصدر وفق سكربت الاختبار. لا تعتمد اختبارات الوحدة على شبكة خارجية؛ اختبارات المتصفح تحتاج Chromium مع WebGL أو SwiftShader.

لاختبار حسابات مقاييس الفرملة في Python (يتطلب NumPy من متطلبات التدريب):

```bash
python -m pip install -r training/requirements.txt
npm run test:training
```

##### بنية المشروع

| المسار | المسؤولية |
|---|---|
| `src/simulation.mjs` | حركة السيارة، المسارات، التصادمات، المسافة واللفات. |
| `src/renderer.mjs` | مشهد Three.js وكاميرات العرض ولقطات RGB من WebGL. |
| `src/model-driver.mjs` | تجهيز RGB وتشغيل ملف ONNX داخل المتصفح. |
| `src/lane-vision.mjs` | تقدير الحارة من علامات الصورة الأمامية. |
| `src/elevation.mjs` و`src/elevation-scene.mjs` | تجربة الارتفاع وربط الميل بتأثير الجاذبية. |
| `src/app.mjs` | ربط الواجهة والرسم والمحاكاة والتحكم والنموذج. |
| `models/masar60_bc.onnx` | نموذج السياسة المختارة لـV3. |
| `training/` و`tools/` | التدريب والتقييم وجمع/تدقيق البيانات والبناء. |
| `test/` | اختبارات الوحدة والعمق والمتصفح والنموذج. |
| `Demos/` | ملفات HTML الجاهزة للعرض وتقارير الفيديو. |
| `docs/RESULTS_AR.md` | النتائج المسجلة ونطاق التجربة والقيود. |

##### تقييم النموذج وإعادة الإنتاج

يقبل `src/model-driver.mjs` صورة RGB بحجم 96×54، ويحوّلها إلى `float32` بالشكل `[1,3,54,96]` مع القيم في `[0,1]`. يخرج النموذج الأوامر بالترتيب `[steer, throttle, brake]`، ويقيد التطبيق التوجيه إلى `[−1,1]` والخانق والفرملة إلى `[0,1]`. يتوفر دفتر Colab `Masar60_V3_ONNX_Test_Colab.ipynb` لاختبار الاستدلال من خارج المتصفح ومطابقة أمر مسجل من المحاكي.

الملفات الخام `train.npz` و`val.npz` و`test.npz` ليست جزءًا من حزمة المصدر الحالية. لذلك لا يمكن إعادة التدريب أو إعادة حساب نتائج الاختبار المحجوز من هذه الحزمة وحدها؛ استخدم نسخة البيانات المطابقة لبصمات التقارير، ولا تخلط أقسام البيانات عند القياس.

المسار الكامل لجمع البيانات والتدريب والاختبار المغلق موضح أدناه؛ لا تشغّل جمع البيانات فوق مجموعة أصلية، واستخدم مجلد خرج جديدًا:

```bash
npm ci
python -m pip install -r training/requirements.txt
npx playwright install chromium
node tools/collect.mjs --output dataset
python tools/audit-dataset.py dataset --raw --output results/dataset_audit.json
python training/train_bc.py --dataset dataset --output models --candidates candidates
for epoch in 06 14 26; do
  MASAR_BENCHMARK_METHODS=model node tools/evaluate-closed-loop.cjs \
    "candidates/epoch-$epoch.onnx" dataset/manifest.json "results/validation/epoch-$epoch.json" val 3
done
python tools/select-policy.py --candidates candidates --output models/masar60_bc.onnx \
  --report results/selection.json results/validation/epoch-*.json
node tools/evaluate-closed-loop.cjs models/masar60_bc.onnx \
  dataset/manifest.json results/ridge_closed_loop.json test 4
npm run build
npm run build:hills
npm run test:all
```

##### مراجع

- [دليل العرض السريع](docs/QUICKSTART_AR.md)
- [نتائج V3 وحدودها](docs/RESULTS_AR.md)
- [الدراسة الزمنية وخطة التطوير](docs/TEMPORAL_RL_AR.md)
- [الدراسة الأكاديمية وأسئلة المناقشة](docs/ACADEMIC_AR.md)
- [سجل التنفيذ والاستئناف](PROGRESS.md)

---

<a id="appendix-75"></a>
### م75 · IMPROVEMENTS_AR.md

[المصدر في الفهرس](#m75)

#### سجل تحسينات Masar60 V3

هذه النسخة مبنية على مراجعة هندسية لثلاثة محاور: بيانات/تقييم النموذج، سلامة المحاكاة، وسهولة تشغيل المشروع وإعادة اختباره. احتُفظ بالنموذج `models/masar60_bc.onnx` دون تعديل.

##### ما تغيّر

- حُدّث `README.md` ودليل `docs/QUICKSTART_AR.md` ليتطابقا مع ملفات V3 الفعلية؛ يوضحان الفرق بين HTML الجاهز في `Demos/` وصفحة المصدر والبناء من الشيفرة، وأضيفت المسارات الصحيحة لأوامر الاختبار. أُضيف ملفا HTML مبنيان حديثًا باسمين مستقلين، مع إبقاء نسخ العرض الأصلية في مجلد العمل كما هي.
- أُضيفت أوامر `build:hills` و`test:all` و`test:training` إلى `package.json`. يشمل `npm test` جميع اختبارات الوحدة ذات الامتداد `.test.mjs`، ويشمل `test:browser` اختبارات المتصفح الأساسية وتجربة الارتفاع وONNX.
- أصبح `src/simulation.mjs` يرفض بوضوح تسارعًا خارجيًا غير منتهٍ قبل تحديث حالة السيارة، بدل السماح بانتشار `NaN` في السرعة والموضع.
- توسعت اختبارات `test/simulation.test.mjs` لتغطية التسارع غير الصالح، وبقاء الحالة منتهية على المسارات الأربعة، واستقرار تجربة الارتفاع.
- يضيف `training/evaluate_held_out.py` مؤشرات كشف أحداث الفرملة عند عتبة 0.05 (مصفوفة الالتباس وprecision/recall/F1) إجمالًا ولكل جلسة، مع المحافظة على مقاييس MAE/RMSE. أضيفت اختبارات حتمية لهذه الحسابات في `training/test_evaluate_held_out.py`.
- أُضيف دفتر `Masar60_V3_ONNX_Test_Colab.ipynb` إلى جذر حزمة المشروع لاختبار ONNX من Colab؛ ويحسب الدفتر الآن precision/recall/F1 لحالات الفرملة أيضًا.

##### التحقق

- فُحصت صياغة JSON في دفتر Colab وجرى تجميع خلايا Python النمطية للتحقق من صحة الصياغة.
- نجحت اختبارات Node.js: ‏14/14، واختبارات مقاييس التدريب: ‏3/3. نجح `npm run build` و`npm run build:hills`. لم تُشغّل اختبارات المتصفح في هذه الجولة.
- لا يحتوي المصدر المرفق على ملفات `train.npz` أو `val.npz` أو `test.npz` الخام. لذلك لم يُعَد تدريب ONNX ولم يُدّعَ خفض خطأ القيادة. المقاييس الجديدة لا تعيد تفسير النتائج القديمة؛ يلزم إعادة تشغيل التقييم على المجموعة المحجوزة الأصلية لمقارنة الأداء.

##### قرار النطاق

حافظت هذه النسخة على معمارية النموذج والواجهة وعقد الإدخال، وركزت على سلامة الفيزياء، اكتمال الاختبارات، وقابلية إعادة الإنتاج. الخطوة التالية لتطوير دقة القيادة نفسها هي إتاحة بيانات التدريب/الاختبار الموثقة، ثم إجراء تجربة تدريب موزونة لحالات الفرملة ومقارنة النتائج على جلسات وحلبات محجوزة.

---

<a id="appendix-76"></a>
### م76 · PROGRESS.md

[المصدر في الفهرس](#m76)

#### سجل التنفيذ والاستئناف

##### 29 نوفمبر 2026 | المرحلة الأولى

- تمت مراجعة 36 ملفًا ومجلدين في الإصدار السابق. يسجل `LEGACY_AUDIT.md` محتوى الملفات وحدود التحقق وإعادة تشغيل تقييم Masar60 السابق.
- بُنيت محاكاة حلبة مستقلة باستخدام Three.js 0.180.0 وWebGL 2. وُلدت عناصر الحلبة والسيارة والبيئة هندسيًا. هذه النسخة تعمل على مسار واحد ثابت وبعوائق ثابتة، مع حركة أرضية ثنائية المحور داخل مشهد 3D.
- طُبقت فيزياء حتمية بتردد 120 Hz، مع التسارع والتوجيه والفرملة والرجوع، وحواجز حافة الطريق والاصطدام بالعوائق، وإحصاء اللفات وإعادة البداية. يستخدم التصادم غلافًا هندسيًا محافظًا للسيارة، وتبعد القضبان المعدنية المرئية 0.42 م خارج خط حافة التصادم.
- يفصل التطبيق التحكم والرسم عن حالة المحاكاة. يستقبل مسار التقاط RGB نسخة حالة المحاكاة ويعيد الإطار من الكاميرا الأمامية حتى عند عرض كاميرا المطاردة. إعادة العرض مصورة في هدف رسم 160×90، وترتيب البكسلات صفوف من الأعلى. لوحة الإحصاءات ترسمها واجهة HTML خارج المشهد.
- جُمعت الأصول والمصادر في HTML مستقل، واختُبر مباشرة بفتح ملف محلي مع حجب الطلبات الخارجية.
- جرت مراجعة مستقلة لفحص الإصدار السابق، وواجهة الفيزياء مع الرسم، وتطابق بكسلات الكاميرا في Chromium عند تبديل زاوية العرض.

##### الاختبارات والأخطاء

| الاختبار أو العارض | النتيجة |
|---|---|
| اختبارات الفيزياء في Node.js | 7 حالات ناجحة تشمل التوجيه، والتكرار الحتمي، والفرملة والرجوع، وتصادم الحافة والعائق، وإكمال لفة وإعادة الضبط. |
| Chromium في بيئة الاختبار | غاب الملف التنفيذي وراء مسار Chromium المثبت، وتعذر تنزيل Playwright من مزوده. نجح تشغيل Chromium 158 من حزمة npm مع SwiftShader. |
| قراءة العمق أثناء الرسم | ظهرت الأرض بلون رملي فوق الأسفلت في الكاميرا الأولية. انخفض سطح الأرض 0.20 م وفُصلت هندسة الأكتاف عن سطح الأسفلت. أُعيد اختبار الكاميرا على الرسم المصحح. |
| اختبارات المتصفح | 3 حالات ناجحة في Chromium 158. غطت WebGL 2 والتشغيل دون اتصال، وتطابق سطح الأسفلت في اللقطة والعرض، وثبات بكسلات الكاميرا عند تبديل العرض، وحفظ PNG بدقة 160×90، والتسارع والاصطدام وإعادة البداية، والتسارع باللمس دون تجاوز عرض شاشة 390 بكسل. |
| حفظ المصدر عبر Git | حُفظ تاريخ المرحلة في حزمة Git قابلة للاستعادة. بحث حساب المشروع في GitHub لم يُظهر مستودعًا مطابقًا، وطلبت صفحة إنشاء المستودع تسجيل الدخول. نشر GitHub معلّق. |

##### بداية المرحلة التالية

1. اقرأ `README.md` لتثبيت واجهة التنسيق ووحدات القياس. استعد مستودع Git من الحزمة بواسطة `git clone phase1.git.bundle Masar60_V2`، أو استعمل ملفات المصدر المرفقة مباشرة.
2. أضف الخبير إلى وحدة مستقلة تقرأ حالة الطريق وتحسب التوجيه والسرعة المستهدفة، واختبر إكماله لفات متعددة مع اختلاف البذور ومواضع البدء. المسار الواحد الحالي يكفي للتحقق الهندسي من الواجهة.
3. صمّم جلسات توليد قابلة للاستئناف، وولّد إطارات فعلية من `captureFront` قبل تطبيق القرار الذي يسمّيها. اربط الصورة والقرار بالخطوة نفسها، وسجّل وضع البداية والبذرة ومعلمات الكاميرا ونسخة الكود. افصل الجلسات أو المسارات كاملةً قبل التدريب.
4. خصص جلسات مغلقة غير مستخدمة في التدريب، وسجّل اللفات والاصطدامات والخروج عن المسار ومصدر كل قرار. تحقّق لاحقًا من تشغيل ONNX بإيقاف الاستدلال والتأكد من توقف التحكم الذاتي دون انتقال صامت إلى الخبير.
5. عمق المحرك المرجعي وتقدير العمق، وCNN-LSTM وReinforcement Learning، مراحل بعد خط أساس CNN وتقييمه. تبقى سجلات هذا الإصدار لمرحلة المحاكاة اليدوية، ويبدأ تسجيل نتائج التدريب بعد تنفيذ تجاربه فعليًا.

##### عناوين الحفظ

- ملف التشغيل `Masar60_3D.html`.
- حزمة المرحلة `V2_3D_Computer_Vision.zip` وتشمل المصدر وسجل التقدم وفحص النسخة القديمة ونسخة Git.

##### تقدير وضع السيارة من كاميرا المقصورة

- ثبتت الكاميرا على المحور الطولي داخل المقصورة، عند ارتفاع 1.01 م وعلى بُعد 0.36 م إلى الأمام من مركز السيارة، وبميل 0.155 راديان إلى أسفل. دقة القراءة 320×180، ومجال الرؤية الرأسي 58°. تشترك المعاينة وقراءة RGB في وضع الكاميرا.
- أضيف خطان سماويان يرسمان الحارة التجريبية بعرض 3.6 م، ويظل المسار الأوسع متاحًا للقيادة اليدوية. تبحث الخوارزمية في RGB عن الخطين، وتسقط نقاطهما على سطح الطريق المستوي بمعايرة الكاميرا، ثم تلائم منتصف الحارة بخط مستقيم أو منحنى تربيعي محلي. تنتج انحرافًا بالمتر وزاوية بالدرجة، وتعرض عدم توفر القياس عندما تقل المشاهدات الصالحة.
- يعرض التطبيق قياس الرؤية ومرجع هندسة الحلبة في عمودين. لا يتلقى المقدّر إحداثيات السيارة أو خريطة الطريق. الإشارة الموجبة تشير إلى اليمين.
- اللوحة تعرض زري اختبار لوضع السيارة على جانبي الحارة بانحراف مرجعي 0.65 م وزاوية 7 درجات. يمكن تكرار التجربة أو القيادة يدويًا. المحاكي التجريبي يعتمد على علامات ملوّنة وأرض مستوية. قرب المنعطفات والانسدادات أو عند الخروج عن الحارة تصبح القراءة أقل موثوقية. لا تمثل اختبارات الوضعيات الثابتة تقييمًا لقيادة ذاتية.
- نجحت 12 حالة اختبار آلي، منها 4 في Chromium. في وضع المستقيم المركزي تطابق تقدير الكاميرا والمرجع ضمن دقة العرض. في وضعي الإزاحة يمينًا ويسارًا قرأت الكاميرا ±0.63 م و±7.2° مقابل مرجع ±0.65 م و±7.0°. هذه نتائج الحالات المعروضة بالزرين.

---

<a id="appendix-78"></a>
### م78 · README.md

[المصدر في الفهرس](#m78)

#### Masar60 | V2_3D_Computer_Vision

يتضمن هذا الإصدار محاكاة ثلاثية الأبعاد وتحكمًا يدويًا وتقديرًا بصريًا لوضع السيارة داخل الحارة من كاميرا المقصورة. تأتي أعمال الخبير وجمع البيانات وتدريب نموذج القيادة في المرحلة التالية.

##### التشغيل

افتح `Masar60_3D_LaneVision.html` في المتصفح من الملفات بعد تنزيله. تتضمن الصفحة Three.js 0.180.0 وكل أصول اللعبة، وتحتاج إلى WebGL 2. عند تطوير المصدر يمكن تقديم المجلد عبر خادم ملفات محلي.

```bash
python -m http.server 8000
```

ثم افتح `http://127.0.0.1:8000`.

| المفتاح | الوظيفة |
|---|---|
| W أو ↑ | تسارع |
| S أو ↓ | فرملة، ثم رجوع عند التوقف |
| A وD أو ← و→ | توجيه يسار ويمين |
| R | إعادة السيارة والعدادات إلى البداية |

تتوفر أزرار اللمس على الشاشات الصغيرة. يغيّر مفتاح العرض في الواجهة الكاميرا الرئيسية. تعرض لوحة الكاميرا الصورة الأمامية في وضعَي العرض وتسمح بحفظ PNG.

##### تركيب المصدر

| الملف | المسؤولية |
|---|---|
| `src/simulation.mjs` | شكل المسار وأماكن العوائق وحالة السيارة وتصادماتها ولفاتها. |
| `src/renderer.mjs` | مشهد Three.js، كاميرتا العرض وقراءة الإطارات من هدف رسم WebGL. |
| `src/lane-vision.mjs` | اكتشاف خطّي الحارة من RGB وإسقاط النقاط وتقدير وضع السيارة. |
| `src/app.mjs` | التحكم اليدوي وربط الفيزياء والرسم وتحديث اللوحة. |
| `test/simulation.test.mjs` | اختبارات حتمية للفيزياء والتصادم واللفة. |
| `test/browser.cjs` | اختبارات WebGL والواجهة واللمس وتصدير PNG عبر Playwright. |
| `tools/build.mjs` | بناء ملف HTML واحد يمكن تشغيله مباشرةً دون اتصال. |
| `LEGACY_AUDIT.md` | جرد الإصدار الأصلي وفحص مصدر مدخلاته ومخرجاته. |
| `PROGRESS.md` | التجارب والقرارات الهندسية ونقطة الاستئناف. |

##### إعادة بناء النسخة والاختبارات

```bash
npm ci
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

ينتج البناء `dist/Masar60_3D.html`. يمكن استخدام `CHROMIUM_BINARY` لاختيار Chromium مثبت أو `MASAR_TEST_URL` لاختبار عنوان نسخة التوزيع أو خادم المصدر. يحمل مجلد `vendor` نسخة Three.js ورخصة MIT. ترسم اللعبة المشهد والأصول هندسيًا، لذلك لا تحتاج إلى جلب صور أو مكتبات عند التشغيل.

##### نقاط الربط للمرحلة التالية

- `simulation.step({ throttle, brake, steer })` يقدّم الحالة بخطوة ثابتة مقدارها 1/120 ثانية. الخانق والفرملة ضمن [0، 1]، والتوجيه ضمن [−1، 1]، والقيمة الموجبة يمين. المسافة بالمتر والسرعة بالمتر/الثانية.
- يستدعي التطبيق `renderer.captureFront(state, 320, 180)` للحصول على 172,800 بايت RGB مرتبة من الأعلى إلى الأسفل. زاوية الرؤية الرأسية 58°، وارتفاع الكاميرا 1.01 م، وتقدمها 0.36 م عن مركز السيارة، وميلها إلى أسفل 0.155 راديان. تعمل المقارنة المرجعية بمعزل عن مسار الاستدلال من الصورة.
- جرّب **اختبر اليمين** و**اختبر اليسار** لمقارنة تقدير الكاميرا بمرجع المحاكي في وضعيتين ثابتتين. تقرأ الخوارزمية العلامات السماوية على أرض مستوية. ترى خانة فارغة للقياس عند تعذّر رصد الخطّين.
- للبيانات القادمة، تؤخذ صورة الحالة `s_t` قبل تطبيق أمر الخبير `a_t`، ويحمل الاثنان `session_id` و`step` نفسيهما. تُحفظ معلمات الكاميرا وإصدار المسار في سجل الجلسة. يخزن تقسيم التدريب والتحقق والاختبار معرّفات الجلسات، لتجنب توزيع إطارات متقاربة من جلسة واحدة عبر التقسيمات.
- عالم اللعبة ثلاثي الأبعاد، وإطار الملاحظة الحالي صورة RGB ثنائية الأبعاد. يأتي العمق لاحقًا بقياس أو توقع مسافة فعلية ومقارنتها بعمق المحرك المرجعي. يستخدم المحاكي حركة سيارة على أرض مستوية وتصادمًا هندسيًا مبسطًا.

---

<a id="appendix-91"></a>
### م91 · README_AR.md

[المصدر في الفهرس](#m91)

#### حزمة تجربة إعادة تدريب Masar60 V3

ابدأ من `RETRAINING_REPORT_AR.md` لملخص النتائج والقيود. يحتوي `project/` على نسخة المصدر المستقلة التي تستخدم النموذج غير الموزون في `models/masar60_bc.onnx`، والعرض الجاهز `Demos/Masar60_V3_Autonomous_Retrained_Exp1.html`.

`data/dataset_frozen_test/` هي مجموعة التدريب والتحقق الموسعة مع اختبار Ridge الأصلي المجمد المستخدم في التقييم النهائي. `data/dataset_augmented/` يحفظ سجلات جلسات المحاكاة وتقارير تدقيقها؛ يحتوي أيضًا اختبار Ridge المعاد التقاطه أثناء التوليد، وهو غير مستخدم للاختيار أو الاختبار النهائي. توجد النماذج الأصلية والموزونة وغير الموزونة وتقاريرها وسجلات التحقق في `artifacts/`.

النتائج تجريبية لمحاكي V3 فقط، ولا تمثل اختبارًا أو اعتمادًا للطرق الحقيقية.

---

<a id="appendix-97"></a>
### م97 · ┘å┘é╪╖╪⌐_╪º╪│╪¬╪ª┘å╪º┘ü_╪»┘à╪¼_┘à╪│╪º╪▒60.md

[المصدر في الفهرس](#m97)

#### نقطة استئناف — تطوير 3D_Computer_Vision (2026-11-30، دفعة 2)

##### ما تغيّر فعليًا في نسخة التطوير
- أنشئت الحلبة والمحاكاة في `src/game/drive-course.ts` و`src/game/drive-simulation.ts`: حلقة مغلقة غير متناظرة، 192 عينة، 22/34/48 عقبة بحسب صعوبة 1/2/3، أنواع أقماع وحواجز وبراميل ومركبات ثابتة، وبذور حتمية. المحاكاة تستخدم تسارع/مقاومة/فرملة وتوجيهًا بدراجة هوائية وحدود تماسك وتكشف خروج الطريق والاصطدام والتقدم.
- أنشئت `src/game/driving-game.ts` وربطت `src/main.ts` بها بدل لعبة Sky Cores. تستخدم مشهد Three.js للطريق والعقبات والكاميرا، وتحميل GLB المسجل عبر المسار الثابت `/manus-storage/public/game/sha256/53e5d4009d65774aeb35ffcbb90b40f2ae0e393589182a780406f661cf3bf221.glb` مع سيارة بديلة إجرائية عند فشل التحميل.
- سُجلت السيارة عبر `sync-assets.mjs` في `assets.lock.json`، وحجمها 902,156 بايت وبصمتها `53e5d400…`.
- أضيف قاموس عربي `src/i18n/ar.json` وثُبت `lang=ar`, `dir=rtl` مع إخفاء خيارات لغات أخرى وزر لوحة النتائج من القائمة. تغيرات الحفظ/الترجمة واختباراتها في `src/engine/save.ts`, `src/engine/i18n.ts`, `tests/i18n.test.ts`, `tests/save.test.ts`, `src/ui/ui.ts`.
- الاختبارات بعد آخر التغييرات: **82 اختبارًا ناجحًا في 12 ملفًا**. بناء الإنتاج نجح، وتقرير الحجم: JS مضغوط 0.17 MB، خطوط 1.00 MB، النقل 1.17 MB.

##### مكان النسخة في Drive
- المصدر الأصلي لمجلد 3D Computer Vision محفوظ، ولم تُستبدل بيانات أو نماذج Drive الأصلية.
- أُنشئ داخل `3D_Computer_Vision` فرع مستقل باسم `WebDev_Iteration_2026-11-30` لنسخة تطوير WebDev وأرشيف المصدر القابل للتنزيل. أُنشئت نقطة استئناف أولية سابقة في المجلد الأعلى `Masar60`، ويجب إبقاؤها وتحديثها عند مراحل العمل التالية.
- لا تعتبر الأرشيف بديلًا عن مشروع WebDev المرتبط أو checkpoint Git؛ الهدف مزامنة نسخة قابلة للاسترجاع على Drive أيضًا.

##### ما لم يكتمل أو يثبت بعد
- لم تُفحص اللعبة بصريًا داخل Preview، ولم يثبت بعد اتجاه/مقياس السيارة الحقيقي أو أن عنوان التخزين يُحمّل من كل بيئة؛ مسار fallback متاح.
- واجهة HTML ما زالت في أجزاء كبيرة منها موروثة من قالب Sky Cores؛ تحتاج ضبطًا خاصًا للقيادة، مع عرض السرعة/عدد الاصطدامات ومساعدة التحكم بشكل أوضح. لا تدّعِ أن إعادة التصميم اكتملت.
- بنية `DriveSimulation` تقبل الصعوبات 1–3 والبذور، لكن الواجهة لا تتيح اختيارها بعد. لا يوجد حتى الآن وضع قيادة نموذج ONNX ولا مقارنة نموذج/إنسان على حلبة واحدة، ولا تسجيل بيانات جديدة ولا تقييم مغلق.
- ملف ONNX الرئيسي في حزمة Exp1 بصمة `11acf0a8a32ef490c5db929710331b07bcb56f59fecf2e1b843b02ef25b2dbb4`، الأصلي `0344ff77ae2a47bdf3c230d420d46390d59e7bca824d3eb0f7a4e56c4681902f`. `onnxruntime` غير مثبّت ولم تُشغّل مجموعة الاختبار المستقلة بعد، لذلك لا تفسّر نتائج تقارير الحزمة على أنها تخص الملف الصحيح.
- إعدادات backend، قاعدة البيانات وOAuth ما زالت معطلة لتجنب تكاليف غير معلومة. النشر العام غير مطلوب.

##### خطوات المتابعة
1. أنشئ/استعمل بيئة Preview الموجودة للمشروع دون إعادة التهيئة؛ تحقق من تحميل الصفحة ومسار GLB واصنع معاينة عملية حسب قيود WebDev، ثم أصلح أي أخطاء واجهة/Console.
2. حسّن UI القيادة العربية والتحكم: W/S تسارع/فرملة، A/D توجيه، Space فرملة إضافية، وإظهار السرعة، خطأ المسار، الاصطدامات، التقدم والزمن بوضوح. أضف اختيار التدريب المتدرج والبذور القابلة للمقارنة.
3. راجع معادلات التقدم/الاتجاه عند خط البداية، وتحقق من تصادم العوائق والخروج عن الطريق في محاكاة طويلة؛ أضف قياسات حالات إكمال وفشل.
4. حدّد إمكانية تشغيل ONNX على الويب وتقييم ملف `11acf0a8…` على الاختبار المحجوز بعد حل اعتماداته؛ لا تعِد التدريب حتى تُقرأ النتائج والبصمات. اذكر القياسات والقصور بصدق.
5. أعد `pnpm test` و`pnpm build` بعد التعديلات، حدّث هذا الملف وارفع أرشيفًا جديدًا إلى مجلد `WebDev_Iteration_2026-11-30` قبل أي توقف.
6. اتبع إجراء حفظ WebDev/Git checkpoint بعد فحص الدمج مع `origin/main`، ولا تفعّل OAuth أو تنشر علنًا دون طلب وتوضيح التكلفة.

##### تحديث الجولة 18:08 (+03:00) — مزامنة وتسليم
- بعد إضافة مؤشرات HUD الحية (السرعة، الاصطدامات، انحراف المسار) في `ui.ts`, `driving-game.ts`, `main.ts`, `main.css` وقواميس `ar.json` و`en.json`، أعيد التحقق: 82/82 اختبارًا عبر 12 ملفًا، وبناء Vite ناجح؛ حجم النقل المبلغ 1.17 MB.
- تحقق HTTP حديث من مضيف المعاينة المسجل: الصفحة 200 و`/manus-routes.json` 200؛ المسار `/` وعنوانه «مسار 60: تحدي القيادة الذاتية». هذا ليس فحصًا بصريًا؛ لم يُثبت اتجاه السيارة/مقياسها ولا جودة مظهر اللعبة.
- حساب Drive الحالي قادر على قراءة مجلد التطوير (عُرضت الملفات القديمة). يحتوي على الأرشيف القديم ID `1bnTKTOPaKxlbw6tCsr05FRsUD5d27o62` ونقطة استئناف قديمة ID `1X4acdTs2GsVscY7Eb9KfPM_NbZsQzrnK`. الأرشيف السابق لا يتضمن `public/manus-routes.json` ولا آخر تعديلات HUD. يجب الاحتفاظ به ورفع أرشيف أحدث ونقطة استئناف جديدة ثم التحقق من الرفع والملفات.
- WebDev config الحالي: preview على المنفذ 3000، `publishing.auto_publish=false`، مشروع WebDev `wdp_75b2dabf14294681b9667b6d`، Git repository provider Manus. لا يوجد إذن نشر عام.
- بصمات ONNX كما أعلاه؛ لم يُقيّم المرشح ولم يبدأ تدريب. `onnxruntime` غير متوفر حسب الفحص السابق، ويجب مطابقة النموذج ومجموعة الاختبار وسجل التقييم قبل أي ادعاء أداء.
- لا تزال الخطوات التالية: (1) أرشفة حديثة تتضمن manifest وHUD ورفعها إلى مجلد التطوير، (2) رفع هذا الملف إلى التطوير وتحديث نسخة مجلد Masar60 الأعلى دون استبدال الأصل، (3) تشغيل أداة حفظ Three.js الرسمية من مسار runtime النشط وتسجيل commit، (4) fetch/دمج `origin/main` ثم دفع fast-forward آمن إلى `origin/main` وتأكيد checkpoint SHA، (5) ذكر عدم الفحص البصري إذا لم يتيسر.
- المسار النشط لأداة حفظ Three.js: `/home/ubuntu/.manus-addons/manus-webdev-sha-151764f34af68c07/runtime/game-dev/save-threejs.mjs`. الأداة تنشئ commit محليًا وتزامن الأصول ولا تدفع بنفسها؛ اتبع تعليمات `webdev/references/git-checkpoints.md`، ولا تستخدم force push.
- ملفات الأصول الأصلية على Drive لم تُستبدل. لا تفعّل OAuth أو الخدمات المدفوعة، ولا تولّد أصولًا/فيديو، ولا تنشر عامًا دون طلب.

---

<a id="appendix-98"></a>
### م98 · README.md

[المصدر في الفهرس](#m98)

#### مسار 60

لعبة قيادة أصلية تعمل من ملف HTML واحد دون إنترنت. افتح `Masar60.html` في متصفح واضغط **شغّل النموذج** أو **قد بنفسك**. قارن الطريقتين باستخدام زر **أعد المسار** ليبقى ترتيب العوائق نفسه.

##### بناء النموذج وربطه باللعبة

يرصد النموذج الحارة الحالية وتوزيع العوائق في ثلاث حارات عبر الخطوات الخمس المقبلة. المدخل متجه حالة فيه 18 قيمة. الشبكة MLP لها طبقتان مخفيتان بحجم 64 و48، وتختار واحدًا من ثلاثة قرارات هي يسار أو استمرار أو يمين. في الوضع الذاتي تستدعي حلقة اللعبة الشبكة ثم تطبّق قرارها على السيارة مباشرة. هذا نموذج خاص بلعبة مسار 60 ومدخلاته حالة اللعبة. يبقى PilotNet في مشروع Udacity نموذج الرؤية المبني على الصور.

جُمعت بيانات التقليد تلقائيًا من محرك اللعبة. يحسب الوكيل المرجعي قراراته بالتخطيط لخمس خطوات ويولّد التسميات. تضمنت مجموعة التدريب 60,000 ملاحظة من 1,000 مسار ببذور مختلفة. خُصصت 6,000 ملاحظة للتحقق و6,000 لاختبار مطابقة القرار من مجموعتين منفصلتين من المسارات. بعد اختيار الأوزان بالتحقق بلغت دقة مطابقة قرار الوكيل المرجعي على الاختبار **99.87%**.

في اختبار مستقل للحلقة المغلقة، لعب النموذج **200 جولة** على بذور أخرى، كل جولة 60 خطوة. أكمل **141 جولة** دون اصطدام بمتوسط **0.355 اصطدام** للجولة. الإبقاء على السيارة في الحارة الوسطى حقق **0 من 200** دون اصطدام بمتوسط **16.615 اصطدام**. حقق الوكيل المرجعي أيضًا 141 جولة سليمة. وجد حل برمجة ديناميكية يرى المسار كاملًا أن 141 جولة فقط من هذه المجموعة تسمح بإنهائها دون اصطدام وفق قواعد الحركة الحالية.

##### إعادة الإنتاج

يتطلب تدريب النموذج Python مع PyTorch. يتطلب توليد اللعبة وتقييمها Node.js.

```bash
node generate.js
python train.py
node build.js
node evaluate.js
node smoke_ui.js
```

الأوزان محفوظة بصيغتي PyTorch وJSON. الملف النهائي يضم نسخة JavaScript من محرك اللعبة والأوزان، لذلك لا يحتاج إلى خادم. تحتوي الحزمة أيضًا على مقاييس التدريب ونتائج كل جولة اختبار. يُعاد توليد ملف بيانات التقليد من البذور المسجلة عند تشغيل `generate.js`.

---

<a id="appendix-112"></a>
### م112 · README.md

[المصدر في الفهرس](#m112)

#### Masar60 | V2_3D_Computer_Vision

المرحلة الأولى من مشروع القيادة القائمة على الرؤية. يتضمن الإصدار محاكاة ثلاثية الأبعاد وتحكمًا يدويًا ومخرج صور من الكاميرا الأمامية. تأتي أعمال الخبير وجمع البيانات وتدريب نموذج القيادة في المرحلة التالية.

##### التشغيل

افتح `Masar60_3D.html` في المتصفح من الملفات بعد تنزيله. تتضمن الصفحة Three.js 0.180.0 وكل أصول اللعبة، وتحتاج إلى WebGL 2. عند تطوير المصدر يمكن تقديم المجلد عبر خادم ملفات محلي.

```bash
python -m http.server 8000
```

ثم افتح `http://127.0.0.1:8000`.

| المفتاح | الوظيفة |
|---|---|
| W أو ↑ | تسارع |
| S أو ↓ | فرملة، ثم رجوع عند التوقف |
| A وD أو ← و→ | توجيه يسار ويمين |
| R | إعادة السيارة والعدادات إلى البداية |

تتوفر أزرار اللمس على الشاشات الصغيرة. يغيّر مفتاح العرض في الواجهة الكاميرا الرئيسية. تعرض لوحة الكاميرا الصورة الأمامية في وضعَي العرض وتسمح بحفظ PNG.

##### تركيب المصدر

| الملف | المسؤولية |
|---|---|
| `src/simulation.mjs` | شكل المسار وأماكن العوائق وحالة السيارة وتصادماتها ولفاتها. |
| `src/renderer.mjs` | مشهد Three.js، كاميرتا العرض وقراءة الإطارات من هدف رسم WebGL. |
| `src/app.mjs` | التحكم اليدوي وربط الفيزياء والرسم وتحديث اللوحة. |
| `test/simulation.test.mjs` | اختبارات حتمية للفيزياء والتصادم واللفة. |
| `test/browser.cjs` | اختبارات WebGL والواجهة واللمس وتصدير PNG عبر Playwright. |
| `tools/build.mjs` | بناء ملف HTML واحد يمكن تشغيله مباشرةً دون اتصال. |
| `LEGACY_AUDIT.md` | جرد الإصدار الأصلي وفحص مصدر مدخلاته ومخرجاته. |
| `PROGRESS.md` | التجارب والقرارات الهندسية ونقطة الاستئناف. |

##### إعادة بناء النسخة والاختبارات

```bash
npm ci
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

ينتج البناء `dist/Masar60_3D.html`. يمكن استخدام `CHROMIUM_BINARY` لاختيار Chromium مثبت أو `MASAR_TEST_URL` لاختبار عنوان نسخة التوزيع أو خادم المصدر. يحمل مجلد `vendor` نسخة Three.js ورخصة MIT. ترسم اللعبة المشهد والأصول هندسيًا، لذلك لا تحتاج إلى جلب صور أو مكتبات عند التشغيل.

##### نقاط الربط للمرحلة التالية

- `simulation.step({ throttle, brake, steer })` يقدّم الحالة بخطوة ثابتة مقدارها 1/120 ثانية. الخانق والفرملة ضمن [0، 1]، والتوجيه ضمن [−1، 1]، والقيمة الموجبة يمين. المسافة بالمتر والسرعة بالمتر/الثانية.
- `renderer.captureFront(state, 160, 90)` يقرأ صفوف RGB بترتيب أعلى إلى أسفل في `Uint8Array` بطول 43,200 بايت. يرسم مشهد الكاميرا بمنظور ثلاثي الأبعاد ودون عناصر HTML أو هيكل السيارة. تستخدم المعاينة معدل تحديث تقريبيًا، أما المسجل فيستدعي دالة الالتقاط على خطوات محاكاة محددة. زاوية الرؤية الرأسية 58°، والقص القريب والبعيد 0.13 و470 م. مركز الكاميرا على ارتفاع 1.44 م ويتقدم عن مركز حالة السيارة 0.96 م.
- للبيانات القادمة، تؤخذ صورة الحالة `s_t` قبل تطبيق أمر الخبير `a_t`، ويحمل الاثنان `session_id` و`step` نفسيهما. تُحفظ معلمات الكاميرا وإصدار المسار في سجل الجلسة. يخزن تقسيم التدريب والتحقق والاختبار معرّفات الجلسات، لتجنب توزيع إطارات متقاربة من جلسة واحدة عبر التقسيمات.
- عالم اللعبة ثلاثي الأبعاد، وإطار الملاحظة الحالي صورة RGB ثنائية الأبعاد. يأتي العمق لاحقًا بقياس أو توقع مسافة فعلية ومقارنتها بعمق المحرك المرجعي. يستخدم المحاكي حركة سيارة على أرض مستوية وتصادمًا هندسيًا مبسطًا.

---

<a id="appendix-113"></a>
### م113 · START_HERE.md

[المصدر في الفهرس](#m113)

#### مشروع تعلّم توجيه السيارة داخل محاكي Udacity

مشروع مقرر الرؤية الحاسوبية. تحتوي الحزمة على دفاتر المشروع الأصلية، وكود إعادة التقييم والتشغيل، والأوزان، ونتائج الاختبارات الفعلية. يُقرأ تقرير المشروع أولًا ثم تُراجع الأرقام من ملفات النتائج.

##### خريطة الحزمة

| المسار | الاستخدام |
|---|---|
| `source/` | دفاتر Colab الأصلية، الأوزان، وكود التشغيل والتقييم |
| `results/` | مقاييس التقييم وسجل التقسيم. في `closed_loop_release/` صور المقارنة والفيديو وسجلات كل جولة. |
| `Udacity_Agent_Rollouts_2026-11-29.zip` | صور وسجلات ثلاث جلسات قيادة فعلية للوكيل |
| `Academic_Report_AR.pdf` | تقرير المشروع |
| `Project_Presentation_AR.pdf` | شرائح عرض النتائج والمناقشة. نسخة PowerPoint قابلة للتحرير مرفقة. |

##### إعادة تجربة التدريب والتقييم مفتوح الحلقة

من داخل جذر الحزمة، ثبّت PyTorch وOpenCV وNumPy باستخدام `source/requirements-core.txt`. بيانات القيادة الأصلية متاحة من [أرشيف Udacity](https://d17h27t6h515a5.cloudfront.net/topher/2016/December/584f6edd_data/data.zip). افك الأرشيف في مجلد منفصل، بحيث يتوفر مجلد `data` الذي يحتوي على `driving_log.csv` ومجلد `IMG`. بصمة SHA-256 للأرشيف المستخدم هي `7ca6aba7f72df475de32959b3b7a5a825b345c94307e715639dc2a13eb61dd0c`.

```bash
python -m pip install -r source/requirements-core.txt
python source/evaluate_replay.py --project source --data /path/to/data --limit 32
python source/verify_split.py --dataset /path/to/data --manifest results/split_manifest.csv --output split_audit_rerun.json
python source/train_temporal_pilotnet.py --project source --data /path/to/data --output temporal_rerun
```

يعيد الأمر الثاني اختبارًا سريعًا للأوزان التاريخية على التسجيل العام. يفحص `verify_split.py` حدود التقسيم وبصمات المدخلات. يعيد `train_temporal_pilotnet.py` تدريب نسخة PilotNet من التهيئة العشوائية، ويكتب أوزانها ومقاييسها في مجلد جديد. في Colab تُنفّذ هذه الأوامر بخلايا تبدأ بـ`!` بعد تركيب Drive وفك الحزمة في بيئة التشغيل.

##### إعادة القيادة داخل المحاكي

شغّل [محاكي Udacity Term 1 لنظام Linux](https://s3-us-west-1.amazonaws.com/udacity-selfdrivingcar/Term1-Sim/term1-simulator-linux.zip) الذي يتصل عبر WebSocket ببروتوكول Engine.IO 4 على الجهاز نفسه الذي يشغّل خادم النموذج. ثم اختر المسار واضغط **Autonomous Mode**. تستخدم هذه التجربة أوزان PilotNet التاريخية الموجودة في `source/model_best.pth`. يمكن إعادة تجربة الخانق الأصلي بحذف معامل السرعة.

```bash
python source/collect_udacity.py --project source --output new_rollouts --target-speed 7
```

يحتوي كل مجلد جولة على سجل صور مستقل. تعكس خانتا التوجيه والخانق قرارات الوكيل، وتعكس خانة السرعة قياس المحاكي. لا تتوفر أهداف سائق خبير لهذه الجولات. استخدم التقرير لتحليل الأخطاء وتفسير حدود القياس.

لتجربة الأوزان المدرّبة بالتقسيم الزمني، شغّل المسجّل مع اسم الأوزان الجديدة صراحةً. يدويًا، يُغلق الخادم الأول قبل تشغيل الخادم الثاني لأنهما يستخدمان المنفذ نفسه.

```bash
python source/collect_udacity.py --project source --output temporal_live   --weights source/pilotnet_temporal_split.pth --target-speed 7
```

##### ترتيب العرض أمام الدكتور

ابدأ من التقرير والشرائح. يعرض الفيديو `results/closed_loop_release/results/closed_loop_demo.mp4` تسجيلات المقارنة الأصلية بتسريع ×3. يضم `results/temporal_live_trial/` تجربة قيادة إضافية للأوزان المدرّبة بالتقسيم الزمني. أُجريت على مسار البحيرة بهدف 7 أميال/ساعة، واستمرت 85.67 ثانية من توقيت المضيف وسجّلت 97 إطارًا. تدعم النتيجة إمكانية تشغيل الأوزان الجديدة داخل المحاكي. بقي إكمال اللفة الكاملة غير مقاس.

---

<a id="appendix-114"></a>
### م114 · README.md

[المصدر في الفهرس](#m114)

#### اختبار القيادة الذاتية داخل محاكي Udacity

قورنت سياستان للخانق مع تثبيت نموذج التوجيه PilotNet وأوزان `model_best.pth`. استُخدمت نقطة بدء واحدة لكل مسار وتنفيذ واحد لكل إعداد.

| المسار | الخانق الأصلي عند 80 ثانية | هدف 7 أميال/ساعة عند 80 ثانية |
|---|---|---|
| البحيرة | 0.031 ميل/ساعة وخارج الطريق في اللقطات | 7.375 أميال/ساعة وعلى الطريق في اللقطات |
| الجبل | 0.005 ميل/ساعة قرب حاجز | 0.016 ميل/ساعة قرب حاجز |

وقت المقارنة محسوب بساعة المضيف منذ أول إطار. تختلف فواصل الصور بسبب التصيير البرمجي. تُقاس سرعة المركبة من بيانات المحاكي. حالة الطريق والحاجز ملاحظة بصرية من العينات. لا تتضمن الرسائل مسافة أو إشارة إكمال لفة. لذلك تقيس التجربة سلوك الوكيل أثناء بداية كل مسار.

- `runs/` تحتوي صور الكاميرا وسجلات القيادة ولقطة العرض الأخيرة وبيانات كل جولة.
- `results/closed_loop_summary.json` المقاييس عند نافذة زمنية مشتركة.
- `results/closed_loop_evidence.jpg` صور مقارنة مرتبة زمنيًا.
- `results/closed_loop_demo.mp4` فيديو مستعاد من الصور المسجلة بتسريع ×3 بحسب وقت المضيف.
- `tools/` تشغيل المحاكي وتلخيص التسجيلات وإعادة إنتاج الفيديو.

يمكن إعادة التلخيص دون المحاكي باستخدام Python وOpenCV وNumPy وFFmpeg.

```bash
python tools/summarize.py
python tools/render_demo.py
```

لتجربة قيادة جديدة، يحتاج المسجّل إلى PyTorch وaiohttp وإلى دفتر تدريب PilotNet وأوزان مشروع Drive وإصدار محاكي Udacity الذي يتصل بـ Engine.IO 4. شغّل المسجّل واختر الوضع الذاتي من نافذة المحاكي.

```bash
python tools/collect_udacity.py --project /path/to/project --output capture --target-speed 7
```

يتيح الخيار `--weights /path/to/checkpoint.pth` تجربة أوزان أخرى متوافقة مع PilotNet. تظل تجارب المقارنة المرفقة مرتبطة بالأوزان الأصلية. للتشغيل دون شاشة من بيئة Linux، يلزم Xorg مع برنامج العرض dummy ومكتبات X11 وXTest وFFmpeg. اضبط `UDACITY_PROJECT` و`UDACITY_SIMULATOR` ثم شغّل `bash tools/compare_run.sh 81 lake speed7 85 run-name`. افصل تشغيل الجولات المتزامنة على مستوى الشبكة لأن كل محاكي يطلب المنفذ 4567.

---

<a id="appendix-115"></a>
### م115 · requirements-core.txt

[المصدر في الفهرس](#m115)

torch>=2.6,<3
numpy>=1.26,<3
opencv-python-headless>=4.10,<6
aiohttp>=3.9,<4
pandas>=2,<4
scikit-learn>=1.5,<2

---

<a id="appendix-117"></a>
### م117 · QUICKSTART_AR.md

[المصدر في الفهرس](#m117)

#### تشغيل Masar60 وعرضه أمام الدكتور

##### تشغيل المحاكي

نزّل ملف المحاكاة النهائي بصيغة HTML وافتحه في Chrome أو Edge. استخدم **داخل السيارة** لمراقبة الطريق من الكاميرا الأمامية، و**مطاردة** لمشاهدة السيارة من الخارج. مفاتيح الأسهم أو WASD تقود يدويًا، ومفتاح R يعيد السيارة إلى نقطة البداية.

| عندما تريد | ما تفعله |
|---|---|
| مشاهدة قرار الشبكة | اضغط **شغّل ONNX**. تابع التوجيه والتسارع والفرملة، وحالة النموذج. |
| توثيق جلسة الاستدلال | اختر **حفظ سجل الاستدلال JSON** بعد تشغيل السياسة. |
| مقارنة تقدير الحارة | اضغط **اختبر اليمين** ثم **اختبر اليسار**. قارن عمود الكاميرا بعمود المحاكي، والإشارة الموجبة تعني اليمين. |
| إظهار نتيجة العمق | افتح صفحة تجربة العمق. اختر موقعًا على الطريق وقارن تقدير الكاميرا بالمسافة المرجعية. |

ابدأ العرض بالتحكم اليدوي لإظهار الكاميرا، ثم شغّل ONNX وأظهر سجل قراراته أثناء الحركة. بعد العرض الحي، ارجع إلى تقرير الاختبار المغلق لمعرفة ما إذا كانت نتيجة الجولة تتكرر على بدايات وحلبات مختلفة.

##### إعادة بناء النسخة

من مجلد المشروع على جهاز فيه Node.js، ثبّت الاعتماديات ثم ابنِ صفحة المحاكي. يحتاج الاختبار المرئي إلى Chromium مع WebGL. يوضع النموذج في `models/masar60_bc.onnx` عند بناء نسخة تشمل القيادة الذاتية.

```bash
npm ci
npm run build
npm test
npx playwright install chromium
npm run test:browser
```

يُنشئ البناء `dist/Masar60_3D.html`. يمكن استخدام متغير البيئة `CHROMIUM_BINARY` لاختيار نسخة Chromium مثبتة. أدوات الجمع والتدريب وإعادة التقييم موجودة في `tools/` و`training/`. دليل المشروع الرئيسي يوضح أوامرها ومسارات البيانات والمخرجات.

##### وثائق العرض

- [التقرير الأكاديمي وأسئلة المناقشة](ACADEMIC_AR.md)
- [دراسة CNN-LSTM والتعلّم المعزز](TEMPORAL_RL_AR.md)
- [ملفات المشروع وطريقة إعادة الإنتاج](../README.md)

---

<a id="appendix-123"></a>
### م123 · README.md

[المصدر في الفهرس](#m123)

#### تدريب نموذج القيادة من صور المقصورة

يشغّل البرنامج PyTorch على CPU ويحفظ نموذج ONNX مستقلًا يستخدم صورة RGB واحدة بدقة 96×54. يتدرّب على الأمر المتزامن من الخبير. يطبّق قلبًا أفقيًا لصور التدريب مع عكس إشارة التوجيه وتغييرًا محدودًا في شدة الإضاءة. تبقى مجموعتا التحقق والاختبار بالصورة التي رُصدت في المحاكي. يراقب المدرب عدم تداخل معرّفات الجلسات بين المجموعات التي يقرأها.

##### إعادة التنفيذ

نفّذ من جذر المصدر. يمكن تنفيذ الأوامر داخل بيئة Colab بعد ربط Drive وجعل مجلد المصدر هو مجلد العمل. استخدم كامل مجموعة NPZ المرفقة مع نتائج الإصدار أو أنشئها من بيئة المحاكاة بأداة الجمع.

```bash
python -m pip install -r training/requirements.txt
python training/train_bc.py --dataset /path/to/dataset --output models --candidates /path/to/candidates
```

يولد المدرب نماذج في الحقب 6 و14 و26 إذا مرّرت مجلد المرشحين. يحفظ كذلك أفضل نموذج على مجموعة التحقق بحسب خطأ التوجيه مضافًا إليه 0.28 من مجموع خطأَي الخانق والفرملة. يُستخدم الاختبار بقيادة مغلقة على سيناريوهات التحقق لتثبيت المرشح النهائي قبل فتح المجموعة المستقلة. سجّل بصمة SHA-256 للمرشح المعتمد، ثم احسب خطأ التنبؤ على الاختبار فقط بعد تثبيته.

```bash
python training/evaluate_held_out.py --dataset /path/to/dataset \
  --model models/masar60_bc.onnx --expected-model-sha256 <frozen-model-sha256>
```

##### عقد الاستدلال

- الإدخال `rgb` مصفوفة Float32 بالشكل `[1,3,54,96]` وترتيب القنوات RGB. القيم بايتات الكاميرا مقسومة على 255.
- الإخراج `action` مصفوفة Float32 بالشكل `[1,3]` مرتبة `[steer, throttle, brake]`. التوجيه بين −1 و1، والخانق والفرملة بين 0 و1.
- يستخدم النموذج معامل دفع موقّعًا واحدًا. الجزء الموجب يولّد الخانق والجزء السالب يولّد الفرملة، لذلك لا يصدر الأمران معًا.
- تتحقق الأداة من سلامة ONNX opset 17 ومن تطابق المخرجات مع PyTorch على أمثلة التحقق. يبقى خطأ تنبؤ الأمر في وضع الإعادة منفصلًا عن قياس القيادة المغلقة كإكمال اللفات أو الاصطدامات.

الصورة المفردة تصلح كتجربة أساس؛ تقدير السرعة أو تسارع المركبة من إطار واحد محدود. يمكن لتجربة لاحقة مقارنة CNN-LSTM أو نوافذ صور قصيرة على مقاييس ثابتة. عند دراسة التعلم المعزز، يجب إعادة استخدام حالات الاختبار المثبتة وقياس المسافة حتى الاصطدام ومعدل إتمام اللفات، ومقارنة أي زيادة في sample complexity مع خط أساس التقليد.

---

<a id="appendix-125"></a>
### م125 · README.md

[المصدر في الفهرس](#m125)

#### Masar60 | V2_3D_Computer_Vision

يتضمن هذا الإصدار محاكاة ثلاثية الأبعاد وتحكمًا يدويًا وتقديرًا بصريًا لوضع السيارة داخل الحارة من كاميرا المقصورة. تأتي أعمال الخبير وجمع البيانات وتدريب نموذج القيادة في المرحلة التالية.

##### التشغيل

افتح `Masar60_3D_LaneVision.html` في المتصفح من الملفات بعد تنزيله. تتضمن الصفحة Three.js 0.180.0 وكل أصول اللعبة، وتحتاج إلى WebGL 2. عند تطوير المصدر يمكن تقديم المجلد عبر خادم ملفات محلي.

```bash
python -m http.server 8000
```

ثم افتح `http://127.0.0.1:8000`.

| المفتاح | الوظيفة |
|---|---|
| W أو ↑ | تسارع |
| S أو ↓ | فرملة، ثم رجوع عند التوقف |
| A وD أو ← و→ | توجيه يسار ويمين |
| R | إعادة السيارة والعدادات إلى البداية |

تتوفر أزرار اللمس على الشاشات الصغيرة. يغيّر مفتاح العرض في الواجهة الكاميرا الرئيسية. تعرض لوحة الكاميرا الصورة الأمامية في وضعَي العرض وتسمح بحفظ PNG.

##### تركيب المصدر

| الملف | المسؤولية |
|---|---|
| `src/simulation.mjs` | شكل المسار وأماكن العوائق وحالة السيارة وتصادماتها ولفاتها. |
| `src/renderer.mjs` | مشهد Three.js، كاميرتا العرض وقراءة الإطارات من هدف رسم WebGL. |
| `src/lane-vision.mjs` | اكتشاف خطّي الحارة من RGB وإسقاط النقاط وتقدير وضع السيارة. |
| `src/app.mjs` | التحكم اليدوي وربط الفيزياء والرسم وتحديث اللوحة. |
| `test/simulation.test.mjs` | اختبارات حتمية للفيزياء والتصادم واللفة. |
| `test/browser.cjs` | اختبارات WebGL والواجهة واللمس وتصدير PNG عبر Playwright. |
| `tools/build.mjs` | بناء ملف HTML واحد يمكن تشغيله مباشرةً دون اتصال. |
| `LEGACY_AUDIT.md` | جرد الإصدار الأصلي وفحص مصدر مدخلاته ومخرجاته. |
| `PROGRESS.md` | التجارب والقرارات الهندسية ونقطة الاستئناف. |

##### إعادة بناء النسخة والاختبارات

```bash
npm ci
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

ينتج البناء `dist/Masar60_3D.html`. يمكن استخدام `CHROMIUM_BINARY` لاختيار Chromium مثبت أو `MASAR_TEST_URL` لاختبار عنوان نسخة التوزيع أو خادم المصدر. يحمل مجلد `vendor` نسخة Three.js ورخصة MIT. ترسم اللعبة المشهد والأصول هندسيًا، لذلك لا تحتاج إلى جلب صور أو مكتبات عند التشغيل.

##### نقاط الربط للمرحلة التالية

- `simulation.step({ throttle, brake, steer })` يقدّم الحالة بخطوة ثابتة مقدارها 1/120 ثانية. الخانق والفرملة ضمن [0، 1]، والتوجيه ضمن [−1، 1]، والقيمة الموجبة يمين. المسافة بالمتر والسرعة بالمتر/الثانية.
- يستدعي التطبيق `renderer.captureFront(state, 320, 180)` للحصول على 172,800 بايت RGB مرتبة من الأعلى إلى الأسفل. زاوية الرؤية الرأسية 58°، وارتفاع الكاميرا 1.01 م، وتقدمها 0.36 م عن مركز السيارة، وميلها إلى أسفل 0.155 راديان. تعمل المقارنة المرجعية بمعزل عن مسار الاستدلال من الصورة.
- جرّب **اختبر اليمين** و**اختبر اليسار** لمقارنة تقدير الكاميرا بمرجع المحاكي في وضعيتين ثابتتين. تقرأ الخوارزمية العلامات السماوية على أرض مستوية. ترى خانة فارغة للقياس عند تعذّر رصد الخطّين.
- للبيانات القادمة، تؤخذ صورة الحالة `s_t` قبل تطبيق أمر الخبير `a_t`، ويحمل الاثنان `session_id` و`step` نفسيهما. تُحفظ معلمات الكاميرا وإصدار المسار في سجل الجلسة. يخزن تقسيم التدريب والتحقق والاختبار معرّفات الجلسات، لتجنب توزيع إطارات متقاربة من جلسة واحدة عبر التقسيمات.
- عالم اللعبة ثلاثي الأبعاد، وإطار الملاحظة الحالي صورة RGB ثنائية الأبعاد. يأتي العمق لاحقًا بقياس أو توقع مسافة فعلية ومقارنتها بعمق المحرك المرجعي. يستخدم المحاكي حركة سيارة على أرض مستوية وتصادمًا هندسيًا مبسطًا.

##### إصدار V3

افتح `Masar60_V3_Autonomous.html` مباشرة في المتصفح ثم اختر **شغّل ONNX**. اختر حلبة Ridge لعرض الحلبة المحجوزة، واستخدم زر حفظ سجل الاستدلال عند الحاجة إلى تدقيق الأوامر. توضح [وثيقة النتائج](docs/RESULTS_AR.md) نطاق الاختبار وحدود تعلم الفرملة. يحوي مجلد `docs/` دليل التشغيل وتقرير المناقشة والدراسة الزمنية.

إعادة جمع البيانات والتحقق من المزامنة ممكنان بالأوامر التالية بعد تثبيت Node.js وPython وChromium واعتماديات التدريب. استخدم مجلدًا جديدًا عند إعادة الجمع.

```bash
npm ci
python -m pip install -r training/requirements.txt
npx playwright install chromium
node tools/collect.mjs --output dataset
python tools/audit-dataset.py dataset --raw --output results/dataset_audit.json
python training/train_bc.py --dataset dataset --output models --candidates candidates
for epoch in 06 14 26; do
  MASAR_BENCHMARK_METHODS=model node tools/evaluate-closed-loop.cjs \
    "candidates/epoch-$epoch.onnx" dataset/manifest.json "results/validation/epoch-$epoch.json" val 3
done
python tools/select-policy.py --candidates candidates --output models/masar60_bc.onnx \
  --report results/selection.json results/validation/epoch-*.json
node tools/evaluate-closed-loop.cjs models/masar60_bc.onnx \
  dataset/manifest.json results/ridge_closed_loop.json test 4
npm run build
node tools/build-depth.mjs
node tools/build-hills.mjs
node --test test/*.test.mjs test/*.cjs
```

يحتوي الإصدار المجمّع على ONNX Runtime Web والنموذج، ويدعم التشغيل المحلي على WebGL 2 عبر Chromium. حزمة البيانات المنفصلة تضم الصور الخام وCSV وNPZ والملخصات.

---

<a id="appendix-127"></a>
### م127 · README_AR.md

[المصدر في الفهرس](#m127)

#### حزمة تشغيل Udacity المرجعية

تضم الحزمة نسخ عمل لخمسة دفاتر وثلاثة سكربتات وثلاثة ملفات أوزان وأرشيف تسجيلات القيادة. عُدلت مسارات نسخ العمل لتشير إلى `/content/Udacity_Legacy_Colab`. حُفظت المخرجات التاريخية. تجد الأصول في `01_Colab_Notebooks`، وإصدار Masar60 V3 في مجلد المشروع المستقل.

##### التشغيل في Colab

يمكن فك الحزمة من Drive داخل الجلسة السحابية. إذا كان المجلد مشتركًا، عدّل مسار الحزمة بحسب موقعه في My Drive.

```python
from google.colab import drive
from zipfile import ZipFile

drive.mount('/content/drive')
bundle = '/content/drive/MyDrive/CV_SelfDriving_ImitationLearning_Project/Udacity_Legacy/02_Runtime_and_Models/Udacity_Legacy_Colab.zip'
with ZipFile(bundle) as project:
    project.extractall('/content')
```

استخدم الدفاتر بالترتيب 00 للتحقق من البيانات، و1 لتدريب PilotNet، و2 للاستدلال والعرض، و3 لمقارنة CNN-GRU والتدفق البصري. نسخة Video Generator تضيف تصدير الفيديو. استخدم الأوزان المرفقة عند بدء الاستدلال. بعض الدفاتر تستدعي مجموعة Udacity العامة عند التشغيل.

فُحصت بنية دفاتر العمل، وصياغة الخلايا والسكربتات، وسلامة أرشيفات الأوزان والبيانات. لم تُشغّل جلسة تدريب Colab جديدة ضمن عملية تنظيم الملفات.

---
