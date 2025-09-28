// ==========================================
// EduTrack+ JavaScript - Main Application
// ==========================================

// Initialize Application
document.addEventListener('DOMContentLoaded', function() {
    console.log('🚀 EduTrack+ Application Initialized');
    
    // Initialize haptic feedback for mobile devices
    initializeHapticFeedback();
    
    // Initialize audio feedback
    initializeAudioFeedback();
    
    // Wait for all scripts to load
    setTimeout(() => {
        initializeApp();
        loadMockData();
        initializeFreePeriodPlanner();
    }, 100);
});

// ===================
// Mobile Enhancement Functions
// ===================

function initializeHapticFeedback() {
    window.hapticFeedback = {
        light: function() {
            if (navigator.vibrate) {
                navigator.vibrate(50);
            }
        },
        medium: function() {
            if (navigator.vibrate) {
                navigator.vibrate(100);
            }
        },
        heavy: function() {
            if (navigator.vibrate) {
                navigator.vibrate([100, 30, 100]);
            }
        },
        success: function() {
            if (navigator.vibrate) {
                navigator.vibrate([50, 50, 50]);
            }
        },
        error: function() {
            if (navigator.vibrate) {
                navigator.vibrate([100, 100, 100, 100, 100]);
            }
        }
    };
}

function initializeAudioFeedback() {
    window.audioFeedback = {
        context: null,
        enabled: true,
        
        init: function() {
            try {
                this.context = new (window.AudioContext || window.webkitAudioContext)();
            } catch (e) {
                console.warn('Audio feedback not available:', e);
                this.enabled = false;
            }
        },
        
        playTone: function(frequency = 440, duration = 100, type = 'sine') {
            if (!this.enabled || !this.context) return;
            
            try {
                const oscillator = this.context.createOscillator();
                const gainNode = this.context.createGain();
                
                oscillator.connect(gainNode);
                gainNode.connect(this.context.destination);
                
                oscillator.frequency.setValueAtTime(frequency, this.context.currentTime);
                oscillator.type = type;
                
                gainNode.gain.setValueAtTime(0.1, this.context.currentTime);
                gainNode.gain.exponentialRampToValueAtTime(0.01, this.context.currentTime + duration / 1000);
                
                oscillator.start(this.context.currentTime);
                oscillator.stop(this.context.currentTime + duration / 1000);
            } catch (e) {
                console.warn('Failed to play audio feedback:', e);
            }
        },
        
        click: function() {
            this.playTone(800, 50, 'square');
        },
        
        success: function() {
            this.playTone(523, 100);
            setTimeout(() => this.playTone(659, 100), 100);
        },
        
        error: function() {
            this.playTone(200, 150, 'sawtooth');
        },
        
        navigation: function() {
            this.playTone(440, 75);
        }
    };
    
    window.audioFeedback.init();
}

function showNotification(message, type = 'info', duration = 3000) {
    // Remove existing notifications with smooth exit
    const existing = document.querySelector('.notification');
    if (existing) {
        existing.style.animation = 'slideOut 0.3s ease-in-out';
        setTimeout(() => existing.remove(), 300);
    }
    
    // Create notification element with enhanced styling
    const notification = document.createElement('div');
    notification.className = 'notification notification-' + type;
    notification.style.cssText = [
        'position: fixed',
        'top: 90px',
        'right: 20px',
        'background: rgba(26, 26, 26, 0.95)',
        'backdrop-filter: blur(20px) saturate(180%)',
        'color: white',
        'padding: 16px 24px',
        'border-radius: 16px',
        'box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(255, 255, 255, 0.1)',
        'z-index: 1000',
        'transform: translateX(100%)',
        'transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
        'max-width: 320px',
        'word-wrap: break-word',
        'font-weight: 500',
        'font-size: 14px',
        'line-height: 1.4',
        'cursor: pointer',
        'user-select: none'
    ].join(';');
    
    // Enhanced color system with gradients
    const colors = {
        success: 'linear-gradient(135deg, #10b981, #059669)',
        error: 'linear-gradient(135deg, #ef4444, #dc2626)',
        warning: 'linear-gradient(135deg, #f59e0b, #d97706)',
        info: 'linear-gradient(135deg, #2563eb, #1d4ed8)'
    };
    
    if (colors[type]) {
        notification.style.background = colors[type];
        notification.style.borderLeft = 'none';
    }
    
    // Add icon based on type
    const icons = {
        success: '✓',
        error: '✕',
        warning: '⚠',
        info: 'ℹ'
    };
    
    const icon = document.createElement('span');
    icon.textContent = icons[type] || 'ℹ';
    icon.style.cssText = [
        'display: inline-block',
        'margin-right: 8px',
        'font-weight: bold',
        'font-size: 16px'
    ].join(';');
    
    notification.appendChild(icon);
    notification.appendChild(document.createTextNode(message));
    
    document.body.appendChild(notification);
    
    // Enhanced entrance animation
    setTimeout(() => {
        notification.style.transform = 'translateX(0)';
        notification.style.filter = 'none';
    }, 10);
    
    // Add interactive hover effects
    notification.addEventListener('mouseenter', () => {
        notification.style.transform = 'translateX(-5px) scale(1.02)';
        notification.style.boxShadow = '0 15px 50px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.2)';
    });
    
    notification.addEventListener('mouseleave', () => {
        notification.style.transform = 'translateX(0) scale(1)';
        notification.style.boxShadow = '0 10px 40px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(255, 255, 255, 0.1)';
    });
    
    // Enhanced feedback
    if (window.hapticFeedback) {
        if (type === 'success') {
            window.hapticFeedback.success();
        } else if (type === 'error') {
            window.hapticFeedback.error();
        } else {
            window.hapticFeedback.light();
        }
    }
    
    if (window.audioFeedback) {
        if (type === 'success') {
            window.audioFeedback.success();
        } else if (type === 'error') {
            window.audioFeedback.error();
        } else {
            window.audioFeedback.click();
        }
    }
    
    // Enhanced auto-remove with smooth exit
    const removeNotification = () => {
        notification.style.animation = 'slideOut 0.4s cubic-bezier(0.4, 0, 0.2, 1)';
        notification.style.transform = 'translateX(100%) scale(0.9)';
        notification.style.opacity = '0';
        setTimeout(() => {
            if (notification.parentNode) {
                notification.remove();
            }
        }, 400);
    };
    
    setTimeout(removeNotification, duration);
    
    // Click to dismiss with animation
    notification.addEventListener('click', removeNotification);
}

