// أسئلة الاختبار
const quizData = [
    {
        question: "عندما تواجه مشكلة، ماذا تفعل؟",
        answers: [
            { text: "أحاول حلها بنفسي" },
            { text: "أطلب المساعدة من الآخرين" },
            { text: "أبحث عن حلول عبر الإنترنت" },
            { text: "أتناقش مع الأصدقاء" }
        ],
        type: "ISTJ"
    },
    {
        question: "كيف تستمتع بقضاء وقتك؟",
        answers: [
            { text: "مع الأصدقاء والعائلة" },
            { text: "في مشاريع إبداعية" },
            { text: "في القراءة" },
            { text: "في الأنشطة الرياضية" }
        ],
        type: "ISFP"
    },
    {
        question: "كيف تستعد للمشاريع الجديدة؟",
        answers: [
            { text: "بالتخطيط الجيد" },
            { text: "بالانطلاق مباشرة" },
            { text: "بالبحث عن آراء الآخرين" },
            { text: "بالتركيز على الابتكار" }
        ],
        type: "INTJ"
    }
];

// تابع أسئلة الاختبار
const quizData = [
    {
        question: "ماذا تفعل عندما تحتاج إلى اتخاذ قرار؟",
        answers: [
            { text: "اتخذ قراراً سريعاً" },
            { text: "أخذ وقتك في التفكير" },
            { text: "استشر الآخرين" },
            { text: "تجنب اتخاذ القرار" }
        ],
        type: "ESTP"
    },
    {
        question: "كيف تتعامل مع التغيير؟",
        answers: [
            { text: "بمرونة وسهولة" },
            { text: "بصعوبة أحياناً" },
            { text: "أفضل الأمور المتوقعة" },
            { text: "مستعد دائماً" }
        ],
        type: "ENTP"
    },
    {
        question: "ما الذي يلهب شغفك؟",
        answers: [
            { text: "تحقيق الأهداف" },
            { text: "الاستكشاف" },
            { text: "التحديات" },
            { text: "الإبداع" }
        ],
        type: "ENFP"
    }
];

// أسئلة إضافية للشخصية
const moreQuizData = [
    {
        question: "كيف تتعامل مع المشاعر؟",
        answers: [
            { text: "أعبر عنها بصراحة" },
            { text: "أحتفظ بها داخلياً" },
            { text: "أستمع إلى آراء الآخرين" },
            { text: "أحاول التعبير عنها بطرق غير مباشرة" }
        ],
        type: "INFP"
    },
    {
        question: "ما الذي يسعدك؟",
        answers: [
            { text: "الأحداث الاجتماعية" },
            { text: "الأوقات الهادئة" },
            { text: "الطبيعة" },
            { text: "التجارب الجديدة" }
        ],
        type: "ISTP"
    }
];

// دالة بدء الاختبار
function startQuiz() {
    // إخفاء شاشة البداية
    document.getElementById("start-screen").classList.remove("active");
    // إظهار شاشة الأسئلة
    document.getElementById("quiz-screen").classList.add("active");
    // تحميل السؤال الأول
    loadQuestion(0);
}

// دالة تحميل الأسئلة
function loadQuestion(index) {
    const questionData = quizData[index];
    document.getElementById("question-text").innerText = questionData.question;
    const answersContainer = document.getElementById("answers-container");
    answersContainer.innerHTML = '';
    questionData.answers.forEach((answer, i) => {
        const button = document.createElement("button");
        button.classList.add("btn", "answer-btn");
        button.innerText = answer.text;
        button.onclick = () => selectAnswer(index, i, answer.type);
        answersContainer.appendChild(button);
    });
    updateProgress(index);
}

// دالة اختيار الإجابة
function selectAnswer(questionIndex, answerIndex, personalityType) {
    // المنطق لاحتساب الشخصية بناءً على الإجابات
    // يمكن تطويرها لاحقاً
    console.log("Selected: " + personalityType);
    // الانتقال إلى السؤال التالي أو النتائج
    if (questionIndex < quizData.length - 1) {
        loadQuestion(questionIndex + 1);
    } else {
        showResults(personalityType);
    }
}

// دالة عرض النتائج
function showResults(personalityType) {
    // إخفاء شاشة الأسئلة
    document.getElementById("quiz-screen").classList.remove("active");
    // إظهار شاشة النتائج
    document.getElementById("results-screen").classList.add("active");
    // عرض الشخصية
    document.getElementById("personality-type").innerText = getPersonalityName(personalityType);
    document.getElementById("personality-description").innerText = getPersonalityDescription(personalityType);
}

// دالة إعادة التشغيل
function restartQuiz() {
    // إعادة تعيين الشاشات
    document.getElementById("results-screen").classList.remove("active");
    document.getElementById("start-screen").classList.add("active");
}

// دالة مشاركة النتائج
function shareResult() {
    // يمكن استخدام وسائل التواصل الاجتماعي
    console.log("Sharing result...");
}

// دوال مساعدة
function updateProgress(index) {
    const progress = (index / (quizData.length)) * 100;
    document.getElementById("progress").style.width = `${progress}%`;
    document.getElementById("current-question").innerText = index + 1;
    document.getElementById("total-questions").innerText = quizData.length;
}

function getPersonalityName(type) {
    switch (type) {
        case "ISTJ": return "منظم";
        case "ISFP": return "فنان";
        case "INTJ": return "مهندس";
        // إضافة المزيد من الأنماط
        default: return "مبدع";
    }
}

function getPersonalityDescription(type) {
    switch (type) {
        case "ISTJ": return "شخص منظم ومتحمس";
        case "ISFP": return "فنان حساس ومبدع";
        case "INTJ": return "مهندس ذكي وطموح";
        // المزيد من الوصف
        default: return "شخص مبدع ومستقل";
    }
}