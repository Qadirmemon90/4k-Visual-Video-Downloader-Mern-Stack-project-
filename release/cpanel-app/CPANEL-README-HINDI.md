# 4K Visual को cPanel पर Deploy करना

इस ZIP में React की source files या development server चलाने की जरूरत नहीं है। Built website और Node API एक Passenger application से चलते हैं।

## Hosting में क्या होना चाहिए

- cPanel में **Application Manager** या **Setup Node.js App**
- Node.js 20.19 या नया; Node.js 22 बेहतर है
- SSH/Terminal या cPanel का **Run NPM Install** button
- HTTPS/AutoSSL
- MongoDB Atlas connection के लिए outbound port 27017 की अनुमति

अगर hosting में Node.js application का option नहीं है, यह project केवल `public_html` में PHP website की तरह नहीं चल सकता। Hosting provider से Node.js/Passenger enable करवाएँ या Node-compatible VPS/hosting इस्तेमाल करें।

## 1. MongoDB Atlas तैयार करें

1. MongoDB Atlas में project और cluster बनाएँ।
2. केवल इस website के लिए database user बनाएँ।
3. cPanel server का outgoing public IP Atlas **Network Access** में `/32` के साथ जोड़ें।
4. संभव हो तो `0.0.0.0/0` इस्तेमाल न करें।
5. Drivers वाला `mongodb+srv://...` connection string copy करें। Password में special characters हों तो URL-encode करें।

## 2. Files upload करें

1. cPanel File Manager खोलें।
2. home directory में `4kvisual-app` folder बनाएँ। इसे `public_html` के अंदर रखने की जरूरत नहीं है।
3. `4k-visual-cpanel.zip` upload करके इसी folder में extract करें।
4. Confirm करें कि `app.js`, `package.json`, `client`, `server`, और `shared` सीधे application root में हैं; किसी extra nested folder में नहीं।

## 3. Node application बनाएँ

### cPanel Application Manager

1. **Software → Application Manager → Register Application** खोलें।
2. Application root: `4kvisual-app`
3. Application URL: आपका domain या subdomain
4. Environment: `Production`
5. Startup file: `app.js`
6. Register/Save करें।

### CloudLinux Setup Node.js App

1. **Software → Setup Node.js App → Create Application** खोलें।
2. Node version: 20.19+ या 22
3. Application mode: `Production`
4. Application root: `4kvisual-app`
5. Application URL: आपका domain/subdomain
6. Startup file: `app.js`
7. Create करें।

## 4. Environment variables लगाएँ

Application screen के Environment Variables section में `env.production.example` की सभी values डालें। `PORT` न बनाएँ—Passenger स्वयं देता है।

सबसे महत्वपूर्ण:

- `APP_URL` और `CORS_ORIGIN` में वही `https://` domain
- Atlas वाला `MONGODB_URI`
- अगर logs में `querySrv ECONNREFUSED` आए तो `MONGODB_DNS_SERVERS=1.1.1.1,8.8.8.8`
- दो अलग random secrets: `SESSION_SECRET`, `DATA_ENCRYPTION_KEY`
- पहली बार के लिए admin email/password
- Provider URL/token production launch के बाद **Admin → Providers** से सुरक्षित रूप से भरें। `*_PROVIDER_API_URL` और `*_PROVIDER_API_TOKEN` केवल optional emergency fallback हैं।
- Contact email भेजने के लिए cPanel mailbox की `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, और `SMTP_FROM_EMAIL` values लगाएँ। SMTP न लगाने पर भी messages **Admin → Messages** में सुरक्षित रहेंगे।
- GA4 dashboard के लिए service account email और PEM private key का base64 `GA_SERVICE_ACCOUNT_PRIVATE_KEY_BASE64` में लगाएँ। Measurement ID और Property ID **Admin → Analytics setup** में भरे जाएँगे।

Random secret बनाने के लिए अपने PC पर:

```powershell
[Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
```

अगर cPanel environment variables उपलब्ध नहीं हैं तो `env.production.example` की copy `.env` नाम से application root में रखें और permissions `600` करें। `.env` web-accessible directory में न रखें।

## 5. Dependencies install करें

cPanel का **Run NPM Install** button दबाएँ, या application terminal में:

```bash
npm install --omit=dev
```

## 6. एक Super Admin बनाएँ

Application environment active करके एक बार चलाएँ:

```bash
npm run seed:admin
```

Success के बाद `ADMIN_INITIAL_PASSWORD` environment variable हटा दें। दूसरी बार seed command नया admin नहीं बनाएगी।

## 7. Restart और test

cPanel में Restart दबाएँ। Terminal वाले server पर:

```bash
mkdir -p tmp
touch tmp/restart.txt
```

फिर check करें:

- `https://your-domain.com/`
- `https://your-domain.com/admin/login`
- `https://your-domain.com/api/health/live`
- `https://your-domain.com/api/health/ready`
- `https://your-domain.com/robots.txt`
- `https://your-domain.com/sitemap.xml`

Ready endpoint में MongoDB `up` होना चाहिए।

## Update कैसे करें

1. नया cPanel ZIP बनाएँ।
2. पुरानी `.env`/cPanel variables को न बदलें।
3. `client`, `server`, `shared`, `app.js`, `package.json` replace करें।
4. `npm install --omit=dev` चलाएँ।
5. `tmp/restart.txt` touch करें।
6. health URLs और admin login check करें।

## Provider downloads

Admin → Providers में approved gateway URL और write-only Bearer token save करें। Token database में `DATA_ENCRYPTION_KEY` से encrypted रहता है और बाद में screen/API में वापस नहीं दिखता। Provider तभी enable करें जब authorized gateway status **configured** दिखे। Gateway में `POST /metadata` और streaming `GET /download` contract लागू होना चाहिए; पूरी specification repository के `README.md` में है। केवल toggle चालू करने से कोई fake downloader activate नहीं होता। Shared cPanel hosting बड़ी video streams पर CPU, execution-time या bandwidth limits लगा सकती है; provider launch से पहले host limits verify करें।

## AdSense

Ads को download button जैसा न दिखाएँ और download के लिए ad click/view जरूरी न करें। Publisher ID, consent और placement admin से configure करें। Production domain approve होने से पहले AdSense enable न करें।