// ===================
// Enhanced Animation Utilities
// ===================

/**
 * Create ripple effect on element click
 */
function createRippleEffect(element, event) {
    const rect = element.getBoundingClientRect();
    const ripple = document.createElement('span');
    const size = Math.max(rect.width, rect.height);
    const x = event.clientX - rect.left - size / 2;
    const y = event.clientY - rect.top - size / 2;
    
    ripple.style.cssText = [
        'position: absolute',
        'border-radius: 50%',
        'background: rgba(255, 255, 255, 0.6)',
        'transform: scale(0)',
        'animation: ripple 0.6s linear',
        'pointer-events: none',
        `width: ${size}px`,
        `height: ${size}px`,
        `left: ${x}px`,
        `top: ${y}px`
    ].join(';');
    
    element.appendChild(ripple);
    
    setTimeout(() => {
        ripple.remove();
    }, 600);
}

/**
 * Show page with enhanced preloader
 */
function showPageWithPreloader(pageId) {
    // Create preloader
    const preloader = document.createElement('div');
    preloader.className = 'page-preloader';
    preloader.style.cssText = [
        'position: fixed',
        'top: 0',
        'left: 0',
        'width: 100%',
        'height: 100%',
        'background: linear-gradient(135deg, rgba(37, 99, 235, 0.1), rgba(16, 185, 129, 0.1))',
        'backdrop-filter: blur(10px)',
        'display: flex',
        'align-items: center',
        'justify-content: center',
        'z-index: 9999',
        'opacity: 0',
        'transition: opacity 0.3s ease'
    ].join(';');
    
    const spinner = document.createElement('div');
    spinner.style.cssText = [
        'width: 40px',
        'height: 40px',
        'border: 3px solid rgba(37, 99, 235, 0.3)',
        'border-top: 3px solid #2563eb',
        'border-radius: 50%',
        'animation: spin 1s linear infinite'
    ].join(';');
    
    // Add spinner animation
    const spinnerStyle = document.createElement('style');
    spinnerStyle.textContent = '@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }';
    document.head.appendChild(spinnerStyle);
    
    preloader.appendChild(spinner);
    document.body.appendChild(preloader);
    
    setTimeout(() => {
        preloader.style.opacity = '1';
    }, 10);
    
    setTimeout(() => {
        showPage(pageId);
        preloader.style.opacity = '0';
        setTimeout(() => {
            preloader.remove();
            spinnerStyle.remove();
        }, 300);
    }, 800);
}

/**
 * Smooth scroll to element with enhanced animation
 */
function smoothScrollToElement(element) {
    element.scrollIntoView({ 
        behavior: 'smooth', 
        block: 'center',
        inline: 'nearest'
    });
}

/**
 * Highlight element with advanced animation
 */
function highlightElement(element) {
    const originalTransition = element.style.transition;
    const originalTransform = element.style.transform;
    const originalBoxShadow = element.style.boxShadow;
    
    element.style.transition = 'all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
    element.style.transform = 'scale(1.03) translateY(-5px)';
    element.style.boxShadow = '0 20px 60px rgba(37, 99, 235, 0.3), 0 0 0 2px rgba(37, 99, 235, 0.1)';
    
    setTimeout(() => {
        element.style.transform = 'scale(1.01) translateY(-2px)';
        element.style.boxShadow = '0 10px 30px rgba(37, 99, 235, 0.2)';
    }, 400);
    
    setTimeout(() => {
        element.style.transition = originalTransition;
        element.style.transform = originalTransform;
        element.style.boxShadow = originalBoxShadow;
    }, 1200);
}

// ===================
// Core Application Functions
// ===================

function initializeApp() {
    try {
        console.log('🚀 Initializing EduTrack+ Application...');
        
        showPage('home');
        setupNavigationEvents();
        setupLoginEvents();
        setupDashboardEvents();
        addNavigationStyles();
        
        setTimeout(initializeAccessibility, 200);
        
        console.log('✅ Application initialized successfully');
        
    } catch (error) {
        console.error('❌ Application initialization failed:', error);
        showNotification('Application initialization failed. Please refresh the page.', 'error');
    }
}

