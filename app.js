/**
 * FinWise AI - Core Application Logic
 * Implements interactive calculations, glassmorphism sync, dials, charts,
 * settings management, and API endpoints (with simulation fallbacks).
 */

// Global Variables
let emiChartInstance = null;
let appSettings = {
  sheetsUrl: '',
  claudeKey: ''
};

// Document Init
document.addEventListener('DOMContentLoaded', () => {
  // Initialize Lucide Icons
  if (typeof lucide !== 'undefined') {
    lucide.createIcons();
  }
  
  // Load settings from localStorage
  loadSettings();
  
  // Initialize Navigation Tabs Listener
  setupNavigation();
  
  // Initialize EMI real-time calculation
  setupEMICalculator();
  
  // Initialize slider display bubbles on start
  initializeDisplayBubbles();
  
  // Populate Dashboard stats from previous session
  updateDashboardStats();

  // Load google apps script code into the code block in the settings modal
  loadScriptCodeReference();
});

/* ==========================================================================
   Navigation & UI Tabs Management
   ========================================================================== */

function setupNavigation() {
  const tabButtons = document.querySelectorAll('#nav-tabs .tab-btn');
  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetTabId = btn.getAttribute('data-tab');
      switchTab(targetTabId);
    });
  });
}

function switchTab(tabId) {
  // Deactivate all nav buttons and tab contents
  document.querySelectorAll('#nav-tabs .tab-btn').forEach(btn => btn.classList.remove('active'));
  document.querySelectorAll('.tab-content').forEach(content => content.classList.remove('active'));
  
  // Activate target nav button and tab content
  const targetBtn = document.querySelector(`#nav-tabs .tab-btn[data-tab="${tabId}"]`);
  const targetContent = document.getElementById(tabId);
  
  if (targetBtn && targetContent) {
    targetBtn.classList.add('active');
    targetContent.classList.add('active');
  }

  // Scroll to top of window
  window.scrollTo({ top: 0, behavior: 'smooth' });

  // If switched to EMI tab, recalculate to draw/update Chart
  if (tabId === 'tab-emi') {
    calculateEMI();
  }
}

// Sparkle tilt card effect on hover
function tiltCard(e) {
  const card = e.currentTarget;
  const rect = card.getBoundingClientRect();
  const x = e.clientX - rect.left;
  const y = e.clientY - rect.top;
  
  card.style.setProperty('--x', `${x}px`);
  card.style.setProperty('--y', `${y}px`);
}

function resetCard(e) {
  const card = e.currentTarget;
  card.style.setProperty('--x', `0px`);
  card.style.setProperty('--y', `0px`);
}

/* ==========================================================================
   Dual Inputs & Sliders Sync Logic
   ========================================================================== */

function initializeDisplayBubbles() {
  const syncKeys = [
    { key: 'salary', format: v => '₹' + Number(v).toLocaleString('en-IN') },
    { key: 'credit-elig', format: v => v },
    { key: 'existing-emi', format: v => '₹' + Number(v).toLocaleString('en-IN') },
    { key: 'requested-loan', format: v => '₹' + Number(v).toLocaleString('en-IN') },
    { key: 'requested-tenure', format: v => v + 'm' },
    { key: 'credit-only', format: v => v },
    { key: 'emi-principal', format: v => '₹' + Number(v).toLocaleString('en-IN') },
    { key: 'emi-interest', format: v => v + '%' },
    { key: 'emi-tenure', format: v => v + 'm' }
  ];

  syncKeys.forEach(cfg => {
    const input = document.getElementById(cfg.key.startsWith('credit') || cfg.key.startsWith('emi') || cfg.key.startsWith('requested') ? `input-${cfg.key}` : `input-${cfg.key}`);
    const bubble = document.getElementById(`val-${cfg.key}`);
    if (input && bubble) {
      bubble.textContent = cfg.format(input.value);
    }
  });
}

