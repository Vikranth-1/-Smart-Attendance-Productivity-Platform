// ==========================================
// Gamification Enhancement for EduTrack+
// ==========================================

/**
 * Advanced gamification system with achievements, streaks, and rewards
 */

class GamificationSystem {
    constructor() {
        this.achievements = this.initializeAchievements();
        this.streakTypes = ['attendance', 'productivity', 'punctuality'];
        this.levels = this.initializeLevels();
    }

    /**
     * Initialize achievement definitions
     */
    initializeAchievements() {
        return {
            'perfect-week': {
                name: 'Perfect Week',
                description: 'Maintain 100% attendance for 7 consecutive days',
                icon: '🔥',
                points: 100,
                rarity: 'common'
            },
            'on-time-champion': {
                name: 'On Time Champion',
                description: 'Arrive on time for 10 consecutive classes',
                icon: '⭐',
                points: 150,
                rarity: 'common'
            },
            'productivity-master': {
                name: 'Productivity Master',
                description: 'Complete 5 productivity tasks in one day',
                icon: '🚀',
                points: 200,
                rarity: 'rare'
            },
            'attendance-legend': {
                name: 'Attendance Legend',
                description: 'Maintain 95%+ attendance for 30 days',
                icon: '🏆',
                points: 500,
                rarity: 'legendary'
            },
            'early-bird': {
                name: 'Early Bird',
                description: 'Arrive 15 minutes early for 5 consecutive days',
                icon: '🌅',
                points: 120,
                rarity: 'uncommon'
            },
            'knowledge-seeker': {
                name: 'Knowledge Seeker',
                description: 'Complete 10 learning activities',
                icon: '📚',
                points: 180,
                rarity: 'rare'
            },
            'code-ninja': {
                name: 'Code Ninja',
                description: 'Complete 8 coding challenges',
                icon: '💻',
                points: 250,
                rarity: 'rare'
            },
            'streak-master': {
                name: 'Streak Master',
                description: 'Maintain any streak for 50+ days',
                icon: '⚡',
                points: 300,
                rarity: 'epic'
            },
            'social-learner': {
                name: 'Social Learner',
                description: 'Help 3 classmates with their studies',
                icon: '🤝',
                points: 150,
                rarity: 'uncommon'
            },
            'perfectionist': {
                name: 'Perfectionist',
                description: 'Score 100% in 5 consecutive assessments',
                icon: '💯',
                points: 400,
                rarity: 'epic'
            }
        };
    }

    /**
     * Initialize level system
     */
    initializeLevels() {
        return [
            { level: 1, name: 'Newcomer', minPoints: 0, maxPoints: 99, color: '#94a3b8' },
            { level: 2, name: 'Student', minPoints: 100, maxPoints: 299, color: '#3b82f6' },
            { level: 3, name: 'Dedicated Learner', minPoints: 300, maxPoints: 599, color: '#10b981' },
            { level: 4, name: 'Academic Star', minPoints: 600, maxPoints: 999, color: '#f59e0b' },
            { level: 5, name: 'Scholar', minPoints: 1000, maxPoints: 1499, color: '#ef4444' },
            { level: 6, name: 'Academic Elite', minPoints: 1500, maxPoints: 2499, color: '#8b5cf6' },
            { level: 7, name: 'Learning Master', minPoints: 2500, maxPoints: 4999, color: '#ec4899' },
            { level: 8, name: 'Knowledge Sage', minPoints: 5000, maxPoints: 9999, color: '#14b8a6' },
            { level: 9, name: 'Academic Legend', minPoints: 10000, maxPoints: 19999, color: '#f97316' },
            { level: 10, name: 'EduTrack Master', minPoints: 20000, maxPoints: Infinity, color: '#ffd700' }
        ];
    }

    /**
     * Get user's current level and progress
     */
    getUserLevel(totalPoints) {
        for (let i = this.levels.length - 1; i >= 0; i--) {
            if (totalPoints >= this.levels[i].minPoints) {
                const currentLevel = this.levels[i];
                const nextLevel = this.levels[i + 1];
                const progress = nextLevel ? 
                    ((totalPoints - currentLevel.minPoints) / (nextLevel.minPoints - currentLevel.minPoints)) * 100 : 100;
                
                return {
                    current: currentLevel,
                    next: nextLevel,
                    progress: Math.min(progress, 100),
                    pointsToNext: nextLevel ? nextLevel.minPoints - totalPoints : 0
                };
            }
        }
        return {
            current: this.levels[0],
            next: this.levels[1],
            progress: (totalPoints / this.levels[1].minPoints) * 100,
            pointsToNext: this.levels[1].minPoints - totalPoints
        };
    }

    /**
     * Award achievement to user
     */
    awardAchievement(achievementId, username) {
        if (!this.achievements[achievementId]) {
            console.error('Unknown achievement:', achievementId);
            return false;
        }

        const userAchievements = this.getUserAchievements(username);
        
        if (userAchievements.includes(achievementId)) {
            return false; // Already has this achievement
        }

        userAchievements.push(achievementId);
        localStorage.setItem(`achievements_${username}`, JSON.stringify(userAchievements));
        
        // Add points
        const achievement = this.achievements[achievementId];
        this.addPoints(username, achievement.points);
        
        // Show achievement notification
        this.showAchievementNotification(achievement);
        
        return true;
    }

