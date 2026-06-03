import os
import io
import uuid
import json
from datetime import datetime, timedelta, timezone
from functools import wraps

from flask import Flask, request, jsonify, send_file
from flask_cors import CORS
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity
import bcrypt
import pdfplumber
import pandas as pd
import numpy as np

from seed_data import generate_seed_data

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})

app.config["JWT_SECRET_KEY"] = os.getenv("JWT_SECRET", "invoice-cash-secret-key-2024")
app.config["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(hours=24)
jwt = JWTManager(app)

# Database setup - try MongoDB first, fall back to JSON file storage
USE_MONGO = os.getenv("USE_MONGO", "0") == "1"
if USE_MONGO:
    from pymongo import MongoClient
    from bson import ObjectId
    client = MongoClient(os.getenv("MONGO_URI", "mongodb://localhost:27017/"))
    _db = client[os.getenv("MONGO_DB", "invoice_cash_db")]
    users_col = _db["users"]
    clients_col = _db["clients"]
    invoices_col = _db["invoices"]
    notifications_col = _db["notifications"]
    followups_col = _db["followups"]
    JSON_MODE = False
else:
    from jsondb import JSONDB
    _db = JSONDB("invoice_cash_db")
    users_col = _db.users
    clients_col = _db.clients
    invoices_col = _db.invoices
    notifications_col = _db.notifications
    followups_col = _db.followups
    JSON_MODE = True

    # Compatibility shim
    class ObjectId:
        @staticmethod
        def __str__():
            return ""
    ObjectId = type("ObjectId", (), {"__str__": lambda s: ""})()

from ml_models import RiskScorer, FraudDetector

risk_scorer = RiskScorer()
fraud_detector = FraudDetector()

def init_db():
    if clients_col.count_documents({}) == 0:
        data = generate_seed_data()
        clients_col.delete_many({})
        invoices_col.delete_many({})
        notifications_col.delete_many({})
        for c in data["clients"]:
            c["payment_history"] = [inv for inv in data["invoices"] if inv["client_id"] == c["_id"]]
            clients_col.insert_one(c)
        for inv in data["invoices"]:
            invoices_col.insert_one(inv)

        all_invs = list(invoices_col.find())
        risk_scorer.fit(list(clients_col.find()))
        fraud_detector.fit(all_invs)

        for c in clients_col.find():
            score = risk_scorer.predict(c)
            clients_col.update_one({"_id": c["_id"]}, {"$set": {"risk_score": score}})

        print(f"Database seeded with {len(data['invoices'])} invoices, {len(data['clients'])} clients")
    else:
        all_invs = list(invoices_col.find())
        risk_scorer.fit(list(clients_col.find()))
        fraud_detector.fit(all_invs)

init_db()

class JSONEncoder(json.JSONEncoder):
    def default(self, o):
        if isinstance(o, ObjectId):
            return str(o)
        return super().default(o)

app.json_encoder = JSONEncoder

def serialize(doc):
    if doc is None:
        return None
    if isinstance(doc, list):
        return [{**d, "_id": str(d["_id"])} for d in doc]
    if "_id" in doc:
        doc["_id"] = str(doc["_id"])
    return doc

def paginate(query, page, per_page):
    total = query.count()
    items = query.skip((page - 1) * per_page).limit(per_page)
    return {
        "items": serialize(list(items)),
        "total": total,
        "page": page,
        "per_page": per_page,
        "pages": (total + per_page - 1) // per_page,
    }

# Auth
@app.route("/api/auth/register", methods=["POST"])
def register():
    data = request.json
    if users_col.find_one({"email": data["email"]}):
        return jsonify({"error": "User already exists"}), 400
    hashed = bcrypt.hashpw(data["password"].encode(), bcrypt.gensalt())
    user = {
        "name": data["name"],
        "email": data["email"],
        "password": hashed.decode(),
        "created_at": datetime.utcnow().isoformat(),
    }
    result = users_col.insert_one(user)
    token = create_access_token(identity=str(result.inserted_id))
    return jsonify({"token": token, "user": {"name": user["name"], "email": user["email"]}}), 201

@app.route("/api/auth/login", methods=["POST"])
def login():
    data = request.json
    user = users_col.find_one({"email": data["email"]})
    if not user or not bcrypt.checkpw(data["password"].encode(), user["password"].encode()):
        return jsonify({"error": "Invalid credentials"}), 401
    token = create_access_token(identity=str(user["_id"]))
    return jsonify({"token": token, "user": {"name": user["name"], "email": user["email"]}})

# Dashboard
@app.route("/api/dashboard/stats", methods=["GET"])
@jwt_required()
def dashboard_stats():
    all_invs = list(invoices_col.find())
    today = datetime.now()

    total_invoices = len(all_invs)
    total_outstanding = sum(
        inv.get("amount", 0) for inv in all_invs if inv.get("status") in ("pending", "overdue")
    )
    collected_this_month = sum(
        inv.get("amount", 0) for inv in all_invs
        if inv.get("status") == "paid" and inv.get("paid_date")
        and datetime.strptime(inv["paid_date"], "%Y-%m-%d").month == today.month
        and datetime.strptime(inv["paid_date"], "%Y-%m-%d").year == today.year
    )
    overdue_count = sum(1 for inv in all_invs if inv.get("status") == "overdue")

    monthly = {}
    for inv in all_invs:
        if inv.get("paid_date"):
            d = datetime.strptime(inv["paid_date"], "%Y-%m-%d")
            key = f"{d.year}-{d.month:02d}"
            if key not in monthly:
                monthly[key] = {"month": key, "collected": 0, "outstanding": 0}
            monthly[key]["collected"] += inv.get("amount", 0)

    for inv in all_invs:
        if inv.get("status") in ("pending", "overdue") and inv.get("issue_date"):
            d = datetime.strptime(inv["issue_date"], "%Y-%m-%d")
            key = f"{d.year}-{d.month:02d}"
            if key not in monthly:
                monthly[key] = {"month": key, "collected": 0, "outstanding": 0}
            monthly[key]["outstanding"] += inv.get("amount", 0)

    collection_trend = sorted(monthly.values(), key=lambda x: x["month"])[-6:]

    status_breakdown = {"paid": 0, "pending": 0, "overdue": 0}
    for inv in all_invs:
        s = inv.get("status", "pending")
        if s in status_breakdown:
            status_breakdown[s] += 1

    recent = sorted(all_invs, key=lambda x: x.get("created_at", ""), reverse=True)[:10]

    high_risk = list(clients_col.find({"risk_score": {"$gte": 50}}).sort("risk_score", -1).limit(5))

    return jsonify({
        "total_invoices": total_invoices,
        "total_outstanding": round(total_outstanding, 2),
        "collected_this_month": round(collected_this_month, 2),
        "overdue_count": overdue_count,
        "collection_trend": collection_trend,
        "status_breakdown": status_breakdown,
        "recent_activity": serialize(recent),
        "high_risk_clients": serialize(high_risk),
    })

# Invoice CRUD
@app.route("/api/invoices", methods=["GET"])
@jwt_required()
def get_invoices():
    page = int(request.args.get("page", 1))
    per_page = int(request.args.get("per_page", 20))
    status = request.args.get("status")
    client = request.args.get("client")
    date_from = request.args.get("date_from")
    date_to = request.args.get("date_to")
    amount_min = request.args.get("amount_min")
    amount_max = request.args.get("amount_max")
    search = request.args.get("search")

    query = {}
    if status:
        query["status"] = status
    if client:
        query["client_id"] = client
    if date_from:
        query["issue_date"] = {"$gte": date_from}
    if date_to:
        query.setdefault("issue_date", {})["$lte"] = date_to
    if amount_min or amount_max:
        query["amount"] = {}
        if amount_min:
            query["amount"]["$gte"] = float(amount_min)
        if amount_max:
            query["amount"]["$lte"] = float(amount_max)
    if search:
        query["$or"] = [
            {"invoice_number": {"$regex": search, "$options": "i"}},
            {"client_name": {"$regex": search, "$options": "i"}},
        ]

    cursor = invoices_col.find(query).sort("issue_date", -1)
    result = paginate(cursor, page, per_page)

    for inv in result["items"]:
        if inv.get("status") == "pending":
            due = datetime.strptime(inv["due_date"], "%Y-%m-%d")
            if due < datetime.now():
                inv["status"] = "overdue"
                invoices_col.update_one({"_id": inv["_id"]}, {"$set": {"status": "overdue"}})

    return jsonify(result)

@app.route("/api/invoices/<invoice_id>", methods=["GET"])
@jwt_required()
def get_invoice(invoice_id):
    inv = invoices_col.find_one({"_id": invoice_id})
    if not inv:
        return jsonify({"error": "Not found"}), 404
    return jsonify(serialize(inv))

@app.route("/api/invoices", methods=["POST"])
@jwt_required()
def create_invoice():
    data = request.json
    inv_id = f"inv_{uuid.uuid4().hex[:8]}"
    data["_id"] = inv_id
    data["created_at"] = datetime.utcnow().isoformat()
    invoices_col.insert_one(data)
    return jsonify(serialize(data)), 201

@app.route("/api/invoices/<invoice_id>", methods=["PUT"])
@jwt_required()
def update_invoice(invoice_id):
    data = request.json
    data.pop("_id", None)
    invoices_col.update_one({"_id": invoice_id}, {"$set": data})
    return jsonify({"success": True})

# Invoice Upload
@app.route("/api/extract-invoice", methods=["POST"])
@jwt_required()
def extract_invoice():
    if "file" not in request.files:
        return jsonify({"error": "No file provided"}), 400
    file = request.files["file"]
    if file.filename == "":
        return jsonify({"error": "No file selected"}), 400

    extracted = {
        "client_name": "",
        "invoice_number": "",
        "amount": 0.0,
        "issue_date": "",
        "due_date": "",
        "line_items": [],
    }

    try:
        with pdfplumber.open(io.BytesIO(file.read())) as pdf:
            text = ""
            for page in pdf.pages:
                text += page.extract_text() or ""

            lines = [l.strip() for l in text.split("\n") if l.strip()]

            for i, line in enumerate(lines):
                lower = line.lower()
                if any(x in lower for x in ["invoice", "inv #", "invoice #", "invoice number"]):
                    parts = line.split()
                    extracted["invoice_number"] = parts[-1] if parts else ""
                elif any(x in lower for x in ["client", "customer", "bill to", "company"]):
                    extracted["client_name"] = parts[-1] if "parts" in dir() and parts else ""
                    if i + 1 < len(lines):
                        extracted["client_name"] = lines[i + 1]
                elif any(x in lower for x in ["total", "amount due", "balance due", "grand total"]):
                    for part in line.split():
                        try:
                            extracted["amount"] = float(part.replace("$", "").replace(",", ""))
                            break
                        except:
                            pass
                elif any(x in lower for x in ["issue date", "invoice date", "date"]):
                    parts = line.split()
                    for p in parts:
                        for fmt in ["%Y-%m-%d", "%m/%d/%Y", "%d/%m/%Y", "%B %d, %Y"]:
                            try:
                                extracted["issue_date"] = datetime.strptime(p, fmt).strftime("%Y-%m-%d")
                                break
                            except:
                                pass
                elif any(x in lower for x in ["due date", "payment due"]):
                    parts = line.split()
                    for p in parts:
                        for fmt in ["%Y-%m-%d", "%m/%d/%Y", "%d/%m/%Y", "%B %d, %Y"]:
                            try:
                                extracted["due_date"] = datetime.strptime(p, fmt).strftime("%Y-%m-%d")
                                break
                            except:
                                pass

            # Extract table data for line items
            try:
                for page in pdf.pages:
                    tables = page.extract_tables()
                    for table in tables:
                        for row in table[1:]:
                            if len(row) >= 4:
                                qty = 1
                                rate = 0
                                amt = 0
                                desc = str(row[0] or "")
                                try:
                                    qty = float(row[1]) if row[1] else 1
                                except:
                                    pass
                                try:
                                    rate = float(str(row[2]).replace("$", "").replace(",", "")) if row[2] else 0
                                except:
                                    pass
                                try:
                                    amt = float(str(row[-1]).replace("$", "").replace(",", "")) if row[-1] else 0
                                except:
                                    pass
                                extracted["line_items"].append({
                                    "description": desc,
                                    "quantity": qty,
                                    "rate": rate,
                                    "amount": amt,
                                })
            except:
                pass

            if not extracted["line_items"] and extracted["amount"]:
                extracted["line_items"].append({
                    "description": "Services",
                    "quantity": 1,
                    "rate": extracted["amount"],
                    "amount": extracted["amount"],
                })

            if not extracted["issue_date"]:
                extracted["issue_date"] = datetime.now().strftime("%Y-%m-%d")
            if not extracted["due_date"]:
                d = datetime.now() + timedelta(days=30)
                extracted["due_date"] = d.strftime("%Y-%m-%d")
            if not extracted["invoice_number"]:
                extracted["invoice_number"] = f"EXT-{uuid.uuid4().hex[:8].upper()}"

    except Exception as e:
        return jsonify({"error": f"Failed to extract: {str(e)}"}), 400

    return jsonify(extracted)

@app.route("/api/invoices/bulk-upload", methods=["POST"])
@jwt_required()
def bulk_upload_csv():
    if "file" not in request.files:
        return jsonify({"error": "No file provided"}), 400
    file = request.files["file"]
    try:
        df = pd.read_csv(io.BytesIO(file.read()))
        required = ["client_name", "amount", "issue_date", "due_date"]
        if not all(c in df.columns for c in required):
            return jsonify({"error": f"CSV must contain: {', '.join(required)}"}), 400

        count = 0
        for _, row in df.iterrows():
            inv_id = f"inv_{uuid.uuid4().hex[:8]}"
            inv = {
                "_id": inv_id,
                "invoice_number": row.get("invoice_number", f"CSV-{inv_id[-6:].upper()}"),
                "client_name": row["client_name"],
                "client_id": row.get("client_id", ""),
                "amount": float(row["amount"]),
                "issue_date": str(row["issue_date"]),
                "due_date": str(row["due_date"]),
                "paid_date": str(row["paid_date"]) if "paid_date" in row and pd.notna(row["paid_date"]) else None,
                "status": row.get("status", "pending"),
                "line_items": [],
                "description": row.get("description", ""),
                "created_at": datetime.utcnow().isoformat(),
            }
            invoices_col.insert_one(inv)
            count += 1
        return jsonify({"imported": count})
    except Exception as e:
        return jsonify({"error": f"CSV import failed: {str(e)}"}), 400

# Clients & Risk Scoring
@app.route("/api/clients", methods=["GET"])
@jwt_required()
def get_clients():
    clients = serialize(list(clients_col.find()))
    for c in clients:
        invs = list(invoices_col.find({"client_id": c["_id"]}).sort("issue_date", -1))
        c["invoice_count"] = len(invs)
        c["total_outstanding"] = round(sum(
            i.get("amount", 0) for i in invs if i.get("status") in ("pending", "overdue")
        ), 2)
        paid = [i for i in invs if i.get("status") == "paid" and i.get("paid_date")]
        if paid:
            days = [
                (datetime.strptime(i["paid_date"], "%Y-%m-%d") - datetime.strptime(i["issue_date"], "%Y-%m-%d")).days
                for i in paid
            ]
            c["avg_days_to_pay"] = round(sum(days) / len(days), 1)
        else:
            c["avg_days_to_pay"] = None
    return jsonify(clients)

@app.route("/api/clients/<client_id>", methods=["GET"])
@jwt_required()
def get_client(client_id):
    client = clients_col.find_one({"_id": client_id})
    if not client:
        return jsonify({"error": "Not found"}), 404
    client = serialize(client)
    invs = list(invoices_col.find({"client_id": client_id}).sort("issue_date", -1))
    client["invoices"] = serialize(invs)

    monthly = {}
    for inv in invs:
        if inv.get("issue_date"):
            d = datetime.strptime(inv["issue_date"], "%Y-%m-%d")
            key = f"{d.year}-{d.month:02d}"
            if key not in monthly:
                monthly[key] = {"month": key, "paid": 0, "outstanding": 0}
            if inv.get("status") == "paid":
                monthly[key]["paid"] += inv.get("amount", 0)
            else:
                monthly[key]["outstanding"] += inv.get("amount", 0)
    client["payment_trend"] = sorted(monthly.values(), key=lambda x: x["month"])
    return jsonify(client)

# ML: Risk Score
@app.route("/api/risk-score", methods=["GET"])
@jwt_required()
def get_risk_scores():
    clients = list(clients_col.find())
    results = []
    for c in clients:
        score = risk_scorer.predict(c)
        results.append({
            "client_id": c["_id"],
            "client_name": c["name"],
            "risk_score": score,
            "risk_label": "Low" if score < 30 else ("Medium" if score < 60 else "High"),
        })
    return jsonify(results)

@app.route("/api/risk-score/<client_id>", methods=["GET"])
@jwt_required()
def get_client_risk(client_id):
    c = clients_col.find_one({"_id": client_id})
    if not c:
        return jsonify({"error": "Not found"}), 404
    score = risk_scorer.predict(c)
    return jsonify({
        "client_id": c["_id"],
        "client_name": c["name"],
        "risk_score": score,
        "risk_label": "Low" if score < 30 else ("Medium" if score < 60 else "High"),
    })

# ML: Fraud Detection
@app.route("/api/fraud-detect", methods=["GET"])
@jwt_required()
def detect_fraud():
    all_invs = list(invoices_col.find())
    client_groups = {}
    for inv in all_invs:
        cid = inv.get("client_id", "")
        if cid not in client_groups:
            client_groups[cid] = []
        client_groups[cid].append(inv)

    results = []
    seen_nums = {}
    client_amounts = {}

    for inv in all_invs:
        inv_num = inv.get("invoice_number", "")
        cid = inv.get("client_id", "")
        amt = inv.get("amount", 0)
        flags = []
        severity = "Low"
        anomaly_score = 0

        if inv_num in seen_nums:
            flags.append("Duplicate invoice number")
            anomaly_score += 0.4
        seen_nums[inv_num] = seen_nums.get(inv_num, 0) + 1

        if cid not in client_amounts:
            client_amounts[cid] = []
        client_amounts[cid].append(amt)

        client_invs = client_groups.get(cid, [])
        client_mean = np.mean([i.get("amount", 0) for i in client_invs]) if client_invs else 0
        client_std = np.std([i.get("amount", 0) for i in client_invs]) if len(client_invs) > 1 else 0

        if client_std > 0 and abs(amt - client_mean) > 2.5 * client_std:
            flags.append(f"Amount spike: ${amt:,.2f} vs client avg ${client_mean:,.2f}")
            anomaly_score += 0.3

        if inv.get("status") == "paid" and inv.get("paid_date") and inv.get("issue_date"):
            days = (datetime.strptime(inv["paid_date"], "%Y-%m-%d") - datetime.strptime(inv["issue_date"], "%Y-%m-%d")).days
            client_days = []
            for ci in client_invs:
                if ci.get("status") == "paid" and ci.get("paid_date") and ci.get("issue_date"):
                    d = (datetime.strptime(ci["paid_date"], "%Y-%m-%d") - datetime.strptime(ci["issue_date"], "%Y-%m-%d")).days
                    client_days.append(d)
            if client_days:
                cd_mean = np.mean(client_days)
                cd_std = np.std(client_days)
                if cd_std > 0 and abs(days - cd_mean) > 2 * cd_std:
                    flags.append(f"Unusual payment pattern: {days} days vs typical {cd_mean:.0f} days")
                    anomaly_score += 0.2

        ml_score = fraud_detector.predict(inv, all_invs, client_invs)
        anomaly_score = max(anomaly_score, ml_score)

        if anomaly_score > 0.5:
            severity = "High"
        elif anomaly_score > 0.25:
            severity = "Medium"

        if flags:
            results.append({
                "invoice_id": inv.get("_id", ""),
                "invoice_number": inv_num,
                "client_name": inv.get("client_name", ""),
                "client_id": cid,
                "amount": amt,
                "issue_date": inv.get("issue_date", ""),
                "status": inv.get("status", ""),
                "flags": flags,
                "severity": severity,
                "anomaly_score": round(anomaly_score, 3),
            })

    results.sort(key=lambda x: x["anomaly_score"], reverse=True)
    return jsonify(results)

# Collections
@app.route("/api/collections", methods=["GET"])
@jwt_required()
def get_collections():
    overdue = list(invoices_col.find({"status": "overdue"}).sort("due_date", 1))
    today = datetime.now()
    results = []
    for inv in overdue:
        due = datetime.strptime(inv["due_date"], "%Y-%m-%d")
        days_overdue = (today - due).days

        if days_overdue <= 7:
            tone = "friendly"
            template = f"Dear {inv['client_name']}, this is a friendly reminder that invoice {inv['invoice_number']} of ${inv['amount']:,.2f} was due on {inv['due_date']}. Please remit payment at your earliest convenience. Thank you!"
        elif days_overdue <= 20:
            tone = "firm"
            template = f"Dear {inv['client_name']}, this is a follow-up regarding invoice {inv['invoice_number']} for ${inv['amount']:,.2f}, which is now {days_overdue} days overdue. We kindly but firmly request immediate payment to avoid any service interruptions."
        else:
            tone = "final"
            template = f"FINAL NOTICE: Dear {inv['client_name']}, invoice {inv['invoice_number']} for ${inv['amount']:,.2f} is now {days_overdue} days overdue. This is your final notice. Please pay immediately to avoid escalation to our collections team and potential legal action."

        historial = list(followups_col.find({"invoice_id": inv["_id"]}).sort("sent_at", -1))

        results.append({
            "invoice_id": inv["_id"],
            "invoice_number": inv["invoice_number"],
            "client_name": inv["client_name"],
            "client_id": inv["client_id"],
            "amount": inv["amount"],
            "issue_date": inv["issue_date"],
            "due_date": inv["due_date"],
            "days_overdue": days_overdue,
            "tone": tone,
            "email_template": template,
            "follow_up_history": serialize(historial),
        })

    return jsonify(results)

@app.route("/api/collections/send-followup", methods=["POST"])
@jwt_required()
def send_followup():
    data = request.json
    followup = {
        "invoice_id": data["invoice_id"],
        "client_name": data["client_name"],
        "client_email": data.get("email", ""),
        "template": data["template"],
        "tone": data.get("tone", "friendly"),
        "sent_at": datetime.utcnow().isoformat(),
    }
    result = followups_col.insert_one(followup)
    return jsonify({"success": True, "id": str(result.inserted_id)})

# Analytics
@app.route("/api/analytics/aging", methods=["GET"])
@jwt_required()
def aging_report():
    today = datetime.now()
    buckets = {"0-30": 0, "31-60": 0, "61-90": 0, "90+": 0}
    bucket_invs = {"0-30": [], "31-60": [], "61-90": [], "90+": []}

    for inv in invoices_col.find({"status": {"$in": ["pending", "overdue"]}}):
        due = datetime.strptime(inv["due_date"], "%Y-%m-%d")
        days_overdue = (today - due).days
        amt = inv.get("amount", 0)
        if days_overdue <= 0:
            bucket = "0-30"
        elif days_overdue <= 30:
            bucket = "0-30"
        elif days_overdue <= 60:
            bucket = "31-60"
        elif days_overdue <= 90:
            bucket = "61-90"
        else:
            bucket = "90+"
        buckets[bucket] += amt
        bucket_invs[bucket].append({
            "invoice_number": inv["invoice_number"],
            "client_name": inv["client_name"],
            "amount": amt,
            "due_date": inv["due_date"],
            "days_overdue": max(0, days_overdue),
        })

    return jsonify({
        "buckets": [{"label": k, "amount": round(v, 2), "invoices": bucket_invs[k]} for k, v in buckets.items()]
    })

@app.route("/api/analytics/monthly", methods=["GET"])
@jwt_required()
def monthly_analytics():
    monthly = {}
    for inv in invoices_col.find():
        if inv.get("issue_date"):
            d = datetime.strptime(inv["issue_date"], "%Y-%m-%d")
            key = f"{d.year}-{d.month:02d}"
            if key not in monthly:
                monthly[key] = {"month": key, "collected": 0, "outstanding": 0}
            if inv.get("status") == "paid":
                monthly[key]["collected"] += inv.get("amount", 0)
            elif inv.get("status") in ("pending", "overdue"):
                monthly[key]["outstanding"] += inv.get("amount", 0)
    return jsonify(sorted(monthly.values(), key=lambda x: x["month"]))

@app.route("/api/analytics/client-performance", methods=["GET"])
@jwt_required()
def client_performance():
    clients = list(clients_col.find())
    results = []
    for c in clients:
        invs = list(invoices_col.find({"client_id": c["_id"]}))
        total = sum(i.get("amount", 0) for i in invs)
        paid = sum(i.get("amount", 0) for i in invs if i.get("status") == "paid")
        outstanding = total - paid
        paid_count = sum(1 for i in invs if i.get("status") == "paid")
        total_count = len(invs)
        payment_rate = round((paid_count / total_count * 100) if total_count else 0, 1)
        results.append({
            "client_id": c["_id"],
            "client_name": c["name"],
            "total_invoiced": round(total, 2),
            "total_paid": round(paid, 2),
            "outstanding": round(outstanding, 2),
            "payment_rate": payment_rate,
            "risk_score": c.get("risk_score", 50),
        })
    return jsonify(results)

@app.route("/api/analytics/export", methods=["GET"])
@jwt_required()
def export_data():
    fmt = request.args.get("format", "csv")
    invs = list(invoices_col.find().sort("issue_date", -1))
    df = pd.DataFrame([{
        "Invoice Number": i["invoice_number"],
        "Client": i["client_name"],
        "Amount": i["amount"],
        "Issue Date": i["issue_date"],
        "Due Date": i["due_date"],
        "Paid Date": i.get("paid_date", ""),
        "Status": i["status"],
    } for i in invs])

    if fmt == "csv":
        csv_data = df.to_csv(index=False)
        return send_file(
            io.BytesIO(csv_data.encode()),
            mimetype="text/csv",
            as_attachment=True,
            download_name="invoice_report.csv",
        )
    else:
        import pdfkit
        html = df.to_html()
        try:
            pdf = pdfkit.from_string(html, False)
            return send_file(
                io.BytesIO(pdf),
                mimetype="application/pdf",
                as_attachment=True,
                download_name="invoice_report.pdf",
            )
        except:
            csv_data = df.to_csv(index=False)
            return send_file(
                io.BytesIO(csv_data.encode()),
                mimetype="text/csv",
                as_attachment=True,
                download_name="invoice_report.csv",
            )

# Notifications
@app.route("/api/notifications", methods=["GET"])
@jwt_required()
def get_notifications():
    today = datetime.now()
    notifications = []

    due_soon = invoices_col.find({"status": "pending", "due_date": {"$gte": today.strftime("%Y-%m-%d")}})
    for inv in due_soon:
        due = datetime.strptime(inv["due_date"], "%Y-%m-%d")
        days_left = (due - today).days
        if 0 <= days_left <= 7:
            notifications.append({
                "type": "due_soon",
                "message": f"Invoice {inv['invoice_number']} from {inv['client_name']} is due in {days_left} days",
                "severity": "warning" if days_left <= 3 else "info",
                "date": inv["due_date"],
                "invoice_id": inv["_id"],
            })

    # Fraud alerts
    all_invs = list(invoices_col.find())
    client_groups = {}
    for inv in all_invs:
        cid = inv.get("client_id", "")
        if cid not in client_groups:
            client_groups[cid] = []
        client_groups[cid].append(inv)
    seen_nums = {}
    for inv in all_invs:
        inv_num = inv.get("invoice_number", "")
        if inv_num in seen_nums:
            notifications.append({
                "type": "fraud_alert",
                "message": f"Duplicate invoice number {inv_num} detected",
                "severity": "critical",
                "date": inv.get("issue_date", ""),
                "invoice_id": inv["_id"],
            })
        seen_nums[inv_num] = seen_nums.get(inv_num, 0) + 1

    high_risk = clients_col.find({"risk_score": {"$gte": 60}}).sort("risk_score", -1)
    for c in high_risk:
        notifications.append({
            "type": "high_risk",
            "message": f"Client {c['name']} has high risk score: {c.get('risk_score', 0):.1f}",
            "severity": "critical",
            "date": "",
            "client_id": c["_id"],
        })

    recent_paid = invoices_col.find({"status": "paid", "paid_date": {"$ne": None}}).sort("paid_date", -1).limit(5)
    for inv in recent_paid:
        notifications.append({
            "type": "paid",
            "message": f"Payment received from {inv['client_name']} - ${inv['amount']:,.2f}",
            "severity": "success",
            "date": inv.get("paid_date", ""),
            "invoice_id": inv["_id"],
        })

    notifications.sort(key=lambda x: x.get("date", ""), reverse=True)
    return jsonify(notifications[:20])

if __name__ == "__main__":
    app.run(debug=True, port=5000)
