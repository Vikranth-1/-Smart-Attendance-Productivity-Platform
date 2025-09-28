/**
 * EduTrack+ Login Debug & Test Script
 * Use this to test login functionality and debug issues
 */

// Debug utilities
window.EduTrackDebug = {
    // Test login functionality
    testLogin: function(username = 'student', password = 'password', role = 'student') {
        console.log('🧪 Testing login with:', { username, password, role });
        
        // Fill form
        document.getElementById('username').value = username;
        document.getElementById('password').value = password;
        
        // Select role
        const roleOption = document.querySelector(`[data-role="${role}"]`);
        if (roleOption) {
            document.querySelectorAll('.login-option').forEach(opt => opt.classList.remove('active'));
            roleOption.classList.add('active');
        }
        
        // Submit form
        const form = document.getElementById('login-form');
        if (form) {
            form.dispatchEvent(new Event('submit'));
        }
    },
    
    // Check current state
    checkState: function() {
        console.log('🔍 Current application state:');
        console.log('- Current user:', localStorage.getItem('currentUser'));
        console.log('- Auth token:', localStorage.getItem('authToken'));
        console.log('- Backend API available:', !!window.eduTrackAPI);
        console.log('- Login form:', !!document.getElementById('login-form'));
        console.log('- Active page:', document.querySelector('.page.active')?.id);
        
        const activeRole = document.querySelector('.login-option.active');
        console.log('- Selected role:', activeRole ? activeRole.dataset.role : 'none');
    },
    
    // Clear all storage
    clearStorage: function() {
        console.log('🗑️ Clearing all storage...');
        localStorage.clear();
        sessionStorage.clear();
        console.log('✅ Storage cleared');
    },
    
    // Test backend connectivity
    testBackend: async function() {
        console.log('🌐 Testing backend connectivity...');
        
        if (!window.eduTrackAPI) {
            console.log('❌ Backend API not available');
            return;
        }
        
        try {
            const response = await fetch('http://localhost:5000/health');
            const data = await response.json();
            console.log('✅ Backend health check:', data);
        } catch (error) {
            console.log('❌ Backend not reachable:', error.message);
        }
    },
    
    // Show all event listeners
    showEventListeners: function() {
        console.log('👂 Event listeners:');
        const form = document.getElementById('login-form');
        const roleOptions = document.querySelectorAll('.login-option');
        const loginBtn = document.getElementById('login-btn');
        
        console.log('- Login form listeners:', getEventListeners(form));
        console.log('- Role option listeners:', roleOptions.length);
        console.log('- Login button listeners:', getEventListeners(loginBtn));
    },
    
    // Force re-initialize
    reinitialize: function() {
        console.log('🔄 Re-initializing application...');
        
        if (window.initializeApp) {
            window.initializeApp();
            console.log('✅ Application re-initialized');
        } else {
            console.log('❌ initializeApp function not found');
        }
    }
};

// Add quick access commands
window.debugLogin = window.EduTrackDebug.testLogin;
window.debugState = window.EduTrackDebug.checkState;
window.debugClear = window.EduTrackDebug.clearStorage;

// Auto-run basic checks
console.log('🚀 EduTrack+ Debug Script Loaded');
console.log('Available commands:');
console.log('  debugLogin(username, password, role) - Test login');
console.log('  debugState() - Check current state');
console.log('  debugClear() - Clear storage');
console.log('  EduTrackDebug.testBackend() - Test backend');
console.log('  EduTrackDebug.reinitialize() - Re-init app');

// Wait for page to load then run basic check
setTimeout(() => {
    console.log('📊 Initial state check:');
    window.EduTrackDebug.checkState();
}, 1000);