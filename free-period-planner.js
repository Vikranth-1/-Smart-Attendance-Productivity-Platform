// ===================
// Free Period Planner Functions
// ===================

/**
 * Refresh activity suggestions based on student profile
 */
function refreshSuggestions() {
    if (window.hapticFeedback) {
        window.hapticFeedback.light();
    }
    
    if (window.audioFeedback) {
        window.audioFeedback.click();
    }
    
    // Show loading state
    const activityCards = document.querySelector('.activity-cards');
    if (activityCards) {
        activityCards.style.opacity = '0.5';
        
        // Simulate API call
        setTimeout(() => {
            // Here you would fetch new suggestions from backend
            activityCards.style.opacity = '1';
            showNotification('New activity suggestions loaded!', 'success');
        }, 1000);
    }
}

/**
 * Open preferences customization modal
 */
function customizePreferences() {
    if (window.hapticFeedback) {
        window.hapticFeedback.medium();
    }
    
    if (window.audioFeedback) {
        window.audioFeedback.navigation();
    }
    
    // This would typically open a modal or navigate to preferences page
    showNotification('Preferences customization coming soon!', 'info');
}

/**
 * Start an activity from the planner
 */
function startActivity(activityId, activityTitle) {
    if (window.hapticFeedback) {
        window.hapticFeedback.success();
    }
    
    if (window.audioFeedback) {
        window.audioFeedback.success();
    }
    
    // Track activity start
    const activityData = {
        id: activityId,
        title: activityTitle,
        startTime: new Date().toISOString(),
        status: 'started'
    };
    
    // Store in localStorage for now (would be sent to backend)
    const existingActivities = safeGetItem('studentActivities') || [];
    existingActivities.push(activityData);
    safeSetItem('studentActivities', existingActivities);
    
    showNotification(`Started: ${activityTitle}`, 'success');
    
    // Update UI to show activity is started
    updateActivityButton(activityId, 'In Progress');
}

/**
 * Update activity button state
 */
function updateActivityButton(activityId, status) {
    const button = document.querySelector(`[data-activity-id="${activityId}"]`);
    if (button) {
        button.textContent = status;
        button.classList.add('btn-accent');
        button.disabled = true;
    }
}

/**
 * Update real-time schedule highlighting
 */
function updateScheduleHighlighting() {
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    const currentTime = currentHour * 60 + currentMinute; // Convert to minutes
    
    const scheduleItems = document.querySelectorAll('.schedule-item');
    
    scheduleItems.forEach(item => {
        const timeText = item.querySelector('.time').textContent;
        const [startTime, endTime] = timeText.split(' - ');
        
        const [startHour, startMin] = startTime.split(':').map(num => parseInt(num));
        const [endHour, endMin] = endTime.split(':').map(num => parseInt(num));
        
        const startMinutes = startHour * 60 + startMin;
        const endMinutes = endHour * 60 + endMin;
        
        // Remove all status classes
        item.classList.remove('completed', 'current', 'upcoming');
        
        if (currentTime > endMinutes) {
            item.classList.add('completed');
        } else if (currentTime >= startMinutes && currentTime <= endMinutes) {
            item.classList.add('current');
        } else {
            item.classList.add('upcoming');
        }
    });
    
    // Update current time display
    const timeIndicator = document.getElementById('current-time-indicator');
    const currentTimeSpan = document.getElementById('current-time');
    const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    if (timeIndicator) {
        timeIndicator.textContent = `Current: ${timeString}`;
    }
    
    if (currentTimeSpan) {
        currentTimeSpan.textContent = timeString;
    }
}

/**
 * Update free period countdown
 */
function updateFreePeriodCountdown() {
    const countdownElement = document.getElementById('free-period-countdown');
    if (!countdownElement) return;
    
    // Mock calculation for next free period (11:00 AM)
    const now = new Date();
    const freePeriodStart = new Date();
    freePeriodStart.setHours(11, 0, 0, 0);
    
    const timeDiff = freePeriodStart.getTime() - now.getTime();
    
    if (timeDiff > 0) {
        const minutes = Math.floor(timeDiff / (1000 * 60));
        const hours = Math.floor(minutes / 60);
        const remainingMinutes = minutes % 60;
        
        if (hours > 0) {
            countdownElement.textContent = `Starting in ${hours}h ${remainingMinutes}m`;
        } else if (minutes > 0) {
            countdownElement.textContent = `Starting in ${minutes} minutes`;
        } else {
            countdownElement.textContent = 'Starting now!';
        }
    } else {
        countdownElement.textContent = 'Free period active';
    }
}

// Initialize real-time updates
setInterval(updateScheduleHighlighting, 60000); // Update every minute
setInterval(updateFreePeriodCountdown, 60000); // Update every minute

// Initial call
document.addEventListener('DOMContentLoaded', function() {
    setTimeout(() => {
        updateScheduleHighlighting();
        updateFreePeriodCountdown();
    }, 1000);
});

// Add event listeners for activity buttons
document.addEventListener('click', function(e) {
    if (e.target.classList.contains('activity-btn')) {
        const activityCard = e.target.closest('.activity-card');
        const title = activityCard.querySelector('.activity-title').textContent;
        const activityId = `activity_${Date.now()}`;
        
        startActivity(activityId, title);
    }
});