    /**
     * Get user's achievements
     */
    getUserAchievements(username) {
        const achievements = localStorage.getItem(`achievements_${username}`);
        return achievements ? JSON.parse(achievements) : [];
    }

    /**
     * Add points to user
     */
    addPoints(username, points) {
        const currentPoints = this.getUserPoints(username);
        const newTotal = currentPoints + points;
        localStorage.setItem(`points_${username}`, newTotal.toString());
        
        // Check for level up
        this.checkLevelUp(username, currentPoints, newTotal);
        
        return newTotal;
    }

    /**
     * Get user's total points
     */
    getUserPoints(username) {
        const points = localStorage.getItem(`points_${username}`);
        return points ? parseInt(points) : 0;
    }

    /**
     * Check if user leveled up
     */
    checkLevelUp(username, oldPoints, newPoints) {
        const oldLevel = this.getUserLevel(oldPoints);
        const newLevel = this.getUserLevel(newPoints);
        
        if (newLevel.current.level > oldLevel.current.level) {
            this.showLevelUpNotification(oldLevel.current, newLevel.current);
        }
    }

    /**
     * Update user streaks
     */
    updateStreak(username, streakType, successful = true) {
        const streakKey = `streak_${streakType}_${username}`;
        const currentStreak = parseInt(localStorage.getItem(streakKey)) || 0;
        
        if (successful) {
            const newStreak = currentStreak + 1;
            localStorage.setItem(streakKey, newStreak.toString());
            
            // Check for streak achievements
            this.checkStreakAchievements(username, streakType, newStreak);
            
            return newStreak;
        } else {
            // Reset streak
            localStorage.setItem(streakKey, '0');
            return 0;
        }
    }

    /**
     * Get user's streak for a specific type
     */
    getUserStreak(username, streakType) {
        const streakKey = `streak_${streakType}_${username}`;
        return parseInt(localStorage.getItem(streakKey)) || 0;
    }

    /**
     * Check for streak-based achievements
     */
    checkStreakAchievements(username, streakType, streakCount) {
        if (streakType === 'attendance') {
            if (streakCount === 7) {
                this.awardAchievement('perfect-week', username);
            }
            if (streakCount === 30) {
                this.awardAchievement('attendance-legend', username);
            }
        }
        
        if (streakCount === 50) {
            this.awardAchievement('streak-master', username);
        }
    }

    /**
     * Show achievement notification
     */
    showAchievementNotification(achievement) {
        const notification = document.createElement('div');
        notification.innerHTML = `
            <div style=\"
                position: fixed;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                color: white;
                padding: 30px;
                border-radius: 15px;
                box-shadow: 0 10px 30px rgba(0,0,0,0.3);
                z-index: 1001;
                text-align: center;
                min-width: 300px;
                animation: achievementPop 0.6s cubic-bezier(0.68, -0.55, 0.265, 1.55);
            \">
                <div style=\"font-size: 3rem; margin-bottom: 10px;\">${achievement.icon}</div>
                <h3 style=\"margin: 0 0 10px 0; font-size: 1.4rem;\">Achievement Unlocked!</h3>
                <h4 style=\"margin: 0 0 8px 0; color: #ffd700;\">${achievement.name}</h4>
                <p style=\"margin: 0 0 15px 0; opacity: 0.9; font-size: 0.9rem;\">${achievement.description}</p>
                <div style=\"background: rgba(255,255,255,0.2); padding: 8px 15px; border-radius: 20px; display: inline-block;\">
                    <strong>+${achievement.points} points</strong>
                </div>
            </div>
        `;
        
        // Add animation CSS
        if (!document.getElementById('achievement-styles')) {
            const style = document.createElement('style');
            style.id = 'achievement-styles';
            style.textContent = `
                @keyframes achievementPop {
                    0% { transform: translate(-50%, -50%) scale(0.3); opacity: 0; }
                    50% { transform: translate(-50%, -50%) scale(1.1); }
                    100% { transform: translate(-50%, -50%) scale(1); opacity: 1; }
                }
            `;
            document.head.appendChild(style);
        }
        
        document.body.appendChild(notification);
        
        // Auto-remove after 4 seconds
        setTimeout(() => {
            if (notification.parentNode) {
                notification.style.animation = 'achievementPop 0.3s reverse';
                setTimeout(() => notification.remove(), 300);
            }
        }, 4000);
    }

