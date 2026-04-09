/**
 * ML-based / Rule-based Intelligent Risk Analysis Engine
 * Analyzes temperature trends, duration, rate of change, and user type
 * to produce smart suggestions and risk predictions
 */

const THRESHOLDS = {
  EMERGENCY_HIGH: 39,
  HIGH: 38,
  SLIGHTLY_HIGH: 37,
  NORMAL_LOW: 36,
  NORMAL_HIGH: 38,
  SLIGHTLY_LOW: 36,
  LOW: 35,
  EMERGENCY_LOW: 34,
};

const PROLONGED_DURATION_MINUTES = 20;

/**
 * Classify temperature status
 */
function classifyTemperature(temp) {
  if (temp >= THRESHOLDS.EMERGENCY_HIGH) return 'emergency_high';
  if (temp >= THRESHOLDS.HIGH) return 'high';
  if (temp <= THRESHOLDS.EMERGENCY_LOW) return 'emergency_low';
  if (temp <= THRESHOLDS.LOW) return 'low';
  return 'normal';
}

/**
 * Get alert severity from status
 */
function getSeverity(status) {
  if (status === 'emergency_high' || status === 'emergency_low') return 'critical';
  if (status === 'high' || status === 'low') return 'warning';
  return 'info';
}

/**
 * Calculate rate of change from recent readings (°C/min)
 */
function calculateRateOfChange(readings) {
  if (!readings || readings.length < 2) return 0;
  const sorted = [...readings].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  const oldest = sorted[0];
  const newest = sorted[sorted.length - 1];
  const timeDiff = (new Date(newest.timestamp) - new Date(oldest.timestamp)) / 60000; // minutes
  if (timeDiff === 0) return 0;
  return (newest.temperature - oldest.temperature) / timeDiff;
}

/**
 * Check for prolonged exposure risk using recent readings
 */
function checkProlongedExposure(readings, userType) {
  if (!readings || readings.length < 3) return null;
  
  const now = new Date();
  const cutoff = new Date(now - PROLONGED_DURATION_MINUTES * 60 * 1000);
  const recentReadings = readings.filter(r => new Date(r.timestamp) >= cutoff);
  
  if (recentReadings.length < 3) return null;

  const avgTemp = recentReadings.reduce((sum, r) => sum + r.temperature, 0) / recentReadings.length;
  
  // Check prolonged slightly high
  if (avgTemp >= 37 && avgTemp < 38) {
    return {
      type: 'prolonged_high',
      message: getProlongedMessage('slightly_high', userType, avgTemp),
      suggestion: getSuggestion('slightly_high', userType),
      severity: 'warning',
    };
  }
  
  // Check prolonged slightly low
  if (avgTemp > 35 && avgTemp <= 36) {
    return {
      type: 'prolonged_low',
      message: getProlongedMessage('slightly_low', userType, avgTemp),
      suggestion: getSuggestion('slightly_low', userType),
      severity: 'warning',
    };
  }
  
  return null;
}

/**
 * Get personalized suggestion based on temperature state and user type
 */
function getSuggestion(state, userType) {
  const suggestions = {
    emergency_high: {
      infant: '🚨 EMERGENCY: Infant has severe fever! Call emergency services immediately. Cool down with lukewarm cloth.',
      elderly: '🚨 EMERGENCY: Elderly person has severe fever! Immediate medical attention required.',
      worker: '🚨 EMERGENCY: Worker experiencing heat stroke! Move to cool area immediately. Call emergency.',
      military: '🚨 EMERGENCY: Extreme heat detected. Risk of heat stroke. Emergency evacuation required.',
      general: '🚨 EMERGENCY: Severe fever detected! Seek emergency medical care immediately.',
    },
    emergency_low: {
      infant: '🚨 EMERGENCY: Infant has severe hypothermia! Warm immediately and call emergency services.',
      elderly: '🚨 EMERGENCY: Elderly person at risk of severe hypothermia. Immediate warm-up and emergency call required.',
      worker: '🚨 EMERGENCY: Severe cold exposure! Risk of frostbite. Emergency assistance needed immediately.',
      military: '🚨 EMERGENCY: Extreme cold detected. Survival risk critical. Emergency extraction required.',
      general: '🚨 EMERGENCY: Severe hypothermia risk! Seek emergency medical care immediately.',
    },
    high: {
      infant: '⚠️ Infant showing fever signs. Ensure hydration, use fever reducer as prescribed, monitor closely.',
      elderly: '⚠️ High temperature in elderly patient. Ensure hydration and consider medical consultation.',
      worker: '⚠️ High heat exposure detected. Mandatory rest break required. Hydrate immediately.',
      military: '⚠️ High body temperature in field conditions. Heat exhaustion risk. Take rest and rehydrate.',
      general: '⚠️ Elevated temperature detected. Rest, hydrate, and consider medical advice if persistent.',
    },
    low: {
      infant: '⚠️ Infant temperature below safe range. Increase warmth with blanket. Monitor continuously.',
      elderly: '⚠️ Low temperature in elderly patient. Risk of hypothermia. Apply warming measures.',
      worker: '⚠️ Cold exposure risk for worker. Use appropriate cold-weather gear. Take warming breaks.',
      military: '⚠️ Cold conditions detected. Implement cold injury prevention protocols.',
      general: '⚠️ Low body temperature detected. Move to warm environment and cover with blankets.',
    },
    slightly_high: {
      infant: '📊 Infant temperature slightly elevated for extended period. Watch for fever development.',
      elderly: '📊 Prolonged elevated temperature in elderly. Risk of dehydration. Increase fluid intake.',
      worker: '📊 Continuous heat exposure detected. Heat stress risk increasing. Take preventive break.',
      military: '📊 Sustained elevated temperature in field. Monitor for early heat exhaustion signs.',
      general: '📊 Temperature has been slightly elevated. Consider rest and hydration.',
    },
    slightly_low: {
      infant: '📊 Infant temperature slightly low over extended period. Add layers and monitor warming.',
      elderly: '📊 Elderly person showing signs of prolonged cold exposure. Risk of hypothermia developing.',
      worker: '📊 Prolonged cold exposure for worker. Implement rotation and warming protocols.',
      military: '📊 Extended cold exposure detected. Cold injury risk increasing. Follow cold weather protocols.',
      general: '📊 Body temperature has been slightly below normal. Move to warmer environment.',
    },
  };

  const typeKey = userType?.toLowerCase() || 'general';
  return suggestions[state]?.[typeKey] || suggestions[state]?.general || 'Monitor temperature closely.';
}

