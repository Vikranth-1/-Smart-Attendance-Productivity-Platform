/**
 * EduTrack+ API Test Script
 * Tests all backend endpoints for functionality
 */

const axios = require('axios');

const BASE_URL = 'http://localhost:5000/api';

// Test configuration
let authToken = '';
let testUserId = '';
let testClassId = '';
let testSessionId = '';

// Helper function to make authenticated requests
const authenticatedRequest = (method, url, data = null) => {
  return axios({
    method,
    url: `${BASE_URL}${url}`,
    data,
    headers: {
      'Authorization': `Bearer ${authToken}`,
      'Content-Type': 'application/json'
    }
  });
};

// Test results tracking
const testResults = {
  passed: 0,
  failed: 0,
  tests: []
};

const logTest = (name, success, message = '') => {
  if (success) {
    testResults.passed++;
    console.log(`✅ ${name}`);
  } else {
    testResults.failed++;
    console.log(`❌ ${name}: ${message}`);
  }
  testResults.tests.push({ name, success, message });
};