function addNavigationStyles() {
    const style = document.createElement('style');
    style.textContent = [
        '/* Advanced Animations for Seamless Experience */',
        '@keyframes slideIn {',
        '  from { transform: translateX(100%) scale(0.95); opacity: 0; filter: blur(8px); }',
        '  50% { transform: translateX(20%) scale(1.02); opacity: 0.7; filter: blur(2px); }',
        '  to { transform: translateX(0) scale(1); opacity: 1; filter: blur(0); }',
        '}',
        '@keyframes slideOut {',
        '  from { transform: translateX(0) scale(1); opacity: 1; filter: blur(0); }',
        '  50% { transform: translateX(-20%) scale(0.98); opacity: 0.7; filter: blur(2px); }',
        '  to { transform: translateX(-100%) scale(0.9); opacity: 0; filter: blur(8px); }',
        '}',
        '@keyframes pageSlideIn {',
        '  from { transform: translateY(50px) scale(0.95); opacity: 0; filter: blur(10px); }',
        '  50% { transform: translateY(10px) scale(1.01); opacity: 0.8; filter: blur(3px); }',
        '  to { transform: translateY(0) scale(1); opacity: 1; filter: blur(0); }',
        '}',
        '@keyframes pageSlideOut {',
        '  from { transform: translateY(0) scale(1); opacity: 1; filter: blur(0); }',
        '  to { transform: translateY(-30px) scale(0.95); opacity: 0; filter: blur(5px); }',
        '}',
        '@keyframes cardHover {',
        '  0% { transform: translateY(0) scale(1); box-shadow: 0 4px 12px rgba(0,0,0,0.1); }',
        '  50% { transform: translateY(-8px) scale(1.02); box-shadow: 0 12px 32px rgba(0,0,0,0.15); }',
        '  100% { transform: translateY(-5px) scale(1.01); box-shadow: 0 20px 40px rgba(0,0,0,0.2); }',
        '}',
        '@keyframes ripple {',
        '  0% { transform: scale(0); opacity: 0.8; }',
        '  50% { transform: scale(1.5); opacity: 0.4; }',
        '  100% { transform: scale(2); opacity: 0; }',
        '}',
        '@keyframes pulse {',
        '  0%, 100% { transform: scale(1); }',
        '  50% { transform: scale(1.05); }',
        '}',
        '@keyframes glow {',
        '  0%, 100% { box-shadow: 0 0 5px rgba(37, 99, 235, 0.3); }',
        '  50% { box-shadow: 0 0 20px rgba(37, 99, 235, 0.6); }',
        '}',
        '.notification {',
        '  animation: slideIn 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);',
        '}',
        '.page {',
        '  transition: all 0.4s cubic-bezier(0.25, 0.8, 0.25, 1);',
        '}',
        '.page.active {',
        '  animation: pageSlideIn 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275);',
        '}',
        '.page:not(.active) {',
        '  animation: pageSlideOut 0.3s ease-in-out;',
        '}',
        '.feature-card {',
        '  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);',
        '  position: relative;',
        '  overflow: hidden;',
        '}',
        '.feature-card:hover {',
        '  animation: cardHover 0.3s cubic-bezier(0.4, 0, 0.2, 1) forwards;',
        '}',
        '.feature-card::before {',
        '  content: "";',
        '  position: absolute;',
        '  top: 50%;',
        '  left: 50%;',
        '  width: 0;',
        '  height: 0;',
        '  background: radial-gradient(circle, rgba(255,255,255,0.3) 0%, transparent 70%);',
        '  border-radius: 50%;',
        '  transform: translate(-50%, -50%);',
        '  transition: all 0.6s ease;',
        '}',
        '.feature-card:active::before {',
        '  width: 300px;',
        '  height: 300px;',
        '  animation: ripple 0.6s ease-out;',
        '}',
        'button, .btn {',
        '  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);',
        '  position: relative;',
        '  overflow: hidden;',
        '}',
        'button:hover, .btn:hover {',
        '  transform: translateY(-2px);',
        '  box-shadow: 0 8px 25px rgba(0,0,0,0.15);',
        '}',
        'button:active, .btn:active {',
        '  transform: translateY(0);',
        '  animation: pulse 0.2s ease;',
        '}',
        '.loading {',
        '  animation: pulse 1.5s infinite;',
        '}',
        '.focused {',
        '  animation: glow 2s infinite;',
        '}',
        'input, select {',
        '  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);',
        '}',
        'input:focus, select:focus {',
        '  transform: scale(1.02);',
        '  box-shadow: 0 0 20px rgba(37, 99, 235, 0.3);',
        '}',
        '.dashboard-card {',
        '  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);',
        '}',
        '.dashboard-card:hover {',
        '  transform: translateY(-5px) scale(1.01);',
        '  box-shadow: 0 15px 35px rgba(0,0,0,0.1);',
        '}'
    ].join('\n');
    document.head.appendChild(style);
}

function initializePage(pageId) {
    switch(pageId) {
        case 'home':
            animateHomeElements();
            break;
            
        case 'student-dashboard':
            setTimeout(() => {
                if (typeof initializeSimpleCGPA === 'function') {
                    initializeSimpleCGPA();
                }
            }, 500);
            
            initializeAttendanceTracking();
            break;
            
        case 'teacher-dashboard':
            initializeTeacherTools();
            break;
            
        case 'admin-dashboard':
            initializeAdminDashboard();
            break;
            
        case 'login':
            setTimeout(() => {
                const usernameInput = document.getElementById('username');
                if (usernameInput) {
                    usernameInput.focus();
                }
            }, 100);
            break;
    }
}

