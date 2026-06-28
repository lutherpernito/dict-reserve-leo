import pool from '@/lib/db.server';
import fs from 'fs';
import path from 'path';

const FALLBACK_FILE = path.join(process.cwd(), 'lib/db_fallback.json');

function initFallbackDb() {
  let dbExists = fs.existsSync(FALLBACK_FILE);
  if (!dbExists) {
    const defaultDb = {
      accounts: [
        {
          id: 1,
          email: 'admin@dict.gov.ph',
          password: 'admin123',
          first_name: 'Regional',
          last_name: 'Admin',
          dob: '1990-01-01',
          department: 'DICT Region IV-A',
          position: 'Director',
          role: 'Admin'
        },
        {
          id: 2,
          email: 'provincial@dict.gov.ph',
          password: 'user123',
          first_name: 'Juan',
          last_name: 'Dela Cruz',
          dob: '1995-05-05',
          department: 'DICT Batangas Provincial',
          position: 'Provincial Coordinator',
          role: 'Provincial_User'
        }
      ],
      units: [
        { id: 1, serial_number: 'STAR-LINK-4482-BAT', current_status: 'Available', plan_start_date: '2025-01-15', plan_expiry_date: '2026-01-15' },
        { id: 2, serial_number: 'STAR-LINK-5590-CAV', current_status: 'Deployed', plan_start_date: '2026-01-01', plan_expiry_date: '2026-07-10' },
        { id: 3, serial_number: 'STAR-LINK-1234-LAG', current_status: 'Maintenance', plan_start_date: '2026-06-01', plan_expiry_date: '2027-06-01' }
      ],
      staff: [
        { id: 1, name: 'Engr. Juan Dela Cruz', position: 'IT Support Specialist', office: 'Batangas', email: 'juan.delacruz@dict.gov.ph', phone: '0917-123-4567' },
        { id: 2, name: 'Maria Santos', position: 'Network Administrator', office: 'Cavite', email: 'maria.santos@dict.gov.ph', phone: '0918-765-4321' }
      ],
      reservations: [
        {
          id: 1,
          office_name: 'Batangas',
          requestor: 'John Doe',
          purpose: 'Emergency communications test',
          location: 'Batangas Pier',
          start_date: '2026-06-25',
          end_date: '2026-06-27',
          status: 'Pending',
          starlink_unit_id: null,
          created_at: new Date().toISOString()
        },
        {
          id: 2,
          office_name: 'Cavite',
          requestor: 'Juan Dela Cruz',
          purpose: 'Disaster response training',
          location: 'Tagaytay City Office',
          start_date: '2026-06-20',
          end_date: '2026-06-24',
          status: 'Ongoing',
          starlink_unit_id: 2,
          created_at: new Date().toISOString()
        }
      ],
      logs: []
    };
    fs.writeFileSync(FALLBACK_FILE, JSON.stringify(defaultDb, null, 2));
  } else {
    try {
      const data = JSON.parse(fs.readFileSync(FALLBACK_FILE, 'utf8'));
      let modified = false;
      const seedDates = {
        1: { start: '2025-01-15', expiry: '2026-01-15' },
        2: { start: '2026-01-01', expiry: '2026-07-10' },
        3: { start: '2026-06-01', expiry: '2027-06-01' }
      };
      if (data.units) {
        data.units.forEach(unit => {
          if (unit.plan_start_date === undefined || unit.plan_expiry_date === undefined) {
            const defaults = seedDates[unit.id] || { start: '2026-01-01', expiry: '2027-01-01' };
            unit.plan_start_date = defaults.start;
            unit.plan_expiry_date = defaults.expiry;
            modified = true;
          }
        });
      }
      if (data.reservations) {
        data.reservations.forEach(res => {
          if (res.starlink_unit_ids === undefined) {
            res.starlink_unit_ids = null;
            modified = true;
          }
        });
      }
      if (modified) {
        fs.writeFileSync(FALLBACK_FILE, JSON.stringify(data, null, 2));
      }
    } catch (err) {
      console.error('Error migrating fallback JSON schema:', err.message);
    }
  }
}

function getFallbackData() {
  initFallbackDb();
  return JSON.parse(fs.readFileSync(FALLBACK_FILE, 'utf8'));
}

function saveFallbackData(data) {
  fs.writeFileSync(FALLBACK_FILE, JSON.stringify(data, null, 2));
}

let useFallback = false;