function syncInputs(key) {
  let numInput, slider, bubble;
  
  if (key === 'salary') {
    numInput = document.getElementById('input-salary');
    slider = document.getElementById('slider-salary');
    bubble = document.getElementById('val-salary');
  } else if (key === 'credit-elig') {
    numInput = document.getElementById('input-credit-score-elig');
    slider = document.getElementById('slider-credit-elig');
    bubble = document.getElementById('val-credit-elig');
  } else if (key === 'existing-emi') {
    numInput = document.getElementById('input-existing-emi');
    slider = document.getElementById('slider-existing-emi');
    bubble = document.getElementById('val-existing-emi');
  } else if (key === 'requested-loan') {
    numInput = document.getElementById('input-requested-loan');
    slider = document.getElementById('slider-requested-loan');
    bubble = document.getElementById('val-requested-loan');
  } else if (key === 'requested-tenure') {
    numInput = document.getElementById('input-requested-tenure');
    slider = document.getElementById('slider-requested-tenure');
    bubble = document.getElementById('val-requested-tenure');
  } else if (key === 'credit-only') {
    numInput = document.getElementById('input-credit-score');
    slider = document.getElementById('slider-credit-only');
    bubble = document.getElementById('val-credit-score');
  } else if (key === 'emi-principal') {
    numInput = document.getElementById('input-emi-principal');
    slider = document.getElementById('slider-emi-principal');
    bubble = document.getElementById('val-emi-principal');
  } else if (key === 'emi-interest') {
    numInput = document.getElementById('input-emi-interest');
    slider = document.getElementById('slider-emi-interest');
    bubble = document.getElementById('val-emi-interest');
  } else if (key === 'emi-tenure') {
    numInput = document.getElementById('input-emi-tenure');
    slider = document.getElementById('slider-emi-tenure');
    bubble = document.getElementById('val-emi-tenure');
  }

  if (numInput && slider && bubble) {
    let val = parseFloat(numInput.value) || 0;
    
    // Bound numbers to slider limits
    const min = parseFloat(slider.min);
    const max = parseFloat(slider.max);
    if (val < min) val = min;
    if (val > max) val = max;
    
    slider.value = val;
    
    // Format text inside bubble
    if (key.includes('salary') || key.includes('emi-principal') || key.includes('existing') || key.includes('requested-loan')) {
      bubble.textContent = '₹' + Math.round(val).toLocaleString('en-IN');
    } else if (key.includes('interest')) {
      bubble.textContent = val.toFixed(2) + '%';
    } else if (key.includes('tenure')) {
      bubble.textContent = val + 'm';
    } else {
      bubble.textContent = val;
    }

    // Trigger real-time calculation for EMI
    if (key.startsWith('emi')) {
      calculateEMI();
    }
  }
}

function syncSliders(key) {
  let numInput, slider, bubble;
  
  if (key === 'salary') {
    numInput = document.getElementById('input-salary');
    slider = document.getElementById('slider-salary');
    bubble = document.getElementById('val-salary');
  } else if (key === 'credit-elig') {
    numInput = document.getElementById('input-credit-score-elig');
    slider = document.getElementById('slider-credit-elig');
    bubble = document.getElementById('val-credit-elig');
  } else if (key === 'existing-emi') {
    numInput = document.getElementById('input-existing-emi');
    slider = document.getElementById('slider-existing-emi');
    bubble = document.getElementById('val-existing-emi');
  } else if (key === 'requested-loan') {
    numInput = document.getElementById('input-requested-loan');
    slider = document.getElementById('slider-requested-loan');
    bubble = document.getElementById('val-requested-loan');
  } else if (key === 'requested-tenure') {
    numInput = document.getElementById('input-requested-tenure');
    slider = document.getElementById('slider-requested-tenure');
    bubble = document.getElementById('val-requested-tenure');
  } else if (key === 'credit-only') {
    numInput = document.getElementById('input-credit-score');
    slider = document.getElementById('slider-credit-only');
    bubble = document.getElementById('val-credit-score');
  } else if (key === 'emi-principal') {
    numInput = document.getElementById('input-emi-principal');
    slider = document.getElementById('slider-emi-principal');
    bubble = document.getElementById('val-emi-principal');
  } else if (key === 'emi-interest') {
    numInput = document.getElementById('input-emi-interest');
    slider = document.getElementById('slider-emi-interest');
    bubble = document.getElementById('val-emi-interest');
  } else if (key === 'emi-tenure') {
    numInput = document.getElementById('input-emi-tenure');
    slider = document.getElementById('slider-emi-tenure');
    bubble = document.getElementById('val-emi-tenure');
  }

  if (numInput && slider && bubble) {
    let val = parseFloat(slider.value) || 0;
    numInput.value = val;
    
    // Format bubble text
    if (key.includes('salary') || key.includes('emi-principal') || key.includes('existing') || key.includes('requested-loan')) {
      bubble.textContent = '₹' + Math.round(val).toLocaleString('en-IN');
    } else if (key.includes('interest')) {
      bubble.textContent = val.toFixed(2) + '%';
    } else if (key.includes('tenure')) {
      bubble.textContent = val + 'm';
    } else {
      bubble.textContent = val;
    }

    // Trigger real-time calculation for EMI
    if (key.startsWith('emi')) {
      calculateEMI();
    }
  }
}

/* ==========================================================================
   MODULE 1: Dashboard Stat Tracker
   ========================================================================== */

