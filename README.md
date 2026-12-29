<h1 align="center">Clawd Office</h1>

<p align="center">
  VS Code ichidagi piksel ofis: Claude Code agentlari unda <b>Clawd'lar jamoasi</b> bo'lib ishlaydi.<br/>
  Siz Bosh agentga yozasiz, u ishni mutaxassislarga bo'lib beradi va natijasini sizga aytadi.
</p>

<p align="center">
  <a href="https://github.com/otabek-011/Clawd-Office/releases/latest"><b>⬇️ Yuklab olish (v2.1.0)</b></a>
</p>

<p align="center"><img src="docs/rasmlar/umumiy.png" alt="Chapda jamoa suhbati, o'rtada piksel ofis, o'ngda Bosh agent bilan chat" width="900"/></p>

## Imkoniyatlari

- **Jamoa.** Bosh agent va 7 mutaxassis, har birining o'z vazifasi va kiyimi bor.
- **Jamoa suhbati.** Chap tomonda agentlarning o'zaro yozishmasi jonli chiqadi: kim kimga ish berdi, nima topdi, qanday hisobot qaytardi.
- **Chat ofisning o'zida.** Buyruqni yozasiz, javob sarlavha, ro'yxat, jadval va kod bloklari bilan tartibli chiqadi. Clawd ochilmagan bo'lsa, o'zi ochiladi.
- **Boshqaruv paneli.** Kim ishlayapti, kim bo'sh, kim javobingizni kutmoqda. Bitta tugma bilan yopiladi va ochiladi.
- **Jonli ofis.** Clawd'lar yuradi, stolida ishlaydi, hujjat o'qiydi. Mushuk va kuchukcha xohlagan joyida sayr qiladi.
- **API kalit kerak emas.** Kompyuteringizdagi Claude Code va uning hisobi ishlatiladi.

<p align="center"><img src="docs/rasmlar/ofis.png" alt="Clawd'lar stollarida ishlayotgan piksel ofis, ichida mushuk va kuchukcha" width="700"/></p>

## Jamoa

<p align="center"><img src="docs/rasmlar/jamoa.png" alt="Sakkizta Clawd: Bosh agent, Dasturchi, Oshpaz, Tadqiqotchi, Rassom, Kiberxavfsizlik, Shifokor, Astronavt" width="860"/></p>

| Kim | Ishi |
|---|---|
| **Bosh agent** | Siz bilan gaplashadi, ishni taqsimlaydi, natijani tekshirib yetkazadi |
| **Dasturchi** | Kod yozadi, o'zgartiradi, test qo'shadi |
| **Oshpaz** | Dasturni yig'adi, ishga tushiradi, relizga tayyorlaydi |
| **Tadqiqotchi** | Internet va hujjatlardan ma'lumot topadi, manbasini ko'rsatadi |
| **Rassom** | Interfeys va dizayn bilan shug'ullanadi |
| **Kiberxavfsizlik** | Loyihangizni hujumchi ko'zi bilan sinaydi, teshiklarini aytadi |
| **Shifokor** | Xatoning asl sababini topadi |
| **Astronavt** | Katta yoki notanish kodni o'rganib, xaritasini chizadi |

## Qanday ishlaydi

Misol: ataylab ikkita zaiflik qoldirilgan kichik veb-dastur. Bosh agentga *"server.js dasturimni tashqaridan hujum qilib tekshirtir"* deb yozildi.

**1. Bosh agent ishni Kiberxavfsizlik mutaxassisiga berdi.** Mutaxassis ofisda uning yonida paydo bo'ldi.

<p align="center"><img src="docs/rasmlar/ish-berildi.png" alt="Chatda ish Kiberxavfsizlikka berilgani ko'rinib turibdi" width="860"/></p>

**2. Mutaxassis sinab ko'rdi, Bosh agent hisobot yozdi.** Ikkala zaiflik ham topildi. Hisobotda nimalar tekshirilmagani ham aytilgan.

<p align="center"><img src="docs/rasmlar/hisobot.png" alt="Chatdagi yakuniy hisobot: topilmalar jadvali va tekshirilmagan narsalar ro'yxati" width="860"/></p>

### Jamoa suhbati

Bosh agent bir nechta mutaxassisni birga ishlata oladi. Bu misolda Kiberxavfsizlik dasturni sinayapti, Rassom esa dizayn taklif qilyapti. Ularning yozishmasi chapda ko'rinadi:

<p align="center"><img src="docs/rasmlar/jamoa-suhbati.png" alt="Jamoa suhbati paneli: Bosh agentning topshiriqlari va mutaxassislarning javoblari" width="760"/></p>