async function runQuery(sql, params = []) {
  if (useFallback) {
    throw new Error('Database in fallback mode');
  }
  try {
    const [rows] = await pool.query(sql, params);
    return rows;
  } catch (err) {
    if (err.code === 'ECONNREFUSED' || err.code === 'ENOTFOUND' || err.message.includes('connect') || err.message.includes('Pool is closed')) {
      console.warn('⚠️ MySQL connection failed, falling back to JSON database:', err.message);
      useFallback = true;
      throw err;
    }
    throw err;
  }
}

async function runQueryWithTableFallback(queryStarlink, queryUnits, params = []) {
  if (useFallback) {
    throw new Error('Database in fallback mode');
  }
  try {
    const [rows] = await pool.query(queryStarlink, params);
    return rows;
  } catch (err) {
    if (err.code === 'ECONNREFUSED' || err.code === 'ENOTFOUND' || err.message.includes('connect') || err.message.includes('Pool is closed')) {
      console.warn('⚠️ MySQL connection failed, falling back to JSON database:', err.message);
      useFallback = true;
      throw err;
    }
    if (err.message.includes("doesn't exist") || err.message.includes("not found")) {
      try {
        const [rows] = await pool.query(queryUnits, params);
        return rows;
      } catch (innerErr) {
        throw innerErr;
      }
    }
    throw err;
  }
}

async function runMigration() {
  if (useFallback) return;
  try {
    await pool.query(`
      ALTER TABLE starlink_units 
      ADD COLUMN plan_start_date DATE NULL, 
      ADD COLUMN plan_expiry_date DATE NULL
    `);
    console.log('Successfully ran migration on starlink_units');
  } catch (err) {
    if (!err.message.includes('Duplicate column') && !err.message.includes("doesn't exist")) {
      console.log('Migration on starlink_units skipped or handled:', err.message);
    }
  }

  try {
    await pool.query(`
      ALTER TABLE units 
      ADD COLUMN plan_start_date DATE NULL, 
      ADD COLUMN plan_expiry_date DATE NULL
    `);
    console.log('Successfully ran migration on units');
  } catch (err) {
    if (!err.message.includes('Duplicate column') && !err.message.includes("doesn't exist")) {
      console.log('Migration on units skipped or handled:', err.message);
    }
  }

  try {
    await pool.query(`
      ALTER TABLE reservations 
      ADD COLUMN starlink_unit_id INT NULL
    `);
    console.log('Successfully ran migration on reservations (starlink_unit_id)');
  } catch (err) {
    if (!err.message.includes('Duplicate column') && !err.message.includes("doesn't exist")) {
      console.log('Migration on reservations skipped or handled:', err.message);
    }
  }

  try {
    await pool.query(`
      ALTER TABLE reservations 
      ADD COLUMN starlink_unit_ids VARCHAR(255) NULL
    `);
    console.log('Successfully ran migration on reservations (starlink_unit_ids)');
  } catch (err) {
    if (!err.message.includes('Duplicate column') && !err.message.includes("doesn't exist")) {
      console.log('Migration on reservations (starlink_unit_ids) skipped or handled:', err.message);
    }
  }

  try {
    await pool.query(`
      ALTER TABLE accounts 
      ADD COLUMN contact_number VARCHAR(50) NULL
    `);
    console.log('Successfully ran migration on accounts (contact_number)');
  } catch (err) {
    if (!err.message.includes('Duplicate column') && !err.message.includes("doesn't exist")) {
      console.log('Migration on accounts (contact_number) skipped or handled:', err.message);
    }
  }

  try {
    await pool.query(`
      ALTER TABLE staff 
      ADD COLUMN email VARCHAR(255) NULL, 
      ADD COLUMN phone VARCHAR(50) NULL
    `);
    console.log('Successfully ran migration on staff (email, phone)');
  } catch (err) {
    if (!err.message.includes('Duplicate column') && !err.message.includes("doesn't exist")) {
      console.log('Migration on staff (email, phone) skipped or handled:', err.message);
    }
  }
}

runMigration().catch(err => {
  console.log('Database migration background skipped:', err.message);
});

export const getReservations = async () => {
  try {
    return await runQuery('SELECT * FROM reservations ORDER BY created_at DESC');
  } catch (err) {
    const data = getFallbackData();
    return data.reservations;
  }
};

export const getUnits = async () => {
  try {
    return await runQueryWithTableFallback(
      'SELECT * FROM starlink_units ORDER BY id DESC',
      'SELECT * FROM units ORDER BY id DESC'
    );
  } catch (err) {
    const data = getFallbackData();
    return data.units;
  }
};

