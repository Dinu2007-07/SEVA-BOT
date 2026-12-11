import { NextResponse } from "next/server";
import crypto from "crypto";

export async function POST(req: Request) {
    try {
        const keyId = process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
        const keySecret = process.env.RAZORPAY_KEY_SECRET;
        if (!keyId || !keySecret) {
            return NextResponse.json({ error: "Razorpay keys not configured" }, { status: 500 });
        }

        const { amountInRupees, receipt, notes } = await req.json();
        const amount = Math.max(100, Math.round(Number(amountInRupees || 1) * 100));

        const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
        const res = await fetch("https://api.razorpay.com/v1/orders", {
            method: "POST",
            headers: {
                Authorization: `Basic ${auth}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                amount,
                currency: "INR",
                receipt: receipt || `seva_${Date.now()}`,
                notes: notes || {},
            }),
        });

        const data = await res.json();
        if (!res.ok) {
            return NextResponse.json({ error: data?.error?.description || "Order failed" }, { status: 400 });
        }

        return NextResponse.json({
            orderId: data.id,
            amount: data.amount,
            currency: data.currency,
            keyId,
        });
    } catch {
        return NextResponse.json({ error: "Razorpay server error" }, { status: 500 });
    }
}

export async function PUT(req: Request) {
    try {
        const keySecret = process.env.RAZORPAY_KEY_SECRET;
        if (!keySecret) {
            return NextResponse.json({ verified: false }, { status: 500 });
        }
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json();
        const expected = crypto
            .createHmac("sha256", keySecret)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest("hex");

        return NextResponse.json({ verified: expected === razorpay_signature });
    } catch {
        return NextResponse.json({ verified: false }, { status: 400 });
    }
}