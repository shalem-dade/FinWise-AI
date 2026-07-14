/**
 * FinWise AI - Google Apps Script Backend
 * Acts as:
 * 1. Database writer (appends financial checks to a Google Sheet)
 * 2. API Proxy for Claude AI (bypasses browser CORS and protects API keys)
 */

function doPost(e) {
  // Set CORS headers for cross-origin requests
  var headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  };
  
  // Handle preflight OPTIONS request
  if (e.postData === undefined) {
    return ContentService.createTextOutput("")
      .setMimeType(ContentService.MimeType.TEXT)
      .setHeaders(headers);
  }
  
  try {
    var requestData = JSON.parse(e.postData.contents);
    var action = requestData.action;
    var payload = requestData.payload;
    
    if (action === "log") {
      var result = logToSheet(payload);
      return ContentService.createTextOutput(JSON.stringify({ success: true, result: result }))
        .setMimeType(ContentService.MimeType.JSON)
        .setHeaders(headers);
    } 
    else if (action === "aiTips") {
      var apiKey = requestData.apiKey;
      var tips = fetchAITipsFromClaude(apiKey, payload);
      return ContentService.createTextOutput(JSON.stringify({ success: true, data: tips }))
        .setMimeType(ContentService.MimeType.JSON)
        .setHeaders(headers);
    } 
    else {
      return ContentService.createTextOutput(JSON.stringify({ success: false, error: "Invalid action" }))
        .setMimeType(ContentService.MimeType.JSON)
        .setHeaders(headers);
    }
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON)
      .setHeaders(headers);
  }
}

// Allow preflight requests to succeed
function doOptions(e) {
  var headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  };
  return ContentService.createTextOutput("")
    .setMimeType(ContentService.MimeType.TEXT)
    .setHeaders(headers);
}

function logToSheet(data) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName("FinWise Logs");
  
  if (!sheet) {
    sheet = ss.insertSheet("FinWise Logs");
    // Add Headers
    sheet.appendRow([
      "Timestamp", 
      "Monthly Salary (INR)", 
      "Credit Score", 
      "Existing EMI (INR)", 
      "Requested Loan (INR)", 
      "Requested Tenure (Months)", 
      "Eligibility Decision", 
      "Eligible Amount (INR)", 
      "Risk Classification", 
      "AI Summary"
    ]);
    
    // Format headers
    sheet.getRange(1, 1, 1, 10).setFontWeight("bold").setBackground("#1e293b").setFontColor("#ffffff");
    sheet.setFrozenRows(1);
  }
  
  var rowData = [
    new Date(),
    data.salary || 0,
    data.creditScore || 0,
    data.existingEmi || 0,
    data.requestedLoan || 0,
    data.requestedTenure || 0,
    data.decision || "N/A",
    data.eligibleAmount || 0,
    data.riskClassification || "N/A",
    data.aiSummary || ""
  ];
  
  sheet.appendRow(rowData);
  return "Logged successfully at row " + sheet.getLastRow();
}

function fetchAITipsFromClaude(apiKey, data) {
  if (!apiKey) {
    throw new Error("Anthropic API key is required");
  }
  
  var url = "https://api.anthropic.com/v1/messages";
  
  var systemPrompt = "You are a professional financial advisor. You provide direct, customized financial advice. " + 
                     "Respond ONLY in a valid JSON format with keys 'summary' (a brief 1-2 sentence overview of their financial health) and " +
                     "'tips' (an array of exactly 3 or 4 practical, actionable bullet points to improve their loan eligibility or maintain credit score). " +
                     "Do not include any introductory text, markdown fences (such as ```json), or trailing notes. Your output must be purely parseable JSON.";

  var userPrompt = "Provide financial recommendations for this profile:\n" +
                   "- Monthly Salary: INR " + (data.salary || 0) + "\n" +
                   "- Credit Score: " + (data.creditScore || 0) + " (" + getCreditBand(data.creditScore) + " tier)\n" +
                   "- Existing Monthly EMI: INR " + (data.existingEmi || 0) + "\n" +
                   "- Requested Loan: INR " + (data.requestedLoan || 0) + " for " + (data.requestedTenure || 0) + " months\n" +
                   "- Loan Checker Result: Decision: " + (data.decision || "Unknown") + 
                   " | Approved Eligible Amount: INR " + (data.eligibleAmount || 0) + 
                   " | Risk: " + (data.riskClassification || "Unknown");

  var payload = {
    "model": "claude-3-5-sonnet-20240620",
    "max_tokens": 1000,
    "system": systemPrompt,
    "messages": [
      {
        "role": "user",
        "content": userPrompt
      }
    ]
  };
  
  var options = {
    "method": "post",
    "contentType": "application/json",
    "headers": {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01"
    },
    "payload": JSON.stringify(payload),
    "muteHttpExceptions": true
  };
  
  var response = UrlFetchApp.fetch(url, options);
  var responseCode = response.getResponseCode();
  var responseBody = response.getContentText();
  
  if (responseCode !== 200) {
    throw new Error("Claude API error (" + responseCode + "): " + responseBody);
  }
  
  var jsonResponse = JSON.parse(responseBody);
  var textOutput = jsonResponse.content[0].text;
  
  // Clean text output in case Claude wraps it in code fences
  textOutput = textOutput.replace(/^```json\s*/i, "").replace(/```$/, "").trim();
  
  // Verify it is parseable JSON before returning
  return JSON.parse(textOutput);
}

function getCreditBand(score) {
  if (score < 600) return "Poor";
  if (score < 650) return "Fair";
  if (score < 750) return "Good";
  return "Excellent";
}
