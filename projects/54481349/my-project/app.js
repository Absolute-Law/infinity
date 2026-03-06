/**
 * صوتي - تطبيق تواصل صوتي ممتع
 * وظيفة: إدارة وظائف التطبيق الرئيسية مثل التسجيل الصوتي، وإرسال الرسائل، وتأثيرات الدردشة
 */

// تهيئة المتغيرات الرئيسية
let mediaRecorder;
let audioChunks = [];
let isRecording = false;
let countdownInterval;
let cameraStream;
const messagesArea = document.getElementById('messagesArea');
const voiceBtn = document.getElementById('voiceBtn');
const sendBtn = document.getElementById('sendBtn');
const messageInput = document.getElementById('messageInput');
const voiceRecorder = document.getElementById('voiceRecorder');
const recordingTimer = document.getElementById('recordingTimer');
const stopRecording = document.getElementById('stopRecording');
const emojiBtn = document.getElementById('emojiBtn');
const emojiPicker = document.getElementById('emojiPicker');
const effectsBar = document.querySelector('.effects-bar');
const tempPhotoPreview = document.getElementById('tempPhotoPreview');
const tempCanvas = document.getElementById('tempCanvas');
const timeLeft = document.getElementById('timeLeft');
const sendPhotoBtn = document.getElementById('sendPhotoBtn');

// وظائف المؤثرات الصوتية
const applauseSound = document.getElementById('applauseSound');
const notificationSound = document.getElementById('notificationSound');

// وظيفة التهيئة الرئيسية
function initApp() {
    setupEventListeners();
    setupCamera();
}

// إعداد مستمعي الأحداث
function setupEventListeners() {
    // زر التسجيل الصوتي
    voiceBtn.addEventListener('click', toggleRecording);
    stopRecording.addEventListener('click', stopRecordingProcess);

    // إرسال الرسالة النصية
    sendBtn.addEventListener('click', sendMessage);
    messageInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendMessage();
    });

    // إدخال الإيموجي
    emojiBtn.addEventListener('click', toggleEmojiPicker);
    document.querySelectorAll('.emoji').forEach(emoji => {
        emoji.addEventListener('click', () => insertEmoji(emoji.textContent));
    });

    // زر الصورة المؤقتة
    document.querySelector('[data-effect="temp-photo"]').addEventListener('click', captureTempPhoto);
    sendPhotoBtn.addEventListener('click', sendTempPhoto);

    // مؤثرات الدردشة
    document.querySelectorAll('.effect-btn[data-effect]').forEach(btn => {
        btn.addEventListener('click', () => applyEffect(btn.dataset.effect));
    });
}

// تبديل حالة التسجيل الصوتي
function toggleRecording() {
    if (isRecording) {
        stopRecordingProcess();
    } else {
        startRecordingProcess();
    }
}

// بدء عملية التسجيل
function startRecordingProcess() {
    isRecording = true;
    voiceBtn.classList.add('recording');
    voiceRecorder.classList.add('show');
    voiceBtn.innerHTML = '<i class="fas fa-stop"></i>';
    
    // تهيئة المؤقت
    let seconds = 0;
    recordingTimer.textContent = '00:00';
    
    countdownInterval = setInterval(() => {
        seconds++;
        const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
        const secs = (seconds % 60).toString().padStart(2, '0');
        recordingTimer.textContent = `${mins}:${secs}`;
    }, 1000);

    // تهيئة ميكروفون الجهاز
    navigator.mediaDevices.getUserMedia({ audio: true })
        .then(stream => {
            mediaRecorder = new MediaRecorder(stream);
            audioChunks = [];

            mediaRecorder.ondataavailable = event => {
                audioChunks.push(event.data);
            };

            mediaRecorder.onstop = () => {
                const audioBlob = new Blob(audioChunks, { type: 'audio/wav' });
                const audioUrl = URL.createObjectURL(audioBlob);
                sendVoiceMessage(audioUrl, seconds);
            };

            mediaRecorder.start(1000);
        })
        .catch(error => {
            console.error('خطأ في الوصول إلى الميكروفون:', error);
            stopRecordingProcess();
            alert('تعذر الوصول إلى الميكروفون. يرجى التحقق من أذونات التطبيق.');
        });
}

// إيقاف عملية التسجيل
function stopRecordingProcess() {
    if (isRecording && mediaRecorder && mediaRecorder.state !== 'inactive') {
        mediaRecorder.stop();
        mediaRecorder.stream.getTracks().forEach(track => track.stop());
    }
    
    isRecording = false;
    voiceBtn.classList.remove('recording');
    voiceRecorder.classList.remove('show');
    voiceBtn.innerHTML = '<i class="fas fa-microphone"></i>';
    
    clearInterval(countdownInterval);
}

