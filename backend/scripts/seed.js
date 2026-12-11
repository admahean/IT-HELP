const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const connectDB = require('../config/db');
const User = require('../models/User');
const Ticket = require('../models/Ticket');
const TicketActivity = require('../models/TicketActivity');
const Notification = require('../models/Notification');
const KnowledgeDocument = require('../models/KnowledgeDocument');
const KnowledgeChunk = require('../models/KnowledgeChunk');
const { chunkText } = require('../utils/textProcessor');
const { upsertDocumentChunks } = require('../services/vectorService');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const SAMPLE_GUIDES = [
  {
    filename: 'wifi-connectivity-troubleshooting.txt',
    documentName: 'Wi-Fi & Network Connectivity Troubleshooting Guide',
    content: `IT HELPDESK GUIDE: LAPTOP NOT CONNECTING TO WI-FI

1. Verify Airplane Mode and Wi-Fi Toggle
- Ensure Airplane Mode is turned OFF in Windows Settings > Network & internet (or macOS Control Center).
- Confirm the Wi-Fi adapter is enabled. On laptops with a physical wireless switch or Fn key (e.g. Fn + F2/F12), make sure wireless radio is turned ON.

2. Forget and Reconnect to Corporate SSID
- Open Wi-Fi settings, right-click the corporate network (e.g. Corp-WiFi), and select "Forget".
- Reconnect and re-enter your current domain credentials. If you recently changed your Windows password, forgetting and reconnecting updates cached credentials.

3. Flush DNS and Renew IP Address
- Open Command Prompt as Administrator and run:
  ipconfig /release
  ipconfig /renew
  ipconfig /flushdns
- Restart the network adapter or reboot the laptop.

4. Run Windows Network Troubleshooter & Driver Reset
- Go to Settings > System > Troubleshoot > Other troubleshooters > Network Adapter.
- In Device Manager > Network adapters, check for yellow warning icons on the Wireless LAN adapter. Disable and re-enable the adapter if needed.

5. Escalation Criteria
- If other devices also cannot connect in the same office zone, escalate to IT Network Support with your MAC address, IP output, and office floor/room.`,
  },
  {
    filename: 'slow-system-performance-guide.txt',
    documentName: 'Slow System Performance Troubleshooting Guide',
    content: `IT HELPDESK GUIDE: SYSTEM RUNNING SLOWLY

1. Check CPU, Memory, and Disk Usage
- Press Ctrl + Shift + Esc to open Task Manager.
- Review the Processes tab sorted by CPU, Memory, and Disk. Identify any background updater, browser tab, or stuck application consuming over 80% resources.

2. Restart Pending Updates and Clear Temporary Files
- Check Windows Update or macOS Software Update for pending restarts that throttle system performance.
- Run Disk Cleanup (cleanmgr) or Storage Sense to remove temporary files, and verify at least 15% of the primary SSD/drive remains free.

3. Disable Unnecessary Startup Programs
- In Task Manager > Startup apps, disable non-essential applications set to launch automatically at login.

4. Check Antivirus Scans and Browser Extensions
- Confirm a full endpoint security scan is not actively running in the background.
- Close unused browser tabs and disable heavy or unapproved browser extensions.

5. Escalation Criteria
- If disk usage stays pinned at 100%, fan noise is abnormally loud, or RAM exceeds 90% with minimal apps open, open a Hardware/Performance support ticket for RAM or SSD diagnostics.`,
  },
  {
    filename: 'printer-not-responding-guide.txt',
    documentName: 'Printer Not Responding Troubleshooting Guide',
    content: `IT HELPDESK GUIDE: PRINTER NOT RESPONDING OR OFFLINE

1. Check Power, Paper, and Network Status
- Confirm the printer is powered on, displays no blinking error/jam light, and has paper in the active tray.
- Ensure your laptop is connected to the corporate Wi-Fi or LAN (not a guest network or personal hotspot), as printers are only reachable on internal subnets.

2. Restart the Print Spooler Service (Windows)
- Press Win + R, type services.msc, and press Enter.
- Locate "Print Spooler", right-click it, and select "Restart".

3. Clear Stuck Print Jobs
- Open Settings > Bluetooth & devices > Printers & scanners, select your printer, and open the print queue.
- Cancel all stuck documents in the queue, then send a single test page.

4. Check "Use Printer Offline" Setting
- In the print queue window, click the Printer menu and ensure "Use Printer Offline" and "Pause Printing" are unchecked.

5. Re-add Network Printer or Escalate
- If the issue persists, remove the printer and re-add it via the IT Print Server address, or create a support ticket noting the printer asset tag and floor location.`,
  },
  {
    filename: 'login-access-lockout-guide.txt',
    documentName: 'Login Issues & Account Lockout Troubleshooting Guide',
    content: `IT HELPDESK GUIDE: CANNOT LOG IN TO SYSTEM OR ACCOUNT LOCKED

1. Verify Keyboard Layout and Caps Lock
- Check that Caps Lock is off and Num Lock is set appropriately before typing your password.
- Confirm the keyboard input language on the sign-in screen matches your expected layout (e.g. US English).

2. Check Recent Password Changes and Cached Credentials
- If you changed your SSO/domain password recently, connect to the corporate VPN or office network so your laptop can sync the new password, or try logging in with your previous password once while offline before locking/unlocking on VPN.

3. Account Lockout After Failed Attempts
- Repeated failed login attempts trigger a temporary 15-minute lockout policy. Wait 15 minutes before retrying, or contact IT Support to unlock the directory account immediately.

4. Multi-Factor Authentication (MFA) Prompt Issues
- Ensure your mobile authenticator app has network connectivity and accurate automatic time sync enabled.

5. Escalation Criteria
- If you see "The trust relationship between this workstation and the primary domain failed" or repeated MFA failures, submit a high-priority Access & Login ticket.`,
  },
  {
    filename: 'blue-screen-bsod-guide.txt',
    documentName: 'Blue Screen Error (BSOD) Troubleshooting Guide',
    content: `IT HELPDESK GUIDE: BLUE SCREEN OF DEATH (BSOD) ERROR

1. Record the Stop Code and Recent Changes
- Write down or photograph the Stop Code shown on the blue screen (e.g., CRITICAL_PROCESS_DIED, DRIVER_IRQL_NOT_LESS_OR_EQUAL, MEMORY_MANAGEMENT).
- Note any new USB peripherals, dock firmware, or software/driver updates installed right before the crash.

2. Disconnect Non-Essential Peripherals and Reboot
- Unplug external USB drives, docking stations, and secondary monitors, then power cycle the laptop cleanly.

3. Boot into Safe Mode if Crashes Repeat
- Hold Shift while clicking Restart (or interrupt boot 3 times to enter Windows Recovery Environment).
- Navigate to Troubleshoot > Advanced options > Startup Settings > Restart > press 4 or F4 for Safe Mode.

4. Check Windows Updates and Roll Back Faulty Drivers
- Once booted, run Windows Update and check Device Manager for recently updated display, network, or storage drivers; roll back any driver updated immediately before the BSOD started.
- Run Command Prompt as Administrator and execute: sfc /scannow

5. Escalation Criteria
- Repeated BSOD errors indicate potential hardware, RAM, SSD, or kernel driver failure. Create a High/Critical Hardware ticket with the Stop Code and crash timestamp so IT staff can analyze C:\\Windows\\Minidump logs.`,
  },
];

