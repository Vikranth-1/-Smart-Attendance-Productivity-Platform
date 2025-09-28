// ===================
// Simplified CGPA Calculator Implementation
// ===================

/**
 * Simple grade to point mapping
 */
const gradePoints = {
    'A+': 10,
    'A': 9,
    'B+': 8,
    'B': 7,
    'C+': 6,
    'C': 5,
    'D': 4,
    'F': 0
};

/**
 * Add a new subject row
 */
function addSubjectRow() {
    const container = document.getElementById('grades-container');
    
    const rowDiv = document.createElement('div');
    rowDiv.className = 'grade-row';
    
    rowDiv.innerHTML = `
        <input type="text" class="subject-input" placeholder="Subject Name (Optional)">
        <input type="number" class="credits-input" placeholder="Credits" min="1" max="6" required>
        <select class="grade-select" required>
            <option value="">Select Grade</option>
            <option value="A+">A+ (10)</option>
            <option value="A">A (9)</option>
            <option value="B+">B+ (8)</option>
            <option value="B">B (7)</option>
            <option value="C+">C+ (6)</option>
            <option value="C">C (5)</option>
            <option value="D">D (4)</option>
            <option value="F">F (0)</option>
        </select>
        <div class="grade-actions">
            <button class="btn-remove" onclick="removeRow(this)" title="Remove row">
                <i class="fas fa-times"></i>
            </button>
        </div>
    `;
    
    // Add event listeners
    const inputs = rowDiv.querySelectorAll('input, select');
    inputs.forEach(input => {
        input.addEventListener('change', calculateSimpleCGPA);
    });
    
    container.appendChild(rowDiv);
    
    // Focus on the first input
    const firstInput = rowDiv.querySelector('.subject-input');
    if (firstInput) {
        firstInput.focus();
    }
    
    showNotification('Subject row added successfully!', 'success', 2000);
}

/**
 * Remove a subject row
 */
function removeRow(button) {
    const row = button.closest('.grade-row');
    const container = document.getElementById('grades-container');
    
    // Prevent removing if only one row left
    if (container.children.length <= 1) {
        showNotification('At least one subject row is required!', 'warning', 2000);
        return;
    }
    
    row.remove();
    calculateSimpleCGPA();
    showNotification('Subject row removed!', 'info', 2000);
}

/**
 * Calculate CGPA with simple validation
 */
function calculateSimpleCGPA() {
    const rows = document.querySelectorAll('#grades-container .grade-row');
    let totalCredits = 0;
    let totalGradePoints = 0;
    let validRows = 0;
    
    // Reset validation states
    document.querySelectorAll('.validation-error').forEach(el => {
        el.classList.remove('validation-error');
    });
    
    rows.forEach(row => {
        const creditsInput = row.querySelector('.credits-input');
        const gradeSelect = row.querySelector('.grade-select');
        
        if (creditsInput && gradeSelect) {
            const credits = parseFloat(creditsInput.value || 0);
            const grade = gradeSelect.value;
            
            // Simple validation
            let hasError = false;
            
            if (credits > 0 && grade) {
                if (credits < 1 || credits > 6) {
                    creditsInput.classList.add('validation-error');
                    hasError = true;
                } else {
                    creditsInput.classList.add('validation-success');
                }
                
                if (gradePoints[grade] !== undefined) {
                    gradeSelect.classList.add('validation-success');
                } else {
                    gradeSelect.classList.add('validation-error');
                    hasError = true;
                }
                
                if (!hasError) {
                    const points = gradePoints[grade];
                    totalCredits += credits;
                    totalGradePoints += credits * points;
                    validRows++;
                }
            } else if (credits > 0 || grade) {
                // Partial data - mark as error
                if (credits <= 0 || credits > 6) {
                    creditsInput.classList.add('validation-error');
                }
                if (!grade) {
                    gradeSelect.classList.add('validation-error');
                }
            }
        }
    });
    
    // Calculate CGPA
    let cgpa = 0;
    if (totalCredits > 0) {
        cgpa = totalGradePoints / totalCredits;
    }
    
    // Update display
    const cgpaValueElement = document.getElementById('cgpa-value');
    if (cgpaValueElement) {
        cgpaValueElement.textContent = cgpa.toFixed(2);
        
        // Add color coding
        cgpaValueElement.style.transition = 'color 0.3s ease';
        if (cgpa >= 9.0) {
            cgpaValueElement.style.color = '#10b981'; // Green for excellent
        } else if (cgpa >= 8.0) {
            cgpaValueElement.style.color = '#2563eb'; // Blue for very good
        } else if (cgpa >= 7.0) {
            cgpaValueElement.style.color = '#7c3aed'; // Purple for good
        } else if (cgpa >= 6.0) {
            cgpaValueElement.style.color = '#f59e0b'; // Yellow for average
        } else if (cgpa > 0) {
            cgpaValueElement.style.color = '#ef4444'; // Red for needs improvement
        } else {
            cgpaValueElement.style.color = 'var(--primary)';
        }
    }
    
    // Show result notification
    if (validRows > 0) {
        showNotification(`CGPA: ${cgpa.toFixed(2)} (${validRows} subjects, ${totalCredits} credits)`, 'success', 3000);
    }
    
    return { cgpa, totalCredits, validRows };
}

/**
 * Reset the calculator
 */
function resetCalculator() {
    if (confirm('Are you sure you want to reset the calculator? This will clear all entered data.')) {
        const container = document.getElementById('grades-container');
        
        // Clear all rows
        container.innerHTML = '';
        
        // Add two default rows
        addSubjectRow();
        addSubjectRow();
        
        // Reset CGPA display
        const cgpaValueElement = document.getElementById('cgpa-value');
        if (cgpaValueElement) {
            cgpaValueElement.textContent = '0.00';
            cgpaValueElement.style.color = 'var(--primary)';
        }
        
        showNotification('Calculator reset successfully!', 'info', 2000);
    }
}

/**
 * Initialize simplified CGPA calculator
 */
function initializeSimpleCGPA() {
    // Add event listeners to existing rows
    const existingRows = document.querySelectorAll('#grades-container .grade-row');
    existingRows.forEach(row => {
        const inputs = row.querySelectorAll('input, select');
        inputs.forEach(input => {
            // Remove any readonly or disabled attributes for editability
            input.removeAttribute('readonly');
            input.removeAttribute('disabled');
            
            // Add change event listener
            input.addEventListener('change', calculateSimpleCGPA);
            input.addEventListener('input', () => {
                // Remove validation classes on input
                input.classList.remove('validation-error', 'validation-success');
            });
        });
    });
    
    // Initial calculation
    calculateSimpleCGPA();
    
    console.log('Simple CGPA Calculator initialized with editable inputs');
}

// Export functions for global access
window.addSubjectRow = addSubjectRow;
window.removeRow = removeRow;
window.calculateSimpleCGPA = calculateSimpleCGPA;
window.resetCalculator = resetCalculator;
window.initializeSimpleCGPA = initializeSimpleCGPA;