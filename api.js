/**
 * EduTrack+ Frontend API Integration
 * Connects the existing frontend to the new backend
 */

class EduTrackAPI {
    constructor() {
        this.baseURL = 'http://localhost:5000/api';
        this.token = localStorage.getItem('authToken');
        this.refreshToken = localStorage.getItem('refreshToken');
    }

    // Helper method for making authenticated requests
    async request(endpoint, options = {}) {
        const url = `${this.baseURL}${endpoint}`;
        const config = {
            headers: {
                'Content-Type': 'application/json',
                ...(this.token && { 'Authorization': `Bearer ${this.token}` })
            },
            ...options
        };

        try {
            const response = await fetch(url, config);
            const data = await response.json();

            if (!response.ok) {
                if (response.status === 401 && this.refreshToken) {
                    // Try to refresh token
                    const refreshed = await this.refreshAuthToken();
                    if (refreshed) {
                        // Retry original request with new token
                        config.headers['Authorization'] = `Bearer ${this.token}`;
                        const retryResponse = await fetch(url, config);
                        return await retryResponse.json();
                    }
                }
                throw new Error(data.message || 'Request failed');
            }

            return data;
        } catch (error) {
            console.error('API Request failed:', error);
            throw error;
        }
    }

    // Authentication methods
    async login(email, password) {
        const response = await this.request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password })
        });

        if (response.success) {
            this.token = response.data.token;
            this.refreshToken = response.data.refreshToken;
            localStorage.setItem('authToken', this.token);
            localStorage.setItem('refreshToken', this.refreshToken);
            localStorage.setItem('user', JSON.stringify(response.data.user));
        }

        return response;
    }

    async logout() {
        try {
            await this.request('/auth/logout', { method: 'POST' });
        } catch (error) {
            console.error('Logout error:', error);
        } finally {
            this.token = null;
            this.refreshToken = null;
            localStorage.removeItem('authToken');
            localStorage.removeItem('refreshToken');
            localStorage.removeItem('user');
        }
    }

    async refreshAuthToken() {
        try {
            const response = await fetch(`${this.baseURL}/auth/refresh`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ refreshToken: this.refreshToken })
            });

            const data = await response.json();
            if (data.success) {
                this.token = data.data.token;
                localStorage.setItem('authToken', this.token);
                return true;
            }
        } catch (error) {
            console.error('Token refresh failed:', error);
        }
        return false;
    }

    // QR Code methods
    async generateQR(classId, duration = 120, location = '') {
        return await this.request('/qrcode/generate', {
            method: 'POST',
            body: JSON.stringify({ classId, duration, location })
        });
    }

    async scanQR(qrCode, location = null) {
        return await this.request('/qrcode/scan', {
            method: 'POST',
            body: JSON.stringify({ qrCode, location })
        });
    }

    async getActiveSessions() {
        return await this.request('/qrcode/active-sessions');
    }

    // Attendance methods
    async markAttendance(sessionId, qrCode, location = null) {
        return await this.request('/attendance/mark', {
            method: 'POST',
            body: JSON.stringify({ sessionId, qrCode, location })
        });
    }

    async getStudentAttendance(studentId, params = {}) {
        const queryString = new URLSearchParams(params).toString();
        const endpoint = `/attendance/student/${studentId}${queryString ? '?' + queryString : ''}`;
        return await this.request(endpoint);
    }

    async getClassAttendance(classId, params = {}) {
        const queryString = new URLSearchParams(params).toString();
        const endpoint = `/attendance/class/${classId}${queryString ? '?' + queryString : ''}`;
        return await this.request(endpoint);
    }

    // Planner methods
    async getPlanner(studentId, params = {}) {
        const queryString = new URLSearchParams(params).toString();
        const endpoint = `/planner/${studentId}${queryString ? '?' + queryString : ''}`;
        return await this.request(endpoint);
    }

    async createTask(taskData) {
        return await this.request('/planner/task', {
            method: 'POST',
            body: JSON.stringify(taskData)
        });
    }

    async completeTask(taskId, actualDuration = null, notes = '') {
        return await this.request('/planner/task/complete', {
            method: 'POST',
            body: JSON.stringify({ taskId, actualDuration, notes })
        });
    }

    async updateTask(taskId, updates) {
        return await this.request(`/planner/task/${taskId}`, {
            method: 'PUT',
            body: JSON.stringify(updates)
        });
    }

    // Reports methods
    async getStudentReport(studentId, params = {}) {
        const queryString = new URLSearchParams(params).toString();
        const endpoint = `/reports/student/${studentId}${queryString ? '?' + queryString : ''}`;
        return await this.request(endpoint);
    }

    async getClassReport(classId, params = {}) {
        const queryString = new URLSearchParams(params).toString();
        const endpoint = `/reports/class/${classId}${queryString ? '?' + queryString : ''}`;
        return await this.request(endpoint);
    }

    async getInstitutionReport(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        const endpoint = `/reports/institution${queryString ? '?' + queryString : ''}`;
        return await this.request(endpoint);
    }

    // User management methods
    async getUsers(params = {}) {
        const queryString = new URLSearchParams(params).toString();
        const endpoint = `/users${queryString ? '?' + queryString : ''}`;
        return await this.request(endpoint);
    }

    async getUserDashboard(userId) {
        return await this.request(`/users/${userId}/dashboard`);
    }

    async createUser(userData) {
        return await this.request('/users', {
            method: 'POST',
            body: JSON.stringify(userData)
        });
    }

    async updateUser(userId, updates) {
        return await this.request(`/users/${userId}`, {
            method: 'PUT',
            body: JSON.stringify(updates)
        });
    }

    // Utility methods
    isAuthenticated() {
        return !!this.token;
    }

    getCurrentUser() {
        const user = localStorage.getItem('user');
        return user ? JSON.parse(user) : null;
    }

    getUserRole() {
        const user = this.getCurrentUser();
        return user ? user.role : null;
    }
}

