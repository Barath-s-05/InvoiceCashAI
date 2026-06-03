from datetime import datetime, timedelta
import random
import json

random.seed(42)

clients = [
    {"_id": "client_1", "name": "Acme Corp", "email": "acme@example.com", "phone": "+1-555-0101", "industry": "Manufacturing"},
    {"_id": "client_2", "name": "GlobalTech Solutions", "email": "info@globaltech.com", "phone": "+1-555-0102", "industry": "Technology"},
    {"_id": "client_3", "name": "MediCore Health", "email": "billing@medicore.com", "phone": "+1-555-0103", "industry": "Healthcare"},
    {"_id": "client_4", "name": "BuildRight Construction", "email": "accounts@buildright.com", "phone": "+1-555-0104", "industry": "Construction"},
    {"_id": "client_5", "name": "DataStream Analytics", "email": "payments@datastream.io", "phone": "+1-555-0105", "industry": "Analytics"},
    {"_id": "client_6", "name": "GreenLeaf Energy", "email": "finance@greenleaf.com", "phone": "+1-555-0106", "industry": "Energy"},
    {"_id": "client_7", "name": "PrimeLine Retail", "email": "ap@primeline.com", "phone": "+1-555-0107", "industry": "Retail"},
    {"_id": "client_8", "name": "AeroSpace Dynamics", "email": "invoices@aerospace.com", "phone": "+1-555-0108", "industry": "Aerospace"},
    {"_id": "client_9", "name": "BlueOcean Logistics", "email": "finance@blueocean.com", "phone": "+1-555-0109", "industry": "Logistics"},
    {"_id": "client_10", "name": "Quantum Finance", "email": "payables@quantumfin.com", "phone": "+1-555-0110", "industry": "Finance"},
]

risk_profiles = {
    "client_1": {"behavior": "good", "avg_delay": 5},
    "client_2": {"behavior": "average", "avg_delay": 18},
    "client_3": {"behavior": "poor", "avg_delay": 45},
    "client_4": {"behavior": "good", "avg_delay": 8},
    "client_5": {"behavior": "average", "avg_delay": 22},
    "client_6": {"behavior": "good", "avg_delay": 3},
    "client_7": {"behavior": "poor", "avg_delay": 55},
    "client_8": {"behavior": "average", "avg_delay": 25},
    "client_9": {"behavior": "good", "avg_delay": 10},
    "client_10": {"behavior": "poor", "avg_delay": 60},
}

status_weights = {
    "good": {"paid": 0.85, "pending": 0.10, "overdue": 0.05},
    "average": {"paid": 0.60, "pending": 0.25, "overdue": 0.15},
    "poor": {"paid": 0.25, "pending": 0.30, "overdue": 0.45},
}

def generate_invoice(invoice_id, client_id, issue_date):
    profile = risk_profiles[client_id]
    amount = random.choice([1500, 2500, 3200, 4800, 5500, 7200, 8300, 9500, 11000, 12500, 15000, 18000, 22000])
    if profile["behavior"] == "poor":
        amount = random.choice([12000, 15000, 18000, 22000, 25000, 30000, 35000])
    elif profile["behavior"] == "good":
        amount = random.choice([1500, 2200, 2800, 3500, 4200, 5000])

    net_days = 30
    due_date = issue_date + timedelta(days=net_days)

    r = random.random()
    weights = status_weights[profile["behavior"]]
    if r < weights["paid"]:
        status = "paid"
        delay = max(0, int(random.gauss(profile["avg_delay"], 5)))
        paid_date = due_date + timedelta(days=delay)
    elif r < weights["paid"] + weights["pending"]:
        status = "pending"
        paid_date = None
    else:
        status = "overdue"
        paid_date = None
        due_date = issue_date + timedelta(days=random.choice([15, 20, 25, 30]))

    line_items = [
        {"description": "Professional Services", "quantity": 1, "rate": amount * 0.6, "amount": amount * 0.6},
        {"description": "Software License", "quantity": 1, "rate": amount * 0.25, "amount": amount * 0.25},
        {"description": "Support & Maintenance", "quantity": 1, "rate": amount * 0.15, "amount": amount * 0.15},
    ]

    inv = {
        "_id": invoice_id,
        "invoice_number": f"INV-{2024}{invoice_id.split('_')[1].zfill(4)}",
        "client_id": client_id,
        "client_name": next(c["name"] for c in clients if c["_id"] == client_id),
        "amount": round(amount, 2),
        "issue_date": issue_date.strftime("%Y-%m-%d"),
        "due_date": due_date.strftime("%Y-%m-%d"),
        "paid_date": paid_date.strftime("%Y-%m-%d") if paid_date else None,
        "status": status,
        "line_items": line_items,
        "description": f"Invoice for {random.choice(['Q1', 'Q2', 'Q3', 'Q4'])} services - {random.choice(['Consulting', 'Implementation', 'Support', 'License Renewal'])}",
        "created_at": issue_date.strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    return inv

def generate_seed_data():
    today = datetime(2024, 12, 15)
    invoices = []

    idx = 1
    for client in clients:
        cid = client["_id"]
        profile = risk_profiles[cid]
        num_invoices = random.randint(4, 7)

        for _ in range(num_invoices):
            days_ago = random.randint(30, 365)
            issue_date = today - timedelta(days=days_ago)
            inv = generate_invoice(f"inv_{idx}", cid, issue_date)
            invoices.append(inv)
            idx += 1

    # Ensure at least 50 invoices
    while len(invoices) < 50:
        cid = random.choice(clients)["_id"]
        days_ago = random.randint(30, 365)
        issue_date = today - timedelta(days=days_ago)
        inv = generate_invoice(f"inv_{idx}", cid, issue_date)
        invoices.append(inv)
        idx += 1

    payment_history = {}
    for inv in invoices:
        cid = inv["client_id"]
        if cid not in payment_history:
            payment_history[cid] = []
        payment_history[cid].append(inv)

    return {
        "clients": clients,
        "invoices": invoices,
        "payment_history": {k: v for k, v in payment_history.items()},
    }

if __name__ == "__main__":
    data = generate_seed_data()
    print(f"Generated {len(data['invoices'])} invoices across {len(data['clients'])} clients")
    with open("seed_output.json", "w") as f:
        json.dump(data, f, indent=2, default=str)
    print("Saved to seed_output.json")
