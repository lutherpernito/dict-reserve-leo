import { NextResponse } from 'next/server';
import pool from '@/lib/db.server';
import fs from 'fs';
import path from 'path';

const FALLBACK_FILE = path.join(process.cwd(), 'lib/db_fallback.json');

export async function POST(request) {
  try {
    const { email, password: inputPassword } = await request.json();
    
    let rows = [];
    try {
      // Execute parameterized lookup
      const [dbRows] = await pool.query("SELECT * FROM accounts WHERE email = ?", [email]);
      rows = dbRows;
    } catch (dbError) {
      console.warn("Database connection failed, falling back to JSON file:", dbError.message);
      if (fs.existsSync(FALLBACK_FILE)) {
        const data = JSON.parse(fs.readFileSync(FALLBACK_FILE, 'utf8'));
        rows = (data.accounts || []).filter(
          acc => acc.email.toLowerCase() === email.toLowerCase()
        );
      }
    }

    // STRICT GATING: Check if the user record actually exists in the database
    if (!rows || rows.length === 0) {
      return NextResponse.json(
        { error: "Invalid username/email or password." }, 
        { status: 401 }
      );
    }

    const user = rows[0];

    // 3. Password Verification Layer
    // Ensure the entered password matches the stored credentials row exactly
    if (user.password !== inputPassword) {
      return NextResponse.json(
        { error: "Invalid username/email or password." }, 
        { status: 401 }
      );
    }

    // Match Role Security on Token Generation
    const secureUser = {
      id: user.id,
      email: user.email,
      first_name: user.first_name,
      last_name: user.last_name,
      dob: user.dob,
      department: user.department,
      position: user.position,
      role: user.role,
      contact_number: user.contact_number
    };

    return NextResponse.json(secureUser);
  } catch (error) {
    console.error('API login error:', error);
    return new NextResponse(JSON.stringify({ error: 'Internal Server Error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}
