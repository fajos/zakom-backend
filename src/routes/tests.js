const express = require('express');
const pool = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// Get all tests
router.get('/', authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM tests_catalog WHERE is_active = true ORDER BY name'
    );
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Create test (admin/superadmin only)
router.post('/', authenticate, authorize('admin', 'superadmin'), async (req, res) => {
  const { name, price, category, reference_range } = req.body;

  try {
    const result = await pool.query(
      'INSERT INTO tests_catalog (name, price, category, reference_range, created_by) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [name, price, category, reference_range, req.user.id]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Update test
router.put('/:id', authenticate, authorize('admin', 'superadmin'), async (req, res) => {
  const { id } = req.params;
  const { name, price, category, reference_range, is_active } = req.body;

  try {
    // First check if test exists
    const checkResult = await pool.query('SELECT id FROM tests_catalog WHERE id = $1', [id]);
    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Test not found' });
    }

    // Build dynamic update query
    let query = 'UPDATE tests_catalog SET ';
    const updates = [];
    const values = [];
    let paramCount = 1;

    if (name !== undefined) {
      updates.push(`name = $${paramCount++}`);
      values.push(name);
    }
    if (price !== undefined) {
      updates.push(`price = $${paramCount++}`);
      values.push(price);
    }
    if (category !== undefined) {
      updates.push(`category = $${paramCount++}`);
      values.push(category);
    }
    if (reference_range !== undefined) {
      updates.push(`reference_range = $${paramCount++}`);
      values.push(reference_range);
    }
    if (is_active !== undefined) {
      updates.push(`is_active = $${paramCount++}`);
      values.push(is_active);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    query += updates.join(', ');
    query += ` WHERE id = $${paramCount} RETURNING *`;
    values.push(id);

    const result = await pool.query(query, values);
    res.json(result.rows[0]);
  } catch (error) {
    console.error('Update test error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete test
router.delete('/:id', authenticate, authorize('superadmin'), async (req, res) => {
  try {
    await pool.query('DELETE FROM tests_catalog WHERE id = $1', [req.params.id]);
    res.json({ message: 'Test deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;