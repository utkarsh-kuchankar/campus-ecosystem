const express = require('express');
const db = require('../config/db');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', auth, async (req, res) => {
  try {
    const [rows] = await db.execute(
      'SELECT a.*, u.name as author_name FROM announcements a JOIN users u ON a.author_id = u.id ORDER BY a.created_at DESC LIMIT 50'
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', auth, requireRole('Faculty', 'Authority', 'Admin'), async (req, res) => {
  try {
    const { title, content } = req.body;
    if (!title || !content) return res.status(400).json({ error: 'Title and content required' });
    const [result] = await db.execute(
      'INSERT INTO announcements (title, content, author_id) VALUES (?, ?, ?)',
      [title, content, req.user.id]
    );
    const [rows] = await db.execute(
      'SELECT a.*, u.name as author_name FROM announcements a JOIN users u ON a.author_id = u.id WHERE a.id = ?',
      [result.insertId]
    );
    req.app.get('io').emit('announcement:new', rows[0]);
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id', auth, requireRole('Faculty', 'Authority', 'Admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { title, content } = req.body;
    if (!title && !content) return res.status(400).json({ error: 'Title or content required' });
    const updates = [];
    const params = [];
    if (title !== undefined) { updates.push('title = ?'); params.push(title); }
    if (content !== undefined) { updates.push('content = ?'); params.push(content); }
    params.push(id);
    await db.execute(`UPDATE announcements SET ${updates.join(', ')} WHERE id = ?`, params);
    const [rows] = await db.execute(
      'SELECT a.*, u.name as author_name FROM announcements a JOIN users u ON a.author_id = u.id WHERE a.id = ?',
      [id]
    );
    req.app.get('io').emit('announcement:updated', rows[0]);
    res.json(rows[0] || {});
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
