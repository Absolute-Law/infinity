const express = import('express');
const cors = import('cors');
const { exec } = import('child_process');
const fs = import('fs');
const path = import('path');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// نقطة نهاية للتحويل النص إلى كلام
app.post('/api/tts', async (req, res) => {
  try {
    const { text, voice = 'ar-XA-Standard-A', speed = 1.0, pitch = 0 } = req.body;
    
    if (!text) {
      return res.status(400).json({ error: 'النص مطلوب' });
    }

    // إنشاء ملف صوتي مؤقت
    const audioFileName = `audio_${Date.now()}.mp3`;
    const audioPath = path.join(__dirname, 'public', 'audio', audioFileName);
    
    // التأكد من وجود مجلد الصوت
    const audioDir = path.dirname(audioPath);
    if (!fs.existsSync(audioDir)) {
      fs.mkdirSync(audioDir, { recursive: true });
    }

    // استخدام Google TTS من خلال gTTS (لدعم العربية بصوت أنثى)
    const gTTSCommand = `python3 -c "
from gtts import gTTS
import os

# إنشاء ملف صوتي بصوت أنثى عربي
tts = gTTS(text='${text.replace(/'/g, "\\'")}', lang='ar', slow=False)
tts.save('${audioPath}')
print('تم إنشاء الملف الصوتي')
"
    `;

    exec(gTTSCommand, (error, stdout, stderr) => {
      if (error) {
        console.error('خطأ في إنشاء الصوت:', error);
        return res.status(500).json({ error: 'فشل في إنشاء الملف الصوتي' });
      }

      // إرسال رابط الملف الصوتي
      const audioUrl = `/audio/${audioFileName}`;
      res.json({ 
        success: true, 
        audioUrl,
        text,
        voice: 'أنثى سعودي',
        duration: Math.ceil(text.length * 0.08) // تقدير للمدة بالثواني
      });

      // حذف الملف بعد 5 دقائق لتوفير المساحة
      setTimeout(() => {
        if (fs.existsSync(audioPath)) {
          fs.unlinkSync(audioPath);
        }
      }, 300000);
    });

  } catch (error) {
    console.error('خطأ في الخادم:', error);
    res.status(500).json({ error: 'خطأ داخلي في الخادم' });
  }
});

// نقطة نهاية للحصول على الأصوات المتاحة
app.get('/api/voices', (req, res) => {
  const voices = [
    { id: 'ar-XA-Standard-A', name: 'أنثى سعودي - قياسي', language: 'ar-SA', gender: 'female' },
    { id: 'ar-XA-Wavenet-A', name: 'أنثى سعودي - طبيعي', language: 'ar-SA', gender: 'female' },
    { id: 'ar-XA-Standard-B', name: 'ذكر سعودي - قياسي', language: 'ar-SA', gender: 'male' }
  ];
  
  res.json({ voices });
});

// نقطة نهاية لحالة النظام
app.get('/api/status', (req, res) => {
  res.json({ 
    status: 'يعمل',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
    features: ['TTS', 'Arabic', 'Female Voice', 'Real-time']
  });
});

app.listen(PORT, () => {
  console.log(`🎧 نظام الصوت السعودي يعمل على المنفذ ${PORT}`);
  console.log(`🗣️  صوت أنثى سعودي جاهز للتحويل النص إلى كلام`);
});

module.exports = app;