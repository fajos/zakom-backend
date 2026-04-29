const express = require('express');
const bcrypt = require('bcrypt');
const pool = require('../config/database');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// Get all users (admin/superadmin only)
router.get('/', authenticate, authorize('admin', 'superadmin'), async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, username, name, email, role, is_active, created_at FROM users ORDER BY created_at DESC'
    );
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Create user (admin/superadmin only)
router.post('/', authenticate, authorize('admin', 'superadmin'), async (req, res) => {
  const { username, password, name, email, role } = req.body;
  
  // Only superadmin can create admin users
  if (role === 'admin' && req.user.role !== 'superadmin') {
    return res.status(403).json({ error: 'Only superadmin can create admin users' });
  }
  
  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const result = await pool.query(
      'INSERT INTO users (username, password_hash, name, email, role, created_by) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id, username, name, email, role',
      [username, hashedPassword, name, email, role, req.user.id]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    if (error.code === '23505') {
      res.status(400).json({ error: 'Username already exists' });
    } else {
      console.error(error);
      res.status(500).json({ error: 'Server error' });
    }
  }
});

// Update user
router.put('/:id', authenticate, authorize('admin', 'superadmin'), async (req, res) => {
  const { id } = req.params;
  const { name, email, role, is_active, password } = req.body;
  
  try {
    const userCheck = await pool.query('SELECT role FROM users WHERE id = $1', [id]);
    if (userCheck.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    const targetRole = userCheck.rows[0].role;
    
    // Prevent modifying superadmin unless you're superadmin
    if (targetRole === 'superadmin' && req.user.role !== 'superadmin') {
      return res.status(403).json({ error: 'Cannot modify superadmin user' });
    }
    
    let query = 'UPDATE users SET name = $1, email = $2, updated_at = CURRENT_TIMESTAMP';
    let params = [name, email];
    let paramCount = 3;
    
    if (role && req.user.role === 'superadmin') {
      query += `, role = $${paramCount++}`;
      params.push(role);
    }
    
    if (typeof is_active === 'boolean' && req.user.role === 'superadmin') {
      query += `, is_active = $${paramCount++}`;
      params.push(is_active);
    }
    
    if (password) {
      const hashedPassword = await bcrypt.hash(password, 10);
      query += `, password_hash = $${paramCount++}`;
      params.push(hashedPassword);
    }
    
    query += ` WHERE id = $${paramCount} RETURNING id, username, name, email, role, is_active`;
    params.push(id);
    
    const result = await pool.query(query, params);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete user
router.delete('/:id', authenticate, authorize('superadmin'), async (req, res) => {
  const { id } = req.params;
  
  try {
    const userCheck = await pool.query('SELECT role FROM users WHERE id = $1', [id]);
    if (userCheck.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    
    if (userCheck.rows[0].role === 'superadmin') {
      return res.status(403).json({ error: 'Cannot delete superadmin user' });
    }
    
    await pool.query('DELETE FROM users WHERE id = $1', [id]);
    res.json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;