// إرسال رسالة صوتية
function sendVoiceMessage(audioUrl, duration) {
    const messageElement = document.createElement('div');
    messageElement.className = 'message sent';
    
    const durationFormatted = `${Math.floor(duration / 60).toString().padStart(2, '0')}:${(duration % 60).toString().padStart(2, '0')}`;
    
    messageElement.innerHTML = `
        <div class="message-avatar">
            <i class="fas fa-user"></i>
        </div>
        <div class="message-content">
            <div class="voice-message">
                <div class="voice-wave">
                    <div class="voice-bar"></div>
                    <div class="voice-bar"></div>
                    <div class="voice-bar"></div>
                    <div class="voice-bar"></div>
                    <div class="voice-bar"></div>
                </div>
                <span class="voice-duration">${durationFormatted}</span>
            </div>
            <div class="message-time">${getCurrentTime()}</div>
        </div>
    `;

    messagesArea.appendChild(messageElement);
    messagesArea.scrollTop = messagesArea.scrollHeight;
    
    // تشغيل مؤثر إرسال الرسالة
    notificationSound.play();
}

// بناء عنصر رسالة بطريقة آمنة
function buildMessageElement(className, iconClass, textContent, timeText) {
    const messageElement = document.createElement('div');
    messageElement.className = className;

    const avatarDiv = document.createElement('div');
    avatarDiv.className = 'message-avatar';
    const icon = document.createElement('i');
    icon.className = iconClass;
    avatarDiv.appendChild(icon);

    const contentDiv = document.createElement('div');
    contentDiv.className = 'message-content';
    const textDiv = document.createElement('div');
    textDiv.className = 'message-text';
    textDiv.textContent = textContent;
    const timeDiv = document.createElement('div');
    timeDiv.className = 'message-time';
    timeDiv.textContent = timeText;
    contentDiv.appendChild(textDiv);
    contentDiv.appendChild(timeDiv);

    messageElement.appendChild(avatarDiv);
    messageElement.appendChild(contentDiv);
    return messageElement;
}

// إرسال رسالة نصية
function sendMessage() {
    const message = messageInput.value.trim();
    if (!message) return;

    const messageElement = buildMessageElement('message sent', 'fas fa-user', message, getCurrentTime());

    messagesArea.appendChild(messageElement);
    messagesArea.scrollTop = messagesArea.scrollHeight;
    messageInput.value = '';
    
    // تشغيل مؤثر إرسال الرسالة
    notificationSound.play();
    
    // إضافة رد تلقائي للطرف الآخر
    setTimeout(() => {
        addReceivedMessage(`شكرًا لرسالتك! هذه تجربة تواصل ممتعة مع صوتي. ${getRandomGreeting()}`);
    }, 800);
}

// إضافة رسالة مستلمة
function addReceivedMessage(content) {
    const messageElement = buildMessageElement('message received', 'fas fa-robot', content, getCurrentTime());

    messagesArea.appendChild(messageElement);
    messagesArea.scrollTop = messagesArea.scrollHeight;
}

// تطبيق تأثير على الرسالة
function applyEffect(effect) {
    let sound;
    let animationClass = '';

    switch (effect) {
        case 'applause':
            sound = applauseSound;
            animationClass = 'applause';
            break;
        case 'laugh':
            animationClass = 'laugh';
            break;
        case 'love':
            animationClass = 'love';
            break;
        case 'surprise':
            animationClass = 'surprise';
            break;
        default:
            return;
    }

    // إنشاء رسالة تأثير
    const messageElement = document.createElement('div');
    messageElement.className = `message sent ${animationClass}`;
    messageElement.dataset.effect = effect;
    
    messageElement.innerHTML = `
        <div class="message-avatar">
            <i class="fas fa-user"></i>
        </div>
        <div class="message-content">
            <span class="effect-icon">
                ${getEffectIcon(effect)}
            </span>
            <div class="message-time">${getCurrentTime()}</div>
        </div>
    `;

    messagesArea.appendChild(messageElement);
    messagesArea.scrollTop = messagesArea.scrollHeight;

    // تشغيل الصوت إذا كان متاحًا
    if (sound) {
        sound.play();
    }

    // إرسال رد تلقائي مع تأثير
    setTimeout(() => {
        addReceivedMessageWithEffect(effect);
    }, 500);
}

// إضافة رسالة مستلمة مع تأثير
function addReceivedMessageWithEffect(effect) {
    const messageElement = document.createElement('div');
    messageElement.className = `message received ${effect}`;
    
    messageElement.innerHTML = `
        <div class="message-avatar">
            <i class="fas fa-robot"></i>
        </div>
        <div class="message-content">
            <span class="effect-icon">
                ${getEffectIcon(effect)}
            </span>
            <div class="message-time">${getCurrentTime()}</div>
        </div>
    `;

    messagesArea.appendChild(messageElement);
    messagesArea.scrollTop = messagesArea.scrollHeight;
    
    // تشغيل الصوت إذا لزم الأمر
    if (effect === 'applause') {
        applauseSound.play();
    }
}