function updateDashboardStats() {
  const lastDecision = localStorage.getItem('finwise_last_decision');
  const lastRisk = localStorage.getItem('finwise_last_risk');
  const lastScore = localStorage.getItem('finwise_last_score');
  const lastEmi = localStorage.getItem('finwise_last_emi');
  
  const statDecision = document.getElementById('stat-last-decision');
  const statScore = document.getElementById('stat-last-score');
  const statEmi = document.getElementById('stat-current-emi');
  
  if (statDecision) {
    if (lastDecision) {
      statDecision.innerHTML = `${lastDecision === 'Approved' ? '<span style="color:#10b981;font-weight:700;">Approved</span>' : '<span style="color:#f43f5e;font-weight:700;">Rejected</span>'} (${lastRisk})`;
    } else {
      statDecision.textContent = 'Not evaluated';
    }
  }
  
  if (statScore) {
    if (lastScore) {
      statScore.innerHTML = `${lastScore} <span style="font-size:0.75rem;color:#94a3b8;">(${getCreditBandText(parseInt(lastScore))})</span>`;
    } else {
      statScore.textContent = 'Not analyzed';
    }
  }
  
  if (statEmi) {
    if (lastEmi) {
      statEmi.textContent = '₹' + Number(lastEmi).toLocaleString('en-IN') + ' / month';
    } else {
      statEmi.textContent = '₹0 / month';
    }
  }
}

function getCreditBandText(score) {
  if (score < 600) return 'Poor';
  if (score < 650) return 'Fair';
  if (score < 750) return 'Good';
  return 'Excellent';
}

/* ==========================================================================
   MODULE 2: Loan Eligibility Checker
   ========================================================================== */

