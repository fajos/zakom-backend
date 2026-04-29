const express = require('express');
const pool = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// Generate patient ID
const generatePatientId = async () => {
  const year = new Date().getFullYear();
  const result = await pool.query(
    "SELECT COUNT(*) FROM patients WHERE EXTRACT(YEAR FROM registered_at) = $1",
    [year]
  );
  const count = parseInt(result.rows[0].count) + 1;
  return `ZAK-${year}-${count.toString().padStart(4, '0')}`;
};

// Get all patients
router.get('/', authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM patients ORDER BY registered_at DESC'
    );
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Get single patient
router.get('/:id', authenticate, async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM patients WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Patient not found' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Create patient
router.post('/', authenticate, authorize('reception', 'admin', 'superadmin'), async (req, res) => {
  const { name, phone, email, age, gender, address } = req.body;
  
  try {
    const patientId = await generatePatientId();
    const result = await pool.query(
      `INSERT INTO patients (patient_id, name, phone, email, age, gender, address, registered_by) 
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [patientId, name, phone, email, age, gender, address, req.user.id]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Update patient
router.put('/:id', authenticate, authorize('reception', 'admin', 'superadmin'), async (req, res) => {
  const { name, phone, email, age, gender, address } = req.body;
  
  try {
    const result = await pool.query(
      `UPDATE patients SET name = $1, phone = $2, email = $3, age = $4, gender = $5, address = $6, updated_at = CURRENT_TIMESTAMP 
       WHERE id = $7 RETURNING *`,
      [name, phone, email, age, gender, address, req.params.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Patient not found' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete patient
router.delete('/:id', authenticate, authorize('admin', 'superadmin'), async (req, res) => {
  try {
    // Also delete related visits
    await pool.query('DELETE FROM visit_tests WHERE visit_id IN (SELECT id FROM visits WHERE patient_id = $1)', [req.params.id]);
    await pool.query('DELETE FROM visits WHERE patient_id = $1', [req.params.id]);
    await pool.query('DELETE FROM patients WHERE id = $1', [req.params.id]);
    res.json({ message: 'Patient deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;