Bu Claude Code saqlaydigan haqiqiy yozishma, ko'rgazma uchun yozilgan matn emas. Mutaxassislar bir-biriga to'g'ridan-to'g'ri emas, Bosh agent orqali xabar beradi. Panel tugma bilan yopiladi, yopiqligida kelgan yangi xabarlar soni tugmada ko'rinadi.

Mutaxassisning o'zi bilan gaplashmoqchi bo'lsangiz, **Kasb tanlash** tugmasini bosing:

<p align="center"><img src="docs/rasmlar/kasb-tanlash.png" alt="Kasb tanlash ro'yxati" width="360"/></p>

## O'rnatish

**Kerak bo'ladi:** [VS Code](https://code.visualstudio.com) 1.105 yoki yangiroq va hisobingizga kirilgan [Claude Code](https://claude.com/claude-code).

**Windows, eng oson yo'li:**

1. [Relizlar](https://github.com/otabek-011/Clawd-Office/releases/latest) sahifasidan `Clawd-Office-2.1.0.zip` ni yuklab oling va papkaga oching.
2. `ORNATISH.bat` ni ikki marta bosing.
3. VS Code ochiq bo'lsa, hamma oynasini yopib qayta oching.

**Buyruq orqali (Windows, macOS, Linux):** relizdan `clawd-office-2.1.0.vsix` ni yuklab oling va:

```bash
code --install-extension clawd-office-2.1.0.vsix
```

> [!IMPORTANT]
> Asl Pixel Agents kengaytmasi bilan birga ishlamaydi, ikkalasi bir xil buyruqlardan foydalanadi. O'rnatilgan bo'lsa, avval uni o'chiring: `code --uninstall-extension pablodelucca.pixel-agents`. `ORNATISH.bat` buni o'zi so'raydi.

Loyiha Windows 11'da sinalgan. macOS va Linux'da hali sinalmagan.

## Ishlatish

1. `File → Open Folder` orqali loyihangizni oching.
2. `Ctrl+Shift+P` → `Pixel Agents: Show Panel`.
3. O'ngdagi chatga yozib, Enter bosing. Yangi qator: `Shift+Enter`.
4. Claude papkaga ishonishingizni so'rasa, ochilgan terminalda javob bering.

Panelning ⛶ tugmasi ofisni butun oynaga yoyadi.

## Xavfsizlik va cheklovlar

- **Ruxsatlar.** Agentlar kompyuteringizda buyruq bajaradi. `Settings → Agents → Permission Mode` da **Ask** yoki **Auto** ni qoldiring, **Skip** hech narsani so'ramaydi.
- **Chat tasodifiy "ha" demaydi.** Clawd ruxsat so'rab turganda chat unga matn yozmaydi, sizni terminalga yo'naltiradi.
- **Hujum sinovi faqat o'zingiznikiga.** Kiberxavfsizlik mutaxassisiga faqat sizning loyihangizni yoki egaligi tasdiqlangan manzilni sinash buyurilgan. Bu modelga berilgan ko'rsatma, texnik to'siq emas: ruxsatingiz bo'lmagan tizimni nishon qilib bermang.
- **Limit.** Har bir Clawd Claude limitingizdan sarflaydi.
- **Sozlamalar.** Live updates yoqilsa, kengaytma `~/.claude/settings.json` ga o'z hook'ini qo'shadi. O'z ma'lumotini `~/.pixel-agents` da saqlaydi.
- Interfeysning bir qismi (Settings, Layout) hali ingliz tilida.

## Koddan yig'ish

Node.js 20 yoki yangiroq kerak.

```bash
npm ci --ignore-scripts
node esbuild.js --production
cd webview-ui && npx vite build && cd ..
npx @vscode/vsce package --no-dependencies
```

| Qayerda | Nima |
|---|---|
| `core/src/team.ts` | Jamoa a'zolari va ularning vazifalari |
| `webview-ui/src/characters/` | Clawd va kiyimlari (`clawd.ts`, `professions.ts`) |
| `webview-ui/src/chat/` | Boshqaruv paneli va chat |
| `server/src/chat.ts`, `server/src/teamChat.ts` | Chat va jamoa suhbati xizmatlari |
| `server/src/teamPlugin.ts` | Jamoani Claude Code'ga ulash |

## Asosi va litsenziya

Clawd Office [Pixel Agents](https://github.com/pixel-agents-hq/pixel-agents) 1.7.0 asosida qurilgan (Pablo De Lucca va hissadorlar, MIT). Ofis, mebel, hayvonchalar, musiqa va agentlarni kuzatish tizimi o'sha loyihaniki. Uning README'si: [docs/PIXEL_AGENTS_README.md](docs/PIXEL_AGENTS_README.md).

Bu mustaqil loyiha: Anthropic yoki Pixel Agents jamoasining rasmiy mahsuloti emas. Claude va Claude Code Anthropic'ga tegishli.

Litsenziya: [MIT](LICENSE).