function initializeAttendanceTracking() {
    updateAttendanceDisplay();
    setTimeout(checkLowAttendance, 2000);
}

// ===================
// Page Navigation
// ===================

function setupNavigationEvents() {
    const loginBtn = document.getElementById('login-btn');
    if (loginBtn) {
        loginBtn.removeEventListener('click', showLoginPage);
        loginBtn.addEventListener('click', showLoginPage);
    }
    
    const logo = document.querySelector('.logo');
    if (logo) {
        logo.removeEventListener('click', showHomePage);
        logo.addEventListener('click', showHomePage);
    }
    
    setupFeatureCardNavigation();
    setupMobileMenu();
    setupLogoutButtons();
}

function setupFeatureCardNavigation() {
    const featureCards = document.querySelectorAll('.feature-card');
    featureCards.forEach((card, index) => {
        card.removeEventListener('click', handleFeatureCardClick);
        card.addEventListener('click', handleFeatureCardClick);
        
        card.addEventListener('keydown', function(e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleFeatureCardClick.call(this);
            }
        });
        
        card.setAttribute('tabindex', '0');
        card.setAttribute('role', 'button');
        
        const title = card.querySelector('h3')?.textContent || 'Feature';
        card.setAttribute('aria-label', 'Navigate to ' + title);
        
        card.style.cursor = 'pointer';
    });
}

function handleFeatureCardClick() {
    const title = this.querySelector('h3')?.textContent;
    
    // Add ripple effect
    createRippleEffect(this, event);
    
    // Add card click animation
    this.style.transform = 'scale(0.95)';
    this.style.transition = 'transform 0.1s ease';
    
    setTimeout(() => {
        this.style.transform = 'scale(1)';
    }, 100);
    
    // Navigation logic with enhanced feedback
    switch(title) {
        case 'CGPA Calculator':
            const currentUser = getFromStorage('currentUser');
            if (currentUser && currentUser.role === 'student') {
                showPageWithPreloader('student-dashboard');
                setTimeout(() => {
                    const cgpaCalculator = document.querySelector('.cgpa-calculator');
                    if (cgpaCalculator) {
                        smoothScrollToElement(cgpaCalculator);
                        highlightElement(cgpaCalculator);
                    }
                }, 1000);
                
                showNotification('🧮 Navigated to CGPA Calculator', 'success', 2000);
            } else {
                showPageWithPreloader('login');
                setTimeout(() => {
                    const studentOption = document.querySelector('.login-option[data-role="student"]');
                    if (studentOption) {
                        document.querySelectorAll('.login-option').forEach(opt => {
                            opt.classList.remove('active');
                            opt.style.transform = 'scale(1)';
                        });
                        studentOption.classList.add('active');
                        studentOption.style.transform = 'scale(1.05)';
                        studentOption.style.transition = 'transform 0.3s ease';
                    }
                }, 900);
                
                showNotification('🔑 Please login as a student to access CGPA Calculator', 'info', 4000);
            }
            break;
            
        case 'QR Smart Attendance':
            const user = getFromStorage('currentUser');
            if (user) {
                if (user.role === 'student') {
                    showPageWithPreloader('student-dashboard');
                } else if (user.role === 'teacher') {
                    showPageWithPreloader('teacher-dashboard');
                } else {
                    showPageWithPreloader('admin-dashboard');
                }
                showNotification('📱 Accessing QR Attendance System', 'success', 2000);
            } else {
                showPageWithPreloader('login');
                showNotification('🔑 Please login to access attendance features', 'info', 3000);
            }
            break;
            
        case 'Daily Routine Generator':
            const routineUser = getFromStorage('currentUser');
            if (routineUser && routineUser.role === 'student') {
                showPageWithPreloader('student-dashboard');
                setTimeout(() => {
                    const scheduleCard = document.querySelector('.daily-planner');
                    if (scheduleCard) {
                        smoothScrollToElement(scheduleCard);
                        highlightElement(scheduleCard);
                    }
                }, 1000);
                showNotification('📅 Opening Daily Routine Planner', 'success', 2000);
            } else {
                showPageWithPreloader('login');
                showNotification('🔑 Please login as a student to access schedule features', 'info', 3000);
            }
            break;
            
        default:
            showPageWithPreloader('login');
            showNotification('🚀 Login to access ' + title, 'info', 3000);
            break;
    }
    
    // Enhanced feedback
    if (window.hapticFeedback) {
        window.hapticFeedback.medium();
    }
    
    if (window.audioFeedback) {
        window.audioFeedback.navigation();
    }
}

function showLoginPage(e) {
    e.preventDefault();
    showPage('login');
}

function showHomePage(e) {
    e.preventDefault();
    showPage('home');
}

function setupMobileMenu() {
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    const navLinks = document.getElementById('nav-links');
    
    if (mobileMenuBtn && navLinks) {
        mobileMenuBtn.removeEventListener('click', toggleMobileMenu);
        mobileMenuBtn.addEventListener('click', toggleMobileMenu);
        
        navLinks.removeEventListener('click', closeMobileMenu);
        navLinks.addEventListener('click', closeMobileMenu);
    }
}