export const getAvailableUnits = async (startDate, endDate) => {
  if (startDate && endDate) {
    try {
      return await runQueryWithTableFallback(
        `SELECT u.* FROM starlink_units u
         WHERE NOT EXISTS (
           SELECT 1 FROM reservations r
           WHERE r.status IN ('Approved', 'Ongoing')
             AND r.start_date <= ? 
             AND r.end_date >= ?
             AND (r.starlink_unit_id = u.id OR FIND_IN_SET(u.id, r.starlink_unit_ids) > 0)
         )
         ORDER BY u.serial_number ASC`,
        `SELECT u.* FROM units u
         WHERE NOT EXISTS (
           SELECT 1 FROM reservations r
           WHERE r.status IN ('Approved', 'Ongoing')
             AND r.start_date <= ? 
             AND r.end_date >= ?
             AND (r.starlink_unit_id = u.id OR FIND_IN_SET(u.id, r.starlink_unit_ids) > 0)
         )
         ORDER BY u.serial_number ASC`,
        [endDate, startDate]
      );
    } catch (err) {
      const data = getFallbackData();
      const overlappingUnitIds = new Set();
      data.reservations.forEach(res => {
        if (res.status === 'Approved' || res.status === 'Ongoing') {
          if (res.start_date <= endDate && res.end_date >= startDate) {
            if (res.starlink_unit_id) {
              overlappingUnitIds.add(String(res.starlink_unit_id));
            }
            if (res.starlink_unit_ids) {
              res.starlink_unit_ids.split(',').forEach(id => {
                if (id.trim()) {
                  overlappingUnitIds.add(String(id.trim()));
                }
              });
            }
          }
        }
      });
      return data.units
        .filter(u => !overlappingUnitIds.has(String(u.id)))
        .sort((a, b) => a.serial_number.localeCompare(b.serial_number));
    }
  }

  try {
    return await runQueryWithTableFallback(
      "SELECT * FROM starlink_units WHERE current_status = 'Available' ORDER BY serial_number ASC",
      "SELECT * FROM units WHERE current_status = 'Available' ORDER BY serial_number ASC"
    );
  } catch (err) {
    const data = getFallbackData();
    return data.units
      .filter(u => u.current_status === 'Available')
      .sort((a, b) => a.serial_number.localeCompare(b.serial_number));
  }
};

export const getLogs = async () => {
  try {
    return await runQuery('SELECT * FROM logs ORDER BY timestamp DESC');
  } catch (err) {
    const data = getFallbackData();
    return data.logs;
  }
};

export const getStaff = async () => {
  try {
    return await runQuery(`
      SELECT 
        id, 
        CONCAT(first_name, ' ', last_name) AS username, 
        email AS email, 
        contact_number, 
        role, 
        department 
      FROM accounts 
      ORDER BY id DESC
    `);
  } catch (err) {
    const data = getFallbackData();
    return data.accounts.map(acc => ({
      id: acc.id,
      username: `${acc.first_name} ${acc.last_name}`,
      email: acc.email,
      contact_number: acc.contact_number || '',
      role: acc.role,
      department: acc.department
    }));
  }
};

export const getAccounts = async () => {
  try {
    return await runQuery('SELECT * FROM accounts ORDER BY id DESC');
  } catch (err) {
    const data = getFallbackData();
    return data.accounts;
  }
};

export const updateReservationStatus = async (id, status) => {
  try {
    const [res] = await runQuery('SELECT starlink_unit_ids FROM reservations WHERE id = ?', [id]);
    const unitIdsStr = res?.starlink_unit_ids || '';

    await runQuery('UPDATE reservations SET status = ? WHERE id = ?', [status, id]);

    if (unitIdsStr) {
      const ids = unitIdsStr.split(',').map(id => id.trim()).filter(Boolean);
      let targetUnitStatus = '';
      if (status === 'Ongoing') targetUnitStatus = 'Deployed';
      else if (status === 'Completed' || status === 'Rejected') targetUnitStatus = 'Available';

      if (targetUnitStatus) {
        for (const unitId of ids) {
          await updateUnitStatus(unitId, targetUnitStatus);
        }
      }
    }
  } catch (err) {
    const data = getFallbackData();
    const res = data.reservations.find(r => String(r.id) === String(id));
    if (res) {
      res.status = status;
      const unitIdsStr = res.starlink_unit_ids || '';
      if (unitIdsStr) {
        const ids = unitIdsStr.split(',').map(id => id.trim()).filter(Boolean);
        let targetUnitStatus = '';
        if (status === 'Ongoing') targetUnitStatus = 'Deployed';
        else if (status === 'Completed' || status === 'Rejected') targetUnitStatus = 'Available';

        if (targetUnitStatus) {
          ids.forEach(unitId => {
            const u = data.units.find(item => String(item.id) === String(unitId));
            if (u) u.current_status = targetUnitStatus;
          });
        }
      }
    }
    saveFallbackData(data);
  }
};