function calculateEligibility() {
  const salary = parseFloat(document.getElementById('input-salary').value) || 0;
  const score = parseInt(document.getElementById('input-credit-score-elig').value) || 0;
  const existingEmi = parseFloat(document.getElementById('input-existing-emi').value) || 0;
  const requestedLoan = parseFloat(document.getElementById('input-requested-loan').value) || 0;
  const requestedTenure = parseInt(document.getElementById('input-requested-tenure').value) || 60;
  
  const loading = document.getElementById('eligibility-loading');
  const placeholder = document.getElementById('eligibility-placeholder');
  const resultData = document.getElementById('eligibility-result-data');
  
  // Show spinner
  loading.classList.add('active');
  
  setTimeout(() => {
    // 10.5% default annual interest rate
    const r = 10.5 / 12 / 100;
    const n = requestedTenure;
    
    // Debt burden cap: Max 50% salary
    const totalDtiCap = salary * 0.5;
    const allowedNewEmi = Math.max(0, totalDtiCap - existingEmi);
    
    let decision = 'Approved';
    let riskClassification = 'Low';
    let maxEligibleLoan = 0;
    let approvedAmount = 0;
    
    // Calculate maximum possible loan they can get with allowedNewEmi
    if (allowedNewEmi > 0) {
      maxEligibleLoan = allowedNewEmi * (Math.pow(1 + r, n) - 1) / (r * Math.pow(1 + r, n));
      // Round to nearest thousand
      maxEligibleLoan = Math.round(maxEligibleLoan / 1000) * 1000;
    }
    
    // Apply business eligibility rules
    if (score < 600) {
      decision = 'Rejected';
      riskClassification = 'High';
      approvedAmount = 0;
    } else if (existingEmi >= totalDtiCap) {
      decision = 'Rejected';
      riskClassification = 'High';
      approvedAmount = 0;
    } else {
      // Approved. Check caps
      approvedAmount = Math.min(requestedLoan, maxEligibleLoan);
      
      // Determine Risk Grade
      if (score >= 750) {
        riskClassification = 'Low';
      } else if (score >= 650) {
        riskClassification = 'Medium';
      } else {
        riskClassification = 'High';
      }
    }
    
    // Calculate final actual DTI ratio
    const actualEmiRepayment = decision === 'Approved' ? (approvedAmount * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1) : 0;
    const finalTotalEmi = existingEmi + (isNaN(actualEmiRepayment) ? 0 : actualEmiRepayment);
    const finalDtiRatio = Math.round((finalTotalEmi / salary) * 100);
    
    // Update Results UI
    const decisionCard = document.getElementById('eligibility-decision-card');
    const resultDecisionText = document.getElementById('result-decision');
    const resultRiskBadge = document.getElementById('result-risk-badge');
    const resultMaxLoan = document.getElementById('result-max-loan');
    const resultAllowedEmi = document.getElementById('result-allowed-emi');
    const resultDti = document.getElementById('result-dti');
    const resultCreditTier = document.getElementById('result-credit-tier');
    const ctaTitle = document.getElementById('eligibility-cta-title');
    const ctaDesc = document.getElementById('eligibility-cta-desc');
    const ctaBtn = document.getElementById('eligibility-cta-btn');
    
    decisionCard.className = `decision-card ${decision === 'Approved' ? 'status-approved' : 'status-rejected'}`;
    resultDecisionText.textContent = decision;
    resultRiskBadge.textContent = `${riskClassification} Risk`;
    
    resultMaxLoan.textContent = '₹' + Math.round(decision === 'Approved' ? approvedAmount : 0).toLocaleString('en-IN');
    resultAllowedEmi.textContent = '₹' + Math.round(allowedNewEmi).toLocaleString('en-IN');
    resultDti.textContent = finalDtiRatio + '%';
    resultCreditTier.textContent = getCreditBandText(score);
    
    // CTA routing
    if (decision === 'Approved') {
      ctaTitle.textContent = 'Plan Your Monthly Budget';
      ctaDesc.textContent = 'Head over to the EMI calculator to structure this approved amount.';
      ctaBtn.textContent = 'Setup EMI Schedule';
      ctaBtn.onclick = () => {
        // Prefill EMI Calculator
        document.getElementById('input-emi-principal').value = Math.round(approvedAmount);
        document.getElementById('slider-emi-principal').value = Math.min(5000000, Math.round(approvedAmount));
        document.getElementById('input-emi-tenure').value = requestedTenure;
        document.getElementById('slider-emi-tenure').value = Math.min(180, requestedTenure);
        document.getElementById('input-emi-interest').value = 10.5;
        document.getElementById('slider-emi-interest').value = 10.5;
        initializeDisplayBubbles();
        switchTab('tab-emi');
      };
    } else {
      if (score < 600) {
        ctaTitle.textContent = 'Repair Credit Profile';
        ctaDesc.textContent = 'Your credit score is low. View recommendations in the analyzer.';
        ctaBtn.textContent = 'Analyze Credit Score';
        ctaBtn.onclick = () => {
          document.getElementById('input-credit-score').value = score;
          document.getElementById('slider-credit-only').value = score;
          initializeDisplayBubbles();
          switchTab('tab-credit');
          analyzeCredit();
        };
      } else {
        ctaTitle.textContent = 'Review Advisory Tips';
        ctaDesc.textContent = 'Get dynamic strategy tips on how to balance your debt structures.';
        ctaBtn.textContent = 'Generate Tips';
        ctaBtn.onclick = () => {
          switchTab('tab-advisory');
          generateAITips();
        };
      }
    }
    
    // Save to LocalStorage
    localStorage.setItem('finwise_last_decision', decision);
    localStorage.setItem('finwise_last_risk', riskClassification);
    localStorage.setItem('finwise_last_max_eligible', maxEligibleLoan);
    localStorage.setItem('finwise_last_approved_amt', approvedAmount);
    localStorage.setItem('finwise_last_input_salary', salary);
    localStorage.setItem('finwise_last_input_score', score);
    localStorage.setItem('finwise_last_input_existing_emi', existingEmi);
    localStorage.setItem('finwise_last_input_requested_loan', requestedLoan);
    localStorage.setItem('finwise_last_input_requested_tenure', requestedTenure);
    
    // Update Dashboard Stats
    updateDashboardStats();
    
    // Hide loading, show results
    loading.classList.remove('active');
    placeholder.style.display = 'none';
    resultData.style.display = 'flex';
    
    // Log to Google Sheet in the background (if configured)
    logTransactionToSheets(salary, score, existingEmi, requestedLoan, requestedTenure, decision, approvedAmount, riskClassification);
    
  }, 1000);
}

/* ==========================================================================
   MODULE 3: Credit Score Analyzer
   ========================================================================== */

