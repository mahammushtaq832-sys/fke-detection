# ======================
# IMPORTS
# ======================
from flask import Flask, request, jsonify, render_template, redirect, url_for, flash
from flask_cors import CORS
import tensorflow as tf
import pickle
import numpy as np
import re
import requests
from tensorflow.keras.preprocessing.sequence import pad_sequences
import psycopg2
import hashlib   # ✅ ADDED
import os

# ======================
# APP SETUP
# ======================
app = Flask(__name__)
app.secret_key = "development_secret_key"
CORS(app)

# ======================
# GOOGLE API CONFIG
# ======================
API_KEY = "AIzaSyB35yhNRmIIwppQCiYIVedhQeoN6VqtIV0"
CX = "d436604e1a48e452b"

# ======================
# DATABASE CONNECTION
# ======================
def get_db_connection():
    return psycopg2.connect(
        host="localhost",
        database="fake_news_db",
        user="postgres",
        password="20061222"
    )

# ======================
# INIT DB TABLES
# ======================
def init_db():
    conn = get_db_connection()
    cur = conn.cursor()

    # history table
    cur.execute("""
        CREATE TABLE IF NOT EXISTS history (
            id SERIAL PRIMARY KEY,
            text TEXT,
            result VARCHAR(20),
            confidence FLOAT
        )
    """)

    # users table (NEW)
    cur.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id SERIAL PRIMARY KEY,
            email VARCHAR(100) UNIQUE,
            password VARCHAR(255)
        )
    """)

    conn.commit()
    cur.close()
    conn.close()

init_db()

# ======================
# PASSWORD HASH
# ======================
def hash_password(password):
    return hashlib.sha256(password.encode()).hexdigest()

# ======================
# LOAD MODEL
# ======================
model = tf.keras.models.load_model("model/fake_news_model.h5")

with open("model/tokenizer.pkl", "rb") as f:
    tokenizer = pickle.load(f)

max_len = 200

# ======================
# CLEAN TEXT
# ======================
def clean_text(text):
    text = text.lower()
    text = re.sub(r"http\S+", "", text)
    text = re.sub(r"[^a-zA-Z ]", "", text)
    return text

# ======================
# ML PREDICTION
# ======================
def predict_news(text):
    text = clean_text(text)

    seq = tokenizer.texts_to_sequences([text])

    if not seq or len(seq[0]) == 0:
        return "UNCERTAIN", 50.0

    padded = pad_sequences(seq, maxlen=max_len, padding='post')

    pred = model.predict(padded, verbose=0)[0][0]
    confidence = float(pred * 100)

    if confidence > 60:
        return "FAKE", round(confidence, 2)
    elif confidence < 40:
        return "REAL", round(100 - confidence, 2)
    else:
        return "UNCERTAIN", 50.0

# ======================
# GOOGLE FACT CHECK SCORE
# ======================
def get_google_score(text):
    try:
        url = "https://www.googleapis.com/customsearch/v1"
        params = {
            "q": text,
            "key": API_KEY,
            "cx": CX,
            "num": 5
        }

        response = requests.get(url, params=params)
        data = response.json()

        items = data.get("items", [])

        if not items:
            return 30

        reliable_domains = ["bbc.com", "reuters.com", "apnews.com", "nytimes.com"]

        score = 0
        for item in items:
            link = item.get("link", "")
            if any(domain in link for domain in reliable_domains):
                score += 20

        return min(score, 100)

    except:
        return 40

# ======================
# KEYWORD SCORE
# ======================
def keyword_score(text):
    fake_words = [
        "shocking", "breaking", "viral", "exclusive",
        "aliens", "ufo", "conspiracy", "secret", "hoax"
    ]

    text = text.lower()
    score = sum(word in text for word in fake_words) * 10
    return min(score, 100)

# ======================
# FINAL FUSION
# ======================
def final_fusion(text):
    ml_label, ml_conf = predict_news(text)
    google_score = get_google_score(text)
    key_score = keyword_score(text)

    final_score = (ml_conf * 0.3) + (google_score * 0.5) + (key_score * 0.2)

    if ml_label == "UNCERTAIN":
        final_label = "UNCERTAIN"
    elif final_score >= 60:
        final_label = "REAL"
    else:
        final_label = "FAKE"

    return {
        "final_label": final_label,
        "final_confidence": round(final_score, 2),
        "ml_score": ml_conf,
        "google_score": google_score,
        "keyword_score": key_score
    }

# ======================
# ROUTES (UNCHANGED)
# ======================
@app.route('/')
def index():
    return render_template('index.html')

@app.route('/dashboard')
def dashboard():
    return render_template('dashboard.html')

@app.route('/result')
def result():
    return render_template('result.html')

@app.route('/history')
def history():
    conn = get_db_connection()
    cur = conn.cursor()

    cur.execute("SELECT * FROM history ORDER BY id DESC")
    rows = cur.fetchall()

    cur.close()
    conn.close()

    return render_template('history.html', data=rows)

@app.route('/favorites')
def favorites():
    return render_template('favorites.html')

@app.route('/profile')
def profile():
    return render_template('profile.html')

@app.route('/logout')
def logout():
    return redirect(url_for('index'))

@app.route('/processing')
def processing():
    return render_template('processing.html')


@app.route('/surprise')
def surprise():
    return render_template('surprise.html')


@app.route('/how-it-works')
def how_it_works():
    return render_template('how-it-works.html')

# ======================
# SIGNUP (UPDATED ONLY DB)
# ======================
@app.route('/signup', methods=['GET', 'POST'])
def signup():
    if request.method == 'POST':
        data = request.form
        email = data.get("email")
        password = data.get("password")

        hashed_pw = hash_password(password)

        conn = get_db_connection()
        cur = conn.cursor()

        try:
            cur.execute("""
                INSERT INTO users (email, password)
                VALUES (%s, %s)
            """, (email, hashed_pw))

            conn.commit()
            flash('Account created successfully!', 'success')

        except:
            flash('User already exists!', 'error')

        cur.close()
        conn.close()

        return redirect(url_for('login'))

    return render_template('signup.html')

# ======================
# LOGIN (UPDATED ONLY DB CHECK)
# ======================
@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        data = request.json
        email = data.get('email')
        password = data.get('password')

        hashed_pw = hash_password(password)

        conn = get_db_connection()
        cur = conn.cursor()

        cur.execute("""
            SELECT * FROM users WHERE email=%s AND password=%s
        """, (email, hashed_pw))

        user = cur.fetchone()

        cur.close()
        conn.close()

        if user:
            return jsonify({
                "status": "success",
                "user": {"name": email},
                "redirect": "/dashboard"
            }), 200

        return jsonify({"status": "error", "message": "Invalid email or password."}), 401

    return render_template('login.html')

# ======================
# ANALYZE API (UNCHANGED)
# ======================
@app.route('/analyze', methods=['POST'])
def analyze():
    data = request.get_json()

    if not data or "text" not in data:
        return jsonify({"error": "No text provided"}), 400

    text = data["text"]
    result = final_fusion(text)

    conn = get_db_connection()
    cur = conn.cursor()

    cur.execute("""
        INSERT INTO history (text, result, confidence)
        VALUES (%s, %s, %s)
    """, (
        text,
        result["final_label"],
        result["final_confidence"]
    ))

    conn.commit()
    cur.close()
    conn.close()

    return jsonify({
        "final_result": {
            "status": result["final_label"],
            "confidence": result["final_confidence"]
        },
        "ml_result": {
            "confidence": result["ml_score"]
        },
        "google_result": {
            "score": result["google_score"]
        },
        "keyword_result": {
            "score": result["keyword_score"]
        }
    })

# ======================
# RUN APP
# ======================
if __name__ == "__main__":
    import os
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port)