export const updateUnitStatus = async (id, status) => {
  try {
    await runQueryWithTableFallback(
      'UPDATE starlink_units SET current_status = ? WHERE id = ?',
      'UPDATE units SET current_status = ? WHERE id = ?',
      [status, id]
    );
  } catch (err) {
    const data = getFallbackData();
    const unit = data.units.find(u => String(u.id) === String(id));
    if (unit) unit.current_status = status;
    saveFallbackData(data);
  }
};

export const addUnit = async (unit) => {
  try {
    await runQueryWithTableFallback(
      'INSERT INTO starlink_units (serial_number, current_status) VALUES (?, ?)',
      'INSERT INTO units (serial_number, current_status) VALUES (?, ?)',
      [unit.serial_number, unit.current_status]
    );
  } catch (err) {
    const data = getFallbackData();
    const nextId = data.units.length > 0 ? Math.max(...data.units.map(u => u.id)) + 1 : 1;
    data.units.push({ id: nextId, serial_number: unit.serial_number, current_status: unit.current_status, plan_start_date: null, plan_expiry_date: null });
    saveFallbackData(data);
  }
};

export const addStaff = async (staff) => {
  const { name, position, office } = staff;
  const email = staff.email || staff.gmail || '';
  const phone = staff.phone || staff.contact_number || staff.contactNumber || '';
  try {
    await runQuery('INSERT INTO staff (name, position, office, email, phone) VALUES (?, ?, ?, ?, ?)', [name, position, office, email, phone]);
  } catch (err) {
    const data = getFallbackData();
    const nextId = data.staff.length > 0 ? Math.max(...data.staff.map(s => s.id)) + 1 : 1;
    data.staff.push({ id: nextId, name, position, office, email, phone });
    saveFallbackData(data);
  }
};

export const deleteStaff = async (id) => {
  try {
    await runQuery('DELETE FROM staff WHERE id = ?', [id]);
  } catch (err) {
    const data = getFallbackData();
    data.staff = data.staff.filter(s => String(s.id) !== String(id));
    saveFallbackData(data);
  }
};

export const deleteAccount = async (id) => {
  try {
    await runQuery('DELETE FROM accounts WHERE id = ?', [id]);
  } catch (err) {
    const data = getFallbackData();
    data.accounts = data.accounts.filter(a => String(a.id) !== String(id));
    saveFallbackData(data);
  }
};

export const addAccount = async (account) => {
  const email = account.email || account.gmail || '';
  const contact_number = account.contact_number || account.contactNumber || '';
  const { password, first_name, last_name, dob, department, position } = account;
  
  let role = account.role || 'User';
  if (role === 'User') {
    role = 'Provincial_User';
  }
  
  try {
    await runQuery(
      'INSERT INTO accounts (email, password, first_name, last_name, dob, department, position, role, contact_number) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [email, password, first_name, last_name, dob, department, position, role, contact_number]
    );
  } catch (err) {
    const data = getFallbackData();
    const nextId = data.accounts.length > 0 ? Math.max(...data.accounts.map(a => a.id)) + 1 : 1;
    data.accounts.push({ id: nextId, email, password, first_name, last_name, dob, department, position, role, contact_number });
    saveFallbackData(data);
  }
};

export const addLog = async (log) => {
  const { type, device_condition } = log;
  try {
    await runQuery('INSERT INTO logs (type, device_condition) VALUES (?, ?)', [type, device_condition]);
  } catch (err) {
    const data = getFallbackData();
    const nextId = data.logs.length > 0 ? Math.max(...data.logs.map(l => l.id)) + 1 : 1;
    data.logs.push({
      id: nextId,
      type,
      device_condition,
      timestamp: new Date().toISOString()
    });
    saveFallbackData(data);
  }
};

