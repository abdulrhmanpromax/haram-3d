<div align="center">

# المسجد النبوي 3D

### Al-Masjid an-Nabawi 3D

**A first-person 3D visit to Al-Masjid an-Nabawi in the browser — from the outer courtyard, through King Fahd Gate, into the portico — with cinematic lighting, the real Madinah Adhan and 3D positional audio.**

[![License: MIT](https://img.shields.io/badge/LICENSE-MIT_CODE-D4A017?style=for-the-badge&logo=opensourceinitiative&logoColor=0C1B3D)](LICENSE)
![Three.js](https://img.shields.io/badge/THREE.JS-0.188-0C1B3D?style=for-the-badge&logo=threedotjs&logoColor=D4A017)
![Vite](https://img.shields.io/badge/VITE-8-111318?style=for-the-badge&logo=vite&logoColor=D4A017)
![JavaScript](https://img.shields.io/badge/JAVASCRIPT-ES_MODULES-0C1B3D?style=for-the-badge&logo=javascript&logoColor=D4A017)
![Arabic UI](https://img.shields.io/badge/UI-ARABIC_RTL-111318?style=for-the-badge&logo=googletranslate&logoColor=D4A017)
[![Visit in 3D](https://img.shields.io/badge/START%20THE%20VISIT-abdulrhmanpromax.github.io-D4A017?style=for-the-badge&logo=googlechrome&logoColor=0C1B3D)](https://abdulrhmanpromax.github.io/haram-3d/)

[**Run it locally**](#run-it-locally) · [**Controls**](#controls) · [**Credits**](#credits) · [**العربية**](#العربية)

</div>

> An independent, personal project built for the love of the place. It is not an official model of the mosque and is not affiliated with its administration.

<img src="docs/preview.jpg" width="100%" alt="Al-Masjid an-Nabawi 3D in game — King Fahd Gate 20-22, the courtyard and the portico">

---

## What it is

A quiet, first-person walk through a 3D reconstruction of the Prophet's Mosque in Madinah. The scene is built to the mosque's real proportions — `417.5 m × 292.9 m`, a `98,755 m²` footprint, a `1,668 m` perimeter, ten minarets (six at `104 m`, four at `70 m`), a `13 m` qibla wall and a `7.6 m` portico ceiling — then dressed with marble, brass, carpet and gold ornament textures, and lit with ACES filmic tone mapping.

## What you can do

- **Walk in.** Start in the courtyard, pass through King Fahd Gate (20–22) and move down the portico between the columns.
- **Sit and stand** anywhere with `C`, and move at a brisk walking pace with `Shift`.
- **Interact** by aiming the crosshair and pressing `E`: the Quran shelves open a reading modal, the Tahfeez circle, Zamzam and the sitting spots are all reachable in the scene.
- **Listen.** The Madinah Adhan plays positionally from the courtyard, the hall has a real convolution reverb built from an impulse response, and nearby visitors and the Tahfeez teacher speak in 3D-positioned audio. Seven recitations by Sheikh Ali Al-Hudhaify are bundled: Al-Fatiha, Al-Falaq, Al-Ikhlas, An-Nas, Al-Mulk, Ar-Rahman and Yasin.
- **Crowd and detail.** 31 people are placed around the hall (worshippers, a seated student, the Tahfeez teacher, visitors), with the chandelier, mihrab, minbar and Rawdah screen as separate models.
- **Works on mobile.** A touch d-pad and a «جلوس» button replace the keyboard on phones.

## Controls

| Input | Action |
| :--- | :--- |
| `W A S D` / arrows | Walk |
| Mouse / drag | Look around |
| `Shift` | Brisk walking pace |
| `C` | Sit / stand |
| `E` | Interact (Quran, Tahfeez circle, Zamzam) |
| Touch | On-screen d-pad + «جلوس» |

## Tech

- **Three.js `0.188`** with `GLTFLoader` + `DRACOLoader` for the compressed `.glb` scene pieces, and `InstancedMesh` for the repeated columns and props.
- **Vite 8** for the dev server and build.
- **Cinematic camera rig** (`src/core/cinemaCamera.js`): ACES filmic lighting, damped movement and natural head-bob.
- **Spatial audio** (`src/audio/haramAudio.js`): `PositionalAudio`, `ConvolverNode` reverb from a real impulse response, gate-distance fade.
- **Arabic RTL HUD** with an entry screen, status pill, crosshair and a Quran reading modal.
- Every object placement, human and audio spot is read from JSON in `src/data/`, so the scene can be rearranged without touching code.

## Run it locally

**Open the live visit: https://abdulrhmanpromax.github.io/haram-3d/** — press **ابدأ الجولة**.

```bash
git clone https://github.com/abdulrhmanpromax/haram-3d.git
cd haram-3d
npm install
npm run dev
```

Open the URL Vite prints (usually **http://localhost:5173**) and press **ابدأ الجولة**.

Production build:

```bash
npm run build      # output in dist/
npm run preview    # serve the built version
```

## Project structure

```
index.html              Entry screen, RTL HUD and touch controls
src/main.js             Bootstrap, renderer, loop
src/core/               Cinema camera, player controller, interaction raycast
src/world/              Hall loader, architecture, details, materials
src/ui/hud.js           Arabic HUD and Quran modal
src/audio/              Adhan, ambience, positional voices, reverb
src/data/               sceneConfig.json and object placements
public/scene/           hall, chandelier, mihrab, minbar, Rawdah screen (.glb)
public/humans/          Rigged people (.glb)
public/textures/        Marble, carpet, brass and gold ornament
public/audio/           Adhan, ambience, impulse response, recitations
scripts/bridge.mjs      Asset pipeline from the source Drive folder
```

## Credits

**Code:** MIT (see [LICENSE](LICENSE)).

**Third-party media** keep their own licenses, marked in the file names under `public/audio/` and `public/humans/` — a mix of CC0, CC BY 3.0/4.0, CC BY-NC and CC BY-ND sources (Wikimedia Commons, IslamHouse and others), including the Madinah Adhan, the hall ambience, the reverb impulse response, the visitor voices and the rigged people. Check those files before reusing them commercially.

---

<div dir="rtl" id="العربية">

## العربية — المسجد النبوي 3D

جولة افتراضية هادئة تبدأ من الساحة الخارجية مروراً بالبوابة المفتوحة نحو الرواق الداخلي، بإضاءة سينمائية وحركة واقعية، مبنية بمقاييس المسجد النبوي الحقيقية: مساحة `98,755 م²`، محيط `1,668 م`، عشرة مآذن (ستة بارتفاع `104 م` وأربعة بارتفاع `70 م`)، جدار قبلة بارتفاع `13 م`، وسقف رواق بارتفاع `7.6 م`.

### ماذا يمكنك أن تفعل

- **تدخل من الساحة** عبر باب الملك فهد (20–22) وتمشي في الرواق بين الأعمدة.
- **تجلس وتقوم** بالزر `C`، وتمشي بخطوة أسرع بالزر `Shift`.
- **تتفاعل** بتوجيه المؤشر والضغط على `E`: رفوف المصاحف تفتح نافذة قراءة، وحلقة التحفيظ وماء زمزم وأماكن الجلوس كلها في المشهد.
- **تسمع** أذان المدينة بمكان محدد في الساحة، وصدىً حقيقياً داخل القاعة، وأصوات الزوار ومعلّم التحفيظ بتوزيع صوتي ثلاثي الأبعاد، مع سبع تلاوات للشيخ علي الحذيفي: الفاتحة، الفلق، الإخلاص، الناس، الملك، الرحمن، يس.
- **الحشد والتفاصيل:** 31 شخصاً موزعين في القاعة، مع الثريا والمحراب والمنبر ومقصورة الروضة كموديلات مستقلة.
- **يعمل على الجوال** بأزرار لمسية وزر «جلوس».

### التشغيل

```bash
npm install
npm run dev
```

### التحكم

`WASD` أو الأسهم للمشي · الفأرة أو السحب للالتفات · `Shift` مشي سريع · `C` جلوس وقيام · `E` تفاعل.

### الحقوق

الكود برخصة **MIT**. الوسائط الخارجية (الأصوات والمجسمات) تحتفظ برخصها الأصلية كما هو مكتوب في أسماء الملفات داخل `public/audio/` و`public/humans/`.

</div>

## Scene assets note

`public/scene/haram_hall_prototype.glb` is an early, incomplete hall prototype (15 meshes, no arcade/column detailing), so `scene.hallModel` stays `null` and the hall is built procedurally from `src/data/sceneConfig.json` + `src/data/haramDetails.json`. Point `hallModel` at a finished GLB when one exists.
