// لائحة انتظار التحكم//
const controls = [
    document.getElementById("playBtn"),
    document.getElementById("pauseBtn"),
    document.getElementById("resetBtn"),
];

// متغيرات الحالة//
let isRunning = false;
let currentTime = 0;
let speed = 1;

// الشبكة العصبية//
const particleSystem = document.querySelector(".particle-system");

// إنشاء جسيمات//
function createParticles() {
    for (let i = 0; i < 500; i++) {
        const particle = document.createElement("div");
        particle.classList.add("particle");
        particle.style.top = `${Math.random() * 100}%`;
        particle.style.left = `${Math.random() * 100}%`;
        particleSystem.appendChild(particle);
    }
}
createParticles();

// التحكم في السرعة//
const speedRange = document.getElementById("speedRange");
speedRange.addEventListener("input", () => {
    speed = parseFloat(speedRange.value);
});

// وظيفة التشغيل//
function playAnimation() {
    if (!isRunning) {
        isRunning = true;
        controls[0].classList.add("active");
        controls[1].classList.remove("active");
        gsap.to(".ice-logo", { duration: speed, keyframes: [
            { rotateY: 360, rotateX: 0 },
            { rotateY: 720, rotateX: 15 },
            { rotateY: 1080, rotateX: 0 },
            { rotateY: 1440, rotateX: -15 },
        ], onComplete: () => { isRunning = false; } });
    }
}

// وظيفة الإيقاف//
function pauseAnimation() {
    if (isRunning) {
        isRunning = false;
        controls[0].classList.remove("active");
        controls[1].classList.add("active");
        gsap.pause(".ice-logo");
    }
}

// وظيفة إعادة الضبط//
function resetAnimation() {
    controls[0].classList.remove("active");
    controls[2].classList.remove("active");
    gsap.set(".ice-logo", { rotateY: 0, rotateX: 0 });
    isRunning = false;
}

// أزرار التحكم//
controls[0].addEventListener("click", playAnimation);
controls[1].addEventListener("click", pauseAnimation);
controls[2].addEventListener("click", resetAnimation);

// Three.js للرسومات ثلاثية الأبعاد//
let scene, camera, renderer;

function initThree() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);
    camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 5;
    renderer = new THREE.WebGLRenderer({
        canvas: document.createElement('canvas'),
        antialias: true
    });
    renderer.setSize(window.innerWidth, window.innerHeight);
    document.body.appendChild(renderer.domElement);
}

function animate() {
    requestAnimationFrame(animate);
    renderer.render(scene, camera);
}

initThree();
animate();