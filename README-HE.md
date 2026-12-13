# מצא לי על שרת עצמאי

החבילה כוללת את קוד האתר, את קוד החיפוש בצד השרת ותוצר מוכן להפעלה. היא דורשת Node.js 24 ומעלה ואינה צריכה התקנת חבילות npm. [הורדת Node.js](https://nodejs.org/en/download)

## הפעלה ראשונה

פתחו את ה־ZIP והיכנסו לתיקייה שמכילה את `package.json`. השתמשו בפקודות הבאות ב־Linux.

```sh
cp .env.example .env
npm start
```

ב־Windows השתמשו ב־PowerShell.

```powershell
Copy-Item .env.example .env
npm start
```

פתחו בדפדפן שעל השרת את `http://127.0.0.1:3000`. אם זה שרת מרוחק, אפשר לבדוק דרך העברת פורט ב־SSH או להגדיר את הדומיין לפי ההמשך.

כדי להפעיל חיפושי מוצרים, מלונות וטיסות, ערכו את `.env` והגדירו בו `SEARCHAPI_KEY` מהחשבון שלכם. לאחר השינוי הפעילו את השרת מחדש. הכשרות לפי ברקוד ומדריכי האוכל הכשר זמינים בלי המפתח. חיפוש ברקודים במאגר הציבורי מצריך חיבור אינטרנט יוצא. [SearchApi](https://www.searchapi.io/)

## גישה מהטלפון דרך דומיין ו־HTTPS

השרת מאזין כברירת מחדל לכתובת מקומית. הדוגמה הבאה משתמשת ב־Caddy כחזית HTTPS ומוסיפה שם משתמש וסיסמה, כדי להשאיר את האתר פרטי גם בשרת החדש.

1. הפנו את הדומיין לשרת, ודאו ש־Caddy יכול לקבל חיבורים מבחוץ בפורטים 80 ו־443, והתקינו את Caddy. הדוגמה משתמשת ב־`basic_auth` מ־Caddy 2.8 ומעלה. [התקנת Caddy](https://caddyserver.com/docs/install)
2. הוסיפו ל־`.env` שורה עם הדומיין שלכם, לדוגמה `PUBLIC_URL=https://find.example.com`. השאירו את `HOST=127.0.0.1` והפעילו את Node מחדש. אם בחרתם פורט אחר, התאימו אותו גם בדוגמת Caddy.
3. הריצו `caddy hash-password` והקלידו סיסמה כשתתבקשו. החליפו ב־`Caddyfile.example` את הדומיין ואת הטקסט `REPLACE_WITH_CADDY_PASSWORD_HASH`. שם המשתמש בדוגמה הוא `matza`. הוסיפו את המקטע לקובץ ההגדרות של Caddy. [אימות משתמשים ב־Caddy](https://caddyserver.com/docs/caddyfile/directives/basic_auth)
4. ב־Linux עם Caddy כשירות מערכת, בדקו את קובץ ההגדרות וטענו אותו מחדש.

```sh
sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
sudo systemctl reload caddy
```

פתחו את כתובת ה־HTTPS בטלפון והתחברו עם המשתמש והסיסמה שהגדרתם. HTTPS מאפשר לדפדפן לבקש גישה למצלמה. השתמשו בשורש של דומיין או תת־דומיין, כי נתיבי החיפוש מתחילים ב־`/api/`.

## הפעלה אוטומטית אחרי אתחול ב־Linux

הקובץ `matza-li.service.example` מיועד לשרת עם systemd. בדוגמה הקבצים נמצאים ב־`/srv/matza-li`, ותהליך האתר רץ כמשתמש מערכת בשם `matza`. התאימו את הנתיבים ואת המשתמש אם בחרתם אחרים. בדקו את נתיב Node עם `command -v node`.

צרו את משתמש המערכת אם טרם יצרתם אותו, תנו לו הרשאת קריאה לתיקיית האתר והגבילו את הקריאה מ־`.env` לחשבון שמריץ את האתר. הריצו את פקודות ההתקנה מתוך תיקיית האתר.

```sh
sudo install -m 644 matza-li.service.example /etc/systemd/system/matza-li.service
sudo systemctl daemon-reload
sudo systemctl enable --now matza-li
sudo systemctl status matza-li
```

אם יש לכם אחסון שמספק אפשרות להרצת Node.js, הגדירו את `server.mjs` כקובץ הפעלה ואת משתני הסביבה בממשק האחסון. חבילה שמספקת רק PHP או העלאת קבצים סטטיים דורשת שירות Node נוסף.

## קוד ותחזוקה

- `web/` מכילה את המסכים ואת הקבצים שמוצגים בדפדפן. `worker/` מכילה את קוד החיפוש. `server.mjs` מפעיל אותו על Node.js.
- אחרי שינוי בקוד הריצו `npm run build` והפעילו מחדש את השרת. התוצר נמצא ב־`dist/server/index.js`.
- שמרו את `.env` בשרת. קובץ הדוגמה נטול מפתחות.
- ה־APK הקיים פותח את כתובת Sites. כדי שייפתח בדומיין החדש, צריך לבנות APK שמוגדר לכתובת שלכם. בינתיים אפשר לפתוח את האתר החדש ישירות בדפדפן בטלפון.