// Create global API instance
window.eduTrackAPI = new EduTrackAPI();

// Integration helper functions for existing frontend
const BackendIntegration = {
    // Replace localStorage attendance with backend calls
    async syncAttendanceData() {
        const user = eduTrackAPI.getCurrentUser();
        if (!user || user.role !== 'student') return;

        try {
            const response = await eduTrackAPI.getStudentAttendance(user.id);
            if (response.success) {
                // Update existing frontend with real data
                const attendanceData = response.data.attendance;
                // Convert to format expected by existing frontend
                const formattedData = this.formatAttendanceForFrontend(attendanceData);
                localStorage.setItem('attendanceData', JSON.stringify(formattedData));
                
                // Trigger UI update
                if (typeof updateAttendanceDisplay === 'function') {
                    updateAttendanceDisplay();
                }
            }
        } catch (error) {
            console.error('Failed to sync attendance data:', error);
        }
    },

    // Replace QR generation with backend call
    async generateQRCode(classData) {
        try {
            const response = await eduTrackAPI.generateQR(classData.id, 120, classData.location);
            if (response.success) {
                return {
                    qrData: response.data.qr_code,
                    sessionId: response.data.session_id,
                    expiresAt: response.data.expires_at
                };
            }
        } catch (error) {
            console.error('Failed to generate QR code:', error);
            throw error;
        }
    },

    // Replace QR scanning with backend call
    async scanQRCode(qrData, location = null) {
        try {
            const response = await eduTrackAPI.scanQR(qrData, location);
            if (response.success) {
                // Update gamification display
                this.updateGamificationDisplay(response.data.gamification);
                return response.data;
            }
        } catch (error) {
            console.error('Failed to scan QR code:', error);
            throw error;
        }
    },

    // Update gamification display with real data
    updateGamificationDisplay(gamificationData) {
        const pointsElement = document.querySelector('#points-display');
        const streakElement = document.querySelector('#streak-display');
        const rateElement = document.querySelector('#attendance-rate');

        if (pointsElement) {
            pointsElement.textContent = gamificationData.total_points || 0;
        }
        if (streakElement) {
            streakElement.textContent = gamificationData.current_streak || 0;
        }
        if (rateElement) {
            rateElement.textContent = gamificationData.attendance_rate || '0%';
        }
    },

    // Format backend attendance data for existing frontend
    formatAttendanceForFrontend(attendanceRecords) {
        return attendanceRecords.map(record => ({
            id: record.id,
            date: record.timestamp,
            subject: record.classId?.subject || 'Unknown',
            status: record.status,
            teacher: record.classId?.teacherId?.name || 'Unknown'
        }));
    },

    // Initialize backend integration
    async initialize() {
        // Check if user is logged in
        if (eduTrackAPI.isAuthenticated()) {
            // Sync data with backend
            await this.syncAttendanceData();
            
            // Set up periodic sync
            setInterval(() => {
                this.syncAttendanceData();
            }, 5 * 60 * 1000); // Sync every 5 minutes
        }
    }
};

// Initialize when page loads
document.addEventListener('DOMContentLoaded', () => {
    BackendIntegration.initialize();
});

// Export for use in existing scripts
window.BackendIntegration = BackendIntegration;