function analyzeCredit() {
  const score = parseInt(document.getElementById('input-credit-score').value) || 300;
  
  const loading = document.getElementById('credit-loading');
  const placeholder = document.getElementById('credit-placeholder');
  const resultData = document.getElementById('credit-result-data');
  
  loading.classList.add('active');
  
  setTimeout(() => {
    // Determine credit band
    let band = 'Good';
    let bandClass = 'band-good';
    let textClass = 'text-good';
    let tips = [];
    
    if (score < 600) {
      band = 'Poor';
      bandClass = 'band-poor';
      textClass = 'text-poor';
      tips = [
        'Pay all current bills and minimum dues exactly on time to stop active defaults.',
        'Negotiate outstanding defaults or collections to mark them as Paid or Settled.',
        'Avoid submitting any new credit application for at least 6 months.'
      ];
    } else if (score < 650) {
      band = 'Fair';
      bandClass = 'band-fair';
      textClass = 'text-fair';
      tips = [
        'Pay down credit card outstanding balances below 30% of your total limit.',
        'Do not close credit cards with long clean histories; average age is vital.',
        'Setup automatic debit reminders to prevent occasional payment skips.'
      ];
    } else if (score < 750) {
      band = 'Good';
      bandClass = 'band-good';
      textClass = 'text-good';
      tips = [
        'Maintain current payments and request a credit limit increase on clean cards.',
        'Ensure a balanced credit portfolio (secured car/home loan vs unsecured card).',
        'Verify your bureau reports quarterly to identify and dispute reporting errors.'
      ];
    } else {
      band = 'Excellent';
      bandClass = 'band-excellent';
      textClass = 'text-excellent';
      tips = [
        'Leverage your 750+ score to negotiate cheaper rates and processing fee waivers.',
        'Keep credit card utilization below 10% for optimum bureau reporting.',
        'Continue auditing credit reports annually for early identity theft checks.'
      ];
    }
    
    // Update SVG Pointer Dial Needle
    // Score maps 300 to 900 -> Angle maps 0deg to 180deg
    const angle = ((score - 300) / 600) * 180;
    const needle = document.getElementById('gauge-needle');
    needle.style.transform = `rotate(${angle}deg)`;
    
    // Update SVG Dial Arc Fill
    // dasharray total = 282. We decrease offset from 282 (empty) to 0 (full)
    const arcFill = document.getElementById('gauge-fill');
    const offset = 282 - ((score - 300) / 600) * 282;
    arcFill.style.strokeDashoffset = offset;
    arcFill.className.baseVal = `gauge-fill ${bandClass}`;
    
    // Update UI elements
    document.getElementById('result-credit-score').textContent = score;
    const bandLabel = document.getElementById('result-credit-band');
    bandLabel.textContent = `${band} Tier`;
    bandLabel.className = `gauge-band ${textClass}`;
    
    // Repopulate Recommendations List
    const recsList = document.getElementById('credit-recs-list');
    recsList.innerHTML = '';
    tips.forEach(tip => {
      const li = document.createElement('li');
      li.textContent = tip;
      recsList.appendChild(li);
    });
    
    // Save to LocalStorage
    localStorage.setItem('finwise_last_score', score);
    updateDashboardStats();
    
    // Hide spinner
    loading.classList.remove('active');
    placeholder.style.display = 'none';
    resultData.style.display = 'flex';
    
  }, 800);
}

/* ==========================================================================
   MODULE 4: EMI Calculator
   ========================================================================== */

function setupEMICalculator() {
  // Add listeners to EMI sliders and inputs for instant real-time calculation
  const triggers = [
    'input-emi-principal', 'slider-emi-principal',
    'input-emi-interest', 'slider-emi-interest',
    'input-emi-tenure', 'slider-emi-tenure'
  ];
  
  triggers.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', () => {
        calculateEMI();
      });
    }
  });
}

function calculateEMI() {
  const principal = parseFloat(document.getElementById('input-emi-principal').value) || 0;
  const rate = parseFloat(document.getElementById('input-emi-interest').value) || 0;
  const tenure = parseInt(document.getElementById('input-emi-tenure').value) || 12;
  
  // Calculate EMI
  // Formula: EMI = [P x R x (1+R)^N] / [(1+R)^N - 1]
  const r = rate / 12 / 100; // monthly rate
  const n = tenure; // months
  
  let emi = 0;
  if (r === 0) {
    emi = principal / n;
  } else {
    emi = (principal * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  }
  
  const totalRepayment = emi * n;
  const totalInterest = Math.max(0, totalRepayment - principal);
  
  // Update Numeric Results in UI
  document.getElementById('result-emi-monthly').textContent = '₹' + Math.round(emi).toLocaleString('en-IN');
  document.getElementById('result-emi-principal-out').textContent = '₹' + Math.round(principal).toLocaleString('en-IN');
  document.getElementById('result-emi-interest-out').textContent = '₹' + Math.round(totalInterest).toLocaleString('en-IN');
  document.getElementById('result-emi-total-out').textContent = '₹' + Math.round(totalRepayment).toLocaleString('en-IN');
  
  // Save EMI to localStorage
  localStorage.setItem('finwise_last_emi', Math.round(emi));
  updateDashboardStats();
  
  // Draw/Update Chart.js canvas
  updateChart(principal, totalInterest);
}

function updateChart(principal, interest) {
  const canvas = document.getElementById('emiChart');
  if (!canvas) return;
  
  if (emiChartInstance !== null) {
    // If chart exists, update data and redraw
    emiChartInstance.data.datasets[0].data = [principal, interest];
    emiChartInstance.update();
  } else {
    // Build new doughnut chart
    const ctx = canvas.getContext('2d');
    emiChartInstance = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['Principal Portion', 'Interest Portion'],
        datasets: [{
          data: [principal, interest],
          backgroundColor: ['#6366f1', '#06b6d4'],
          borderColor: 'rgba(255, 255, 255, 0.08)',
          borderWidth: 1
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '70%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: {
              boxWidth: 12,
              color: '#94a3b8',
              font: {
                family: 'Plus Jakarta Sans',
                size: 11,
                weight: '600'
              },
              padding: 15
            }
          },
          tooltip: {
            callbacks: {
              label: function(context) {
                let value = context.raw || 0;
                return context.label + ': ₹' + Math.round(value).toLocaleString('en-IN');
              }
            }
          }
        }
      }
    });
  }
}