    /**
     * Show level up notification
     */
    showLevelUpNotification(oldLevel, newLevel) {
        const notification = document.createElement('div');
        notification.innerHTML = `
            <div style=\"
                position: fixed;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
                color: white;
                padding: 30px;
                border-radius: 15px;
                box-shadow: 0 10px 30px rgba(0,0,0,0.3);
                z-index: 1001;
                text-align: center;
                min-width: 300px;
                animation: achievementPop 0.6s cubic-bezier(0.68, -0.55, 0.265, 1.55);
            \">
                <div style=\"font-size: 3rem; margin-bottom: 10px;\">🎉</div>
                <h3 style=\"margin: 0 0 10px 0; font-size: 1.4rem;\">Level Up!</h3>
                <div style=\"margin: 15px 0;\">
                    <div style=\"opacity: 0.8; font-size: 0.9rem;\">Level ${oldLevel.level}</div>
                    <div style=\"font-size: 1.5rem; margin: 5px 0;\">↓</div>
                    <div style=\"color: ${newLevel.color}; font-weight: bold; font-size: 1.1rem;\">Level ${newLevel.level}: ${newLevel.name}</div>
                </div>
                <div style=\"background: rgba(255,255,255,0.2); padding: 8px 15px; border-radius: 20px; display: inline-block; margin-top: 10px;\">
                    <strong>New abilities unlocked!</strong>
                </div>
            </div>
        `;
        
        document.body.appendChild(notification);
        
        // Auto-remove after 5 seconds
        setTimeout(() => {
            if (notification.parentNode) {
                notification.style.animation = 'achievementPop 0.3s reverse';
                setTimeout(() => notification.remove(), 300);
            }
        }, 5000);
    }

    /**
     * Create progress bar for gamification
     */
    createProgressBar(current, max, color = '#2563eb') {
        const percentage = Math.min((current / max) * 100, 100);
        
        return `
            <div style=\"
                width: 100%;
                height: 8px;
                background: #e2e8f0;
                border-radius: 4px;
                overflow: hidden;
                margin: 5px 0;
            \">
                <div style=\"
                    width: ${percentage}%;
                    height: 100%;
                    background: linear-gradient(90deg, ${color} 0%, ${color}88 100%);
                    border-radius: 4px;
                    transition: width 0.3s ease;
                \"></div>
            </div>
        `;
    }

    /**
     * Update gamification display in UI
     */
    updateGamificationDisplay(username) {
        const totalPoints = this.getUserPoints(username);
        const userLevel = this.getUserLevel(totalPoints);
        const attendanceStreak = this.getUserStreak(username, 'attendance');
        const userAchievements = this.getUserAchievements(username);
        
        // Update level display
        this.updateLevelDisplay(userLevel, totalPoints);
        
        // Update streak display
        this.updateStreakDisplay(attendanceStreak);
        
        // Update achievements display
        this.updateAchievementsDisplay(userAchievements);
    }

    /**
     * Update level display in UI
     */
    updateLevelDisplay(userLevel, totalPoints) {
        const levelContainer = document.querySelector('.level-display');
        if (levelContainer) {
            levelContainer.innerHTML = `
                <div style=\"text-align: center; margin-bottom: 15px;\">
                    <div style=\"font-size: 1.2rem; font-weight: bold; color: ${userLevel.current.color};\">
                        Level ${userLevel.current.level}: ${userLevel.current.name}
                    </div>
                    <div style=\"font-size: 0.9rem; color: #64748b; margin: 5px 0;\">
                        ${totalPoints} points
                        ${userLevel.next ? `• ${userLevel.pointsToNext} to next level` : '• Max Level!'}
                    </div>
                    ${userLevel.next ? this.createProgressBar(userLevel.progress, 100, userLevel.current.color) : ''}
                </div>
            `;
        }
    }

    /**
     * Update streak display in UI
     */
    updateStreakDisplay(streak) {
        const streakElement = document.querySelector('.streak-number');
        if (streakElement) {
            streakElement.textContent = streak;
            
            // Add visual effect for milestone streaks
            if (streak > 0 && streak % 7 === 0) {
                streakElement.style.animation = 'pulse 1s ease-in-out';
                setTimeout(() => {
                    streakElement.style.animation = '';
                }, 1000);
            }
        }
    }

    /**
     * Update achievements display in UI
     */
    updateAchievementsDisplay(userAchievements) {
        const badgesContainer = document.querySelector('.badges');
        if (badgesContainer) {
            const allAchievements = Object.keys(this.achievements);
            
            badgesContainer.innerHTML = allAchievements.map(achievementId => {
                const achievement = this.achievements[achievementId];
                const isEarned = userAchievements.includes(achievementId);
                
                return `
                    <div class=\"badge ${isEarned ? 'earned' : ''}\" title=\"${achievement.name}: ${achievement.description}\">
                        <span style=\"font-size: 1.5rem;\">${achievement.icon}</span>
                        <div class=\"badge-tooltip\">${achievement.name}</div>
                    </div>
                `;
            }).join('');
        }
    }
}

// Create global gamification system instance
window.gamificationSystem = new GamificationSystem();

// Auto-update gamification display when user data changes
document.addEventListener('DOMContentLoaded', () => {
    const currentUser = JSON.parse(localStorage.getItem('currentUser'));
    if (currentUser) {
        setTimeout(() => {
            window.gamificationSystem.updateGamificationDisplay(currentUser.username);
        }, 1000);
    }
});