export const addReservation = async (res) => {
  const { office_name, requestor, purpose, location, start_date, end_date, status, quantity } = res;
  const qty = parseInt(quantity) || 1;

  const availableUnits = await getAvailableUnits(start_date, end_date);
  if (availableUnits.length < qty) {
    throw new Error('This unit has already been reserved for the selected dates.');
  }

  const selectedUnits = availableUnits.slice(0, qty);
  const selectedUnitIdsStr = selectedUnits.map(u => u.id).join(',');
  const selectedSerials = selectedUnits.map(u => u.serial_number).join(', ');

  const finalPurpose = `${purpose}${selectedSerials ? ` (Units: ${selectedSerials})` : ''}`;

  try {
    await runQuery(
      'INSERT INTO reservations (office_name, requestor, purpose, location, start_date, end_date, status, starlink_unit_ids) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [office_name, requestor, finalPurpose, location, start_date, end_date, status, selectedUnitIdsStr]
    );
  } catch (err) {
    const data = getFallbackData();
    const nextId = data.reservations.length > 0 ? Math.max(...data.reservations.map(r => r.id)) + 1 : 1;
    
    data.reservations.push({
      id: nextId,
      office_name,
      requestor,
      purpose: finalPurpose,
      location,
      start_date,
      end_date,
      status,
      starlink_unit_ids: selectedUnitIdsStr,
      created_at: new Date().toISOString()
    });
    saveFallbackData(data);
  }
};

export const getSecurityLogs = async () => {
  try {
    return await runQuery(`
      SELECT 
        id, 
        office_name, 
        requestor, 
        purpose, 
        start_date, 
        end_date, 
        status, 
        created_at,
        starlink_unit_id,
        starlink_unit_ids
      FROM reservations 
      ORDER BY created_at DESC
    `);
  } catch (err) {
    const data = getFallbackData();
    return data.reservations.map(res => ({
      id: res.id,
      office_name: res.office_name,
      requestor: res.requestor,
      purpose: res.purpose,
      start_date: res.start_date,
      end_date: res.end_date,
      status: res.status,
      created_at: res.created_at,
      starlink_unit_id: res.starlink_unit_id !== undefined ? res.starlink_unit_id : null,
      starlink_unit_ids: res.starlink_unit_ids !== undefined ? res.starlink_unit_ids : null
    }));
  }
};

export const updateUnitPlan = async (id, startDate, expiryDate) => {
  const formattedStart = startDate || null;
  const formattedExpiry = expiryDate || null;
  try {
    await runQueryWithTableFallback(
      'UPDATE starlink_units SET plan_start_date = ?, plan_expiry_date = ? WHERE id = ?',
      'UPDATE units SET plan_start_date = ?, plan_expiry_date = ? WHERE id = ?',
      [formattedStart, formattedExpiry, id]
    );
  } catch (err) {
    const data = getFallbackData();
    const unit = data.units.find(u => String(u.id) === String(id));
    if (unit) {
      unit.plan_start_date = formattedStart;
      unit.plan_expiry_date = formattedExpiry;
    }
    saveFallbackData(data);
  }
};

export const getUserActiveDeployments = async (requestor) => {
  try {
    return await runQueryWithTableFallback(
      `
      SELECT 
        r.id AS reservation_id, 
        r.office_name, 
        r.purpose, 
        r.status, 
        u.serial_number AS starlink_serial 
      FROM reservations r
      INNER JOIN starlink_units u ON (r.starlink_unit_id = u.id OR FIND_IN_SET(u.id, r.starlink_unit_ids) > 0)
      WHERE r.requestor = ? 
        AND (r.status = 'Approved' OR r.status = 'Ongoing')
      ORDER BY r.created_at DESC
      `,
      `
      SELECT 
        r.id AS reservation_id, 
        r.office_name, 
        r.purpose, 
        r.status, 
        u.serial_number AS starlink_serial 
      FROM reservations r
      INNER JOIN units u ON (r.starlink_unit_id = u.id OR FIND_IN_SET(u.id, r.starlink_unit_ids) > 0)
      WHERE r.requestor = ? 
        AND (r.status = 'Approved' OR r.status = 'Ongoing')
      ORDER BY r.created_at DESC
      `,
      [requestor]
    );
  } catch (err) {
    const data = getFallbackData();
    const userReservations = data.reservations.filter(r => 
      r.requestor === requestor && 
      (r.status === 'Approved' || r.status === 'Ongoing')
    );
    
    const results = [];
    for (const r of userReservations) {
      let serials = [];
      if (r.starlink_unit_id) {
        const u = data.units.find(item => item.id === r.starlink_unit_id);
        if (u) serials.push(u.serial_number);
      }
      if (r.starlink_unit_ids) {
        const ids = r.starlink_unit_ids.split(',').map(id => id.trim()).filter(Boolean);
        ids.forEach(id => {
          const u = data.units.find(item => String(item.id) === String(id));
          if (u) serials.push(u.serial_number);
        });
      }
      
      results.push({
        reservation_id: r.id,
        office_name: r.office_name,
        purpose: r.purpose,
        status: r.status,
        starlink_serial: serials.join(', ') || 'N/A'
      });
    }
    return results;
  }
};