function toggleMobileMenu() {
    const navLinks = document.getElementById('nav-links');
    const icon = this.querySelector('i');
    
    navLinks.classList.toggle('active');
    
    if (navLinks.classList.contains('active')) {
        icon.classList.remove('fa-bars');
        icon.classList.add('fa-times');
    } else {
        icon.classList.remove('fa-times');
        icon.classList.add('fa-bars');
    }
}

function closeMobileMenu() {
    const navLinks = document.getElementById('nav-links');
    const mobileMenuBtn = document.getElementById('mobile-menu-btn');
    
    navLinks.classList.remove('active');
    if (mobileMenuBtn) {
        const icon = mobileMenuBtn.querySelector('i');
        icon.classList.remove('fa-times');
        icon.classList.add('fa-bars');
    }
}

function setupLogoutButtons() {
    const logoutButtons = document.querySelectorAll('.logout-btn, #logout-btn');
    logoutButtons.forEach(button => {
        button.removeEventListener('click', handleLogout);
        button.addEventListener('click', handleLogout);
    });
}

function handleLogout(e) {
    e.preventDefault();
    logout();
}

function setupLoginEvents() {
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
    
    const loginOptions = document.querySelectorAll('.login-option');
    loginOptions.forEach(option => {
        option.addEventListener('click', selectRole);
    });
}

function selectRole() {
    document.querySelectorAll('.login-option').forEach(opt => opt.classList.remove('active'));
    this.classList.add('active');
}

function handleLogin(e) {
    e.preventDefault();
    
    const username = document.getElementById('username')?.value;
    const password = document.getElementById('password')?.value;
    const role = document.querySelector('.login-option.active')?.dataset.role || 'student';
    
    if (!username || !password) {
        showNotification('🚨 Please enter username and password', 'error', 3000);
        return;
    }
    
    const submitBtn = e.target.querySelector('button[type="submit"]');
    const originalText = submitBtn.textContent;
    
    // Enhanced loading animation
    submitBtn.disabled = true;
    submitBtn.style.position = 'relative';
    submitBtn.style.overflow = 'hidden';
    submitBtn.innerHTML = `
        <span style="display: inline-flex; align-items: center; gap: 8px;">
            <div style="width: 16px; height: 16px; border: 2px solid rgba(255,255,255,0.3); border-top: 2px solid white; border-radius: 50%; animation: spin 1s linear infinite;"></div>
            Logging in...
        </span>
    `;
    
    // Add form shake animation for better UX
    const form = e.target;
    form.style.animation = 'pulse 0.3s ease';
    
    setTimeout(() => {
        // Reset button state
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
        submitBtn.style.animation = '';
        form.style.animation = '';
        
        const userData = {
            username: username,
            role: role,
            loginTime: new Date().toISOString()
        };
        saveToStorage('currentUser', userData);
        
        // Enhanced role-based navigation with preloader
        switch(role) {
            case 'student':
                showPageWithPreloader('student-dashboard');
                showNotification('🎓 Welcome, Student! ' + username, 'success', 3000);
                break;
            case 'teacher':
                showPageWithPreloader('teacher-dashboard');
                showNotification('👩‍🏫 Welcome, Teacher! ' + username, 'success', 3000);
                break;
            case 'admin':
                showPageWithPreloader('admin-dashboard');
                showNotification('🔑 Welcome, Admin! ' + username, 'success', 3000);
                break;
            default:
                showNotification('🚨 Invalid role selected', 'error', 3000);
        }
        
        // Clear form with animation
        const inputs = [document.getElementById('username'), document.getElementById('password')];
        inputs.forEach((input, index) => {
            if (input) {
                setTimeout(() => {
                    input.style.transition = 'all 0.3s ease';
                    input.style.transform = 'scale(0.95)';
                    input.style.opacity = '0.7';
                    
                    setTimeout(() => {
                        input.value = '';
                        input.style.transform = 'scale(1)';
                        input.style.opacity = '1';
                    }, 150);
                }, index * 100);
            }
        });
    }, 1800);
}

function logout() {
    localStorage.removeItem('currentUser');
    showPage('home');
    showNotification('Logged out successfully', 'info', 3000);
}

function setupDashboardEvents() {
    document.addEventListener('click', function(e) {
        if (e.target.closest('.qr-scanner .btn-primary')) {
            e.preventDefault();
            simulateQRScan();
        }
        
        if (e.target.closest('.tool-card .btn-primary')) {
            e.preventDefault();
            generateQRCode();
        }
    });
}

// ===================
// Page Management
// ===================

