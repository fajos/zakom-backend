const express = require('express');
const pool = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// Daily sales report
router.get('/sales/daily', authenticate, authorize('admin', 'superadmin'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT 
        DATE(created_at) as date,
        COUNT(*) as total_visits,
        SUM(total_amount) as total_revenue,
        SUM(paid_amount) as total_paid,
        SUM(balance) as total_balance
       FROM visits
       WHERE DATE(created_at) = CURRENT_DATE
       GROUP BY DATE(created_at)`
    );
    res.json(result.rows[0] || { total_visits: 0, total_revenue: 0, total_paid: 0, total_balance: 0 });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Monthly sales report
router.get('/sales/monthly', authenticate, authorize('admin', 'superadmin'), async (req, res) => {
  const { year, month } = req.query;
  const targetYear = year || new Date().getFullYear();
  const targetMonth = month || new Date().getMonth() + 1;
  
  try {
    const result = await pool.query(
      `SELECT 
        DATE_TRUNC('month', created_at) as month,
        COUNT(*) as total_visits,
        SUM(total_amount) as total_revenue,
        SUM(paid_amount) as total_paid,
        SUM(balance) as total_balance,
        COUNT(DISTINCT patient_id) as unique_patients
       FROM visits
       WHERE EXTRACT(YEAR FROM created_at) = $1 AND EXTRACT(MONTH FROM created_at) = $2
       GROUP BY DATE_TRUNC('month', created_at)`,
      [targetYear, targetMonth]
    );
    res.json(result.rows[0] || { total_visits: 0, total_revenue: 0, total_paid: 0, total_balance: 0, unique_patients: 0 });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Doctor referral performance
router.get('/doctors/performance', authenticate, authorize('admin', 'superadmin'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT 
        d.id,
        d.name,
        d.discount_rate,
        COUNT(v.id) as total_referrals,
        SUM(v.total_amount) as total_revenue,
        SUM(v.discount) as total_discount_given
       FROM doctors d
       LEFT JOIN visits v ON v.doctor_id = d.id
       WHERE d.name != 'Self (Walk-in)'
       GROUP BY d.id, d.name, d.discount_rate
       ORDER BY total_revenue DESC`
    );
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Test volume report
router.get('/tests/volume', authenticate, authorize('admin', 'superadmin'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT 
        tc.id,
        tc.name,
        tc.category,
        COUNT(vt.id) as times_ordered,
        SUM(v.total_amount) as revenue_generated
       FROM tests_catalog tc
       LEFT JOIN visit_tests vt ON vt.test_id = tc.id
       LEFT JOIN visits v ON vt.visit_id = v.id
       GROUP BY tc.id, tc.name, tc.category
       ORDER BY times_ordered DESC`
    );
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;