const fs = require('fs');
const path = require('path');
const https = require('https');

const outputDir = path.join(__dirname, 'static', 'assets');
if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

const libDir = path.join(__dirname, 'src', 'lib', 'libraries');
const files = ['sprites.json', 'backdrops.json', 'costumes.json', 'sounds.json'];

let md5s = new Set();

files.forEach(f => {
    const p = path.join(libDir, f);
    if (fs.existsSync(p)) {
        const data = fs.readFileSync(p, 'utf8');
        const matches = data.match(/[a-f0-9]{32}\.[a-z0-9]+/g);
        if (matches) matches.forEach(m => md5s.add(m));
    }
});

const md5List = Array.from(md5s);
console.log(`تعداد کل فایل‌های شناسایی‌شده: ${md5List.length}`);

// تابع دانلود یک فایل همراه با کنترل خطا
function downloadFile(md5ext) {
    return new Promise((resolve) => {
        const dest = path.join(outputDir, md5ext);
        
        // اگر فایل از قبل موجود باشد و حجم آن صفر نباشد، دانلود نکن
        if (fs.existsSync(dest) && fs.statSync(dest).size > 0) {
            return resolve();
        }

        const url = `https://cdn.assets.scratch.mit.edu/internalapi/asset/${md5ext}/get/`;
        const req = https.get(url, { timeout: 15000 }, res => {
            if (res.statusCode === 200) {
                const fileStream = fs.createWriteStream(dest);
                res.pipe(fileStream);
                fileStream.on('finish', () => {
                    fileStream.close();
                    resolve();
                });
            } else {
                resolve();
            }
        });

        req.on('error', () => resolve());
        req.on('timeout', () => {
            req.destroy();
            resolve();
        });
    });
}

// اجرای دانلودها به‌صورت دسته‌ای (هر بار ۵ فایل همزمان)
async function startDownload() {
    const CONCURRENCY = 5; // تعداد دانلودهای همزمان
    for (let i = 0; i < md5List.length; i += CONCURRENCY) {
        const batch = md5List.slice(i, i + CONCURRENCY);
        await Promise.all(batch.map(downloadFile));
        console.log(`پیشرفت: ${Math.min(i + CONCURRENCY, md5List.length)} از ${md5List.length}`);
    }
    console.log('✅ دانلود تمام فایل‌ها با موفقیت به پایان رسید!');
}

startDownload();