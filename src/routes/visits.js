const express = require('express');
const pool = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// Generate visit number
const generateVisitNumber = async () => {
  const year = new Date().getFullYear();
  const month = String(new Date().getMonth() + 1).padStart(2, '0');
  const result = await pool.query(
    "SELECT COUNT(*) FROM visits WHERE EXTRACT(YEAR FROM created_at) = $1 AND EXTRACT(MONTH FROM created_at) = $2",
    [year, new Date().getMonth() + 1]
  );
  const count = parseInt(result.rows[0].count) + 1;
  return `VIS-${year}${month}-${count.toString().padStart(4, '0')}`;
};

// Create visit (order tests)
router.post('/', authenticate, authorize('reception', 'admin', 'superadmin'), async (req, res) => {
  const { patientId, doctorId, tests, subtotal, discount, discountRate, totalAmount, paidAmount } = req.body;
  
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const visitNumber = await generateVisitNumber();
    const balance = totalAmount - paidAmount;
    
    const visitResult = await client.query(
      `INSERT INTO visits (visit_number, patient_id, doctor_id, subtotal, discount, discount_rate, total_amount, paid_amount, balance, created_by) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
      [visitNumber, patientId, doctorId || null, subtotal, discount, discountRate, totalAmount, paidAmount, balance, req.user.id]
    );
    
    const visit = visitResult.rows[0];
    
    // Insert test associations
    for (const test of tests) {
      await client.query(
        'INSERT INTO visit_tests (visit_id, test_id) VALUES ($1, $2)',
        [visit.id, test.id]
      );
    }
    
    await client.query('COMMIT');
    res.status(201).json(visit);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  } finally {
    client.release();
  }
});

// Get pending visits (for lab)
router.get('/pending', authenticate, authorize('lab', 'admin', 'superadmin'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT v.*, p.name as patient_name, p.patient_id,
              array_agg(DISTINCT tc.name) as test_names,
              array_agg(DISTINCT tc.id) as test_ids
       FROM visits v
       JOIN patients p ON v.patient_id = p.id
       JOIN visit_tests vt ON v.id = vt.visit_id
       JOIN tests_catalog tc ON vt.test_id = tc.id
       WHERE v.status = 'pending'
       GROUP BY v.id, p.name, p.patient_id
       ORDER BY v.created_at ASC`
    );
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get completed visits
router.get('/completed', authenticate, authorize('lab', 'admin', 'superadmin'), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT v.*, p.name as patient_name, p.patient_id, u.name as completed_by_name
       FROM visits v
       JOIN patients p ON v.patient_id = p.id
       LEFT JOIN users u ON v.completed_by = u.id
       WHERE v.status = 'completed'
       ORDER BY v.completed_at DESC
       LIMIT 50`
    );
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update visit with results
router.put('/:id/results', authenticate, authorize('lab', 'admin', 'superadmin'), async (req, res) => {
  const { id } = req.params;
  const { result, resultFile } = req.body;
  
  try {
    const resultQuery = await pool.query(
      `UPDATE visits 
       SET status = 'completed', result = $1, result_file = $2, completed_by = $3, completed_at = CURRENT_TIMESTAMP 
       WHERE id = $4 RETURNING *`,
      [result, resultFile, req.user.id, id]
    );
    
    if (resultQuery.rows.length === 0) {
      return res.status(404).json({ error: 'Visit not found' });
    }
    
    res.json(resultQuery.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get visits for a patient
router.get('/patient/:patientId', authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT v.*, array_agg(DISTINCT tc.name) as test_names, array_agg(DISTINCT tc.id) as test_ids
       FROM visits v
       JOIN visit_tests vt ON v.id = vt.visit_id
       JOIN tests_catalog tc ON vt.test_id = tc.id
       WHERE v.patient_id = $1
       GROUP BY v.id
       ORDER BY v.created_at DESC`,
      [req.params.patientId]
    );
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;