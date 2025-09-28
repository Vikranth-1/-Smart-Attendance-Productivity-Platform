const express = require('express');
const router = express.Router();
const { body, param, query, validationResult } = require('express-validator');
const mongoose = require('mongoose');
const User = require('../models/User');
const Class = require('../models/Class');
const auth = require('../middleware/auth');

// Task model schema (embedded in User model, but we'll also create a separate collection for better querying)
const taskSchema = new mongoose.Schema({
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 200
  },
  description: {
    type: String,
    trim: true,
    maxlength: 1000
  },
  type: {
    type: String,
    enum: ['assignment', 'study', 'revision', 'project', 'exam_prep', 'free_period', 'personal'],
    default: 'study'
  },
  subject: {
    type: String,
    trim: true
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high', 'urgent'],
    default: 'medium'
  },
  status: {
    type: String,
    enum: ['pending', 'in_progress', 'completed', 'cancelled'],
    default: 'pending'
  },
  dueDate: {
    type: Date
  },
  estimatedDuration: {
    type: Number, // in minutes
    min: 5,
    max: 480 // 8 hours max
  },
  actualDuration: {
    type: Number // in minutes, filled when completed
  },
  freePeriodSlot: {
    day: String,
    startTime: String,
    endTime: String,
    location: String
  },
  tags: [{
    type: String,
    trim: true
  }],
  completedAt: {
    type: Date
  },
  points: {
    type: Number,
    default: 0
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

taskSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

const Task = mongoose.model('Task', taskSchema);

// @desc    Get student's timetable and free period tasks
// @route   GET /api/planner/:studentId
// @access  Private (Student can view own, Teacher/Admin can view any)
router.get('/:studentId', [
  auth,
  param('studentId').isMongoId().withMessage('Invalid student ID'),
  query('date').optional().isISO8601().withMessage('Invalid date'),
  query('week').optional().isInt({ min: 1, max: 53 }).withMessage('Week must be between 1 and 53'),
  query('includeCompleted').optional().isBoolean().withMessage('includeCompleted must be boolean')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { studentId } = req.params;
    const { date, week, includeCompleted = false } = req.query;

    // Authorization check
    if (req.user.role === 'student' && req.user._id.toString() !== studentId) {
      return res.status(403).json({
        success: false,
        message: 'Students can only view their own planner'
      });
    }

    // Verify student exists
    const student = await User.findById(studentId);
    if (!student || student.role !== 'student') {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }

    // Get student's classes based on department
    const classes = await Class.find({
      department: student.department,
      isActive: true
    }).populate('teacherId', 'name email');

    // Generate timetable for the week
    const targetDate = date ? new Date(date) : new Date();
    const weekStart = new Date(targetDate);
    weekStart.setDate(targetDate.getDate() - targetDate.getDay()); // Start of week (Sunday)
    
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6); // End of week (Saturday)

    // Create weekly timetable structure
    const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const timetable = {};

    daysOfWeek.forEach(day => {
      timetable[day] = {
        date: new Date(weekStart.getTime() + daysOfWeek.indexOf(day) * 24 * 60 * 60 * 1000),
        classes: [],
        freePeriods: [],
        tasks: []
      };
    });

    // Populate classes in timetable
    classes.forEach(classItem => {
      if (classItem.schedule && classItem.schedule.length > 0) {
        classItem.schedule.forEach(scheduleItem => {
          const day = scheduleItem.day;
          if (timetable[day]) {
            timetable[day].classes.push({
              id: classItem._id,
              subject: classItem.subject,
              teacher: classItem.teacherId,
              startTime: scheduleItem.startTime,
              endTime: scheduleItem.endTime,
              location: scheduleItem.location || 'TBA',
              type: 'class'
            });
          }
        });
      }
    });

    // Sort classes by start time for each day
    Object.keys(timetable).forEach(day => {
      timetable[day].classes.sort((a, b) => {
        const timeA = a.startTime.replace(':', '');
        const timeB = b.startTime.replace(':', '');
        return timeA.localeCompare(timeB);
      });

      // Calculate free periods (gaps between classes)
      const dayClasses = timetable[day].classes;
      for (let i = 0; i < dayClasses.length - 1; i++) {
        const currentEnd = dayClasses[i].endTime;
        const nextStart = dayClasses[i + 1].startTime;
        
        // Check if there's a gap of at least 30 minutes
        const currentEndMinutes = timeToMinutes(currentEnd);
        const nextStartMinutes = timeToMinutes(nextStart);
        const gapMinutes = nextStartMinutes - currentEndMinutes;
        
        if (gapMinutes >= 30) {
          timetable[day].freePeriods.push({
            startTime: currentEnd,
            endTime: nextStart,
            duration: gapMinutes,
            type: 'free_period'
          });
        }
      }
    });

    // Get tasks for the student
    const taskQuery = {
      studentId,
      $or: [
        {
          dueDate: {
            $gte: weekStart,
            $lte: weekEnd
          }
        },
        {
          freePeriodSlot: { $exists: true },
          status: { $in: includeCompleted ? ['pending', 'in_progress', 'completed'] : ['pending', 'in_progress'] }
        }
      ]
    };

    if (!includeCompleted) {
      taskQuery.status = { $ne: 'completed' };
    }

    const tasks = await Task.find(taskQuery).sort({ priority: -1, dueDate: 1 });

    // Distribute tasks to appropriate days
    tasks.forEach(task => {
      if (task.freePeriodSlot && task.freePeriodSlot.day) {
        const day = task.freePeriodSlot.day;
        if (timetable[day]) {
          timetable[day].tasks.push({
            id: task._id,
            title: task.title,
            description: task.description,
            type: task.type,
            priority: task.priority,
            status: task.status,
            estimatedDuration: task.estimatedDuration,
            freePeriodSlot: task.freePeriodSlot,
            points: task.points,
            dueDate: task.dueDate
          });
        }
      } else if (task.dueDate) {
        const taskDay = task.dueDate.toLocaleDateString('en-US', { weekday: 'long' });
        if (timetable[taskDay]) {
          timetable[taskDay].tasks.push({
            id: task._id,
            title: task.title,
            description: task.description,
            type: task.type,
            priority: task.priority,
            status: task.status,
            estimatedDuration: task.estimatedDuration,
            points: task.points,
            dueDate: task.dueDate
          });
        }
      }
    });

    // Calculate productivity metrics
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(task => task.status === 'completed').length;
    const pendingTasks = tasks.filter(task => task.status === 'pending').length;
    const inProgressTasks = tasks.filter(task => task.status === 'in_progress').length;

    const completionRate = totalTasks > 0 ? ((completedTasks / totalTasks) * 100).toFixed(1) : 0;

    // Get upcoming deadlines (next 7 days)
    const upcomingDeadlines = await Task.find({
      studentId,
      status: { $ne: 'completed' },
      dueDate: {
        $gte: new Date(),
        $lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      }
    }).sort({ dueDate: 1 }).limit(5);

    res.json({
      success: true,
      data: {
        student: {
          id: student._id,
          name: student.name,
          email: student.email,
          department: student.department
        },
        timetable,
        tasks: {
          all: tasks,
          summary: {
            total: totalTasks,
            completed: completedTasks,
            pending: pendingTasks,
            in_progress: inProgressTasks,
            completion_rate: completionRate
          }
        },
        upcoming_deadlines: upcomingDeadlines,
        week_info: {
          start_date: weekStart,
          end_date: weekEnd,
          week_number: getWeekNumber(targetDate)
        },
        query_params: {
          date: date || null,
          include_completed: includeCompleted
        }
      }
    });

  } catch (error) {
    console.error('Get planner error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @desc    Create a new task
// @route   POST /api/planner/task
// @access  Private (Student can create own, Teacher/Admin can create for any)
router.post('/task', [
  auth,
  body('studentId').isMongoId().withMessage('Invalid student ID'),
  body('title').isLength({ min: 1, max: 200 }).withMessage('Title must be between 1 and 200 characters'),
  body('description').optional().isLength({ max: 1000 }).withMessage('Description cannot exceed 1000 characters'),
  body('type').optional().isIn(['assignment', 'study', 'revision', 'project', 'exam_prep', 'free_period', 'personal']).withMessage('Invalid task type'),
  body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']).withMessage('Invalid priority'),
  body('dueDate').optional().isISO8601().withMessage('Invalid due date'),
  body('estimatedDuration').optional().isInt({ min: 5, max: 480 }).withMessage('Duration must be between 5 and 480 minutes')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { studentId, title, description, type, priority, dueDate, estimatedDuration, freePeriodSlot, subject, tags } = req.body;

    // Authorization check
    if (req.user.role === 'student' && req.user._id.toString() !== studentId) {
      return res.status(403).json({
        success: false,
        message: 'Students can only create tasks for themselves'
      });
    }

    // Verify student exists
    const student = await User.findById(studentId);
    if (!student || student.role !== 'student') {
      return res.status(404).json({
        success: false,
        message: 'Student not found'
      });
    }

    // Calculate points based on priority and type
    let points = 5; // Base points
    if (priority === 'urgent') points = 15;
    else if (priority === 'high') points = 12;
    else if (priority === 'medium') points = 8;
    
    if (type === 'assignment' || type === 'project') points += 5;
    else if (type === 'exam_prep') points += 3;

    const task = new Task({
      studentId,
      title,
      description,
      type: type || 'study',
      subject,
      priority: priority || 'medium',
      dueDate: dueDate ? new Date(dueDate) : null,
      estimatedDuration,
      freePeriodSlot,
      tags: tags || [],
      points
    });

    await task.save();

    res.status(201).json({
      success: true,
      message: 'Task created successfully',
      data: {
        task: {
          id: task._id,
          title: task.title,
          description: task.description,
          type: task.type,
          priority: task.priority,
          status: task.status,
          dueDate: task.dueDate,
          estimatedDuration: task.estimatedDuration,
          points: task.points,
          createdAt: task.createdAt
        }
      }
    });

  } catch (error) {
    console.error('Create task error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @desc    Mark task as complete
// @route   POST /api/planner/task/complete
// @access  Private (Student can complete own, Teacher/Admin can complete any)
router.post('/task/complete', [
  auth,
  body('taskId').isMongoId().withMessage('Invalid task ID'),
  body('actualDuration').optional().isInt({ min: 1, max: 480 }).withMessage('Duration must be between 1 and 480 minutes'),
  body('notes').optional().isLength({ max: 500 }).withMessage('Notes cannot exceed 500 characters')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { taskId, actualDuration, notes } = req.body;

    // Find the task
    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found'
      });
    }

    // Authorization check
    if (req.user.role === 'student' && req.user._id.toString() !== task.studentId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Students can only complete their own tasks'
      });
    }

    // Check if task is already completed
    if (task.status === 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Task is already completed'
      });
    }

    // Update task
    task.status = 'completed';
    task.completedAt = new Date();
    if (actualDuration) task.actualDuration = actualDuration;
    if (notes) task.notes = notes;

    // Bonus points for early completion
    let bonusPoints = 0;
    if (task.dueDate && new Date() < task.dueDate) {
      const daysEarly = Math.ceil((task.dueDate - new Date()) / (1000 * 60 * 60 * 24));
      bonusPoints = Math.min(daysEarly, 5); // Max 5 bonus points
    }

    // Efficiency bonus (if completed faster than estimated)
    if (actualDuration && task.estimatedDuration && actualDuration < task.estimatedDuration) {
      bonusPoints += 2;
    }

    task.points += bonusPoints;
    await task.save();

    // Update student's gamification stats
    const student = await User.findById(task.studentId);
    if (student) {
      student.gamification.points += task.points;
      student.gamification.tasksCompleted += 1;
      student.gamification.lastActivity = new Date();
      
      // Update productivity streak
      const today = new Date().toDateString();
      const lastActivity = student.gamification.lastActivity ? 
        student.gamification.lastActivity.toDateString() : null;
      
      if (lastActivity !== today) {
        student.gamification.productivityStreak += 1;
      }
      
      await student.save();
    }

    res.json({
      success: true,
      message: 'Task completed successfully',
      data: {
        task: {
          id: task._id,
          title: task.title,
          status: task.status,
          completedAt: task.completedAt,
          actualDuration: task.actualDuration,
          points_earned: task.points,
          bonus_points: bonusPoints
        },
        student_stats: {
          total_points: student.gamification.points,
          tasks_completed: student.gamification.tasksCompleted,
          productivity_streak: student.gamification.productivityStreak
        }
      }
    });

  } catch (error) {
    console.error('Complete task error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @desc    Update task
// @route   PUT /api/planner/task/:id
// @access  Private (Student can update own, Teacher/Admin can update any)
router.put('/task/:id', [
  auth,
  param('id').isMongoId().withMessage('Invalid task ID'),
  body('title').optional().isLength({ min: 1, max: 200 }).withMessage('Title must be between 1 and 200 characters'),
  body('description').optional().isLength({ max: 1000 }).withMessage('Description cannot exceed 1000 characters'),
  body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']).withMessage('Invalid priority'),
  body('status').optional().isIn(['pending', 'in_progress', 'completed', 'cancelled']).withMessage('Invalid status'),
  body('dueDate').optional().isISO8601().withMessage('Invalid due date')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { id } = req.params;
    const updates = req.body;

    // Find the task
    const task = await Task.findById(id);
    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found'
      });
    }

    // Authorization check
    if (req.user.role === 'student' && req.user._id.toString() !== task.studentId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Students can only update their own tasks'
      });
    }

    // Update allowed fields
    const allowedUpdates = ['title', 'description', 'priority', 'status', 'dueDate', 'estimatedDuration', 'freePeriodSlot', 'tags'];
    Object.keys(updates).forEach(key => {
      if (allowedUpdates.includes(key)) {
        task[key] = updates[key];
      }
    });

    await task.save();

    res.json({
      success: true,
      message: 'Task updated successfully',
      data: {
        task: {
          id: task._id,
          title: task.title,
          description: task.description,
          type: task.type,
          priority: task.priority,
          status: task.status,
          dueDate: task.dueDate,
          estimatedDuration: task.estimatedDuration,
          updatedAt: task.updatedAt
        }
      }
    });

  } catch (error) {
    console.error('Update task error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @desc    Delete task
// @route   DELETE /api/planner/task/:id
// @access  Private (Student can delete own, Admin can delete any)
router.delete('/task/:id', [
  auth,
  param('id').isMongoId().withMessage('Invalid task ID')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { id } = req.params;

    // Find the task
    const task = await Task.findById(id);
    if (!task) {
      return res.status(404).json({
        success: false,
        message: 'Task not found'
      });
    }

    // Authorization check
    if (req.user.role === 'student' && req.user._id.toString() !== task.studentId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Students can only delete their own tasks'
      });
    }

    if (req.user.role === 'teacher') {
      return res.status(403).json({
        success: false,
        message: 'Teachers cannot delete tasks'
      });
    }

    await Task.findByIdAndDelete(id);

    res.json({
      success: true,
      message: 'Task deleted successfully'
    });

  } catch (error) {
    console.error('Delete task error:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Helper functions
function timeToMinutes(timeStr) {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return hours * 60 + minutes;
}

function getWeekNumber(date) {
  const startDate = new Date(date.getFullYear(), 0, 1);
  const days = Math.floor((date - startDate) / (24 * 60 * 60 * 1000));
  return Math.ceil(days / 7);
}

module.exports = router;