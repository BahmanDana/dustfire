# DUSTFIRE 7 · City Pursuit

**[بازی آنلاین](https://atmaad.ir/games/?lang=fa) · [Play in English](https://atmaad.ir/games/?lang=en) · [Downloads / دانلود](https://github.com/BahmanDana/dustfire/releases/latest) · [English guide](#english)**

<div dir="rtl">

یک بازی سه‌بعدی رانندگی و نبرد برای مرورگر با ۲۰ خودرو، ۶ موتورسیکلت، ۱۵ نقشه و ۱۰ حالت بازی. می‌توانید تنها، دونفره روی یک دستگاه یا با ۲ تا ۸ نفر در اتاق خصوصی بازی کنید.

</div>

![Police pursuit in Metro on a rainy night — تعقیب پلیس در کلان‌شهر](docs/pursuit.png)

<div dir="rtl">

## شروع در مرورگر

۱. [بازی را باز کنید](https://atmaad.ir/games/?lang=fa). برای نسخهٔ آنلاین نیازی به نصب نیست. از مرورگری با پشتیبانی WebGL 2 و شتاب سخت‌افزاری استفاده کنید.

۲. از «گاراژ» وسیلهٔ خود را انتخاب کنید. همهٔ وسایل به‌صورت امانی در دسترس‌اند. برای شخصی‌سازی و ارتقا، وسیله را با اعتبار داخل بازی بخرید.

۳. «حالت بازی»، «بازیکنان»، «نقشه» و «زمان و هوا» را انتخاب کنید. برای اولین بازی، «فرار از پلیس» و نقشهٔ «کلان‌شهر» را پیشنهاد می‌کنیم. «شروع فرار» را بزنید و پس از شمارش معکوس گاز بدهید.

**چطور فرار کنیم؟** در چهار دقیقه با سرعت، دریفت، شکستن موانع و از کار انداختن گشت‌ها ۱۵۰۰ امتیاز بگیرید. اگر پلیس نزدیک است توقف نکنید. پشت ساختمان‌ها بپیچید تا گشت‌ها شما را گم کنند. هشت ثانیه از دید پلیس دور بمانید. در مخفیگاه سبز با سرعت کمتر از ۵۰ کیلومتر بر ساعت، چهار ثانیه کافی است. در این مدت شلیک نکنید. در بازی گروهی امتیاز مشترک است و فرار یک نفر برای پیروزی گروه کافی است.

**رالی مسلحانه** سه دور مسابقه با هشت راننده است. از نیترو و سلاح استفاده کنید. اگر نابود شوید به مسیر برمی‌گردید. برای مرحله‌های داستانی از «مسیر قهرمانی» شروع کنید.

## گوشی، دسته و بازی با دوستان

- **گوشی** را افقی بگیرید، روی نشان نارنجی فرمان بزنید و «روشن کردن» را انتخاب کنید. اجازهٔ دسترسی به حرکت را بدهید و گوشی را لحظه‌ای ثابت نگه دارید. برای پیچیدن گوشی را بچرخانید. گاز، ترمز و سلاح‌ها لمسی‌اند. اگر فرمان به یک طرف کشید، «تراز» را بزنید. حسگر را از روی نشانی HTTPS فعال کنید. در صورت نبود حسگر، فلش‌های لمسی در دسترس‌اند.
- **دستهٔ بازی** را به کامپیوتر وصل کنید و یک دکمه را فشار دهید. در «کنترل و فرمان» می‌توانید دسته را آزمایش کنید. با آنالوگ چپ بپیچید و با ماشه‌های راست و چپ گاز و ترمز بگیرید. در حالت دونفرهٔ محلی، اگر فقط یک دسته وصل باشد، بازیکن دوم را کنترل می‌کند.
- **آنلاین** در هر دستگاه «بازیکنان ← آنلاین مستقیم» را باز کنید. میزبان «ساخت اتاق خصوصی» را می‌زند و لینک دعوت یا کد هفت‌کاراکتری را برای دوستش می‌فرستد. مهمان «پیوستن» و میزبان «شروع بازی» را می‌زنند. نسخهٔ بازی همه باید یکسان باشد. صفحهٔ میزبان را باز نگه دارید.
- **آفلاین** از [صفحهٔ دانلود](https://github.com/BahmanDana/dustfire/releases/latest) فایل `Dustfire7.html` را بگیرید و در مرورگر باز کنید. برای نسخهٔ HD، بستهٔ `Dustfire7-HD.zip` را کامل استخراج کنید و `Dustfire.html` را کنار پوشهٔ `hd` نگه دارید.
- **اجرای سورس** با Node.js نسخهٔ ۲۲ یا جدیدتر، [دستورهای ساخت](#build) را اجرا کنید. فایل نهایی `dist/Dustfire.html` است. فایل `index.html` ریشهٔ مخزن قالب ساخت بازی است.

پیشرفت به‌صورت محلی در مرورگر ذخیره می‌شود. در صفحهٔ تقسیم‌شده، پروندهٔ اصلی متعلق به بازیکن اول است. [راهنمای همهٔ حالت‌ها و ارتقاها](PLAYING.md) · [راهنمای شبکه](LAN.txt)

</div>

![Touch controls during online play — نمای لمسی بازی آنلاین](docs/mobile.png)

## Controls · کنترل‌ها

| Action / عملکرد | P1 / Online | P2 / Split screen | Xbox / PlayStation |
|---|---|---|---|
| Drive / رانندگی | W A S D | ↑ ← ↓ → | Left stick + RT/LT or R2/L2 |
| Gun / مسلسل | Space | Enter | A / × |
| Missile / موشک | F | / | X / □ |
| Mine / مین | E | . | Y / △ |
| Nitro / نیترو | Left Shift | Right Shift | RB / R1 |
| Handbrake / ترمز دستی | Q | , | B / ○ |
| Special / شلیک ویژه | G | ; | D-pad ↑ |
| Change special / تعویض سلاح | T | ' | D-pad ↓ |
| Rear view / دید عقب | R | L | LB / L1 |
| Recover / بازگشت به مسیر | X | Backspace | View / Share |
| Camera / دوربین | C | C | Stick click |
| Pause / توقف | Esc | Esc | Start / Options |

## English

[Play in your browser](https://atmaad.ir/games/?lang=en) or [download the offline edition](https://github.com/BahmanDana/dustfire/releases/latest). Use a browser with WebGL 2 and hardware acceleration. Switch to Low graphics if performance drops.

1. Choose a car or motorcycle in **Garage**. Every vehicle can be borrowed. Buy a vehicle with in-game credits to customize it.
2. Choose a game mode, map, weather and time of day. Try **Police escape** in **Metro**, then press **Start pursuit**.
3. Earn 1,500 bounty in four minutes through speed, drifts, breaking obstacles and taking down patrols. Break line of sight for eight seconds or slow below 50 km/h in a green hideout for four seconds. Keep moving when surrounded. In co-op, one escaping driver wins for the team.
4. For a race, select **Combat rally**. Complete three laps, collect pickups and use weapons and nitro to pass rivals. Career has 30 missions in six chapters.

**Mobile** — Tap the orange steering wheel, enable tilt over HTTPS and hold the phone still to calibrate. Rotate to steer and touch the pedals to drive. Use Center to recalibrate or the on-screen arrows to steer manually.

**Gamepad** — Press a button to wake the controller. Check the analog gauges in Driving controls. A single connected controller drives P2 in local split screen.

**Multiplayer** — Choose Players → Direct online → Create private room. Send the invite link or seven-character code to friends. Guests choose Join room. The host starts the game and keeps the tab open. Direct online play uses PeerJS signaling and WebRTC. When a network blocks peer connections, use the shared server edition. See [LAN.txt](LAN.txt).

**Offline** — Open `Dustfire7.html` directly or extract the entire HD archive and open `Dustfire.html` beside the `hd` folder. Progress is saved in the current browser and can differ between origins and local files.

## Build

Install [Node.js](https://nodejs.org/) 22 or newer and Git. Run these commands from a terminal.

```sh
git clone https://github.com/BahmanDana/dustfire.git
cd dustfire
npm ci
npm test
npm run build:all
```

If you downloaded the source ZIP, extract it, open a terminal in the folder containing `package.json` and start at `npm ci`. On Windows PowerShell, `npm.cmd` also works.

| Output | How to run |
|---|---|
| `dist/Dustfire.html` | Open this self-contained file in a browser. |
| `dist/HD/Dustfire.html` | Keep `dist/HD/hd/` beside it. |
| `dist/static/` | Upload its contents to an HTTPS static host. Open the directory URL or its `index.html`. This edition uses direct online rooms. |
| `dist/web/` | Serve with the Node relay using `DUSTFIRE_PUBLIC=web`. |
| `dist/relay.cjs` | Run `node dist/relay.cjs` and open [localhost:8787](http://localhost:8787/). The terminal prints addresses for other devices on the LAN. |

For a local network, other players open the host computer’s LAN address and select **Shared server**. Keep the host running. On Windows, the HD ZIP includes `Start-LAN.cmd`. Server profiles and rankings are optional and scoped to the relay. Keep driver data outside the public directory.

Use `npm run build` for the standard offline edition only. Rebuild after source edits. The [game guide](PLAYING.md), [server setup](LAN.txt) and [artwork credits](ARTWORK.md) describe the remaining options and asset sources.
