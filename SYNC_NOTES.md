# Drive → GitHub Sync Notes

- المصدر: مجلد Drive المقدم من المستخدم.
- النسخ الرسمية الحالية المعتمدة: `01_Masar60_V5_Active` للإصدار V5.2، و`03_Masar60_V6_RealWorld_nuScenes` للإصدار V6.1.
- لم يوجد مستودع GitHub مطابق باسم Masar60 عند بدء المزامنة، لذلك أُنشئ مستودع خاص مستقل.
- تم رفع مواد V5.2: source، notebooks، evaluation reports، WebSim، README، requirements، والتحليل.
- تمت إضافة مواد V6.1: ملفات Python، دفاتر Jupyter، والتقرير التقني التكميلي PDF.
- V5.2 هو فرع المحاكاة والقيادة المغلقة الحلقة، بينما V6.1 فرع real-world perception/trajectory على `nuScenes mini`. لا ينبغي دمج أرقام التقييم بين الفرعين في جدول واحد.
- تم استبعاد checkpoints وdatasets وONNX والـ weights الثنائية والفيديوهات لتجنب مستودع ضخم أو رفع artifacts غير مناسبة لـ Git العادي.
- تم اجتياز فحص syntax لملفات Python الأساسية.
- التقرير التكميلي V6.1 مؤرخ 2026-12-05، ويذكر أن نتائجه مبنية على ملفات محفوظة ولم يُعد تشغيل التدريب أو التقييم أثناء إعداد التقرير.
