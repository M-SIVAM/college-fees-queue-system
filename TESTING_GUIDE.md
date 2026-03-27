# Quick Start Guide - Professional Dashboard

## 🚀 Testing the New Features

### Prerequisites
- Backend server running on `http://localhost:8000`
- Frontend dev server running
- MongoDB connected

---

## 🧪 Feature Testing Guide

### 1. Test Cabin Status Control (Admin)

#### Steps:
1. **Login as Admin**
   - Navigate to admin login
   - Use admin credentials

2. **Access Cabin Control**
   - Look at top-right header
   - Find "Counter: OPEN/CLOSED" button
   - OR go to "System Settings" tab

3. **Toggle Counter Status**
   - Click the toggle button
   - Observe color change (Green = OPEN, Red = CLOSED)
   - Check toast notification

4. **Verify Broadcast**
   - Open student dashboard in another browser
   - Should see status update in real-time

---

### 2. Test Service Hours Restriction (Student)

#### Steps:
1. **Login as Student**
   - Navigate to student login
   - Use student credentials

2. **Check Service Hours Notice**
   - Look at welcome banner
   - Find "Token Service: 9:00 AM - 5:00 PM"
   - See service hours card in sidebar

3. **Test Outside Hours** (if applicable)
   - Try to raise token before 9 AM or after 5 PM
   - Should see error message
   - Button may be disabled

4. **Test During Hours**
   - Between 9 AM - 5 PM
   - Counter must be OPEN
   - Should allow token raising

---

### 3. Test Analytics Dashboard (Admin)

#### Steps:
1. **Navigate to Analytics Tab**
   - Click "Analytics & Reports" in sidebar
   - View main analytics page

2. **View Statistics Cards**
   - Total Students
   - Fees Collected
   - Completion Rate
   - Avg Wait Time

3. **Explore Hourly Chart**
   - See bar chart with hourly distribution
   - Bars show tokens raised per hour (9 AM - 5 PM)
   - Hover to see exact counts

4. **Check Department Statistics**
   - View department cards
   - See completion rates
   - Check fee collection per department

5. **Download Report**
   - Select a date
   - Click "Download PDF Report"
   - Verify PDF contains analytics

---

### 4. Test Token Raising Restrictions (Student)

#### Scenario A: Counter CLOSED
```
Expected Result:
- "Generate Token" button disabled OR
- Error message shown
- Red indicator: "Counter Closed"
- Message: "Token raising is currently disabled by admin"
```

#### Scenario B: Outside Hours (before 9 AM or after 5 PM)
```
Expected Result:
- Error message shown
- Message: "Tokens can only be raised during college hours (9:00 AM - 5:00 PM)"
- Service hours notice prominently displayed
```

#### Scenario C: Counter OPEN + Within Hours
```
Expected Result:
- "Generate Token" button enabled
- Green indicator: "Counter: Open"
- Token successfully created
```

---

## 🎯 Key Testing Scenarios

### Admin Flow:
```
1. Login → Admin Dashboard
2. View Queue tab → See waiting queue
3. Call next student → Verify call works
4. Toggle cabin status → Check student sees update
5. Go to Analytics → View charts and metrics
6. Download report → Verify PDF generation
7. Go to Settings → Control all features
```

### Student Flow:
```
1. Login → Student Dashboard
2. Check counter status → See OPEN/CLOSED
3. Read service hours notice → Understand timing
4. Try to raise token:
   - If CLOSED → See error
   - If outside hours → See error
   - If OPEN + hours OK → Success
5. View token in queue → See position
6. Wait for call → Receive notification
```

---

## 📊 Sample Data for Testing

### Create Test Tokens:
```python
# Run in backend directory
python seed_data.py
```

This will create:
- Sample students
- Sample tokens at different hours
- Sample departments
- Sample fee amounts

---

## 🔍 What to Look For