/* ==========================================================================
   MODULE 5: AI Financial Tips (Claude AI Integration & Simulation)
   ========================================================================== */

function generateAITips() {
  const loading = document.getElementById('advisory-loading');
  const placeholder = document.getElementById('advisory-placeholder');
  const resultData = document.getElementById('advisory-result-data');
  
  // Retrieve session variables or read values from Eligibility form
  const salary = parseFloat(localStorage.getItem('finwise_last_input_salary')) || parseFloat(document.getElementById('input-salary').value) || 30000;
  const score = parseInt(localStorage.getItem('finwise_last_input_score')) || parseInt(document.getElementById('input-credit-score-elig').value) || 700;
  const existingEmi = parseFloat(localStorage.getItem('finwise_last_input_existing_emi')) || parseFloat(document.getElementById('input-existing-emi').value) || 5000;
  const requestedLoan = parseFloat(localStorage.getItem('finwise_last_input_requested_loan')) || parseFloat(document.getElementById('input-requested-loan').value) || 300000;
  const requestedTenure = parseInt(localStorage.getItem('finwise_last_input_requested_tenure')) || parseInt(document.getElementById('input-requested-tenure').value) || 60;
  const decision = localStorage.getItem('finwise_last_decision') || 'Unknown';
  const approvedAmt = parseFloat(localStorage.getItem('finwise_last_approved_amt')) || 0;
  const risk = localStorage.getItem('finwise_last_risk') || 'Unknown';

  loading.classList.add('active');
  
  // Check if live API settings are available
  if (appSettings.sheetsUrl) {
    // Live Request
    fetch(appSettings.sheetsUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain' // Bypass CORS checks pre-flight
      },
      body: JSON.stringify({
        action: 'aiTips',
        apiKey: appSettings.claudeKey,
        payload: {
          salary: salary,
          creditScore: score,
          existingEmi: existingEmi,
          requestedLoan: requestedLoan,
          requestedTenure: requestedTenure,
          decision: decision,
          eligibleAmount: approvedAmt,
          riskClassification: risk
        }
      })
    })
    .then(response => response.json())
    .then(res => {
      if (res.success && res.data) {
        renderAITipsHTML(res.data);
      } else {
        throw new Error(res.error || 'Unknown endpoint error response');
      }
    })
    .catch(err => {
      console.warn("Live API Advisory generation failed. Falling back to offline simulator.", err);
      // Run fallback simulation after minor delay
      setTimeout(() => {
        const simulatedData = getSimulatedAITips(salary, score, existingEmi, decision, approvedAmt, risk);
        // Inject a notice that this is simulated
        simulatedData.summary = "[FALLBACK SIMULATION] " + simulatedData.summary;
        renderAITipsHTML(simulatedData);
      }, 1000);
    })
    .finally(() => {
      loading.classList.remove('active');
    });
  } else {
    // Simulated Offline Mode
    setTimeout(() => {
      const simulatedData = getSimulatedAITips(salary, score, existingEmi, decision, approvedAmt, risk);
      renderAITipsHTML(simulatedData);
      loading.classList.remove('active');
      placeholder.style.display = 'none';
      resultData.style.display = 'flex';
    }, 1500);
  }
}

