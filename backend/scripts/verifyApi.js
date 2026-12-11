/**
 * End-to-end API & RAG integration verification script.
 * Tests auth, RBAC, ticket lifecycle, assignment, status tracking, search/filter,
 * dashboard stats, knowledge upload (TXT), RAG retrieval & AI chat, and notifications.
 */
const fs = require('fs');
const path = require('path');
const http = require('http');
const axios = require('axios');
const connectDB = require('../config/db');
const createApp = require('../app');

const runTests = async () => {
  const testDbUri =
    process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/it_helpdesk_assistant_test';
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_for_verification_12345';
  process.env.AI_PROVIDER = 'demo';
  process.env.EMBEDDING_PROVIDER = 'demo';
  process.env.VECTOR_DB = 'mongodb';

  const conn = await connectDB(testDbUri);
  await conn.connection.dropDatabase();

  const app = createApp();
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  const client = axios.create({ baseURL: baseUrl, validateStatus: () => true });
  const assert = (cond, msg) => {
    if (!cond) throw new Error(`Assertion failed: ${msg}`);
  };

  try {
    console.log('1. Testing Health endpoint...');
    const health = await client.get('/health');
    assert(health.status === 200 && health.data.status === 'ok', 'Health check failed');

    console.log('2. Testing Employee Registration & Login...');
    const regEmp = await client.post('/auth/register', {
      name: 'Test Employee',
      email: 'emp@test.local',
      password: 'Password123!',
      department: 'Finance',
    });
    assert(regEmp.status === 201 && regEmp.data.token, 'Employee registration failed');
    const empToken = regEmp.data.token;

    const loginEmp = await client.post('/auth/login', {
      email: 'emp@test.local',
      password: 'Password123!',
    });
    assert(loginEmp.status === 200 && loginEmp.data.token, 'Employee login failed');

    const profileRes = await client.get('/auth/profile', {
      headers: { Authorization: `Bearer ${empToken}` },
    });
    assert(profileRes.status === 200 && profileRes.data.user.role === 'employee', 'Profile check failed');

    console.log('3. Promoting an Admin user & creating Staff via POST /api/staff...');
    const User = require('../models/User');
    await User.create({
      name: 'Test Admin',
      email: 'admin@test.local',
      password: 'Password123!',
      role: 'admin',
      department: 'IT',
    });
    const loginAdmin = await client.post('/auth/login', {
      email: 'admin@test.local',
      password: 'Password123!',
    });
    const adminToken = loginAdmin.data.token;

    const addStaff = await client.post(
      '/staff',
      {
        name: 'Test Staff',
        email: 'staff@test.local',
        password: 'Password123!',
        department: 'Network',
      },
      { headers: { Authorization: `Bearer ${adminToken}` } }
    );
    assert(addStaff.status === 201 && addStaff.data.staff.role === 'staff', 'Add staff failed');
    const staffId = addStaff.data.staff._id;

    const loginStaff = await client.post('/auth/login', {
      email: 'staff@test.local',
      password: 'Password123!',
    });
    const staffToken = loginStaff.data.token;

    console.log('4. Testing RBAC enforcement (employee cannot access /api/staff)...');
    const forbiddenStaff = await client.get('/staff', {
      headers: { Authorization: `Bearer ${empToken}` },
    });
    assert(forbiddenStaff.status === 403, 'Employee should receive 403 on /api/staff');

    console.log('5. Testing Ticket Creation, Assignment, Status Update, and Search...');
    const createTicket = await client.post(
      '/tickets',
      {
        title: 'Laptop cannot connect to Corp Wi-Fi',
        description: 'Getting authentication error on Corp-WiFi after password change.',
        category: 'Network & Wi-Fi',
        priority: 'High',
        employeeDetails: { department: 'Finance', location: 'Floor 2' },
      },
      { headers: { Authorization: `Bearer ${empToken}` } }
    );
    assert(createTicket.status === 201 && createTicket.data.ticket.ticketId, 'Ticket creation failed');
    const ticketObjectId = createTicket.data.ticket._id;

    const assignRes = await client.put(
      `/tickets/${ticketObjectId}/assign`,
      { staffId },
      { headers: { Authorization: `Bearer ${adminToken}` } }
    );
    assert(assignRes.status === 200 && assignRes.data.ticket.status === 'Assigned', 'Ticket assignment failed');

    const statusRes = await client.put(
      `/tickets/${ticketObjectId}/status`,
      { status: 'Resolved', note: 'Cleared cached Wi-Fi profile and reconnected.' },
      { headers: { Authorization: `Bearer ${staffToken}` } }
    );
    assert(
      statusRes.status === 200 &&
        statusRes.data.ticket.status === 'Resolved' &&
        statusRes.data.ticket.resolution.notes.includes('Cleared cached Wi-Fi'),
      'Ticket status update failed'
    );

    const searchRes = await client.get('/tickets?search=Corp&status=Resolved&priority=High', {
      headers: { Authorization: `Bearer ${empToken}` },
    });
    assert(searchRes.status === 200 && searchRes.data.tickets.length === 1, 'Ticket search/filter failed');

    console.log('6. Testing Dashboard Statistics & Notifications...');
    const statsRes = await client.get('/dashboard/stats', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert(
      statsRes.status === 200 && statsRes.data.summary.total === 1 && statsRes.data.summary.resolved === 1,
      'Dashboard stats failed'
    );

    const notifRes = await client.get('/notifications', {
      headers: { Authorization: `Bearer ${empToken}` },
    });
    assert(notifRes.status === 200 && notifRes.data.notifications.length >= 2, 'Notifications check failed');

    console.log('7. Testing Knowledge Document Upload, RAG Retrieval & AI Chat...');
    const tmpGuidePath = path.join(__dirname, 'tmp-wifi-guide.txt');
    fs.writeFileSync(
      tmpGuidePath,
      'Wi-Fi Troubleshooting Guide: Forget Corp-WiFi, turn off Airplane Mode, run ipconfig /flushdns, and reconnect with your updated password.',
      'utf8'
    );

    const FormDataNode = global.FormData;
    const form = new FormDataNode();
    const blob = new Blob([fs.readFileSync(tmpGuidePath)], { type: 'text/plain' });
    form.append('document', blob, 'tmp-wifi-guide.txt');
    form.append('documentName', 'Corporate Wi-Fi Guide');

    const uploadResp = await fetch(`${baseUrl}/knowledge/upload`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: form,
    });
    const uploadJson = await uploadResp.json();
    fs.unlinkSync(tmpGuidePath);
    assert(uploadResp.status === 201 && uploadJson.document.chunkCount >= 1, 'Knowledge upload failed');

    const chatRes = await client.post(
      '/ai/chat',
      { message: 'My laptop is not connecting to Wi-Fi.' },
      { headers: { Authorization: `Bearer ${empToken}` } }
    );
    assert(
      chatRes.status === 200 &&
        chatRes.data.hasRelevantDocs === true &&
        chatRes.data.sources.length >= 1 &&
        chatRes.data.sources[0].documentName === 'Corporate Wi-Fi Guide' &&
        chatRes.data.isDemoMode === true,
      'RAG AI chat failed'
    );

    const noMatchRes = await client.post(
      '/ai/troubleshoot',
      { problem: 'Quantum flux capacitor overheating in cafeteria espresso machine' },
      { headers: { Authorization: `Bearer ${empToken}` } }
    );
    assert(
      noMatchRes.status === 200 && noMatchRes.data.hasRelevantDocs === false,
      'RAG should report no relevant docs for unrelated query'
    );

    const delDoc = await client.delete(`/knowledge/${uploadJson.document._id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert(delDoc.status === 200, 'Knowledge document deletion failed');

    console.log('ALL API & RAG VERIFICATION CHECKS PASSED!');
  } finally {
    await conn.connection.dropDatabase();
    await conn.disconnect();
    server.close();
  }
};

runTests().catch((err) => {
  console.error('VERIFICATION FAILED:', err);
  process.exit(1);
});
