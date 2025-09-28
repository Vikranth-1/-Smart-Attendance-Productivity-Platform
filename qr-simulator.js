// ==========================================
// Secure QR Code System for EduTrack+
// Simple, Secure, and Efficient
// ==========================================

class SecureQRSystem {
    constructor() {
        this.activeSession = null;
        this.scannerActive = false;
        this.sessionTimeout = 2 * 60 * 1000; // 2 minutes per requirements
        this.init();
    }

    init() {
        this.setupCSRF();
        this.cleanupExpiredSessions();
        setInterval(() => this.cleanupExpiredSessions(), 5 * 60 * 1000);
    }

    setupCSRF() {
        if (!sessionStorage.getItem('csrf_token')) {
            const token = this.generateSecureToken(32);
            sessionStorage.setItem('csrf_token', token);
        }
    }

    generateSecureToken(length = 32) {
        const array = new Uint8Array(length);
        crypto.getRandomValues(array);
        return Array.from(array, b => b.toString(16).padStart(2, '0')).join('');
    }

    // Generate secure QR session
    generateSecureQR(sessionData) {
        if (!this.validateInput(sessionData)) {
            throw new Error('Invalid session data');
        }

        const sessionId = this.generateSecureToken(16);
        const sessionKey = this.generateSecureToken(32);
        const timestamp = Date.now();
        
        const session = {
            id: sessionId,
            key: sessionKey,
            teacherId: this.sanitize(sessionData.teacherId),
            className: this.sanitize(sessionData.className),
            subject: this.sanitize(sessionData.subject),
            createdAt: timestamp,
            expiresAt: timestamp + this.sessionTimeout,
            scannedBy: new Set(),
            csrfToken: sessionStorage.getItem('csrf_token')
        };
        
        // Store with encoding
        const encoded = btoa(JSON.stringify({
            ...session,
            scannedBy: Array.from(session.scannedBy)
        }));
        sessionStorage.setItem(`qr_${sessionId}`, encoded);
        
        this.activeSession = session;
        return {
            sessionId,
            qrCode: btoa(JSON.stringify({ s: sessionId, k: sessionKey, app: 'EduTrack+' })),
            expiresAt: session.expiresAt,
            visual: this.createQRVisual(sessionId)
        };
    }

    // Secure QR scanning
    secureQRScan(qrData) {
        try {
            const data = JSON.parse(atob(qrData));
            
            if (!data.s || !data.k || data.app !== 'EduTrack+') {
                return { success: false, message: 'Invalid QR code' };
            }

            const encoded = sessionStorage.getItem(`qr_${data.s}`);
            if (!encoded) {
                return { success: false, message: 'QR session not found' };
            }

            const sessionData = JSON.parse(atob(encoded));
            sessionData.scannedBy = new Set(sessionData.scannedBy);

            if (sessionData.key !== data.k) {
                return { success: false, message: 'Invalid QR authentication' };
            }

            if (Date.now() > sessionData.expiresAt) {
                this.cleanupSession(data.s);
                return { success: false, message: 'QR code expired' };
            }

            const user = this.getCurrentUser();
            if (!user) {
                return { success: false, message: 'Please log in first' };
            }

            if (sessionData.scannedBy.has(user.username)) {
                return { success: false, message: 'Already marked attendance' };
            }

            // Mark attendance
            sessionData.scannedBy.add(user.username);
            const updatedEncoded = btoa(JSON.stringify({
                ...sessionData,
                scannedBy: Array.from(sessionData.scannedBy)
            }));
            sessionStorage.setItem(`qr_${data.s}`, updatedEncoded);

            this.logAttendance(user, sessionData);

            return {
                success: true,
                message: 'Attendance marked successfully',
                data: {
                    className: sessionData.className,
                    subject: sessionData.subject,
                    timestamp: Date.now()
                }
            };

        } catch (error) {
            return { success: false, message: 'Failed to process QR code' };
        }
    }

    validateInput(data) {
        if (!data?.teacherId || !data?.className || !data?.subject) return false;
        const dangerous = /<script|javascript:|on\w+=/i;
        return ![data.teacherId, data.className, data.subject].some(v => dangerous.test(v));
    }

    sanitize(input) {
        return String(input)
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .trim()
            .substring(0, 100);
    }

    getCurrentUser() {
        try {
            return JSON.parse(localStorage.getItem('currentUser'));
        } catch {
            return null;
        }
    }

    logAttendance(user, session) {
        const logs = this.getAttendanceLogs();
        logs.push({
            userId: user.username,
            sessionId: session.id,
            className: session.className,
            timestamp: Date.now()
        });
        
        const compressed = btoa(JSON.stringify(logs.slice(-100)));
        localStorage.setItem('attendance_logs', compressed);
    }

    getAttendanceLogs() {
        try {
            const data = localStorage.getItem('attendance_logs');
            return data ? JSON.parse(atob(data)) : [];
        } catch {
            return [];
        }
    }