function getSimulatedAITips(salary, score, existingEmi, decision, approvedAmt, risk) {
  let output = {
    summary: '',
    tips: []
  };
  
  const dtiRatio = Math.round((existingEmi / salary) * 100);
  
  if (score < 600) {
    output.summary = "Your credit score is in the Poor range. Financial institutions classify you as a high-risk borrower, making loan approvals nearly impossible.";
    output.tips = [
      {
        title: "Dispute Bureau Discrepancies",
        icon: "🔍",
        desc: "Request copies of your Credit Report. Identify entries stating wrong late fees or duplicate card openings, and file a standard dispute to raise your score quickly."
      },
      {
        title: "Automate Bills Calendar",
        icon: "⏰",
        desc: "Schedule auto-debits for all active phone, utility, and small bills. Consistent repayments over 4-6 months are required to break the default cycle."
      },
      {
        title: "Secure a Secured Credit Card",
        icon: "💳",
        desc: "Open a credit card backed by a Fixed Deposit (FD). Use it for small purchases and clear balances in full. This builds positive bureau history safely."
      }
    ];
  } 
  else if (dtiRatio >= 45) {
    output.summary = "Your debt utilization is excessively high, with current EMI commitments draining over 45% of your net income. This leaves you vulnerable to sudden financial cash pinches.";
    output.tips = [
      {
        title: "Debt Snowball Payoff",
        icon: "⛄",
        desc: "Allocate any additional bonuses or savings toward clearing the absolute smallest loan balance first. Speeding up a settlement increases free income flow."
      },
      {
        title: "Avoid Card-to-Loan conversion",
        icon: "🚫",
        desc: "Do not rollover credit card balances into high-interest monthly EMI loans. Card interest is compounding and traps cash flow options."
      },
      {
        title: "Request Loan Tenure Extension",
        icon: "📅",
        desc: "For heavy active loans, contact the lender to extend the tenure. While total interest increases, it reduces monthly EMI burdens, dropping your DTI ratio."
      }
    ];
  } 
  else if (score >= 600 && score < 750) {
    output.summary = "Your financial profile is in healthy standing, qualifying you for standard banking products, but minor optimizations can grant cheaper premium rates.";
    output.tips = [
      {
        title: "Optimize Credit Util Limits",
        icon: "📉",
        desc: "Keep credit card monthly balances below 30% of card limits. High utilization implies heavy dependence on borrowed credit."
      },
      {
        title: "Consolidate Small Debts",
        icon: "🔄",
        desc: "Aggregate scattered short consumer loans or pay-later EMIs into one low-interest personal debt. It cleans up bank statement credit tracks."
      },
      {
        title: "Request Credit Limit Growth",
        icon: "📈",
        desc: "Ask your clean banks to raise credit limits without creating card accounts. This instantly lowers overall credit utilization metrics."
      }
    ];
  } 
  else { // Excellent Score (>=750)
    output.summary = "You possess an Excellent credit and financial record, classifying you as a premium prime customer. You have major leverage in borrowing negotiations.";
    output.tips = [
      {
        title: "Negotiate Special Prime Discounts",
        icon: "⚖️",
        desc: "Leverage your 750+ score to request prime loan rates (typically 0.5% to 1.5% below standard card options) and waivers on processing fees."
      },
      {
        title: "Maintain Clean Payment Mix",
        icon: "🧩",
        desc: "Ensure a healthy balance of secured debt (home/vehicle) and unsecured credit cards. Bureau calculators reward diversified payment metrics."
      },
      {
        title: "Audit Identity Fraud Annually",
        icon: "🛡️",
        desc: "Regularly check credit history reports to confirm no unauthorized loans are created under your national ID card credentials."
      }
    ];
  }
  
  return output;
}

function renderAITipsHTML(data) {
  const placeholder = document.getElementById('advisory-placeholder');
  const resultData = document.getElementById('advisory-result-data');
  const summaryText = document.getElementById('advice-summary-text');
  const cardsGrid = document.getElementById('advice-cards');
  
  summaryText.textContent = data.summary || '';
  cardsGrid.innerHTML = '';
  
  const tips = data.tips || [];
  tips.forEach(tip => {
    // If tips is an array of strings (Claude format), normalize it to object
    let title = "Optimization Action";
    let icon = "⚡";
    let desc = "";
    
    if (typeof tip === 'string') {
      // Split title and description if separated by colon
      const colonIndex = tip.indexOf(':');
      if (colonIndex !== -1) {
        title = tip.substring(0, colonIndex).replace(/^-\s*/, '').trim();
        desc = tip.substring(colonIndex + 1).trim();
      } else {
        desc = tip;
      }
    } else {
      title = tip.title || title;
      icon = tip.icon || icon;
      desc = tip.desc || tip.description || "";
    }
    
    const card = document.createElement('div');
    card.className = 'glass-panel advice-card';
    card.innerHTML = `
      <div class="advice-card-icon">${icon}</div>
      <div class="advice-card-content">
        <h4>${title}</h4>
        <p>${desc}</p>
      </div>
    `;
    cardsGrid.appendChild(card);
  });
  
  placeholder.style.display = 'none';
  resultData.style.display = 'flex';
}

