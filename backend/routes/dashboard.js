const express = require('express');
const db = require('../config/db');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.get('/stats', auth, async (req, res) => {
  try {
    const [usersRows] = await db.execute('SELECT COUNT(*) as total FROM users');
    const [byRoleRows] = await db.execute(
      'SELECT role, COUNT(*) as count FROM users GROUP BY role'
    );
    const [coursesRows] = await db.execute('SELECT COUNT(*) as total FROM courses');
    const [enrollmentsRows] = await db.execute('SELECT COUNT(*) as total FROM course_enrollments');
    const [opportunitiesRows] = await db.execute(
      'SELECT COUNT(*) as total FROM opportunities WHERE is_active = 1'
    );
    const [announcementsRows] = await db.execute('SELECT COUNT(*) as total FROM announcements');
    const [grievancesByStatus] = await db.execute(
      'SELECT status, COUNT(*) as count FROM grievances GROUP BY status'
    );
    const [grievancesTotal] = await db.execute('SELECT COUNT(*) as total FROM grievances');
    const [recentGrievances] = await db.execute(
      'SELECT COUNT(*) as count FROM grievances WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)'
    );

    const grievanceCounts = { Submitted: 0, 'Under Review': 0, 'In Progress': 0, Resolved: 0, Rejected: 0 };
    grievancesByStatus.forEach(row => { grievanceCounts[row.status] = row.count; });

    res.json({
      users: { total: usersRows[0].total, byRole: byRoleRows },
      courses: coursesRows[0].total,
      enrollments: enrollmentsRows[0].total,
      opportunities: opportunitiesRows[0].total,
      announcements: announcementsRows[0].total,
      grievances: {
        total: grievancesTotal[0].total,
        byStatus: grievanceCounts,
        last7Days: recentGrievances[0].count
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