    createQRVisual(sessionId) {
        const container = document.createElement('div');
        container.style.cssText = `
            width: 200px; height: 200px; border: 3px solid #2563eb;
            border-radius: 12px; background: white; position: relative;
            margin: 0 auto; box-shadow: 0 4px 12px rgba(37,99,235,0.15);
        `;
        
        container.innerHTML = `
            <div style="position: absolute; top: 8px; right: 8px; background: #10b981; color: white; padding: 4px 8px; border-radius: 12px; font-size: 10px; font-weight: bold;">SECURE</div>
            <div style="position: absolute; top: 12px; left: 12px; width: 28px; height: 28px; border: 3px solid #1e293b;"></div>
            <div style="position: absolute; top: 12px; right: 12px; width: 28px; height: 28px; border: 3px solid #1e293b;"></div>
            <div style="position: absolute; bottom: 12px; left: 12px; width: 28px; height: 28px; border: 3px solid #1e293b;"></div>
            <div style="position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); text-align: center;">
                <div style="background: rgba(255,255,255,0.9); padding: 8px; border-radius: 6px;">
                    <div style="font-weight: bold; font-size: 12px; color: #1e293b;">EduTrack+</div>
                    <div style="font-size: 8px; color: #64748b; font-family: monospace;">${sessionId.substring(0, 8)}</div>
                </div>
            </div>
        `;
        
        return container;
    }

    startScanner(onScan) {
        if (this.scannerActive) return false;
        
        this.scannerActive = true;
        const overlay = this.createScannerOverlay(onScan);
        document.body.appendChild(overlay);
        return true;
    }

    createScannerOverlay(onScan) {
        const overlay = document.createElement('div');
        overlay.id = 'qr-scanner';
        overlay.style.cssText = `
            position: fixed; top: 0; left: 0; width: 100%; height: 100%;
            background: rgba(0,0,0,0.85); z-index: 1000; display: flex;
            align-items: center; justify-content: center;
        `;
        
        overlay.innerHTML = `
            <div style="background: white; padding: 30px; border-radius: 16px; text-align: center; max-width: 400px; width: 90%;">
                <h3 style="margin-bottom: 20px; color: #1e293b;"><i class="fas fa-shield-alt" style="color: #10b981; margin-right: 8px;"></i>Secure QR Scanner</h3>
                <div style="width: 250px; height: 250px; margin: 20px auto; border: 3px solid #2563eb; border-radius: 12px; display: flex; align-items: center; justify-content: center; background: #f8fafc; position: relative;">
                    <div style="text-align: center; color: #475569;">
                        <i class="fas fa-qrcode" style="font-size: 3rem; margin-bottom: 10px; color: #2563eb;"></i>
                        <p>Point camera at QR code</p>
                    </div>
                    <div style="position: absolute; top: 0; left: 0; right: 0; height: 3px; background: #10b981; animation: scan 2s linear infinite;"></div>
                </div>
                <div style="display: flex; gap: 10px; justify-content: center;">
                    <button id="simulate-scan" style="background: #10b981; color: white; border: none; padding: 10px 20px; border-radius: 6px; cursor: pointer;">Simulate Scan</button>
                    <button id="close-scanner" style="background: #ef4444; color: white; border: none; padding: 10px 20px; border-radius: 6px; cursor: pointer;">Close</button>
                </div>
            </div>
        `;
        
        // Add animation
        const style = document.createElement('style');
        style.textContent = '@keyframes scan { 0%, 100% { top: 0; } 50% { top: calc(100% - 3px); } }';
        document.head.appendChild(style);
        
        // Event handlers
        overlay.querySelector('#simulate-scan').onclick = () => this.simulateScan(onScan);
        overlay.querySelector('#close-scanner').onclick = () => this.stopScanner();
        overlay.onclick = (e) => e.target === overlay && this.stopScanner();
        
        return overlay;
    }

    simulateScan(onScan) {
        const btn = document.getElementById('simulate-scan');
        btn.disabled = true;
        btn.textContent = 'Scanning...';
        
        setTimeout(() => {
            const session = this.getActiveSession();
            if (session) {
                const qrCode = btoa(JSON.stringify({ s: session.id, k: session.key, app: 'EduTrack+' }));
                const result = this.secureQRScan(qrCode);
                onScan(result);
            } else {
                onScan({ success: false, message: 'No active QR session found' });
            }
            this.stopScanner();
        }, 2000);
    }

    stopScanner() {
        this.scannerActive = false;
        const overlay = document.getElementById('qr-scanner');
        overlay?.remove();
    }

    getActiveSession() {
        try {
            const data = sessionStorage.getItem('activeQRSession');
            if (!data) return null;
            
            const session = JSON.parse(data);
            if (Date.now() > session.expiresAt) {
                sessionStorage.removeItem('activeQRSession');
                return null;
            }
            return session;
        } catch {
            return null;
        }
    }

    cleanupSession(sessionId) {
        sessionStorage.removeItem(`qr_${sessionId}`);
    }

    cleanupExpiredSessions() {
        const now = Date.now();
        Object.keys(sessionStorage).forEach(key => {
            if (key.startsWith('qr_')) {
                try {
                    const data = JSON.parse(atob(sessionStorage.getItem(key)));
                    if (now > data.expiresAt) {
                        sessionStorage.removeItem(key);
                    }
                } catch {}
            }
        });
    }
}

// Global instance
window.qrSimulator = new SecureQRSystem();

// Legacy compatibility
window.qrSimulator.generateQR = function(data) {
    const result = this.generateSecureQR({
        teacherId: 'teacher_001',
        className: data.className || 'Unknown Class',
        subject: data.subject || 'Unknown Subject'
    });
    return result.sessionId;
};

window.qrSimulator.scanQR = function(qrId) {
    const qrCode = btoa(JSON.stringify({ s: qrId, k: 'demo_key', app: 'EduTrack+' }));
    return this.secureQRScan(qrCode);
};

window.qrSimulator.createQRVisual = function(qrId) {
    return this.createQRVisual(qrId);
};

window.qrSimulator.startScanner = function(onScan) {
    return this.startScanner(onScan);
};

// Initialize on load
document.addEventListener('DOMContentLoaded', () => {
    window.qrSimulator.cleanupExpiredSessions();
});