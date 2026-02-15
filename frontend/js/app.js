(function() {
  if (!getToken()) {
    window.location.href = 'index.html';
    return;
  }

  let user = null;
  const socket = io();

  const pages = document.querySelectorAll('.page');
  const navLinks = document.querySelectorAll('.nav-tabs a[data-page]');
  const modalOverlay = document.getElementById('modalOverlay');
  const modalContent = document.getElementById('modalContent');

  // ---------- Init ----------
  async function init() {
    try {
      user = await api('/auth/me');
      document.getElementById('userName').textContent = user.name;
      document.getElementById('userRole').textContent = user.role;
      showRoleButtons();
      loadDashboard();
      setupNav();
      setupHandlers();
      setupRealtime();
    } catch (e) {
      clearToken();
      window.location.href = 'index.html';
    }
  }

  function showRoleButtons() {
    const isStaff = ['Faculty', 'Authority', 'Admin'].includes(user.role);
    const canPostOpp = ['Faculty', 'Authority', 'Admin'].includes(user.role);
    const canAddCourse = ['Faculty', 'Admin'].includes(user.role);
    const canAddResource = ['Faculty', 'Admin'].includes(user.role);
    const el = id => document.getElementById(id);
    if (el('btnNewAnnouncement')) el('btnNewAnnouncement').style.display = isStaff ? 'inline-flex' : 'none';
    if (el('btnNewOpportunity')) el('btnNewOpportunity').style.display = canPostOpp ? 'inline-flex' : 'none';
    if (el('btnAddCourse')) el('btnAddCourse').style.display = canAddCourse ? 'inline-flex' : 'none';
    if (el('btnAddResource')) el('btnAddResource').style.display = canAddResource ? 'inline-flex' : 'none';
  }

  function showPage(name) {
    pages.forEach(p => p.classList.add('hidden'));
    const page = document.getElementById('page-' + name);
    if (page) page.classList.remove('hidden');
    navLinks.forEach(a => {
      a.classList.toggle('active', a.getAttribute('data-page') === name);
    });
    if (name === 'grievances') loadGrievances();
    if (name === 'academics') loadEnrollments();
    if (name === 'opportunities') {
      document.querySelectorAll('#page-opportunities button[data-filter]').forEach(b => b.classList.remove('active'));
      document.querySelector('#page-opportunities button[data-filter=""]')?.classList.add('active');
      opportunityFilter = '';
      loadOpportunities();
    }
    if (name === 'announcements') loadAnnouncements();
  }

  function setupNav() {
    navLinks.forEach(a => {
      a.addEventListener('click', e => {
        e.preventDefault();
        showPage(a.getAttribute('data-page'));
      });
    });
  }

  function openModal(html) {
    modalContent.innerHTML = html;
    modalOverlay.classList.remove('hidden');
  }
  function closeModal() {
    modalOverlay.classList.add('hidden');
  }
  modalOverlay.addEventListener('click', e => {
    if (e.target === modalOverlay) closeModal();
  });

  // ---------- Dashboard ----------
  async function loadDashboard() {
    try {
      const [stats, list] = await Promise.all([
        api('/api/dashboard/stats').catch(() => null),
        api('/api/announcements')
      ]);

      const statsEl = document.getElementById('dashboardStats');
      if (stats && statsEl) {
        const s = stats;
        const maxGrievance = Math.max(1, ...Object.values(s.grievances.byStatus));
        statsEl.innerHTML = `
          <div class="stat-card"><div class="stat-value">${s.users.total}</div><div class="stat-label">Users</div></div>
          <div class="stat-card"><div class="stat-value">${s.courses}</div><div class="stat-label">Courses</div></div>
          <div class="stat-card"><div class="stat-value">${s.enrollments}</div><div class="stat-label">Enrollments</div></div>
          <div class="stat-card"><div class="stat-value">${s.opportunities}</div><div class="stat-label">Opportunities</div></div>
          <div class="stat-card"><div class="stat-value">${s.announcements}</div><div class="stat-label">Announcements</div></div>
          <div class="stat-card"><div class="stat-value">${s.grievances.total}</div><div class="stat-label">Grievances</div></div>
          <div class="stat-card"><div class="stat-value">${s.grievances.last7Days}</div><div class="stat-label">Grievances (7 days)</div></div>
        `;
      } else if (statsEl) {
        statsEl.innerHTML = '';
      }

      const breakdownEl = document.getElementById('dashboardGrievanceBreakdown');
      if (stats && stats.grievances && breakdownEl) {
        const g = stats.grievances.byStatus;
        const max = Math.max(1, ...Object.values(g));
        breakdownEl.innerHTML = `
          <h3>Grievances by status</h3>
          <div class="grievance-bars">
            ${['Submitted', 'Under Review', 'In Progress', 'Resolved', 'Rejected'].map(status =>
              `<div class="grievance-bar-row">
                <span class="label">${escapeHtml(status)}</span>
                <div class="bar-wrap"><div class="bar" style="width:${(g[status] || 0) / max * 100}%; background: var(--text-muted);"></div></div>
                <span style="min-width:2rem; color: var(--text-muted);">${g[status] || 0}</span>
              </div>`
            ).join('')}
          </div>
        `;
      } else if (breakdownEl) {
        breakdownEl.innerHTML = '';
      }

      const el = document.getElementById('dashboardAnnouncements');
      el.innerHTML = (list.slice(0, 5).map(a =>
        `<div class="card">
          <h3>${escapeHtml(a.title)}</h3>
          <p class="meta">${escapeHtml(a.author_name)} · ${formatDate(a.created_at)}</p>
          <p>${escapeHtml(a.content.substring(0, 150))}${a.content.length > 150 ? '…' : ''}</p>
        </div>`
      )).join('') || '<div class="empty-state">No announcements yet.</div>';
    } catch (e) {
      document.getElementById('dashboardAnnouncements').innerHTML = '<div class="empty-state">Could not load announcements.</div>';
    }
  }

  // ---------- Grievances ----------
  async function loadGrievances() {
    try {
      const list = await api('/api/grievances');
      const el = document.getElementById('grievancesList');
      const canUpdate = ['Authority', 'Admin'].includes(user.role);
      el.innerHTML = list.map(g =>
        `<div class="card" data-id="${g.id}">
          <h3>${escapeHtml(g.title)}</h3>
          <p class="meta">${escapeHtml(g.author_name)} · ${formatDate(g.created_at)} ${g.category ? '· ' + escapeHtml(g.category) : ''}</p>
          <p>${escapeHtml(g.description)}</p>
          <span class="status-badge status-${g.status}">${g.status}</span>
          ${g.response ? `<p style="margin-top:0.5rem; font-size:0.9rem; color: var(--text-muted);"><strong>Response:</strong> ${escapeHtml(g.response)}</p>` : ''}
          ${canUpdate ? `<div style="margin-top:0.5rem;"><button type="button" class="btn btn-secondary btn-sm btn-update-grievance" data-id="${g.id}">Update status</button></div>` : ''}
        </div>`
      ).join('') || '<div class="empty-state">No grievances. Submit one to get started.</div>';
      el.querySelectorAll('.btn-update-grievance').forEach(btn => {
        btn.addEventListener('click', () => openUpdateGrievanceModal(btn.getAttribute('data-id')));
      });
    } catch (e) {
      document.getElementById('grievancesList').innerHTML = '<div class="empty-state">Failed to load grievances.</div>';
    }
  }

  document.getElementById('btnNewGrievance').addEventListener('click', () => {
    openModal(`
      <h2>Submit Grievance</h2>
      <form id="formGrievance">
        <div class="form-group"><label>Title</label><input type="text" name="title" required></div>
        <div class="form-group"><label>Category</label><input type="text" name="category" placeholder="e.g. Infrastructure"></div>
        <div class="form-group"><label>Description</label><textarea name="description" required></textarea></div>
        <div class="modal-actions">
          <button type="submit" class="btn btn-primary">Submit</button>
          <button type="button" class="btn btn-secondary" onclick="document.getElementById('modalOverlay').classList.add('hidden')">Cancel</button>
        </div>
      </form>
    `);
    document.getElementById('formGrievance').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target;
      try {
        await api('/api/grievances', {
          method: 'POST',
          body: JSON.stringify({ title: f.title.value, category: f.category.value || null, description: f.description.value })
        });
        closeModal();
        loadGrievances();
      } catch (err) {
        alert(err.message);
      }
    });
  });

  function openUpdateGrievanceModal(id) {
    openModal(`
      <h2>Update Grievance Status</h2>
      <form id="formUpdateGrievance">
        <input type="hidden" name="id" value="${id}">
        <div class="form-group">
          <label>Status</label>
          <select name="status" class="">
            <option value="Submitted">Submitted</option>
            <option value="Under Review">Under Review</option>
            <option value="In Progress">In Progress</option>
            <option value="Resolved">Resolved</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>
        <div class="form-group"><label>Response (optional)</label><textarea name="response"></textarea></div>
        <div class="modal-actions">
          <button type="submit" class="btn btn-primary">Update</button>
          <button type="button" class="btn btn-secondary" id="btnCloseModal">Cancel</button>
        </div>
      </form>
    `);
    document.getElementById('btnCloseModal').onclick = closeModal;
    document.getElementById('formUpdateGrievance').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target;
      try {
        await api('/api/grievances/' + f.id.value + '/status', {
          method: 'PATCH',
          body: JSON.stringify({ status: f.status.value, response: f.response.value || null })
        });
        closeModal();
        loadGrievances();
      } catch (err) {
        alert(err.message);
      }
    });
  }

  // ---------- Academics ----------
  async function loadEnrollments() {
    document.getElementById('academicsContent').innerHTML = '<p>Loading…</p>';
    try {
      const list = await api('/api/academics/enrollments');
      const el = document.getElementById('academicsContent');
      el.innerHTML = list.map(e =>
        `<div class="card"><h3>${escapeHtml(e.title)} (${escapeHtml(e.code)})</h3><p class="meta">${e.credits} credits · ${escapeHtml(e.faculty_name || '—')}</p></div>`
      ).join('') || '<div class="empty-state">You are not enrolled in any course. Use All Courses to enroll.</div>';
    } catch (e) {
      document.getElementById('academicsContent').innerHTML = '<div class="empty-state">Failed to load.</div>';
    }
  }

  document.getElementById('btnMyEnrollments').addEventListener('click', () => loadEnrollments());
  let coursesListCache = [];
  document.getElementById('btnAllCourses').addEventListener('click', async () => {
    try {
      const list = await api('/api/academics/courses');
      coursesListCache = list;
      const canEdit = user && ['Faculty', 'Admin'].includes(user.role);
      const el = document.getElementById('academicsContent');
      el.innerHTML = list.map(c =>
        `<div class="card">
          <h3>${escapeHtml(c.title)} (${escapeHtml(c.code)})</h3>
          <p class="meta">${c.credits} credits · ${escapeHtml(c.department || '')} · ${escapeHtml(c.faculty_name || '—')}</p>
          <p>${escapeHtml((c.description || '').substring(0, 120))}${(c.description || '').length > 120 ? '…' : ''}</p>
          <div style="display:flex; gap:0.5rem; flex-wrap:wrap; margin-top:0.5rem;">
            <button type="button" class="btn btn-primary btn-sm btn-enroll" data-id="${c.id}">Enroll</button>
            ${canEdit ? `<button type="button" class="btn btn-secondary btn-sm btn-edit-course" data-id="${c.id}">Edit</button>` : ''}
          </div>
        </div>`
      ).join('');
      el.querySelectorAll('.btn-enroll').forEach(btn => {
        btn.addEventListener('click', async () => {
          try {
            await api('/api/academics/enrollments', { method: 'POST', body: JSON.stringify({ course_id: +btn.getAttribute('data-id') }) });
            loadEnrollments();
          } catch (err) {
            alert(err.message);
          }
        });
      });
      el.querySelectorAll('.btn-edit-course').forEach(btn => {
        btn.addEventListener('click', () => {
          const c = coursesListCache.find(x => x.id == btn.getAttribute('data-id'));
          if (c) openEditCourseModal(c);
        });
      });
    } catch (e) {
      document.getElementById('academicsContent').innerHTML = '<div class="empty-state">Failed to load courses.</div>';
    }
  });

  function openEditCourseModal(c) {
    openModal(`
      <h2>Edit Course</h2>
      <form id="formEditCourse">
        <input type="hidden" name="id" value="${c.id}">
        <div class="form-group"><label>Title</label><input type="text" name="title" value="${escapeHtml(c.title)}" required></div>
        <div class="form-group"><label>Code</label><input type="text" name="code" value="${escapeHtml(c.code)}" required></div>
        <div class="form-group"><label>Department</label><input type="text" name="department" value="${escapeHtml(c.department || '')}"></div>
        <div class="form-group"><label>Credits</label><input type="number" name="credits" value="${c.credits}"></div>
        <div class="form-group"><label>Description</label><textarea name="description">${escapeHtml(c.description || '')}</textarea></div>
        <div class="modal-actions">
          <button type="submit" class="btn btn-primary">Save</button>
          <button type="button" class="btn btn-secondary" id="btnCloseModal">Cancel</button>
        </div>
      </form>
    `);
    document.getElementById('btnCloseModal').onclick = closeModal;
    document.getElementById('formEditCourse').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target;
      try {
        await api('/api/academics/courses/' + f.id.value, {
          method: 'PATCH',
          body: JSON.stringify({
            title: f.title.value,
            code: f.code.value,
            department: f.department.value || null,
            credits: parseInt(f.credits.value, 10) || 0,
            description: f.description.value || null
          })
        });
        closeModal();
        document.getElementById('btnAllCourses').click();
      } catch (err) {
        alert(err.message);
      }
    });
  }

  let resourcesListCache = [];
  document.getElementById('btnResources').addEventListener('click', async () => {
    try {
      const list = await api('/api/academics/resources');
      resourcesListCache = list;
      const canEdit = user && ['Faculty', 'Admin'].includes(user.role);
      const el = document.getElementById('academicsContent');
      el.innerHTML = list.map(r =>
        `<div class="card">
          <h3>${escapeHtml(r.title)}</h3>
          <p class="meta">${r.type} · ${escapeHtml(r.course_title || 'General')} · ${escapeHtml(r.uploaded_by_name || '')}</p>
          ${r.url_or_path ? `<a href="${escapeHtml(r.url_or_path)}" target="_blank" rel="noopener">Open link</a>` : ''}
          ${canEdit ? `<div style="margin-top:0.5rem;"><button type="button" class="btn btn-secondary btn-sm btn-edit-resource" data-id="${r.id}">Edit</button></div>` : ''}
        </div>`
      ).join('') || '<div class="empty-state">No resources yet.</div>';
      el.querySelectorAll('.btn-edit-resource').forEach(btn => {
        btn.addEventListener('click', () => {
          const r = resourcesListCache.find(x => x.id == btn.getAttribute('data-id'));
          if (r) openEditResourceModal(r);
        });
      });
    } catch (e) {
      document.getElementById('academicsContent').innerHTML = '<div class="empty-state">Failed to load.</div>';
    }
  });

  function openEditResourceModal(r) {
    openModal(`
      <h2>Edit Resource</h2>
      <form id="formEditResource">
        <input type="hidden" name="id" value="${r.id}">
        <div class="form-group"><label>Title</label><input type="text" name="title" value="${escapeHtml(r.title)}" required></div>
        <div class="form-group"><label>Type</label><select name="type">
          <option value="Notes" ${r.type === 'Notes' ? 'selected' : ''}>Notes</option>
          <option value="Video" ${r.type === 'Video' ? 'selected' : ''}>Video</option>
          <option value="Assignment" ${r.type === 'Assignment' ? 'selected' : ''}>Assignment</option>
          <option value="Syllabus" ${r.type === 'Syllabus' ? 'selected' : ''}>Syllabus</option>
          <option value="Other" ${r.type === 'Other' ? 'selected' : ''}>Other</option>
        </select></div>
        <div class="form-group"><label>Link / URL</label><input type="text" name="url_or_path" value="${escapeHtml(r.url_or_path || '')}" placeholder="https://..."></div>
        <div class="modal-actions">
          <button type="submit" class="btn btn-primary">Save</button>
          <button type="button" class="btn btn-secondary" id="btnCloseModal">Cancel</button>
        </div>
      </form>
    `);
    document.getElementById('btnCloseModal').onclick = closeModal;
    document.getElementById('formEditResource').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target;
      try {
        await api('/api/academics/resources/' + f.id.value, {
          method: 'PATCH',
          body: JSON.stringify({
            title: f.title.value,
            type: f.type.value,
            url_or_path: f.url_or_path.value || null
          })
        });
        closeModal();
        document.getElementById('btnResources').click();
      } catch (err) {
        alert(err.message);
      }
    });
  }

  document.getElementById('btnAddCourse').addEventListener('click', () => {
    openModal(`
      <h2>Add Course</h2>
      <form id="formCourse">
        <div class="form-group"><label>Title</label><input type="text" name="title" required></div>
        <div class="form-group"><label>Code</label><input type="text" name="code" required placeholder="e.g. CS101"></div>
        <div class="form-group"><label>Department</label><input type="text" name="department"></div>
        <div class="form-group"><label>Credits</label><input type="number" name="credits" value="0"></div>
        <div class="form-group"><label>Description</label><textarea name="description"></textarea></div>
        <div class="modal-actions">
          <button type="submit" class="btn btn-primary">Add</button>
          <button type="button" class="btn btn-secondary" id="btnCloseModal">Cancel</button>
        </div>
      </form>
    `);
    document.getElementById('btnCloseModal').onclick = closeModal;
    document.getElementById('formCourse').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target;
      try {
        await api('/api/academics/courses', {
          method: 'POST',
          body: JSON.stringify({
            title: f.title.value,
            code: f.code.value,
            department: f.department.value || null,
            credits: parseInt(f.credits.value, 10) || 0,
            description: f.description.value || null
          })
        });
        closeModal();
        if (document.querySelector('[data-page="academics"]').classList.contains('active') || !document.querySelector('.nav-tabs a.active')?.getAttribute('data-page')) {
          document.getElementById('btnAllCourses').click();
        }
      } catch (err) {
        alert(err.message);
      }
    });
  });

  document.getElementById('btnAddResource').addEventListener('click', () => {
    openModal(`
      <h2>Add Resource</h2>
      <form id="formResource">
        <div class="form-group"><label>Title</label><input type="text" name="title" required></div>
        <div class="form-group"><label>Type</label><select name="type"><option value="Notes">Notes</option><option value="Video">Video</option><option value="Assignment">Assignment</option><option value="Syllabus">Syllabus</option><option value="Other">Other</option></select></div>
        <div class="form-group"><label>Link / URL</label><input type="text" name="url_or_path" placeholder="https://..."></div>
        <div class="modal-actions">
          <button type="submit" class="btn btn-primary">Add</button>
          <button type="button" class="btn btn-secondary" id="btnCloseModal">Cancel</button>
        </div>
      </form>
    `);
    document.getElementById('btnCloseModal').onclick = closeModal;
    document.getElementById('formResource').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target;
      try {
        await api('/api/academics/resources', {
          method: 'POST',
          body: JSON.stringify({ title: f.title.value, type: f.type.value, url_or_path: f.url_or_path.value || null })
        });
        closeModal();
        document.getElementById('btnResources').click();
      } catch (err) {
        alert(err.message);
      }
    });
  });

  // ---------- Opportunities ----------
  let opportunityFilter = '';
  let opportunitiesListCache = [];
  async function loadOpportunities() {
    try {
      const path = opportunityFilter ? '/api/opportunities?type=' + encodeURIComponent(opportunityFilter) : '/api/opportunities';
      const list = await api(path);
      opportunitiesListCache = list;
      const canEdit = user && ['Faculty', 'Authority', 'Admin'].includes(user.role);
      const el = document.getElementById('opportunitiesList');
      el.innerHTML = list.map(o =>
        `<div class="card">
          <h3>${escapeHtml(o.title)}</h3>
          <p class="meta"><span class="status-badge">${o.type}</span> · ${escapeHtml(o.company_or_lab || '—')} · ${o.deadline ? formatDate(o.deadline) : 'No deadline'}</p>
          <p>${escapeHtml((o.description || '').substring(0, 120))}${(o.description || '').length > 120 ? '…' : ''}</p>
          <p class="meta">Posted by ${escapeHtml(o.posted_by_name || '')}</p>
          ${canEdit ? `<div style="margin-top:0.5rem;"><button type="button" class="btn btn-secondary btn-sm btn-edit-opportunity" data-id="${o.id}">Edit</button></div>` : ''}
        </div>`
      ).join('') || '<div class="empty-state">No opportunities at the moment.</div>';
      el.querySelectorAll('.btn-edit-opportunity').forEach(btn => {
        btn.addEventListener('click', () => {
          const o = opportunitiesListCache.find(x => x.id == btn.getAttribute('data-id'));
          if (o) openEditOpportunityModal(o);
        });
      });
    } catch (e) {
      document.getElementById('opportunitiesList').innerHTML = '<div class="empty-state">Failed to load.</div>';
    }
  }

  function openEditOpportunityModal(o) {
    const deadlineVal = o.deadline ? o.deadline.toString().slice(0, 10) : '';
    openModal(`
      <h2>Edit Opportunity</h2>
      <form id="formEditOpportunity">
        <input type="hidden" name="id" value="${o.id}">
        <div class="form-group"><label>Title</label><input type="text" name="title" value="${escapeHtml(o.title)}" required></div>
        <div class="form-group"><label>Type</label><select name="type">
          <option value="Internship" ${o.type === 'Internship' ? 'selected' : ''}>Internship</option>
          <option value="Research" ${o.type === 'Research' ? 'selected' : ''}>Research</option>
          <option value="Project" ${o.type === 'Project' ? 'selected' : ''}>Project</option>
        </select></div>
        <div class="form-group"><label>Company / Lab</label><input type="text" name="company_or_lab" value="${escapeHtml(o.company_or_lab || '')}"></div>
        <div class="form-group"><label>Deadline (YYYY-MM-DD)</label><input type="date" name="deadline" value="${deadlineVal}"></div>
        <div class="form-group"><label>Description</label><textarea name="description">${escapeHtml(o.description || '')}</textarea></div>
        <div class="form-group"><label>Requirements</label><textarea name="requirements">${escapeHtml(o.requirements || '')}</textarea></div>
        <div class="modal-actions">
          <button type="submit" class="btn btn-primary">Save</button>
          <button type="button" class="btn btn-secondary" id="btnCloseModal">Cancel</button>
        </div>
      </form>
    `);
    document.getElementById('btnCloseModal').onclick = closeModal;
    document.getElementById('formEditOpportunity').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target;
      try {
        await api('/api/opportunities/' + f.id.value, {
          method: 'PATCH',
          body: JSON.stringify({
            title: f.title.value,
            type: f.type.value,
            company_or_lab: f.company_or_lab.value || null,
            deadline: f.deadline.value || null,
            description: f.description.value || null,
            requirements: f.requirements.value || null
          })
        });
        closeModal();
        loadOpportunities();
      } catch (err) {
        alert(err.message);
      }
    });
  }

  document.querySelectorAll('#page-opportunities button[data-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      opportunityFilter = btn.getAttribute('data-filter');
      document.querySelectorAll('#page-opportunities button[data-filter]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      loadOpportunities();
    });
  });

  document.getElementById('btnNewOpportunity').addEventListener('click', () => {
    openModal(`
      <h2>Post Opportunity</h2>
      <form id="formOpportunity">
        <div class="form-group"><label>Title</label><input type="text" name="title" required></div>
        <div class="form-group"><label>Type</label><select name="type"><option value="Internship">Internship</option><option value="Research">Research</option><option value="Project">Project</option></select></div>
        <div class="form-group"><label>Company / Lab</label><input type="text" name="company_or_lab"></div>
        <div class="form-group"><label>Deadline (YYYY-MM-DD)</label><input type="date" name="deadline"></div>
        <div class="form-group"><label>Description</label><textarea name="description"></textarea></div>
        <div class="form-group"><label>Requirements</label><textarea name="requirements"></textarea></div>
        <div class="modal-actions">
          <button type="submit" class="btn btn-primary">Post</button>
          <button type="button" class="btn btn-secondary" id="btnCloseModal">Cancel</button>
        </div>
      </form>
    `);
    document.getElementById('btnCloseModal').onclick = closeModal;
    document.getElementById('formOpportunity').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target;
      try {
        await api('/api/opportunities', {
          method: 'POST',
          body: JSON.stringify({
            title: f.title.value,
            type: f.type.value,
            company_or_lab: f.company_or_lab.value || null,
            deadline: f.deadline.value || null,
            description: f.description.value || null,
            requirements: f.requirements.value || null
          })
        });
        closeModal();
        loadOpportunities();
      } catch (err) {
        alert(err.message);
      }
    });
  });

  // ---------- Announcements ----------
  let announcementsListCache = [];
  async function loadAnnouncements() {
    try {
      const list = await api('/api/announcements');
      announcementsListCache = list;
      const canEdit = user && ['Faculty', 'Authority', 'Admin'].includes(user.role);
      const el = document.getElementById('announcementsList');
      el.innerHTML = list.map(a =>
        `<div class="card">
          <h3>${escapeHtml(a.title)}</h3>
          <p class="meta">${escapeHtml(a.author_name)} · ${formatDate(a.created_at)}</p>
          <p>${escapeHtml(a.content)}</p>
          ${canEdit ? `<div style="margin-top:0.5rem;"><button type="button" class="btn btn-secondary btn-sm btn-edit-announcement" data-id="${a.id}">Edit</button></div>` : ''}
        </div>`
      ).join('') || '<div class="empty-state">No announcements yet.</div>';
      el.querySelectorAll('.btn-edit-announcement').forEach(btn => {
        btn.addEventListener('click', () => {
          const a = announcementsListCache.find(x => x.id == btn.getAttribute('data-id'));
          if (a) openEditAnnouncementModal(a);
        });
      });
    } catch (e) {
      document.getElementById('announcementsList').innerHTML = '<div class="empty-state">Failed to load.</div>';
    }
  }

  function openEditAnnouncementModal(a) {
    openModal(`
      <h2>Edit Announcement</h2>
      <form id="formEditAnnouncement">
        <input type="hidden" name="id" value="${a.id}">
        <div class="form-group"><label>Title</label><input type="text" name="title" value="${escapeHtml(a.title)}" required></div>
        <div class="form-group"><label>Content</label><textarea name="content" required>${escapeHtml(a.content)}</textarea></div>
        <div class="modal-actions">
          <button type="submit" class="btn btn-primary">Save</button>
          <button type="button" class="btn btn-secondary" id="btnCloseModal">Cancel</button>
        </div>
      </form>
    `);
    document.getElementById('btnCloseModal').onclick = closeModal;
    document.getElementById('formEditAnnouncement').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target;
      try {
        await api('/api/announcements/' + f.id.value, {
          method: 'PATCH',
          body: JSON.stringify({ title: f.title.value, content: f.content.value })
        });
        closeModal();
        loadAnnouncements();
        loadDashboard();
      } catch (err) {
        alert(err.message);
      }
    });
  }

  document.getElementById('btnNewAnnouncement').addEventListener('click', () => {
    openModal(`
      <h2>New Announcement</h2>
      <form id="formAnnouncement">
        <div class="form-group"><label>Title</label><input type="text" name="title" required></div>
        <div class="form-group"><label>Content</label><textarea name="content" required></textarea></div>
        <div class="modal-actions">
          <button type="submit" class="btn btn-primary">Publish</button>
          <button type="button" class="btn btn-secondary" id="btnCloseModal">Cancel</button>
        </div>
      </form>
    `);
    document.getElementById('btnCloseModal').onclick = closeModal;
    document.getElementById('formAnnouncement').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target;
      try {
        await api('/api/announcements', {
          method: 'POST',
          body: JSON.stringify({ title: f.title.value, content: f.content.value })
        });
        closeModal();
        loadAnnouncements();
        loadDashboard();
      } catch (err) {
        alert(err.message);
      }
    });
  });

  document.getElementById('btnLogout').addEventListener('click', () => {
    clearToken();
    window.location.href = 'index.html';
  });

  // ---------- Realtime ----------
  function setupRealtime() {
    socket.on('grievance:new', () => { if (document.getElementById('page-grievances') && !document.getElementById('page-grievances').classList.contains('hidden')) loadGrievances(); });
    socket.on('grievance:updated', () => { if (document.getElementById('page-grievances') && !document.getElementById('page-grievances').classList.contains('hidden')) loadGrievances(); });
    socket.on('opportunity:new', () => { if (document.getElementById('page-opportunities') && !document.getElementById('page-opportunities').classList.contains('hidden')) loadOpportunities(); });
    socket.on('opportunity:updated', () => { if (document.getElementById('page-opportunities') && !document.getElementById('page-opportunities').classList.contains('hidden')) loadOpportunities(); });
    socket.on('announcement:new', () => { loadDashboard(); if (document.getElementById('page-announcements') && !document.getElementById('page-announcements').classList.contains('hidden')) loadAnnouncements(); });
    socket.on('announcement:updated', () => { loadDashboard(); if (document.getElementById('page-announcements') && !document.getElementById('page-announcements').classList.contains('hidden')) loadAnnouncements(); });
    socket.on('course:new', () => { if (document.getElementById('academicsContent').innerHTML && document.querySelector('.btn-enroll')) document.getElementById('btnAllCourses').click(); });
    socket.on('course:updated', () => { if (document.getElementById('academicsContent').innerHTML && document.querySelector('.btn-enroll')) document.getElementById('btnAllCourses').click(); });
    socket.on('resource:new', () => { if (document.getElementById('btnResources') && document.querySelector('#academicsContent .card')) document.getElementById('btnResources').click(); });
    socket.on('resource:updated', () => { if (document.getElementById('btnResources') && document.querySelector('#academicsContent .card')) document.getElementById('btnResources').click(); });
  }

  function setupHandlers() {}

  function escapeHtml(s) {
    if (!s) return '';
    const div = document.createElement('div');
    div.textContent = s;
    return div.innerHTML;
  }
  function formatDate(d) {
    if (!d) return '—';
    const dt = new Date(d);
    return isNaN(dt) ? d : dt.toLocaleDateString() + ' ' + dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }

  init();
})();