/* ==========================================================================
   MODULE 6: Settings Management (Google Sheets & API Keys)
   ========================================================================== */

function loadSettings() {
  const savedUrl = localStorage.getItem('finwise_sheets_url');
  const savedKey = localStorage.getItem('finwise_claude_key');
  
  const urlInput = document.getElementById('settings-sheets-url');
  const keyInput = document.getElementById('settings-claude-key');
  
  if (savedUrl) {
    appSettings.sheetsUrl = savedUrl;
    if (urlInput) urlInput.value = savedUrl;
  }
  if (savedKey) {
    appSettings.claudeKey = savedKey;
    if (keyInput) keyInput.value = savedKey;
  }
  
  updateSettingsStatus();
  
  // Set event listeners for Settings gear and close buttons
  const settingsBtn = document.getElementById('settings-btn');
  const closeBtn = document.getElementById('settings-close-btn');
  const modal = document.getElementById('settings-modal');
  
  if (settingsBtn && modal) {
    settingsBtn.addEventListener('click', () => {
      modal.classList.add('open');
    });
  }
  
  if (closeBtn && modal) {
    closeBtn.addEventListener('click', () => {
      modal.classList.remove('open');
    });
    
    // Close when clicking outside content card
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        modal.classList.remove('open');
      }
    });
  }
}

function saveSettings() {
  const urlVal = document.getElementById('settings-sheets-url').value.trim();
  const keyVal = document.getElementById('settings-claude-key').value.trim();
  
  appSettings.sheetsUrl = urlVal;
  appSettings.claudeKey = keyVal;
  
  localStorage.setItem('finwise_sheets_url', urlVal);
  localStorage.setItem('finwise_claude_key', keyVal);
  
  updateSettingsStatus();
  
  // Close modal
  document.getElementById('settings-modal').classList.remove('open');
  
  alert('Settings saved successfully!');
}

function updateSettingsStatus() {
  const statusBox = document.getElementById('settings-status-box');
  const statusLabel = document.getElementById('settings-status-label');
  
  if (!statusBox || !statusLabel) return;
  
  if (appSettings.sheetsUrl) {
    statusBox.className = 'status-indicator status-connected';
    statusLabel.textContent = 'Connected (Google Sheets Live)';
  } else {
    statusBox.className = 'status-indicator';
    statusLabel.textContent = 'Offline Simulation Mode';
  }
}

// Background transaction sheet logger
function logTransactionToSheets(salary, score, existingEmi, requestedLoan, requestedTenure, decision, approvedAmount, riskClassification) {
  if (!appSettings.sheetsUrl) return;
  
  fetch(appSettings.sheetsUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain'
    },
    body: JSON.stringify({
      action: 'log',
      payload: {
        salary: salary,
        creditScore: score,
        existingEmi: existingEmi,
        requestedLoan: requestedLoan,
        requestedTenure: requestedTenure,
        decision: decision,
        eligibleAmount: approvedAmount,
        riskClassification: riskClassification,
        aiSummary: '' // Will be updated on AI advisory generation
      }
    })
  })
  .then(res => res.json())
  .then(data => {
    console.log("Successfully logged to Sheets backend:", data);
  })
  .catch(err => {
    console.error("Sheets log submission failed:", err);
  });
}

function copyScriptCode() {
  const pre = document.getElementById('code-script-reference');
  if (pre) {
    navigator.clipboard.writeText(pre.textContent)
      .then(() => {
        const btn = document.getElementById('btn-copy-code');
        const oldHTML = btn.innerHTML;
        btn.innerHTML = '✓ Copied!';
        btn.style.color = '#10b981';
        setTimeout(() => {
          btn.innerHTML = oldHTML;
          btn.style.color = '#94a3b8';
        }, 1500);
      })
      .catch(err => {
        console.error('Failed to copy Apps Script code:', err);
      });
  }
}

// Loads Apps Script text from google_apps_script.js reference file
function loadScriptCodeReference() {
  const pre = document.getElementById('code-script-reference');
  if (!pre) return;
  
  // Since we cannot run require/import client-side easily without packagers, 
  // we will load it using a local fetch or hardcode the reference. 
  // Let's hardcode the key lines or fetch the file.
  // Since index.html and app.js are in the same folder, we can fetch google_apps_script.js!
  fetch('google_apps_script.js')
    .then(res => res.text())
    .then(text => {
      pre.textContent = text;
    })
    .catch(err => {
      console.warn("Could not fetch google_apps_script.js reference file. Using placeholder text.");
      pre.textContent = `// Paste the contents of d:\\finwise\\google_apps_script.js here.`;
    });
}