const runSeed = async () => {
  await connectDB();

  console.log('Clearing existing demo collections...');
  await Promise.all([
    Notification.deleteMany({}),
    TicketActivity.deleteMany({}),
    Ticket.deleteMany({}),
    KnowledgeChunk.deleteMany({}),
    KnowledgeDocument.deleteMany({}),
    User.deleteMany({}),
  ]);

  console.log('Creating role accounts (Admin, IT Support Staff, Employee)...');
  const [admin, staff1, staff2, employee] = await User.create([
    {
      name: 'Alex Morgan',
      email: 'admin@helpdesk.local',
      password: 'Password123!',
      role: 'admin',
      department: 'IT Administration',
    },
    {
      name: 'Priya Sharma',
      email: 'staff@helpdesk.local',
      password: 'Password123!',
      role: 'staff',
      department: 'Network & Desktop Support',
    },
    {
      name: 'Daniel Brooks',
      email: 'daniel.staff@helpdesk.local',
      password: 'Password123!',
      role: 'staff',
      department: 'Hardware & Systems',
    },
    {
      name: 'Jordan Lee',
      email: 'employee@helpdesk.local',
      password: 'Password123!',
      role: 'employee',
      department: 'Finance',
    },
  ]);

  console.log('Creating sample support tickets...');
  const ticket1 = await Ticket.create({
    title: 'Office laptop unable to connect to Corp-WiFi after password reset',
    description: 'After resetting my domain password this morning, my Windows laptop keeps failing authentication on Corp-WiFi.',
    category: 'Network & Wi-Fi',
    priority: 'High',
    status: 'In Progress',
    createdBy: employee._id,
    assignedTo: staff1._id,
    employeeDetails: {
      name: employee.name,
      email: employee.email,
      department: 'Finance',
      location: 'Building A, Floor 3',
    },
  });

  const ticket2 = await Ticket.create({
    title: '3rd floor laser printer showing offline status',
    description: 'Finance department printer HP-LaserJet-3F shows Offline when printing invoices.',
    category: 'Printer & Peripherals',
    priority: 'Medium',
    status: 'Open',
    createdBy: employee._id,
    employeeDetails: {
      name: employee.name,
      email: employee.email,
      department: 'Finance',
      location: 'Building A, Floor 3',
    },
  });

  const ticket3 = await Ticket.create({
    title: 'Docking station monitor flickering and slow boot',
    description: 'Laptop takes over 4 minutes to reach desktop and external monitor disconnects intermittently.',
    category: 'Hardware',
    priority: 'Low',
    status: 'Resolved',
    createdBy: employee._id,
    assignedTo: staff2._id,
    employeeDetails: {
      name: employee.name,
      email: employee.email,
      department: 'Finance',
      location: 'Building A, Floor 3',
    },
    resolution: {
      notes: 'Updated Thunderbolt dock firmware, disabled heavy startup apps, and verified display cable connection.',
      resolvedBy: staff2._id,
      resolvedAt: new Date(),
    },
  });

  await TicketActivity.create([
    {
      ticketId: ticket1._id,
      action: 'Ticket Created',
      description: `Ticket ${ticket1.ticketId} created with High priority.`,
      performedBy: employee._id,
    },
    {
      ticketId: ticket1._id,
      action: 'Ticket Assigned',
      description: `Assigned to ${staff1.name} by ${admin.name}.`,
      performedBy: admin._id,
    },
    {
      ticketId: ticket1._id,
      action: 'Status Changed to In Progress',
      description: `Status Changed to In Progress by ${staff1.name}: Checking cached Wi-Fi profile and RADIUS logs.`,
      performedBy: staff1._id,
    },
    {
      ticketId: ticket2._id,
      action: 'Ticket Created',
      description: `Ticket ${ticket2.ticketId} created with Medium priority.`,
      performedBy: employee._id,
    },
    {
      ticketId: ticket3._id,
      action: 'Status Changed to Resolved',
      description: `Status Changed to Resolved by ${staff2.name}: Updated Thunderbolt dock firmware and startup apps.`,
      performedBy: staff2._id,
    },
  ]);

  await Notification.create([
    {
      userId: staff1._id,
      ticketId: ticket1._id,
      message: `Ticket ${ticket1.ticketId} ("${ticket1.title}") has been assigned to you.`,
      type: 'ticket_assigned',
    },
    {
      userId: employee._id,
      ticketId: ticket3._id,
      message: `Ticket ${ticket3.ticketId} has been marked as Resolved by ${staff2.name}.`,
      type: 'ticket_resolved',
    },
  ]);

  console.log('Indexing sample IT troubleshooting knowledge base guides...');
  const knowledgeDir = path.join(__dirname, '..', 'uploads', 'knowledge');
  fs.mkdirSync(knowledgeDir, { recursive: true });

  for (const guide of SAMPLE_GUIDES) {
    const filePath = path.join(knowledgeDir, guide.filename);
    fs.writeFileSync(filePath, guide.content, 'utf8');
    const stat = fs.statSync(filePath);

    const doc = await KnowledgeDocument.create({
      documentName: guide.documentName,
      originalName: guide.filename,
      fileType: 'txt',
      filePath,
      fileSize: stat.size,
      uploadedBy: admin._id,
      processingStatus: 'processing',
    });

    const chunks = chunkText(guide.content);
    const saved = await upsertDocumentChunks(doc, chunks);
    doc.processingStatus = 'completed';
    doc.chunkCount = saved.length;
    await doc.save();
  }

  console.log('\nSeed completed successfully!');
  console.log('Sample login accounts (Password: Password123!):');
  console.log('  Admin:    admin@helpdesk.local');
  console.log('  Staff:    staff@helpdesk.local');
  console.log('  Employee: employee@helpdesk.local');
  process.exit(0);
};

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
