const express = require('express');
const db = require('../config/db');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', auth, async (req, res) => {
  try {
    const isAuthority = ['Authority', 'Admin'].includes(req.user.role);
    let query = `
      SELECT g.*, u.name as author_name, u.email as author_email,
        a.name as assigned_to_name
      FROM grievances g
      JOIN users u ON g.user_id = u.id
      LEFT JOIN users a ON g.assigned_to = a.id
    `;
    const params = [];
    if (!isAuthority) {
      query += ' WHERE g.user_id = ?';
      params.push(req.user.id);
    }
    query += ' ORDER BY g.updated_at DESC';
    const [rows] = await db.execute(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', auth, async (req, res) => {
  try {
    const { title, description, category } = req.body;
    if (!title || !description) return res.status(400).json({ error: 'Title and description required' });
    const [result] = await db.execute(
      'INSERT INTO grievances (user_id, title, description, category) VALUES (?, ?, ?, ?)',
      [req.user.id, title, description, category || null]
    );
    const [rows] = await db.execute(
      'SELECT g.*, u.name as author_name FROM grievances g JOIN users u ON g.user_id = u.id WHERE g.id = ?',
      [result.insertId]
    );
    req.app.get('io').emit('grievance:new', rows[0]);
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id/status', auth, requireRole('Authority', 'Admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { status, response, assigned_to } = req.body;
    const updates = [];
    const params = [];
    if (status) { updates.push('status = ?'); params.push(status); }
    if (response !== undefined) { updates.push('response = ?'); params.push(response); }
    if (assigned_to !== undefined) { updates.push('assigned_to = ?'); params.push(assigned_to); }
    if (!updates.length) return res.status(400).json({ error: 'No updates provided' });
    params.push(id);
    await db.execute(`UPDATE grievances SET ${updates.join(', ')} WHERE id = ?`, params);
    const [rows] = await db.execute(
      'SELECT g.*, u.name as author_name FROM grievances g JOIN users u ON g.user_id = u.id WHERE g.id = ?',
      [id]
    );
    req.app.get('io').emit('grievance:updated', rows[0]);
    res.json(rows[0] || {});
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