function showPage(pageId) {
    // Get current active page for smooth transition
    const currentPage = document.querySelector('.page.active');
    const targetPage = document.getElementById(pageId);
    
    if (!targetPage) {
        console.error('Page not found:', pageId);
        return;
    }
    
    // Add loading state with blur effect
    document.body.style.filter = 'blur(2px)';
    document.body.style.transition = 'filter 0.2s ease';
    
    // Smooth exit animation for current page
    if (currentPage && currentPage !== targetPage) {
        currentPage.style.animation = 'pageSlideOut 0.3s ease-in-out';
        currentPage.style.transform = 'translateY(-30px) scale(0.95)';
        currentPage.style.opacity = '0';
        
        setTimeout(() => {
            currentPage.classList.remove('active');
            currentPage.style.animation = '';
            currentPage.style.transform = '';
            currentPage.style.opacity = '';
        }, 300);
    }
    
    // Prepare target page for entrance
    setTimeout(() => {
        // Hide all pages first
        document.querySelectorAll('.page').forEach(page => {
            page.classList.remove('active');
        });
        
        // Show target page with entrance animation
        targetPage.classList.add('active');
        targetPage.style.animation = 'pageSlideIn 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
        
        // Remove blur effect
        document.body.style.filter = 'none';
        
        // Initialize page-specific functionality with delay for smooth UX
        setTimeout(() => {
            initializePage(pageId);
            
            // Add stagger animation for page elements
            const pageElements = targetPage.querySelectorAll('.dashboard-card, .feature-card, .tool-card, .cgpa-calculator');
            pageElements.forEach((element, index) => {
                element.style.opacity = '0';
                element.style.transform = 'translateY(20px)';
                element.style.transition = 'all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
                
                setTimeout(() => {
                    element.style.opacity = '1';
                    element.style.transform = 'translateY(0)';
                }, index * 100);
            });
        }, 200);
        
        console.log('Navigated to page: ' + pageId + ' with enhanced animations');
    }, currentPage && currentPage !== targetPage ? 150 : 0);
}

// ===================
// QR Code System
// ===================

function simulateQRScan() {
    const scanButton = document.querySelector('.qr-scanner .btn-primary');
    
    // Enhanced loading state with ripple effect
    if (scanButton) {
        createRippleEffect(scanButton, { clientX: scanButton.offsetLeft + scanButton.offsetWidth/2, clientY: scanButton.offsetTop + scanButton.offsetHeight/2 });
        
        scanButton.classList.add('loading');
        scanButton.disabled = true;
        scanButton.style.position = 'relative';
        scanButton.style.overflow = 'hidden';
        scanButton.innerHTML = `
            <span style="display: inline-flex; align-items: center; gap: 8px;">
                <div style="width: 16px; height: 16px; border: 2px solid rgba(255,255,255,0.3); border-top: 2px solid white; border-radius: 50%; animation: spin 1s linear infinite;"></div>
                Scanner Active...
            </span>
        `;
    }
    
    showNotification('📱 Initializing QR scanner...', 'info', 2000);
    
    // Add camera simulation effect
    const cameraOverlay = document.createElement('div');
    cameraOverlay.style.cssText = [
        'position: fixed',
        'top: 0',
        'left: 0',
        'width: 100%',
        'height: 100%',
        'background: rgba(0, 0, 0, 0.8)',
        'z-index: 9998',
        'display: flex',
        'align-items: center',
        'justify-content: center',
        'opacity: 0',
        'transition: opacity 0.3s ease'
    ].join(';');
    
    const scannerFrame = document.createElement('div');
    scannerFrame.style.cssText = [
        'width: 250px',
        'height: 250px',
        'border: 3px solid #2563eb',
        'border-radius: 20px',
        'position: relative',
        'background: rgba(37, 99, 235, 0.1)',
        'animation: pulse 2s infinite'
    ].join(';');
    
    const scanLine = document.createElement('div');
    scanLine.style.cssText = [
        'position: absolute',
        'top: 0',
        'left: 0',
        'width: 100%',
        'height: 2px',
        'background: linear-gradient(90deg, transparent, #2563eb, transparent)',
        'animation: scanMove 2s infinite'
    ].join(';');
    
    // Add scan line animation
    const scanStyle = document.createElement('style');
    scanStyle.textContent = '@keyframes scanMove { 0%, 100% { top: 0; } 50% { top: calc(100% - 2px); } }';
    document.head.appendChild(scanStyle);
    
    scannerFrame.appendChild(scanLine);
    cameraOverlay.appendChild(scannerFrame);
    document.body.appendChild(cameraOverlay);
    
    setTimeout(() => {
        cameraOverlay.style.opacity = '1';
    }, 100);
    
    setTimeout(() => {
        try {
            const success = Math.random() > 0.2; // 80% success rate
            
            // Remove camera overlay
            cameraOverlay.style.opacity = '0';
            setTimeout(() => {
                cameraOverlay.remove();
                scanStyle.remove();
            }, 300);
            
            // Reset button state
            if (scanButton) {
                scanButton.classList.remove('loading');
                scanButton.disabled = false;
                scanButton.innerHTML = 'Scan QR Code';
            }
            
            if (success) {
                markAttendance();
                showNotification('🎉 Attendance marked successfully!', 'success');
                updateAttendanceDisplay();
            } else {
                showNotification('😕 QR code scan failed. Please try again.', 'error');
            }
        } catch (error) {
            console.error('QR scan error:', error);
            showNotification('🚨 Scanner error occurred. Please try again.', 'error');
            
            if (scanButton) {
                scanButton.classList.remove('loading');
                scanButton.disabled = false;
                scanButton.innerHTML = 'Scan QR Code';
            }
        }
    }, 2500);
}

function generateQRCode() {
    const generateButton = document.querySelector('.tool-card .btn-primary');
    
    if (generateButton) {
        generateButton.classList.add('loading');
        generateButton.disabled = true;
        generateButton.textContent = 'Generating...';
    }
    
    showNotification('Generating QR code for current class...', 'info');
    
    setTimeout(() => {
        try {
            const qrCode = 'QR-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
            
            displayQRCode(qrCode);
            showNotification('QR Code generated successfully!', 'success');
        } catch (error) {
            console.error('QR Generation error:', error);
            showNotification('Failed to generate QR code. Please try again.', 'error');
        } finally {
            if (generateButton) {
                generateButton.classList.remove('loading');
                generateButton.disabled = false;
                generateButton.textContent = 'Generate';
            }
        }
    }, 1500);
}

