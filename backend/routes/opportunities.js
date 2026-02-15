const express = require('express');
const db = require('../config/db');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', auth, async (req, res) => {
  try {
    const type = req.query.type;
    let query = `SELECT o.*, u.name as posted_by_name FROM opportunities o
      LEFT JOIN users u ON o.posted_by = u.id WHERE o.is_active = 1`;
    const params = [];
    if (type) { query += ' AND o.type = ?'; params.push(type); }
    query += ' ORDER BY o.created_at DESC';
    const [rows] = await db.execute(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', auth, requireRole('Faculty', 'Authority', 'Admin'), async (req, res) => {
  try {
    const { title, type, company_or_lab, description, requirements, deadline } = req.body;
    if (!title || !type) return res.status(400).json({ error: 'Title and type required' });
    const [result] = await db.execute(
      'INSERT INTO opportunities (title, type, company_or_lab, description, requirements, deadline, posted_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [title, type, company_or_lab || null, description || null, requirements || null, deadline || null, req.user.id]
    );
    const [rows] = await db.execute(
      'SELECT o.*, u.name as posted_by_name FROM opportunities o LEFT JOIN users u ON o.posted_by = u.id WHERE o.id = ?',
      [result.insertId]
    );
    req.app.get('io').emit('opportunity:new', rows[0]);
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id', auth, requireRole('Faculty', 'Authority', 'Admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { title, type, company_or_lab, description, requirements, deadline, is_active } = req.body;
    const updates = [];
    const params = [];
    if (title !== undefined) { updates.push('title = ?'); params.push(title); }
    if (type !== undefined) { updates.push('type = ?'); params.push(type); }
    if (company_or_lab !== undefined) { updates.push('company_or_lab = ?'); params.push(company_or_lab || null); }
    if (description !== undefined) { updates.push('description = ?'); params.push(description || null); }
    if (requirements !== undefined) { updates.push('requirements = ?'); params.push(requirements || null); }
    if (deadline !== undefined) { updates.push('deadline = ?'); params.push(deadline || null); }
    if (is_active !== undefined) { updates.push('is_active = ?'); params.push(is_active ? 1 : 0); }
    if (!updates.length) return res.status(400).json({ error: 'No updates provided' });
    params.push(id);
    await db.execute(`UPDATE opportunities SET ${updates.join(', ')} WHERE id = ?`, params);
    const [rows] = await db.execute(
      'SELECT o.*, u.name as posted_by_name FROM opportunities o LEFT JOIN users u ON o.posted_by = u.id WHERE o.id = ?',
      [id]
    );
    req.app.get('io').emit('opportunity:updated', rows[0]);
    res.json(rows[0] || {});
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
