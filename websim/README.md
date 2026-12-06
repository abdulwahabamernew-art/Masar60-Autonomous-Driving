# Masar60 V5.2 WebSim

ملف `Masar60_V52_Autonomous_WebSim.html` هو محاكي HTML مستقل للعرض المحلي. لا تحاول فتحه من صفحة ملفات GitHub العادية (`/blob/`)؛ GitHub يعرض المصدر فقط ولا ينفذ HTML داخل مستودع الملفات.

يحتوي `index.html` على صفحة تعريفية مختصرة للمشروع وزر مباشر لتشغيل المحاكي.

## التشغيل المحلي دون إنترنت

من مجلد المشروع:

```bash
python3 -m http.server 8000 --directory websim
```

ثم افتح:

```text
http://localhost:8000/Masar60_V52_Autonomous_WebSim.html
```

يمكن أيضًا فتح الملف مباشرة بالنقر المزدوج عليه، لكن خادمًا محليًا بسيطًا أكثر موثوقية مع واجهات JavaScript.

## التشغيل عبر GitHub Pages

يوجد Workflow باسم `Deploy Masar60 WebSim` ينشر الواجهة تلقائيًا بعد تفعيل GitHub Pages باستخدام **GitHub Actions** من:

`Repository → Settings → Pages → Build and deployment → Source: GitHub Actions`

بعد نجاح Workflow سيكون الرابط المتوقع:

```text
https://abdulwahabamernew-art.github.io/Masar60-Autonomous-Driving/
```

صفحة المحاكي المباشرة:

```text
https://abdulwahabamernew-art.github.io/Masar60-Autonomous-Driving/Masar60_V52_Autonomous_WebSim.html
```

المستودع عام (`Public`) حتى تكون صفحة العرض متاحة للمناقشة والمشاركة.
