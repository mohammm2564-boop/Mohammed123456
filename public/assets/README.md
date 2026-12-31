# دليل وضع ملفات الأصول الحقيقية (GLTF / GLB / KTX2 / Radio)

للوصول إلى أعلى مستوى من الواقعية واستبدال النماذج الهندسية الاحتياطية (Fallback) بنماذج احترافية، ضع ملفاتك داخل المسارات التالية ثم فعّل `USE_EXTERNAL_GLB_ASSETS = true` داخل `src/game/assetLoader.ts`:

## 1. نماذج المركبات (`public/assets/models/vehicles/`)
- `ghmarah_2026.glb` — غمارة 2026
- `hilux.glb` — هايلكس
- `shas.glb` — شاص / لاندكروزر
- `bus.glb` — باص نقل
- `dina.glb` — دينا شحن
- `bike.glb` — دراجة نارية

يفضل أن تكون المركبات بمقياس **1 وحدة = 1 متر**، متجهة للأمام على المحور `-Z`، وتكون نقطة الارتكاز (Pivot) في المنتصف السفلي على مستوى الأرض (`Y = 0`).

## 2. نماذج البيئة واللافتات (`public/assets/models/world/`)
- `yemeni_house_stone.glb` — منزل حجري يمني تقليدي
- `yemeni_shop.glb` — دكان / محل على جانب الطريق
- `fuel_station.glb` — محطة وقود
- `road_sign.glb` — لوحة إرشادية عربية

## 3. الخامات المضغوطة (`public/assets/textures/`)
- `basis/` — ملفات transcoder الخاصة بـ `KTX2Loader` (يمكن نسخها من `node_modules/three/examples/jsm/libs/basis/`)
- `asphalt_color.ktx2`، `asphalt_normal.ktx2`، `terrain_rock.ktx2`

## 4. صوتيات الراديو والموسيقى (`public/assets/audio/radio/`)
ضع ملفات `.mp3` أو `.ogg` هنا واربط مساراتها في `src/data/radio.ts` داخل الحقل `audioUrl`.
في حال عدم وجود الملفات، سيعمل محرك الصوت المدمج (Web Audio API) تلقائياً كوضع احتياطي.
