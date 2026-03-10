// جلب عناصر الواجهة الرئيسية
document.addEventListener('DOMContentLoaded', () => {
    // اختيار نوع التحويل
    const conversionType = document.querySelector('.conversion-type');
    const conversionOptions = document.querySelectorAll('.option-card');
    // قسم رفع الملفات
    const uploadSection = document.getElementById('uploadSection');
    const uploadArea = document.getElementById('uploadArea');
    const fileInput = document.getElementById('fileInput');
    const uploadedFilesList = document.getElementById('uploadedFiles');
    // قسم إعدادات التحويل
    const settingsSection = document.getElementById('settingsSection');
    const appNameInput = document.getElementById('appName');
    const packageNameInput = document.getElementById('packageName');
    const versionInput = document.getElementById('version');
    const targetPlatformSelect = document.getElementById('targetPlatform');
    // قسم التحويل
    const convertSection = document.getElementById('convertSection');
    const convertBtn = document.getElementById('convertBtn');
    const progressBar = document.getElementById('progressBar');
    const progressFill = document.getElementById('progressFill');
    const progressText = document.getElementById('progressText');
    // قسم النتائج
    const resultsSection = document.getElementById('resultsSection');
    const conversionStatus = document.getElementById('conversionStatus');
    const downloadOptions = document.getElementById('downloadOptions');
    const fileTree = document.getElementById('fileTree');
    const logArea = document.getElementById('logArea');
    const logContent = document.getElementById('logContent');

    // إضافة الحدث للنقر على خيارات التحويل
    conversionOptions.forEach((option) => {
        option.addEventListener('click', () => {
            // إخفاء جميع أقسام التحويل
            conversionType.style.display = 'none';
            uploadSection.style.display = 'block';
            settingsSection.style.display = 'block';
            convertSection.style.display = 'block';
            resultsSection.style.display = 'none';
            logArea.style.display = 'none';

            // جلب نوع التحويل المحدد
            const conversionTypeValue = option.getAttribute('data-conversion');
            console.log(`تم اختيار نوع التحويل: ${conversionTypeValue}`);
        });
    });

    // إضافة الحدث لزر رفع الملفات
    uploadArea.addEventListener('click', () => {
        fileInput.click();
    });

    // جلب الملفات المرفوعة
    fileInput.addEventListener('change', (e) => {
        const files = e.target.files;
        uploadedFilesList.innerHTML = '';
        Array.from(files).forEach((file) => {
            const fileListItem = document.createElement('div');
            fileListItem.textContent = file.name;
            uploadedFilesList.appendChild(fileListItem);
        });
    });

    // إضافة الحدث لزر التحويل
    convertBtn.addEventListener('click', () => {
        // إخفاء قسم التحويل وعرض شريط التقدم
        convertSection.style.display = 'none';
        progressBar.style.display = 'block';
        resultsSection.style.display = 'none';
        logArea.style.display = 'block';

        // تشغيل عملية التحويل (هنا يجب استبدالها بالمنطق الحقيقي)
        simulateConversionProcess((progress) => {
            progressFill.style.width = `${progress}%`;
            progressText.textContent = `${progress}%`;
        });
    });

    // دالة محاكاة عملية التحويل
    function simulateConversionProcess(callback) {
        let progress = 0;
        const intervalId = setInterval(() => {
            progress += 10;
            callback(progress);
            if (progress >= 100) {
                clearInterval(intervalId);
                // عرض نتائج التحويل
                displayConversionResults();
            }
        }, 500);
    }

    // عرض نتائج التحويل
    function displayConversionResults() {
        progressBar.style.display = 'none';
        resultsSection.style.display = 'block';
        conversionStatus.innerHTML = `
            ✅ <p>تم التحويل بنجاح!</p>
        `;
        // إضافة خيارات التحميل
        const downloadOption = document.createElement('a');
        downloadOption.textContent = 'تحميل الملفات المحولة';
        downloadOption.href = '#';
        downloadOptions.appendChild(downloadOption);
        // عرض هيكل المشروع
        fileTree.innerHTML = `
            📁 projects
                📁 cross-platform-converter
                    📄 index.html
                    📄 styles.css
                    📄 app.js
        `;
    }
});