// إدخال الإيموجي في الحقل
function insertEmoji(emoji) {
    messageInput.value += emoji;
    messageInput.focus();
}

// تبديل عرض منتقي الإيموجي
function toggleEmojiPicker() {
    emojiPicker.classList.toggle('show');
}

// إعداد الكاميرا للصور المؤقتة
function setupCamera() {
    if (!('mediaDevices' in navigator)) {
        console.error('الجهاز لا يدعم ميزات الميديا');
        return;
    }

    navigator.mediaDevices.getUserMedia({ video: true })
        .then(stream => {
            cameraStream = stream;
        })
        .catch(error => {
            console.error('خطأ في الوصول إلى الكاميرا:', error);
        });
}

// التقاط صورة مؤقتة
function captureTempPhoto() {
    if (!cameraStream) {
        alert('تعذر الوصول إلى الكاميرا. يرجى التحقق من الأذونات.');
        return;
    }

    const video = document.createElement('video');
    video.autoplay = true;
    video.playsInline = true;
    video.srcObject = cameraStream;

    video.onloadedmetadata = () => {
        video.play();
        
        setTimeout(() => {
            const canvas = document.createElement('canvas');
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            canvas.getContext('2d').drawImage(video, 0, 0);
            
            tempCanvas.width = canvas.width;
            tempCanvas.height = canvas.height;
            tempCanvas.getContext('2d').drawImage(canvas, 0, 0);

            video.srcObject.getTracks().forEach(track => track.stop());
            
            // بدء عداد التنازلي
            let remaining = 10;
            timeLeft.textContent = remaining;
            
            const timer = setInterval(() => {
                remaining--;
                timeLeft.textContent = remaining;
                
                if (remaining <= 0) {
                    clearInterval(timer);
                    tempPhotoPreview.classList.remove('show');
                }
            }, 1000);

            tempPhotoPreview.classList.add('show');
        }, 100);
    };

    document.body.appendChild(video);
}

// إرسال الصورة المؤقتة
function sendTempPhoto() {
    const imageDataUrl = tempCanvas.toDataURL('image/png');
    const remainingTime = parseInt(timeLeft.textContent);

    if (remainingTime > 0) {
        const messageElement = document.createElement('div');
        messageElement.className = 'message sent';
        messageElement.innerHTML = `
            <div class="message-avatar">
                <i class="fas fa-user"></i>
            </div>
            <div class="message-content temp-photo-message">
                <img src="${imageDataUrl}" alt="صورة مؤقتة">
                <div class="temp-overlay">تختفي بعد ${remainingTime} ثانية</div>
            </div>
            <div class="message-time">${getCurrentTime()}</div>
        `;

        messagesArea.appendChild(messageElement);
        messagesArea.scrollTop = messagesArea.scrollHeight;
        tempPhotoPreview.classList.remove('show');
        
        // تشغيل مؤثر الصورة
        notificationSound.play();

        // محو الصورة بعد 10 ثوانٍ
        setTimeout(() => {
            if (messageElement.parentNode) {
                messageElement.remove();
                addReceivedMessage('لقد شاهدت الصورة التي أرسلتها!');
            }
        }, remainingTime * 1000);
    }
}

// الحصول على أيقونة المؤثر
function getEffectIcon(effect) {
    switch (effect) {
        case 'applause': return '<i class="fas fa-hands"></i>';
        case 'laugh': return '<i class="fas fa-laugh"></i>';
        case 'love': return '<i class="fas fa-heart"></i>';
        case 'surprise': return '<i class="fas fa-surprise"></i>';
        default: return '';
    }
}

// الحصول على وقت الحالي بصيغة 12 ساعة
function getCurrentTime() {
    const now = new Date();
    let hours = now.getHours();
    const minutes = now.getMinutes().toString().padStart(2, '0');
    const ampm = hours >= 12 ? 'م' : 'ص';
    
    hours = hours % 12;
    hours = hours ? hours : 12; // التعامل مع الساعة 0 مثل 12
    
    return `${hours}:${minutes} ${ampm}`;
}

// جملة ترحيب عشوائية
function getRandomGreeting() {
    const greetings = [
        'مرحباً! كيف يمكنني مساعدتك اليوم؟',
        'أهلاً وسهلاً! نتمنى لك يوماً سعيداً.',
        'مرحباً بك! تواصل معنا دائماً.',
        'أهلاً! ماذا عن قضاء وقت ممتع معاً؟',
        'مرحباً! شكراً لاستخدام تطبيق صوتي.'
    ];
    return greetings[Math.floor(Math.random() * greetings.length)];
}

// بدء تشغيل التطبيق عند تحميل الصفحة
window.addEventListener('load', initApp);