/**
 * Get prolonged exposure message
 */
function getProlongedMessage(state, userType, avgTemp) {
  const messages = {
    slightly_high: `Temperature has been slightly elevated (avg ${avgTemp.toFixed(1)}°C) for over ${PROLONGED_DURATION_MINUTES} minutes – possible early fever developing`,
    slightly_low: `Temperature has been slightly below normal (avg ${avgTemp.toFixed(1)}°C) for over ${PROLONGED_DURATION_MINUTES} minutes – risk of hypothermia developing`,
  };
  return messages[state] || 'Prolonged temperature anomaly detected';
}

/**
 * Get trend description for UI
 */
function getTrendDescription(status, rateOfChange, userType) {
  if (status === 'normal') {
    if (Math.abs(rateOfChange) < 0.1) return 'Temperature is stable and within safe range';
    if (rateOfChange > 0) return 'Temperature is slightly rising but still in normal range – monitor closely';
    return 'Temperature is slightly falling but still in normal range – monitor closely';
  }
  if (status === 'high') return `Temperature rising rapidly (${rateOfChange > 0 ? '+' : ''}${rateOfChange.toFixed(2)}°C/min) – possible fever developing`;
  if (status === 'low') return 'Temperature is below safe threshold – risk of hypothermia';
  if (status === 'emergency_high') return '🚨 CRITICAL: Severe fever detected. Immediate action required!';
  if (status === 'emergency_low') return '🚨 CRITICAL: Severe hypothermia risk. Emergency intervention needed!';
  return 'Temperature anomaly detected';
}

/**
 * Main analysis function
 */
function analyzeTemperature(temperature, recentReadings, userType) {
  const status = classifyTemperature(temperature);
  const severity = getSeverity(status);
  const rateOfChange = calculateRateOfChange(recentReadings);
  const trendDescription = getTrendDescription(status, rateOfChange, userType);
  
  let alertNeeded = status !== 'normal';
  let suggestion = '';
  let alertType = status;
  let alertMessage = '';
  
  if (alertNeeded) {
    suggestion = getSuggestion(status, userType);
    const tempMessages = {
      high: `High temperature detected: ${temperature}°C`,
      low: `Low temperature detected: ${temperature}°C`,
      emergency_high: `EMERGENCY: Severe fever detected: ${temperature}°C`,
      emergency_low: `EMERGENCY: Severe hypothermia risk: ${temperature}°C`,
    };
    alertMessage = tempMessages[status] || `Temperature alert: ${temperature}°C`;
  }
  
  // Check for ML-based prolonged exposure risk (only if not already in critical state)
  let mlRisk = null;
  if (status === 'normal' || status === 'high' || status === 'low') {
    mlRisk = checkProlongedExposure(recentReadings, userType);
  }

  // Determine escalation level
  let escalationLevel = 'normal';
  if (status === 'emergency_high' || status === 'emergency_low') escalationLevel = 'emergency';
  else if (mlRisk) escalationLevel = 'ml_risk';
  else if (alertNeeded) escalationLevel = 'critical';

  return {
    status,
    severity,
    rateOfChange,
    trendDescription,
    alertNeeded,
    alertType,
    alertMessage,
    suggestion,
    mlRisk,
    escalationLevel,
    temperature,
    userType,
  };
}

module.exports = {
  analyzeTemperature,
  classifyTemperature,
  getSeverity,
  getSuggestion,
  getTrendDescription,
  calculateRateOfChange,
  THRESHOLDS,
};
