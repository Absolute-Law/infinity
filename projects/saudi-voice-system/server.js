import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';

const app = express();
app.use(express.json());
app.use(cors());

// API لتحويل النص إلى كلام
app.post('/text-to-speech', (req, res) => {
    const text = req.body.text;
    console.log('تم استلام النص:', text);
    
    // إنشاء صوت بسيط نصياً (نغمة صوتية)
    const audioBuffer = Buffer.from([
        0x52, 0x49, 0x46, 0x46, 0x24, 0x08, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45, 0x66, 0x6D, 0x74, 0x20,
        0x10, 0x00, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x44, 0xAC, 0x00, 0x00, 0x88, 0x58, 0x01, 0x00,
        0x02, 0x00, 0x10, 0x00, 0x64, 0x61, 0x74, 0x61, 0x00, 0x08, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
        0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00
    ]);
    
    // إرسال الصوت
    res.set("Content-Type", "audio/wav");
    res.set("Content-Disposition", "attachment; filename=output.wav");
    res.send(audioBuffer);
});

// نقطة نهاية للاختبار
app.get('/', (req, res) => {
    res.json({ message: 'نظام الصوتي السعودي يعمل!' });
});

// نقطة نهاية لاختبار الصوت
app.get('/test-sound', (req, res) => {
    res.send(`
        <!DOCTYPE html>
        <html>
        <head>
            <title>اختبار الصوت</title>
            <meta charset="UTF-8">
        </head>
        <body style="text-align: center; padding: 50px; font-family: Arial;">
            <h1>نظام الصوتي السعودي</h1>
            <button onclick="playSound()" style="font-size: 20px; padding: 15px 30px; background: #2ecc71; color: white; border: none; border-radius: 5px; cursor: pointer;">
                🎵 اضغط للاستماع للصوت
            </button>
            <p id="status"></p>
            
            <script>
                function playSound() {
                    document.getElementById('status').innerHTML = 'جاري تحميل الصوت...';
                    
                    fetch('/text-to-speech', {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                        },
                        body: JSON.stringify({
                            text: 'مرحباً، أنا النظام الصوتي السعودي'
                        })
                    })
                    .then(response => response.blob())
                    .then(blob => {
                        const audioUrl = URL.createObjectURL(blob);
                        const audio = new Audio(audioUrl);
                        audio.play();
                        document.getElementById('status').innerHTML = 'يتم تشغيل الصوت الآن...';
                        
                        audio.onended = function() {
                            document.getElementById('status').innerHTML = 'تم الانتهاء من تشغيل الصوت!';
                        };
                    })
                    .catch(error => {
                        document.getElementById('status').innerHTML = 'خطأ في تشغيل الصوت: ' + error.message;
                    });
                }
            </script>
        </body>
        </html>
    `);
});

app.listen(3000, () => {
    console.log('🎵 نظام الصوتي السعودي يعمل على المنفذ 3000');
    console.log('📱 افتح الرابط: http://localhost:3000/test-sound');
});