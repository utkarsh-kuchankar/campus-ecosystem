const express = require('express');
const db = require('../config/db');
const { auth, requireRole } = require('../middleware/auth');

const router = express.Router();

// List courses (all or by department)
router.get('/courses', auth, async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT c.*, u.name as faculty_name FROM courses c LEFT JOIN users u ON c.faculty_id = u.id ORDER BY c.code`
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/courses', auth, requireRole('Faculty', 'Admin'), async (req, res) => {
  try {
    const { title, code, description, department, credits } = req.body;
    if (!title || !code) return res.status(400).json({ error: 'Title and code required' });
    const [result] = await db.execute(
      'INSERT INTO courses (title, code, description, department, credits, faculty_id) VALUES (?, ?, ?, ?, ?, ?)',
      [title, code, description || null, department || null, credits || 0, req.user.role === 'Faculty' ? req.user.id : null]
    );
    const [rows] = await db.execute('SELECT * FROM courses WHERE id = ?', [result.insertId]);
    req.app.get('io').emit('course:new', rows[0]);
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'Course code already exists' });
    res.status(500).json({ error: err.message });
  }
});

router.patch('/courses/:id', auth, requireRole('Faculty', 'Admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { title, code, description, department, credits } = req.body;
    const updates = [];
    const params = [];
    if (title !== undefined) { updates.push('title = ?'); params.push(title); }
    if (code !== undefined) { updates.push('code = ?'); params.push(code); }
    if (description !== undefined) { updates.push('description = ?'); params.push(description); }
    if (department !== undefined) { updates.push('department = ?'); params.push(department); }
    if (credits !== undefined) { updates.push('credits = ?'); params.push(credits); }
    if (!updates.length) return res.status(400).json({ error: 'No updates provided' });
    params.push(id);
    await db.execute(`UPDATE courses SET ${updates.join(', ')} WHERE id = ?`, params);
    const [rows] = await db.execute('SELECT c.*, u.name as faculty_name FROM courses c LEFT JOIN users u ON c.faculty_id = u.id WHERE c.id = ?', [id]);
    req.app.get('io').emit('course:updated', rows[0]);
    res.json(rows[0] || {});
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'Course code already exists' });
    res.status(500).json({ error: err.message });
  }
});

// My enrollments
router.get('/enrollments', auth, async (req, res) => {
  try {
    const [rows] = await db.execute(
      `SELECT e.*, c.title, c.code, c.credits, u.name as faculty_name
       FROM course_enrollments e
       JOIN courses c ON e.course_id = c.id
       LEFT JOIN users u ON c.faculty_id = u.id
       WHERE e.user_id = ?`,
      [req.user.id]
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/enrollments', auth, async (req, res) => {
  try {
    const { course_id } = req.body;
    if (!course_id) return res.status(400).json({ error: 'course_id required' });
    await db.execute('INSERT INTO course_enrollments (user_id, course_id) VALUES (?, ?)', [req.user.id, course_id]);
    const [rows] = await db.execute(
      'SELECT e.*, c.title, c.code FROM course_enrollments e JOIN courses c ON e.course_id = c.id WHERE e.user_id = ? AND e.course_id = ?',
      [req.user.id, course_id]
    );
    res.status(201).json(rows[0]);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(400).json({ error: 'Already enrolled' });
    res.status(500).json({ error: err.message });
  }
});

// Academic resources
router.get('/resources', auth, async (req, res) => {
  try {
    const courseId = req.query.course_id;
    let query = `SELECT r.*, c.title as course_title, c.code as course_code, u.name as uploaded_by_name
      FROM academic_resources r
      LEFT JOIN courses c ON r.course_id = c.id
      LEFT JOIN users u ON r.uploaded_by = u.id`;
    const params = [];
    if (courseId) { query += ' WHERE r.course_id = ?'; params.push(courseId); }
    query += ' ORDER BY r.created_at DESC';
    const [rows] = await db.execute(query, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/resources', auth, requireRole('Faculty', 'Admin'), async (req, res) => {
  try {
    const { course_id, title, type, url_or_path } = req.body;
    if (!title) return res.status(400).json({ error: 'Title required' });
    const [result] = await db.execute(
      'INSERT INTO academic_resources (course_id, title, type, url_or_path, uploaded_by) VALUES (?, ?, ?, ?, ?)',
      [course_id || null, title, type || 'Notes', url_or_path || null, req.user.id]
    );
    const [rows] = await db.execute('SELECT * FROM academic_resources WHERE id = ?', [result.insertId]);
    req.app.get('io').emit('resource:new', rows[0]);
    res.status(201).json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.patch('/resources/:id', auth, requireRole('Faculty', 'Admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const { course_id, title, type, url_or_path } = req.body;
    const updates = [];
    const params = [];
    if (course_id !== undefined) { updates.push('course_id = ?'); params.push(course_id || null); }
    if (title !== undefined) { updates.push('title = ?'); params.push(title); }
    if (type !== undefined) { updates.push('type = ?'); params.push(type); }
    if (url_or_path !== undefined) { updates.push('url_or_path = ?'); params.push(url_or_path || null); }
    if (!updates.length) return res.status(400).json({ error: 'No updates provided' });
    params.push(id);
    await db.execute(`UPDATE academic_resources SET ${updates.join(', ')} WHERE id = ?`, params);
    const [rows] = await db.execute('SELECT * FROM academic_resources WHERE id = ?', [id]);
    req.app.get('io').emit('resource:updated', rows[0]);
    res.json(rows[0] || {});
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
