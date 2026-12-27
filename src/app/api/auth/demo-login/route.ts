import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { setPinSessionCookie } from "@/lib/pinSessionCookie";
import { getSupabaseAdminClient } from "@/lib/supabaseAdmin";

type DemoRole = "farmer" | "marketer" | "transporter" | "government" | "admin";

interface DemoLoginBody {
  role?: DemoRole;
  email?: string;
  password?: string;
}

function timingSafeMatch(input: string, expected: string): boolean {
  const hashA = crypto.createHash("sha256").update(input, "utf8").digest();
  const hashB = crypto.createHash("sha256").update(expected, "utf8").digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Reversible server-side Event Demo login route.
 * Requires EVENT_DEMO_MODE=true, EVENT_DEMO_EMAIL, and EVENT_DEMO_PASSWORD in env.
 * Never exposes credentials to client bundles and never weakens production_rls.sql.
 */
export async function POST(req: Request) {
  const demoMode = process.env.EVENT_DEMO_MODE?.trim().toLowerCase() === "true";
  const expectedEmail = process.env.EVENT_DEMO_EMAIL?.trim().toLowerCase() ?? "";
  const expectedPassword = process.env.EVENT_DEMO_PASSWORD ?? "";

  if (!demoMode || !expectedEmail || !expectedPassword) {
    return NextResponse.json(
      { ok: false, error: "Event demo mode is not enabled on the server." },
      { status: 404 }
    );
  }

  let body: DemoLoginBody = {};
  try {
    body = (await req.json()) as DemoLoginBody;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const role = body.role;
  const email = body.email?.trim().toLowerCase() ?? "";
  const password = body.password ?? "";

  if (
    !role ||
    !["farmer", "marketer", "transporter", "government", "admin"].includes(role)
  ) {
    return NextResponse.json(
      { ok: false, error: "A valid dashboard role is required." },
      { status: 400 }
    );
  }

  const emailMatches = timingSafeMatch(email, expectedEmail);
  const passwordMatches = timingSafeMatch(password, expectedPassword);
  if (!emailMatches || !passwordMatches) {
    return NextResponse.json(
      { ok: false, error: "Invalid event demo email or password." },
      { status: 401 }
    );
  }

  const supabaseUrl =
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    process.env.SUPABASE_URL?.trim() ||
    "";
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";

  let sessionTokens: { access_token: string; refresh_token: string } | null = null;
  let userId = `demo-${role}`;

  // Maintain real Supabase Auth session so RLS remains intact when configured.
  const admin = getSupabaseAdminClient();
  if (supabaseUrl && supabaseAnonKey) {
    const anonClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    let signInRes = await anonClient.auth.signInWithPassword({
      email: expectedEmail,
      password: expectedPassword,
    });

    // If the demo auth user does not exist yet in Supabase and service role is set, create it confirmed.
    if (signInRes.error && admin) {
      await admin.auth.admin.createUser({
        email: expectedEmail,
        password: expectedPassword,
        email_confirm: true,
        user_metadata: { full_name: "Event Demo Account", role },
      });
      signInRes = await anonClient.auth.signInWithPassword({
        email: expectedEmail,
        password: expectedPassword,
      });
    }

    if (signInRes.data.session && signInRes.data.user) {
      sessionTokens = {
        access_token: signInRes.data.session.access_token,
        refresh_token: signInRes.data.session.refresh_token,
      };
      userId = signInRes.data.user.id;
    } else if (signInRes.error) {
      console.error("[api/auth/demo-login] Supabase sign-in warning:", signInRes.error.message);
    }
  }

  const nowIso = new Date().toISOString();
  const displayName = "Seva Bot Demo";

  let account: Record<string, unknown>;
  if (role === "farmer") {
    account = {
      id: userId,
      fullName: `${displayName} Farmer`,
      phone: "9000000001",
      email: expectedEmail,
      aadhaarNumber: "XXXX-XXXX-0001",
      aadhaarRefId: "DEMO-REF-FARMER",
      panNumber: "DEMOF0001A",
      bankAccountNumber: "0000000001",
      accountHolderName: `${displayName} Farmer`,
      bankName: "State Bank of India",
      bankBranch: "Demo Branch",
      city: "Thanjavur",
      state: "Tamil Nadu",
      country: "India",
      pattaDetails: "Survey Demo-101",
      verificationStatus: "verified",
      verifiedBadge: true,
      submittedAt: nowIso,
    };
  } else if (role === "marketer") {
    account = {
      id: userId,
      businessName: `${displayName} Supermarket`,
      buyerCategory: "supermarket",
      phone: "9000000002",
      email: expectedEmail,
      aadhaarOrPan: "XXXX-XXXX-0002",
      kycRefId: "DEMO-REF-MARKETER",
      deliveryAddress: "Demo Market Hub, Chennai",
      gstOrTradeLicense: "",
      verificationStatus: "verified",
      verifiedBadge: true,
      submittedAt: nowIso,
    };
  } else if (role === "transporter") {
    account = {
      id: userId,
      fullName: `${displayName} Transporter`,
      phone: "9000000003",
      email: expectedEmail,
      drivingLicense: "TN-DEMO-DL-01",
      vehicleRc: "TN-00-DM-0001",
      vehicleType: "Mini Truck (Tata Ace)",
      vehicleCapacityKg: 1500,
      insuranceNumber: "INS-DEMO-0001",
      bankOrUpi: "demo@upi",
      isOnline: true,
      verificationStatus: "verified",
      verifiedBadge: true,
      submittedAt: nowIso,
    };
  } else if (role === "government") {
    account = {
      id: userId,
      email: expectedEmail,
      officialName: `${displayName} Officer`,
      designation: "District Agricultural Officer",
      district: "Tamil Nadu",
      securityPin: "",
      failedAttempts: 0,
      lockedUntil: null,
      trustedDeviceIds: [],
    };
  } else {
    account = {
      id: userId,
      adminCode: "SEVA-EVENT-DEMO",
      email: expectedEmail,
      fullName: `${displayName} Admin`,
      password: "",
      securityPin: "",
    };
  }

  const res = NextResponse.json({
    ok: true,
    role,
    session: sessionTokens,
    account,
  });

  if (role === "admin" || role === "government") {
    setPinSessionCookie(res, role, { id: userId, email: expectedEmail });
  }

  return res;
}