function displayQRCode(code) {
    const qrDisplay = document.createElement('div');
    qrDisplay.innerHTML = [
        '<div style="position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.8); z-index: 1000; display: flex; align-items: center; justify-content: center;" class="qr-modal">',
        '  <div style="background: white; padding: 30px; border-radius: 12px; text-align: center; max-width: 400px; width: 90%;">',
        '    <h3 style="margin-bottom: 20px; color: #1e293b;">QR Code Generated</h3>',
        '    <div style="background: #f8fafc; padding: 20px; border-radius: 8px; margin: 20px 0; font-family: monospace; word-break: break-all; border: 2px dashed #cbd5e1;">',
        '      ' + code,
        '    </div>',
        '    <p style="color: #64748b; font-size: 0.9rem;">Students can scan this QR code to mark attendance</p>',
        '    <p style="color: #ef4444; font-size: 0.85rem; font-weight: 500;">⏰ Expires in 10 minutes</p>',
        '    <button onclick="this.closest(\'.qr-modal\').remove()" style="background: #2563eb; color: white; border: none; padding: 10px 20px; border-radius: 6px; cursor: pointer; margin-top: 15px;">Close</button>',
        '  </div>',
        '</div>'
    ].join('');
    
    document.body.appendChild(qrDisplay);
    
    setTimeout(() => {
        if (qrDisplay.parentNode) {
            qrDisplay.remove();
        }
    }, 10 * 60 * 1000);
}

// ===================
// Attendance Functions
// ===================

function markAttendance(subject = null) {
    const currentUser = getFromStorage('currentUser');
    if (!currentUser) return;
    
    const today = new Date().toDateString();
    const time = new Date().toLocaleTimeString();
    const subjectName = subject || getCurrentSubject();
    
    let attendanceData = getFromStorage('attendanceData') || {};
    if (!attendanceData[currentUser.username]) {
        attendanceData[currentUser.username] = {};
    }
    if (!attendanceData[currentUser.username][today]) {
        attendanceData[currentUser.username][today] = [];
    }
    
    attendanceData[currentUser.username][today].push({
        time: time,
        subject: subjectName,
        status: 'present'
    });
    
    saveToStorage('attendanceData', attendanceData);
    
    console.log('Attendance marked for', currentUser.username, 'at', time);
}

function getCurrentSubject() {
    const hour = new Date().getHours();
    
    if (hour >= 9 && hour < 10) return 'Mathematics';
    if (hour >= 10 && hour < 11) return 'Physics';
    if (hour >= 11 && hour < 12) return 'Chemistry';
    if (hour >= 13 && hour < 14) return 'Computer Science';
    if (hour >= 14 && hour < 15) return 'English';
    
    return 'General Class';
}

function updateAttendanceDisplay() {
    const currentUser = getFromStorage('currentUser');
    if (!currentUser) return;
    
    const attendanceData = getFromStorage('attendanceData') || {};
    const userAttendance = attendanceData[currentUser.username] || {};
    
    const totalDays = Object.keys(userAttendance).length;
    const presentDays = Object.values(userAttendance).filter(day => 
        day.some(record => record.status === 'present')
    ).length;
    
    const percentage = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;
    
    // Enhanced attendance percentage animation
    const attendancePercentage = document.getElementById('attendance-percentage');
    const attendanceProgress = document.querySelector('.attendance-progress');
    const attendanceBar = document.querySelector('.attendance-bar');
    
    if (attendancePercentage) {
        // Animate number counting
        const currentValue = parseInt(attendancePercentage.textContent) || 0;
        animateNumber(attendancePercentage, currentValue, percentage, '%', 1000);
    }
    
    if (attendanceBar) {
        // Smooth bar animation
        const currentWidth = parseFloat(attendanceBar.style.width) || 0;
        animateProgressBar(attendanceBar, currentWidth, percentage);
        
        // Enhanced color coding with transitions
        attendanceBar.style.transition = 'all 0.6s cubic-bezier(0.4, 0, 0.2, 1)';
        
        if (percentage >= 75) {
            attendanceBar.style.background = 'linear-gradient(135deg, #10b981, #059669)';
            attendanceBar.style.boxShadow = '0 4px 20px rgba(16, 185, 129, 0.3)';
        } else if (percentage >= 50) {
            attendanceBar.style.background = 'linear-gradient(135deg, #f59e0b, #d97706)';
            attendanceBar.style.boxShadow = '0 4px 20px rgba(245, 158, 11, 0.3)';
        } else {
            attendanceBar.style.background = 'linear-gradient(135deg, #ef4444, #dc2626)';
            attendanceBar.style.boxShadow = '0 4px 20px rgba(239, 68, 68, 0.3)';
        }
    }
    
    // Update recent attendance with animation
    updateRecentAttendance(userAttendance);
}

/**
 * Animate number counting
 */
function animateNumber(element, start, end, suffix = '', duration = 1000) {
    const startTime = performance.now();
    
    function update(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        // Easing function for smooth animation
        const easeOutQuart = 1 - Math.pow(1 - progress, 4);
        const current = Math.round(start + (end - start) * easeOutQuart);
        
        element.textContent = current + suffix;
        
        if (progress < 1) {
            requestAnimationFrame(update);
        }
    }
    
    requestAnimationFrame(update);
}