### Visual Checks:
- ✅ Gradient backgrounds working
- ✅ Cards have blur effect (glassmorphism)
- ✅ Icons displaying correctly
- ✅ Charts rendering with data
- ✅ Animations smooth
- ✅ Responsive on mobile

### Functional Checks:
- ✅ Cabin status toggle works
- ✅ Status broadcasts to students
- ✅ Time restriction enforced
- ✅ Analytics data accurate
- ✅ PDF download works
- ✅ Queue management works

### Data Checks:
- ✅ Hourly chart shows correct data
- ✅ Department stats accurate
- ✅ Completion rate calculated correctly
- ✅ Fee totals match transactions

---

## 🐛 Common Issues & Solutions

### Issue 1: Charts Not Showing Data
**Solution**: 
- Generate report for a date with data
- Check if daily_report_service is working
- Verify MongoDB has token records for that date

### Issue 2: Cabin Status Not Updating
**Solution**:
- Check WebSocket connection (green "Online" indicator)
- Refresh both admin and student pages
- Verify backend route is accessible

### Issue 3: Time Restriction Not Working
**Solution**:
- Check system time is correct
- Verify cabin_status_service is imported
- Check backend logs for errors

### Issue 4: PDF Download Fails
**Solution**:
- Ensure reportlab is installed: `pip install reportlab`
- Check backend logs
- Verify data exists for selected date

---

## 📱 Device Testing

### Desktop (1920x1080):
- Full 3-column layout
- All features visible
- Charts at full width

### Tablet (768x1024):
- 2-column layout
- Sidebar collapsible
- Charts stacked

### Mobile (375x667):
- Single column
- Stacked cards
- Responsive tables
- Touch-friendly buttons

---

## 🎨 UI/UX Testing Checklist

- [ ] Gradients display smoothly
- [ ] Hover effects work
- [ ] Buttons respond to clicks
- [ ] Modals appear centered
- [ ] Notifications show correctly
- [ ] Loading states display
- [ ] Error messages clear
- [ ] Success feedback visible
- [ ] Icons render properly
- [ ] Text readable on all backgrounds

---

## 📝 Notes for Developers

### Backend Endpoints to Test:
```
GET  /admin/cabin-status
POST /admin/cabin-status/{status}
GET  /admin/report/daily?date=2026-02-01
GET  /admin/report/daily/pdf?date=2026-02-01
GET  /student/cabin-status
GET  /student/queue/status (enhanced)
```

### Frontend Components Updated:
```
src/pages/StudentDashboard.jsx - Complete redesign
src/pages/AdminDashboard.jsx - Analytics + Controls
src/services/api.js - New endpoints
```

### State Management:
```javascript
// Student Dashboard
const [cabinStatus, setCabinStatus] = useState({
  status: 'CLOSED',
  can_raise_token: false,
  message: ''
});

// Admin Dashboard
const [cabinStatus, setCabinStatus] = useState({
  status: 'CLOSED',
  updated_at: null
});

const [dailyReport, setDailyReport] = useState(null);
```

---

## 🎯 Success Criteria

### For Students:
- [ ] Can see counter status clearly
- [ ] Understands service hours
- [ ] Cannot raise token when restricted
- [ ] Gets clear error messages
- [ ] UI looks professional

### For Admins:
- [ ] Can toggle counter easily
- [ ] Can view analytics charts
- [ ] Can download reports
- [ ] Can manage queue effectively
- [ ] All metrics display correctly

---

## 🚀 Next Steps After Testing

1. **Gather Feedback**
   - Admin users' experience
   - Student users' experience
   - Any bugs or issues

2. **Performance Testing**
   - Load testing with many users
   - Chart rendering speed
   - WebSocket stability

3. **Accessibility Testing**
   - Screen reader compatibility
   - Keyboard navigation
   - Color contrast ratios

4. **Documentation**
   - User guide for students
   - Admin manual
   - API documentation

---

**Happy Testing! 🎉**

If you encounter any issues, check:
1. Browser console for errors
2. Backend logs
3. Network tab for failed requests
4. MongoDB data integrity
