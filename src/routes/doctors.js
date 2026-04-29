const express = require('express');
const pool = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// Get all doctors
router.get('/', authenticate, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM doctors WHERE is_active = true ORDER BY name'
    );
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Create doctor
router.post('/', authenticate, authorize('admin', 'superadmin'), async (req, res) => {
  const { name, phone, email, discount_rate } = req.body;
  
  try {
    const result = await pool.query(
      'INSERT INTO doctors (name, phone, email, discount_rate, created_by) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [name, phone, email, discount_rate, req.user.id]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

// Update doctor
router.put('/:id', authenticate, authorize('admin', 'superadmin'), async (req, res) => {
  const { id } = req.params;
  const { name, phone, email, discount_rate, is_active } = req.body;
  
  try {
    // Check if doctor exists
    const checkResult = await pool.query('SELECT id FROM doctors WHERE id = $1', [id]);
    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Doctor not found' });
    }
    
    // Build dynamic update query
    let query = 'UPDATE doctors SET ';
    const updates = [];
    const values = [];
    let paramCount = 1;
    
    if (name !== undefined) {
      updates.push(`name = $${paramCount++}`);
      values.push(name);
    }
    if (phone !== undefined) {
      updates.push(`phone = $${paramCount++}`);
      values.push(phone);
    }
    if (email !== undefined) {
      updates.push(`email = $${paramCount++}`);
      values.push(email);
    }
    if (discount_rate !== undefined) {
      updates.push(`discount_rate = $${paramCount++}`);
      values.push(discount_rate);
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
    console.error('Update doctor error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete doctor
router.delete('/:id', authenticate, authorize('superadmin'), async (req, res) => {
  try {
    await pool.query('DELETE FROM doctors WHERE id = $1', [req.params.id]);
    res.json({ message: 'Doctor deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;