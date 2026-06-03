import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestRegressor, IsolationForest
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline

class RiskScorer:
    def __init__(self):
        self.model = Pipeline([
            ('scaler', StandardScaler()),
            ('rf', RandomForestRegressor(n_estimators=100, max_depth=10, random_state=42))
        ])
        self.fitted = False

    def _extract_features(self, client_data):
        payment_history = client_data.get('payment_history', [])
        if len(payment_history) == 0:
            return np.array([[60, 0, 0, 0, 0.5]])

        paid = [inv for inv in payment_history if inv.get('status') == 'paid']
        days_to_pay = []
        for inv in paid:
            if inv.get('paid_date') and inv.get('issue_date'):
                d = (pd.to_datetime(inv['paid_date']) - pd.to_datetime(inv['issue_date'])).days
                days_to_pay.append(max(d, 0))

        avg_days = np.mean(days_to_pay) if days_to_pay else 60
        overdue_count = sum(1 for inv in payment_history if inv.get('status') == 'overdue')
        total_outstanding = sum(inv.get('amount', 0) for inv in payment_history if inv.get('status') in ('pending', 'overdue'))
        hist_len = min(len(payment_history), 50) / 50.0

        recent = [d for d in days_to_pay[-5:]] if len(days_to_pay) >= 5 else days_to_pay
        trend = (np.mean(recent) - avg_days) / (avg_days + 1) if recent else 0

        return np.array([[avg_days, overdue_count, total_outstanding / 10000, hist_len, trend]])

    def predict(self, client_data):
        features = self._extract_features(client_data)
        if not self.fitted:
            raw = 50.0
        else:
            raw = self.model.predict(features)[0]
        score = max(0, min(100, float(raw)))
        return round(score, 1)

    def fit(self, clients_data):
        X, y = [], []
        for c in clients_data:
            ph = c.get('payment_history', [])
            if len(ph) < 2:
                continue
            paid = [inv for inv in ph if inv.get('status') == 'paid']
            days = []
            for inv in paid:
                if inv.get('paid_date') and inv.get('issue_date'):
                    d = (pd.to_datetime(inv['paid_date']) - pd.to_datetime(inv['issue_date'])).days
                    days.append(max(d, 0))
            if not days:
                continue
            avg_d = np.mean(days)
            overdue = sum(1 for inv in ph if inv.get('status') == 'overdue')
            outst = sum(inv.get('amount', 0) for inv in ph if inv.get('status') in ('pending', 'overdue'))
            hl = min(len(ph), 50) / 50.0
            recent = [d for d in days[-5:]] if len(days) >= 5 else days
            trend = (np.mean(recent) - avg_d) / (avg_d + 1) if recent else 0
            X.append([avg_d, overdue, outst / 10000, hl, trend])
            risk = (avg_d / 90 * 30) + (overdue / max(len(ph), 1) * 30) + (min(outst, 100000) / 100000 * 25) + (max(0, trend) * 15)
            y.append(min(100, risk))
        if len(X) >= 3:
            self.model.fit(X, y)
            self.fitted = True


class FraudDetector:
    def __init__(self):
        self.model = IsolationForest(contamination=0.15, random_state=42, n_estimators=100)
        self.scaler = StandardScaler()
        self.fitted = False
        self.invoice_map = {}

    def _get_features(self, invoice, all_invoices, client_invoices):
        amt = invoice.get('amount', 0)
        amt_log = np.log1p(amt)

        client_avgs = [inv.get('amount', 0) for inv in client_invoices]
        client_mean = np.mean(client_avgs) if client_avgs else 1
        amt_deviation = (amt - client_mean) / (client_mean + 1)

        issue = pd.to_datetime(invoice.get('issue_date', '2024-01-01'))
        due = pd.to_datetime(invoice.get('due_date', '2024-01-01'))
        days_to_pay = (due - issue).days

        inv_num = invoice.get('invoice_number', '')
        dup_flag = 1.0 if inv_num in self.invoice_map else 0.0
        self.invoice_map[inv_num] = self.invoice_map.get(inv_num, 0) + 1

        return [amt_log, amt_deviation, days_to_pay, dup_flag]

    def predict(self, invoice, all_invoices, client_invoices):
        feats = self._get_features(invoice, all_invoices, client_invoices)
        if not self.fitted or len(all_invoices) < 5:
            return 0
        scaled = self.scaler.transform([feats])
        pred = self.model.decision_function(scaled)[0]
        anomaly_score = 1 - (pred + 0.5)
        return max(0, min(1, float(anomaly_score)))

    def fit(self, invoices):
        if len(invoices) < 5:
            return
        X = []
        client_groups = {}
        for inv in invoices:
            cid = inv.get('client_id', '')
            if cid not in client_groups:
                client_groups[cid] = []
            client_groups[cid].append(inv)
        for inv in invoices:
            cid = inv.get('client_id', '')
            feats = self._get_features(inv, invoices, client_groups.get(cid, []))
            X.append(feats)
        X = np.array(X)
        self.scaler.fit(X)
        X_scaled = self.scaler.transform(X)
        self.model.fit(X_scaled)
        self.fitted = True