/**
 * Animate progress bar
 */
function animateProgressBar(bar, start, end) {
    const startTime = performance.now();
    const duration = 800;
    
    function update(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        // Easing function
        const easeOutCubic = 1 - Math.pow(1 - progress, 3);
        const current = start + (end - start) * easeOutCubic;
        
        bar.style.width = current + '%';
        
        if (progress < 1) {
            requestAnimationFrame(update);
        }
    }
    
    requestAnimationFrame(update);
}

function updateRecentAttendance(userAttendance) {
    const recentList = document.querySelector('.recent-attendance');
    if (!recentList) return;
    
    const sortedDates = Object.keys(userAttendance).sort().reverse().slice(0, 5);
    
    recentList.innerHTML = '';
    
    sortedDates.forEach(date => {
        const dayRecords = userAttendance[date];
        const hasPresent = dayRecords.some(record => record.status === 'present');
        
        const item = document.createElement('div');
        item.className = 'attendance-item';
        item.innerHTML = [
            '<div class="attendance-date">' + new Date(date).toLocaleDateString() + '</div>',
            '<div class="attendance-status ' + (hasPresent ? 'present' : 'absent') + '">',
            hasPresent ? 'Present' : 'Absent',
            '</div>'
        ].join('');
        
        recentList.appendChild(item);
    });
}

function checkLowAttendance() {
    const currentUser = getFromStorage('currentUser');
    if (!currentUser) return;
    
    const attendanceData = getFromStorage('attendanceData') || {};
    const userAttendance = attendanceData[currentUser.username] || {};
    
    const totalDays = Object.keys(userAttendance).length;
    const presentDays = Object.values(userAttendance).filter(day => 
        day.some(record => record.status === 'present')
    ).length;
    
    const percentage = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 100;
    
    if (percentage < 75 && totalDays > 0) {
        showNotification('⚠️ Low attendance alert: ' + percentage + '%', 'warning', 5000);
    }
}

// ===================
// Utility Functions
// ===================

function saveToStorage(key, data) {
    try {
        localStorage.setItem(key, JSON.stringify(data));
        return true;
    } catch (error) {
        console.error('Storage error:', error);
        showNotification('Failed to save data', 'error');
        return false;
    }
}

function getFromStorage(key, defaultValue = null) {
    try {
        const item = localStorage.getItem(key);
        return item ? JSON.parse(item) : defaultValue;
    } catch (error) {
        console.error('Storage retrieval error:', error);
        return defaultValue;
    }
}

function animateHomeElements() {
    // Enhanced stagger animation for feature cards
    const featureCards = document.querySelectorAll('.feature-card');
    const heroSection = document.querySelector('.hero-section');
    const ctaSection = document.querySelector('.cta-section');
    
    // Animate hero section first
    if (heroSection) {
        heroSection.style.opacity = '0';
        heroSection.style.transform = 'translateY(30px)';
        heroSection.style.transition = 'all 0.6s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
        
        setTimeout(() => {
            heroSection.style.opacity = '1';
            heroSection.style.transform = 'translateY(0)';
        }, 200);
    }
    
    // Animate feature cards with enhanced stagger
    featureCards.forEach((card, index) => {
        card.style.opacity = '0';
        card.style.transform = 'translateY(50px) scale(0.9)';
        card.style.transition = 'all 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
        
        setTimeout(() => {
            card.style.opacity = '1';
            card.style.transform = 'translateY(0) scale(1)';
            
            // Add bounce effect
            setTimeout(() => {
                card.style.transform = 'translateY(-5px) scale(1.02)';
                setTimeout(() => {
                    card.style.transform = 'translateY(0) scale(1)';
                }, 150);
            }, 300);
        }, 400 + (index * 150));
    });
    
    // Animate CTA section last
    if (ctaSection) {
        ctaSection.style.opacity = '0';
        ctaSection.style.transform = 'translateY(30px)';
        ctaSection.style.transition = 'all 0.6s cubic-bezier(0.175, 0.885, 0.32, 1.275)';
        
        setTimeout(() => {
            ctaSection.style.opacity = '1';
            ctaSection.style.transform = 'translateY(0)';
        }, 800 + (featureCards.length * 150));
    }
    
    // Add floating animation to certain elements
    const floatingElements = document.querySelectorAll('.floating-element, .logo');
    floatingElements.forEach(element => {
        element.style.animation = 'float 3s ease-in-out infinite';
    });
    
    // Add float animation
    const floatStyle = document.createElement('style');
    floatStyle.textContent = `
        @keyframes float {
            0%, 100% { transform: translateY(0px); }
            50% { transform: translateY(-10px); }
        }
    `;
    document.head.appendChild(floatStyle);
}

function initializeTeacherTools() {
    console.log('Teacher tools initialized');
}

function initializeAdminDashboard() {
    console.log('Admin dashboard initialized');
}

function initializeAccessibility() {
    console.log('Accessibility features initialized');
}

function loadMockData() {
    console.log('Mock data loaded');
}

function initializeFreePeriodPlanner() {
    console.log('Free period planner initialized');
}

// Global exports for backward compatibility
window.showPage = showPage;
window.logout = logout;
window.showNotification = showNotification;